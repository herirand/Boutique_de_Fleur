// NOUVEAU : CRUD admin générique pour les petites tables de contenu.
import type { FastifyPluginAsync } from 'fastify'
import type { z } from 'zod'
import { query, queryOne } from '../db/query.js'
import { BadRequestError, NotFoundError } from './app.error.js'
import { authenticate } from './auth.js'
import { camelizeKey } from './case.js'
import { idParamSchema } from '../schemas/catalog.js'

interface CrudOptions {
  table: string
  columns: string[]
  createSchema: z.ZodTypeAny
  updateSchema: z.ZodTypeAny
  orderBy?: string
  softDelete?: { column: string; value: boolean }
}

function entriesFor(body: unknown, columns: string[]) {
  const record = body as Record<string, unknown>
  return columns.flatMap((column) => {
    const key = camelizeKey(column)
    if (!Object.prototype.hasOwnProperty.call(record, key)) return []
    return [[column, record[key]] as const]
  })
}

export function createCrudRoutes(options: CrudOptions): FastifyPluginAsync {
  return async (app) => {
    app.addHook('preHandler', authenticate)

    app.get('/', async () => {
      return query(`SELECT * FROM ${options.table} ORDER BY ${options.orderBy ?? 'id'}`)
    })

    app.get('/:id', async (request) => {
      const { id } = idParamSchema.parse(request.params)
      const row = await queryOne(`SELECT * FROM ${options.table} WHERE id = $1`, [id])
      if (!row) throw new NotFoundError(options.table)
      return row
    })

    app.post('/', async (request, reply) => {
      const body = options.createSchema.parse(request.body)
      const entries = entriesFor(body, options.columns)
      if (entries.length === 0) throw new BadRequestError('Aucun champ à créer')

      const columns = entries.map(([column]) => column)
      const values = entries.map(([, value]) => value)
      const placeholders = values.map((_, index) => `$${index + 1}`)
      const row = await queryOne(
        `INSERT INTO ${options.table} (${columns.join(', ')})
         VALUES (${placeholders.join(', ')})
         RETURNING *`,
        values,
      )
      reply.code(201)
      return row
    })

    app.patch('/:id', async (request) => {
      const { id } = idParamSchema.parse(request.params)
      const body = options.updateSchema.parse(request.body)
      const entries = entriesFor(body, options.columns)
      if (entries.length === 0) throw new BadRequestError('Aucun champ à modifier')

      const assignments = entries.map(([column], index) => `${column} = $${index + 1}`)
      const values = entries.map(([, value]) => value)
      values.push(id)
      const row = await queryOne(
        `UPDATE ${options.table}
         SET ${assignments.join(', ')}
         WHERE id = $${values.length}
         RETURNING *`,
        values,
      )
      if (!row) throw new NotFoundError(options.table)
      return row
    })

    app.delete('/:id', async (request, reply) => {
      const { id } = idParamSchema.parse(request.params)
      if (options.softDelete) {
        const row = await queryOne(
          `UPDATE ${options.table}
           SET ${options.softDelete.column} = $2
           WHERE id = $1
           RETURNING id`,
          [id, options.softDelete.value],
        )
        if (!row) throw new NotFoundError(options.table)
      } else {
        const row = await queryOne(
          `DELETE FROM ${options.table} WHERE id = $1 RETURNING id`,
          [id],
        )
        if (!row) throw new NotFoundError(options.table)
      }
      reply.code(204).send()
    })
  }
}
