// NOUVEAU : gestion des comptes administrateurs.
import type { FastifyPluginAsync } from 'fastify'
import { query, queryOne } from '../../db/query.js'
import { authenticate, hashPassword } from '../../lib/auth.js'
import { BadRequestError, NotFoundError } from '../../lib/app.error.js'
import { adminUserCreateSchema, adminUserUpdateSchema, idParamSchema } from '../../schemas/catalog.js'
import type { AdminUser } from '../../types/domain.js'

const selectAdmin = `SELECT id, email, display_name, is_active, last_login_at, created_at, updated_at
                     FROM admin_users`

export const adminUserRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async () => {
    return query<AdminUser>(`${selectAdmin} ORDER BY display_name, email`)
  })

  app.post('/', async (request, reply) => {
    const body = adminUserCreateSchema.parse(request.body)
    const passwordHash = await hashPassword(body.password)
    const admin = await queryOne<AdminUser>(
      `INSERT INTO admin_users (email, password_hash, display_name)
       VALUES ($1, $2, $3)
       RETURNING id, email, display_name, is_active, last_login_at, created_at, updated_at`,
      [body.email, passwordHash, body.displayName],
    )
    reply.code(201)
    return admin
  })

  app.patch('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const body = adminUserUpdateSchema.parse(request.body)
    const updates: string[] = []
    const values: unknown[] = []

    if (body.displayName !== undefined) {
      values.push(body.displayName)
      updates.push(`display_name = $${values.length}`)
    }
    if (body.isActive !== undefined) {
      if (id === request.admin.id && body.isActive === false) {
        throw new BadRequestError('Impossible de désactiver votre propre compte', 'SELF_DEACTIVATION')
      }
      values.push(body.isActive)
      updates.push(`is_active = $${values.length}`)
    }
    if (body.password !== undefined) {
      values.push(await hashPassword(body.password))
      updates.push(`password_hash = $${values.length}`)
    }
    if (updates.length === 0) throw new BadRequestError('Aucun champ à modifier')

    values.push(id)
    const admin = await queryOne<AdminUser>(
      `UPDATE admin_users
       SET ${updates.join(', ')}
       WHERE id = $${values.length}
       RETURNING id, email, display_name, is_active, last_login_at, created_at, updated_at`,
      values,
    )
    if (!admin) throw new NotFoundError('Administrateur')
    return admin
  })

  app.delete('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    if (id === request.admin.id) {
      throw new BadRequestError('Impossible de désactiver votre propre compte', 'SELF_DEACTIVATION')
    }
    const admin = await queryOne<{ id: number }>(
      `UPDATE admin_users SET is_active = false WHERE id = $1 RETURNING id`,
      [id],
    )
    if (!admin) throw new NotFoundError('Administrateur')
    await query(`UPDATE admin_sessions SET revoked_at = now() WHERE admin_user_id = $1`, [id])
    reply.code(204).send()
  })
}
