// NOUVEAU : helpers de requêtes typées et conversion automatique en camelCase.
import type { PoolClient, QueryResultRow } from 'pg'
import { camelize } from '../lib/case.js'
import { pool } from './pool.js'

export type Queryable = Pick<PoolClient, 'query'>

export async function query<T = Record<string, unknown>>(
  text: string,
  params: readonly unknown[] = [],
): Promise<T[]> {
  const result = await pool.query(text, [...params])
  return result.rows.map((row) => camelize(row) as T)
}

export async function queryOne<T = Record<string, unknown>>(
  text: string,
  params: readonly unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params)
  return rows[0] ?? null
}

export async function queryWithClient<T = Record<string, unknown>>(
  client: Queryable,
  text: string,
  params: readonly unknown[] = [],
): Promise<T[]> {
  const result = await client.query(text, [...params])
  return (result.rows as QueryResultRow[]).map((row) => camelize(row) as T)
}

export async function queryOneWithClient<T = Record<string, unknown>>(
  client: Queryable,
  text: string,
  params: readonly unknown[] = [],
): Promise<T | null> {
  const rows = await queryWithClient<T>(client, text, params)
  return rows[0] ?? null
}

export async function withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await callback(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
