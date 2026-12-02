// MODIFIÉ : erreurs métier réutilisables par toutes les routes.
export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Requête invalide', code = 'BAD_REQUEST') {
    super(400, message, code)
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Accès non autorisé', code = 'UNAUTHORIZED') {
    super(401, message, code)
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Accès interdit', code = 'FORBIDDEN') {
    super(403, message, code)
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Ressource') {
    super(404, `${resource} introuvable`, 'NOT_FOUND')
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflit de données', code = 'CONFLICT') {
    super(409, message, code)
  }
}
