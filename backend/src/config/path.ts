// MODIFIÉ : chemins stables en ESM, indépendants du dossier de lancement.
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = dirname(fileURLToPath(import.meta.url))

export const BACKEND_ROOT = resolve(currentDir, '../..')
export const PROJECT_ROOT = resolve(BACKEND_ROOT, '..')
export const MIGRATIONS_DIR = join(PROJECT_ROOT, 'db', 'migrations')
export const FRONTEND_CONFIG_PATH = join(PROJECT_ROOT, 'frontend', 'src', 'config', 'config.json')
export const FRONTEND_IMPORTS_DIR = join(PROJECT_ROOT, 'frontend', 'src', 'imports')

export const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? resolve(process.env.UPLOAD_DIR)
  : join(BACKEND_ROOT, 'uploads')
