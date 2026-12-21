// assemblage complet des plugins, routes publiques et routes admin.
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import Fastify, { type FastifyError } from 'fastify'
import cors from '@fastify/cors'
import fastifyJwt from '@fastify/jwt'
import fastifyMultipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import fastifySwagger from '@fastify/swagger'
import fastifySwaggerUi from '@fastify/swagger-ui'
import rateLimit from '@fastify/rate-limit'
import { ZodError } from 'zod'
import { env } from './config/env.js'
import { UPLOAD_DIR } from './config/path.js'
import { AppError } from './lib/app.error.js'
import { authRoutes } from './routes/auth.js'
import { orderRoutes } from './routes/orders.js'
import { publicRoutes } from './routes/public.js'
import { quoteRoutes } from './routes/quotes.js'
import { adminRoutes } from './routes/admin/index.js'

// Build React, relatif au dossier depuis lequel le back est lancé. À adapter.
const FRONT_DIR = resolve(process.cwd(), '../frontend/dist')

interface DatabaseError {
  code?: string
  constraint?: string
}

function postgresError(error: unknown): DatabaseError | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return error as DatabaseError
  }
  return null
}

export async function buildApp() {
  // trustProxy : derrière le tunnel, récupère la vraie IP du visiteur (rate-limit)
  const app = Fastify({ logger: true, trustProxy: ['127.0.0.1', '::1'] })

  // Doit être défini AVANT les routes pour qu'elles en héritent
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        statusCode: error.statusCode,
        error: error.code ?? 'APP_ERROR',
        message: error.message,
      })
    }

    const isZodError = error instanceof ZodError || (error instanceof Error && error.name === 'ZodError' && 'issues' in error)
    if (isZodError) {
      const zodError = error as ZodError
      return reply.status(400).send({
        statusCode: 400,
        error: 'VALIDATION_ERROR',
        message: zodError.issues.map((issue) => issue.message).join(', '),
        issues: zodError.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      })
    }

    if (error.validation) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'VALIDATION_ERROR',
        message: error.message,
      })
    }

    const dbError = postgresError(error)
    if (dbError?.code === '23505') {
      return reply.status(409).send({
        statusCode: 409,
        error: 'DUPLICATE_VALUE',
        message: 'Cette valeur existe déjà',
        constraint: dbError.constraint,
      })
    }
    if (dbError?.code === '23503') {
      return reply.status(409).send({
        statusCode: 409,
        error: 'RELATED_RESOURCE',
        message: 'Cette ressource est liée à une autre donnée',
        constraint: dbError.constraint,
      })
    }
    if (dbError?.code === '23514') {
      return reply.status(400).send({
        statusCode: 400,
        error: 'CHECK_CONSTRAINT',
        message: 'Valeur refusée par une contrainte métier',
        constraint: dbError.constraint,
      })
    }

    request.log.error(error)
    return reply.status(error.statusCode ?? 500).send({
      statusCode: error.statusCode ?? 500,
      error: error.code ?? 'INTERNAL_ERROR',
      message: env.NODE_ENV === 'production' ? 'Erreur interne du serveur' : error.message,
    })
  })

  await mkdir(join(UPLOAD_DIR, 'media'), { recursive: true })
  await mkdir(join(UPLOAD_DIR, 'quotes'), { recursive: true })

  await app.register(cors, {
    origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((value) => value.trim()),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })

  await app.register(fastifyMultipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  })

  // rate-limit désactivé globalement, activé par route.
  await app.register(rateLimit, { global: false })

  await app.register(fastifyStatic, {
    root: UPLOAD_DIR,
    prefix: '/uploads/',
    decorateReply: false,
  })

  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: env.JWT_ACCESS_TTL },
  })

  // Documentation de l'API : masquée en production
  if (env.NODE_ENV !== 'production') {
    await app.register(fastifySwagger, {
      openapi: {
        info: {
          title: 'i.fleur API',
          description: 'API de la boutique i.fleur : catalogue, contenu, commandes et administration.',
          version: '1.0.0',
        },
        tags: [
          { name: 'public', description: 'Lecture publique du storefront' },
          { name: 'orders', description: 'Création des commandes invitées' },
          { name: 'quotes', description: 'Demandes de devis et de contact' },
          { name: 'auth', description: 'Authentification admin' },
          { name: 'admin', description: 'Gestion admin' },
        ],
        components: {
          securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
          },
        },
      },
    })

    await app.register(fastifySwaggerUi, { routePrefix: '/docs' })
  }

  app.decorateRequest('admin')

  await app.register(authRoutes, { prefix: '/api/auth' })
  await app.register(publicRoutes, { prefix: '/api' })
  await app.register(orderRoutes, { prefix: '/api/orders' })
  await app.register(quoteRoutes, { prefix: '/api/quotes' })
  await app.register(adminRoutes, { prefix: '/api/admin' })

  // Front React (seulement si le build existe)
  if (existsSync(FRONT_DIR)) {
    await app.register(fastifyStatic, { root: FRONT_DIR })

    app.setNotFoundHandler((request, reply) => {
      const isBackend = request.url.startsWith('/api') || request.url.startsWith('/uploads')
      if (request.method !== 'GET' || isBackend) {
        return reply.status(404).send({ statusCode: 404, error: 'NOT_FOUND', message: 'Ressource introuvable' })
      }
      // React Router : toute autre URL renvoie index.html
      return reply.sendFile('index.html')
    })
  } else {
    app.log.warn(`Build React introuvable : ${FRONT_DIR}`)
  }

  return app
}
