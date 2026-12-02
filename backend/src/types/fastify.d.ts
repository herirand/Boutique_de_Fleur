// NOUVEAU : typage de l'admin authentifié sur les requêtes Fastify.
import type { AdminUser } from './domain.js'

declare module 'fastify' {
  interface FastifyRequest {
    admin: AdminUser
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      sub: string
      email: string
      name: string
    }
    user: {
      sub: string
      email: string
      name: string
    }
  }
}
