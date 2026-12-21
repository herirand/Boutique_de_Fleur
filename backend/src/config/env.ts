import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const isProduction = process.env.NODE_ENV === 'production'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z
    .string()
    .url()
    .refine(
      (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
      'DATABASE_URL doit commencer par postgresql:// ou postgres://',
    ),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  JWT_SECRET: isProduction
    ? z.string().min(32, 'JWT_SECRET obligatoire en production (32 caractères minimum)')
    : z.string().min(32).default('dev_secret_change_in_production_123456789'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGIN: z.string().default('http://localhost:8443'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  UPLOAD_DIR: z.string().optional(),
  ADMIN_EMAIL: z.string().trim().email().max(255).optional(),
  ADMIN_PASSWORD: z.string().min(12).max(200).optional(),
  ADMIN_NAME: z.string().trim().min(1).max(200).default('Administrateur'),
  QUOTE_WEBHOOK_URL: z.string().url().optional(),
  QUOTE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  QUOTE_RATE_LIMIT_WINDOW: z.string().default('15 minutes'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n')
  throw new Error(`Configuration invalide :\n${details}`)
}

export const env = parsed.data
