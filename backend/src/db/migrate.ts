// NOUVEAU : exécution idempotente des migrations SQL.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { MIGRATIONS_DIR } from '../config/path.js'
import { pool } from './pool.js'

async function main() {
  const client = await pool.connect()
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `)

    const files = (await readdir(MIGRATIONS_DIR))
      .filter((file) => file.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b))

    const appliedResult = await client.query<{ filename: string }>(
      'SELECT filename FROM schema_migrations',
    )
    const applied = new Set(appliedResult.rows.map((row) => row.filename))

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`Déjà appliquée : ${file}`)
        continue
      }

      const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8')
      console.log(`Application : ${file}`)
      await client.query('BEGIN')
      try {
        await client.query(sql)
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file])
        await client.query('COMMIT')
        console.log(`OK : ${file}`)
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      }
    }
  } finally {
    client.release()
  }
}

main()
  .then(async () => {
    await pool.end()
    console.log('Migrations terminées.')
  })
  .catch(async (error) => {
    console.error('Échec des migrations :', error)
    await pool.end().catch(() => undefined)
    process.exit(1)
  })
