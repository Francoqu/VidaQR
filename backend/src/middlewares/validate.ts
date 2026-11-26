import type { NextFunction, Request, Response } from 'express';
import { z, type ZodTypeAny } from 'zod';
import { badRequest } from '../utils/errors.js';

export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = schema.parse(req.body);
    next();
  };
}

export function getParamString(raw: unknown): string | undefined {
  return typeof raw === 'string' ? raw : undefined;
}

export function parseUuidParam(raw: unknown, label = 'Identificador'): string {
  const val = getParamString(raw);
  const parsed = z.string().uuid().safeParse(val);
  if (!parsed.success) {
    throw badRequest(`${label} inválido.`);
  }
  return parsed.data;
}

export function parseOptionalUuidParam(
  raw: unknown,
  label = 'Identificador de perfil'
): string | undefined {
  const val = getParamString(raw);
  if (!val) return undefined;
  return parseUuidParam(val, label);
}
