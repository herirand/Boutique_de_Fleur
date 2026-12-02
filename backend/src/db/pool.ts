// NOUVEAU : pool PostgreSQL unique partagé par l'application.
import pg from 'pg'
import { env } from '../config/env.js'

const { Pool, types } = pg

types.setTypeParser(types.builtins.INT8, (value) => Number(value))

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
})

pool.on('error', (error) => {
  console.error('Erreur PostgreSQL inattendue sur un client inactif', error)
})
