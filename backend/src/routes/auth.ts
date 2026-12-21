// login admin, rotation des refresh tokens et gestion du mot de passe.
import type { FastifyPluginAsync } from 'fastify'
import { query, queryOneWithClient, queryWithClient, withTransaction } from '../db/query.js'
import {
  authenticate,
  createSession,
  findAdminByEmail,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyPassword,
} from '../lib/auth.js'
import { UnauthorizedError } from '../lib/app.error.js'
import { changePasswordSchema, loginSchema, refreshSchema } from '../schemas/auth.js'
import type { AdminUser } from '../types/domain.js'

interface SessionRow {
  sessionId: number
  adminUserId: number
  expiresAt: string
  revokedAt: string | null
  email: string
  displayName: string
  isActive: boolean
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
}

function publicAdmin(admin: {
  id: number
  email: string
  displayName: string
  isActive: boolean
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
}): AdminUser {
  return {
    id: admin.id,
    email: admin.email,
    displayName: admin.displayName,
    isActive: admin.isActive,
    lastLoginAt: admin.lastLoginAt,
    createdAt: admin.createdAt,
    updatedAt: admin.updatedAt,
  }
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post('/login', { schema: { tags: ['auth'] } }, async (request) => {
    const body = loginSchema.parse(request.body)
    const admin = await findAdminByEmail(body.email)
    if (!admin || !admin.isActive || !(await verifyPassword(body.password, admin.passwordHash))) {
      throw new UnauthorizedError('Email ou mot de passe incorrect')
    }

    const session = await createSession(admin.id, request.headers['user-agent'], request.ip)
    await query(`UPDATE admin_users SET last_login_at = now() WHERE id = $1`, [admin.id])

    return {
      accessToken: signAccessToken(app, admin),
      refreshToken: session.refreshToken,
      refreshExpiresAt: session.expiresAt,
      admin: publicAdmin(admin),
    }
  })

  app.post('/refresh', { schema: { tags: ['auth'] } }, async (request) => {
    const body = refreshSchema.parse(request.body)

    return withTransaction(async (client) => {
      const session = await queryOneWithClient<SessionRow>(
        client,
        `SELECT s.id AS session_id, s.admin_user_id, s.expires_at, s.revoked_at,
                u.email, u.display_name, u.is_active, u.last_login_at,
                u.created_at, u.updated_at
         FROM admin_sessions s
         JOIN admin_users u ON u.id = s.admin_user_id
         WHERE s.refresh_token_hash = $1
         FOR UPDATE`,
        [hashRefreshToken(body.refreshToken)],
      )

      if (
        !session ||
        session.revokedAt ||
        !session.isActive ||
        new Date(session.expiresAt).getTime() <= Date.now()
      ) {
        throw new UnauthorizedError('Session expirée ou invalide')
      }

      await queryWithClient(
        client,
        `UPDATE admin_sessions SET revoked_at = now() WHERE id = $1`,
        [session.sessionId],
      )

      const admin: AdminUser = {
        id: session.adminUserId,
        email: session.email,
        displayName: session.displayName,
        isActive: session.isActive,
        lastLoginAt: session.lastLoginAt,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      }
      const nextSession = await createSession(
        admin.id,
        request.headers['user-agent'],
        request.ip,
        client,
      )

      return {
        accessToken: signAccessToken(app, admin),
        refreshToken: nextSession.refreshToken,
        refreshExpiresAt: nextSession.expiresAt,
        admin,
      }
    })
  })

  app.post('/logout', { schema: { tags: ['auth'] } }, async (request, reply) => {
    const body = refreshSchema.parse(request.body)
    await query(
      `UPDATE admin_sessions
       SET revoked_at = now()
       WHERE refresh_token_hash = $1 AND revoked_at IS NULL`,
      [hashRefreshToken(body.refreshToken)],
    )
    reply.code(204).send()
  })

  app.get('/me', { preHandler: authenticate, schema: { tags: ['auth'] } }, async (request) => {
    return request.admin
  })

  app.post(
    '/change-password',
    { preHandler: authenticate, schema: { tags: ['auth'] } },
    async (request, reply) => {
      const body = changePasswordSchema.parse(request.body)
      const admin = await findAdminByEmail(request.admin.email)
      if (!admin || !(await verifyPassword(body.currentPassword, admin.passwordHash))) {
        throw new UnauthorizedError('Mot de passe actuel incorrect')
      }

      // MODIFIÉ : mise à jour transactionnelle du mot de passe et/ou de l'e-mail.
      await withTransaction(async (client) => {
        if (body.newPassword) {
          const passwordHash = await hashPassword(body.newPassword)
          await queryWithClient(
            client,
            `UPDATE admin_users SET password_hash = $2 WHERE id = $1`,
            [request.admin.id, passwordHash],
          )
          // Révocation des sessions après changement de mot de passe.
          await queryWithClient(
            client,
            `UPDATE admin_sessions SET revoked_at = now()
             WHERE admin_user_id = $1 AND revoked_at IS NULL`,
            [request.admin.id],
          )
        }

        // NOUVEAU : changement d'e-mail du compte admin (ciblé par id).
        if (body.email && body.email.toLowerCase() !== admin.email.toLowerCase()) {
          await queryWithClient(
            client,
            `UPDATE admin_users SET email = $2 WHERE id = $1`,
            [request.admin.id, body.email],
          )
        }
      })

      reply.code(204).send()
    },
  )
}
