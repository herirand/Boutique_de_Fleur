// NOUVEAU : hachage des mots de passe, sessions refresh et guard admin.
import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { env } from '../config/env.js'
import { query, queryOne, queryWithClient, type Queryable } from '../db/query.js'
import { UnauthorizedError } from './app.error.js'
import type { AdminUser, AdminUserWithPassword } from '../types/domain.js'

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, env.BCRYPT_ROUNDS)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function newRefreshToken(): string {
  return randomBytes(48).toString('base64url')
}

export function signAccessToken(app: FastifyInstance, admin: AdminUser): string {
  return app.jwt.sign({
    sub: String(admin.id),
    email: admin.email,
    name: admin.displayName,
  })
}

export async function createSession(
  adminUserId: number,
  userAgent?: string,
  ip?: string,
  db?: Queryable,
): Promise<{ refreshToken: string; expiresAt: Date }> {
  const refreshToken = newRefreshToken()
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_DAYS * 24 * 60 * 60 * 1000)
  const text = `INSERT INTO admin_sessions (admin_user_id, refresh_token_hash, expires_at, user_agent, ip)
                VALUES ($1, $2, $3, $4, $5)`
  const params = [
    adminUserId,
    hashRefreshToken(refreshToken),
    expiresAt,
    userAgent ?? null,
    ip ?? null,
  ]

  if (db) await queryWithClient(db, text, params)
  else await query(text, params)

  return { refreshToken, expiresAt }
}

export async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify()
  } catch {
    throw new UnauthorizedError()
  }

  const admin = await queryOne<AdminUser>(
    `SELECT id, email, display_name, is_active, last_login_at, created_at, updated_at
     FROM admin_users
     WHERE id = $1 AND is_active = true`,
    [Number(request.user.sub)],
  )

  if (!admin) throw new UnauthorizedError()
  request.admin = admin
}

export async function findAdminByEmail(email: string): Promise<AdminUserWithPassword | null> {
  return queryOne<AdminUserWithPassword>(
    `SELECT id, email, password_hash, display_name, is_active, last_login_at, created_at, updated_at
     FROM admin_users
     WHERE email = $1`,
    [email],
  )
}

export async function findAdminById(id: number): Promise<AdminUser | null> {
  return queryOne<AdminUser>(
    `SELECT id, email, display_name, is_active, last_login_at, created_at, updated_at
     FROM admin_users
     WHERE id = $1`,
    [id],
  )
}
