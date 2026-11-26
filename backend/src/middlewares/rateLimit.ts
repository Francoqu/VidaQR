import type { NextFunction, Request, Response } from 'express';
import { query } from '../db/pool.js';
import { hashIp } from '../utils/crypto.js';

interface Bucket {
  count: number;
  resetAt: number;
}

const ipBuckets = new Map<string, Bucket>();
const tokenBuckets = new Map<string, Bucket>();
const loginBuckets = new Map<string, Bucket>();
const iaBuckets = new Map<string, Bucket>();
const ipDistinctTokens = new Map<string, { tokens: Set<string>; resetAt: number }>();

export function resetRateLimiters(): void {
  ipBuckets.clear();
  tokenBuckets.clear();
  loginBuckets.clear();
  iaBuckets.clear();
  ipDistinctTokens.clear();
}

function checkBucket(
  store: Map<string, Bucket>,
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function sendRateLimit(res: Response, retryAfterSec: number, message: string): void {
  res.setHeader('Retry-After', String(retryAfterSec));
  res.status(429).json({
    code: 'RATE_LIMIT_EXCEEDED',
    message,
  });
}

/**
 * RF-20: Público 30 req/min por IP y 10 req/min por token.
 * También detecta enumeración de múltiples tokens distintos desde una misma IP.
 */
export async function publicRateLimit(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ip = req.ip ?? 'unknown';
    const ipKey = hashIp(ip);
    const token = typeof req.params.token === 'string' ? req.params.token : '';

    // Verificar bloqueo escalonado persistente en tabla bloqueos
    const blockRes = await query<{ bloqueado_hasta: string | null }>(
      `SELECT bloqueado_hasta FROM bloqueos WHERE clave = $1`,
      [`ip:${ipKey}`]
    );
    const blockedUntil = blockRes.rows[0]?.bloqueado_hasta;
    if (blockedUntil && new Date(blockedUntil) > new Date()) {
      const retrySec = Math.max(
        1,
        Math.ceil((new Date(blockedUntil).getTime() - Date.now()) / 1000)
      );
      sendRateLimit(
        res,
        retrySec,
        'Acceso temporalmente bloqueado por actividad inusual.'
      );
      return;
    }

    // Detección de enumeración: muchos tokens distintos desde una IP (> 12 en 5 min)
    if (token) {
      const now = Date.now();
      let tracker = ipDistinctTokens.get(ipKey);
      if (!tracker || tracker.resetAt <= now) {
        tracker = { tokens: new Set<string>(), resetAt: now + 5 * 60 * 1000 };
        ipDistinctTokens.set(ipKey, tracker);
      }
      tracker.tokens.add(token);
      if (tracker.tokens.size > 12) {
        await query(
          `INSERT INTO bloqueos (clave, intentos, bloqueado_hasta, actualizado_en)
           VALUES ($1, 1, now() + interval '15 minutes', now())
           ON CONFLICT (clave) DO UPDATE
           SET intentos = bloqueos.intentos + 1,
               bloqueado_hasta = now() + (LEAST(60, 15 * (bloqueos.intentos + 1)) || ' minutes')::interval,
               actualizado_en = now()`,
          [`ip:${ipKey}`]
        );
        sendRateLimit(
          res,
          900,
          'Demasiadas consultas a códigos distintos. Bloqueo temporal activado.'
        );
        return;
      }
    }

    const ipCheck = checkBucket(ipBuckets, ipKey, 30, 60 * 1000);
    if (!ipCheck.allowed) {
      sendRateLimit(
        res,
        ipCheck.retryAfterSec,
        'Demasiadas solicitudes desde esta red. Intenta en un momento.'
      );
      return;
    }

    if (token) {
      const tokenCheck = checkBucket(tokenBuckets, token, 10, 60 * 1000);
      if (!tokenCheck.allowed) {
        sendRateLimit(
          res,
          tokenCheck.retryAfterSec,
          'Este código recibió demasiadas consultas en el último minuto.'
        );
        return;
      }
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * RF-20: Login 5 req/min por IP + correo.
 */
export function loginRateLimit(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const ipKey = hashIp(req.ip ?? 'unknown');
  const correo =
    typeof req.body?.correo === 'string'
      ? req.body.correo.trim().toLowerCase()
      : 'anon';
  const check = checkBucket(loginBuckets, `${ipKey}:${correo}`, 5, 60 * 1000);
  if (!check.allowed) {
    sendRateLimit(
      res,
      check.retryAfterSec,
      'Demasiados intentos de ingreso. Espera un minuto antes de volver a intentar.'
    );
    return;
  }
  next();
}

/**
 * Límite de 60 llamadas por hora por usuario para endpoints de IA.
 */
export function iaRateLimit(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const key = req.auth?.usuarioId ?? hashIp(req.ip ?? 'unknown');
  const check = checkBucket(iaBuckets, key, 60, 60 * 60 * 1000);
  if (!check.allowed) {
    sendRateLimit(
      res,
      check.retryAfterSec,
      'Alcanzaste el límite de 60 consultas por hora al asistente. Puedes continuar usando el formulario clásico.'
    );
    return;
  }
  next();
}
