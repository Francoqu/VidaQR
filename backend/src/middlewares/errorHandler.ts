import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Los datos enviados no son válidos. Revisa los campos.',
      details,
    });
    return;
  }

  // No registrar datos personales ni trazas sensibles en producción
  if (process.env.NODE_ENV !== 'production') {
    console.error('[Error interno]', err instanceof Error ? err.message : 'Unknown error');
  }

  res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'Ocurrió un error interno. Intenta nuevamente más tarde.',
  });
}
