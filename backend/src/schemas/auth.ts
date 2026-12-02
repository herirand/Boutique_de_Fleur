// NOUVEAU : validation des routes d'authentification admin.
import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(200),
})

export const refreshSchema = z.object({
  refreshToken: z.string().min(20),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(12).max(200),
})
