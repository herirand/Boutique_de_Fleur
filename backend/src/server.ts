// MODIFIÉ : démarrage, arrêt propre et fermeture du pool PostgreSQL.
import { buildApp } from './app.js'
import { env } from './config/env.js'
import { pool } from './db/pool.js'

async function start() {
  const app = await buildApp()

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} reçu — arrêt en cours…`)
    try {
      await app.close()
      await pool.end()
    } finally {
      process.exit(0)
    }
  }

  process.once('SIGTERM', () => void shutdown('SIGTERM'))
  process.once('SIGINT', () => void shutdown('SIGINT'))

  await app.listen({ port: env.PORT, host: env.HOST })
}

start().catch((error) => {
  console.error('Échec du démarrage:', error)
  process.exit(1)
})
