import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { unauthorized } from '../utils/errors.js';

interface AccessJwtPayload {
  sub: string;
  sid: string;
  email: string;
  type: 'access';
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cookieToken = req.cookies?.vidaqr_access as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;

    const token = bearerToken || cookieToken;
    if (!token) {
      throw unauthorized();
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as AccessJwtPayload;
    if (decoded.type !== 'access' || !decoded.sub || !decoded.sid) {
      throw unauthorized();
    }

    const sesionRes = await query<{ revocada: boolean; expira_en: string }>(
      `SELECT revocada, expira_en FROM sesiones WHERE id = $1 AND usuario_id = $2`,
      [decoded.sid, decoded.sub]
    );
    const sesion = sesionRes.rows[0];
    if (!sesion || sesion.revocada || new Date(sesion.expira_en) <= new Date()) {
      throw unauthorized('Tu sesión ha sido cerrada o expiró.');
    }

    req.auth = {
      usuarioId: decoded.sub,
      sesionId: decoded.sid,
      correo: decoded.email,
    };
    next();
  } catch (err) {
    if (err instanceof Error && err.name === 'TokenExpiredError') {
      next(unauthorized('Tu sesión expiró. Refresca o ingresa nuevamente.', 'TOKEN_EXPIRED'));
      return;
    }
    if (err instanceof Error && err.name === 'JsonWebTokenError') {
      next(unauthorized());
      return;
    }
    next(err);
  }
}
