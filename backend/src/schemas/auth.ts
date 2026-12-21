// validation des routes d'authentification admin.
import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(200),
})

export const refreshSchema = z.object({
  refreshToken: z.string().min(20),
})

export const changePasswordSchema = z
  .object({
    // NOUVEAU : nouvel e-mail du compte admin (optionnel).
    email: z.string().trim().email().max(255).optional(),
    currentPassword: z.string().min(1).max(200),
    // MODIFIÉ : mot de passe optionnel pour permettre un changement d'e-mail seul.
    newPassword: z.string().min(12).max(200).optional(),
  })
  .refine((value) => value.email !== undefined || value.newPassword !== undefined, {
    message: 'Renseigne un nouvel e-mail ou un nouveau mot de passe.',
  })
