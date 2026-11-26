export interface ErrorDetail {
  field?: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ErrorDetail[]
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(
  message: string,
  code = 'VALIDATION_ERROR',
  details?: ErrorDetail[]
): AppError {
  return new AppError(400, code, message, details);
}

export function unauthorized(
  message = 'Tu sesión no es válida o ha expirado. Ingresa nuevamente.',
  code = 'UNAUTHORIZED'
): AppError {
  return new AppError(401, code, message);
}

export function forbidden(
  message = 'No tienes permiso para realizar esta acción.',
  code = 'FORBIDDEN'
): AppError {
  return new AppError(403, code, message);
}

export function notFound(
  message = 'Recurso no encontrado.',
  code = 'NOT_FOUND'
): AppError {
  return new AppError(404, code, message);
}

export function conflict(
  message: string,
  code = 'CONFLICT'
): AppError {
  return new AppError(409, code, message);
}

export function tooManyRequests(
  message = 'Demasiados intentos. Espera un momento antes de volver a intentar.',
  code = 'TOO_MANY_REQUESTS'
): AppError {
  return new AppError(429, code, message);
}
