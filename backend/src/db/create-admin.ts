// NOUVEAU : création ou réinitialisation idempotente d'un administrateur.
import { env } from '../config/env.js'
import { hashPassword } from '../lib/auth.js'
import { pool } from './pool.js'

async function main() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_EMAIL et ADMIN_PASSWORD sont obligatoires pour créer un administrateur')
  }

  const passwordHash = await hashPassword(env.ADMIN_PASSWORD)
  const result = await pool.query<{ id: string; email: string; display_name: string }>(
    `INSERT INTO admin_users (email, password_hash, display_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (email)
     DO UPDATE SET password_hash = EXCLUDED.password_hash,
                   display_name = EXCLUDED.display_name,
                   is_active = true
     RETURNING id, email, display_name`,
    [env.ADMIN_EMAIL, passwordHash, env.ADMIN_NAME],
  )

  const admin = result.rows[0]
  console.log(`Administrateur prêt : ${admin.email} (${admin.display_name}, id=${admin.id})`)
}

main()
  .then(async () => {
    await pool.end()
  })
  .catch(async (error) => {
    console.error('Échec de la création admin :', error)
    await pool.end().catch(() => undefined)
    process.exit(1)
  })
