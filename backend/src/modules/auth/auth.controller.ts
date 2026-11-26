import type { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import * as authService from './auth.service.js';

function getCookieOptions(maxAgeMs: number): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  res.cookie('vidaqr_access', accessToken, getCookieOptions(15 * 60 * 1000));
  res.cookie('vidaqr_refresh', refreshToken, getCookieOptions(30 * 24 * 60 * 60 * 1000));
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('vidaqr_access', { path: '/' });
  res.clearCookie('vidaqr_refresh', { path: '/' });
}

function getDeviceName(req: Request): string {
  const ua = req.headers['user-agent'];
  return typeof ua === 'string' && ua.trim() ? ua.slice(0, 120) : 'Navegador web';
}

export async function registro(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.registrarUsuario({
      ...req.body,
      ip: req.ip ?? 'unknown',
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function verificarCorreo(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.verificarCorreo(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function reenviarCodigo(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.reenviarCodigoVerificacion(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function ingresar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.ingresarUsuario({
      ...req.body,
      dispositivo: getDeviceName(req),
      ip: req.ip ?? 'unknown',
    });

    if (result.requires2fa) {
      res.status(200).json(result);
      return;
    }

    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({
      requires2fa: false,
      usuario: result.usuario,
    });
  } catch (err) {
    next(err);
  }
}

export async function verificar2faLogin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.verificar2faLogin({
      ...req.body,
      dispositivo: getDeviceName(req),
      ip: req.ip ?? 'unknown',
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({ usuario: result.usuario });
  } catch (err) {
    next(err);
  }
}

export async function refrescar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const refreshToken = req.cookies?.vidaqr_refresh as string | undefined;
    const tokens = await authService.refrescarSesion({
      refreshToken,
      dispositivo: getDeviceName(req),
      ip: req.ip ?? 'unknown',
    });
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    res.status(200).json({ refreshed: true });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function salir(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (req.auth?.sesionId) {
      await authService.salirSesion(req.auth.sesionId);
    }
    clearAuthCookies(res);
    res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function salirDeTodo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.salirDeTodo(req.auth!.usuarioId);
    clearAuthCookies(res);
    res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function recuperar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.solicitarRecuperacion(req.body.correo);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function restablecer(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.restablecerContrasena(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function cambiarContrasena(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.cambiarContrasena({
      usuarioId: req.auth!.usuarioId,
      ...req.body,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function activar2fa(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.activar2faPorCorreo(req.auth!.usuarioId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function verificar2faSetup(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.verificarSetup2fa({
      usuarioId: req.auth!.usuarioId,
      codigo: req.body.codigo,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function desactivar2fa(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.desactivar2fa({
      usuarioId: req.auth!.usuarioId,
      password: req.body.password,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
