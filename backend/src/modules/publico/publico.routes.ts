import { Router } from 'express';
import { z } from 'zod';
import { publicRateLimit } from '../../middlewares/rateLimit.js';
import { getParamString, validateBody } from '../../middlewares/validate.js';
import { badRequest } from '../../utils/errors.js';
import * as publicoService from './publico.service.js';

export const publicoRouter = Router();

const ubicacionSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

const codigoSchema = z.object({
  codigo: z.string().trim().min(1).max(20),
});

function getDevice(uaHeader: unknown): string {
  return typeof uaHeader === 'string' && uaHeader.trim()
    ? uaHeader.slice(0, 120)
    : 'Navegador web';
}

publicoRouter.get('/e/:token', publicRateLimit, async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const lang = req.query.lang === 'en' ? 'en' : 'es';
    const medioParam = typeof req.query.m === 'string' ? req.query.m : undefined;
    const medio = medioParam === undefined
      ? 'qr'
      : medioParam === 'n'
        ? 'nfc'
        : medioParam === 'l'
          ? 'enlace'
          : medioParam === 'q'
            ? 'qr'
            : null;
    if (!medio) {
      throw badRequest('El medio de acceso no es válido.', 'INVALID_ACCESS_MEDIUM');
    }

    const data = await publicoService.getPublicFichaByToken({
      token: getParamString(req.params.token) ?? '',
      lang,
      medio,
      dispositivo: getDevice(req.headers['user-agent']),
      ip: req.ip ?? 'unknown',
    });

    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
});

publicoRouter.post(
  '/e/:token/ubicacion',
  publicRateLimit,
  validateBody(ubicacionSchema),
  async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const result = await publicoService.registrarUbicacionAproximada({
        token: getParamString(req.params.token) ?? '',
        lat: req.body.lat,
        lon: req.body.lon,
        dispositivo: getDevice(req.headers['user-agent']),
        ip: req.ip ?? 'unknown',
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

publicoRouter.post(
  '/e/:token/codigo',
  publicRateLimit,
  validateBody(codigoSchema),
  async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const lang = req.query.lang === 'en' ? 'en' : 'es';
      const result = await publicoService.verificarCodigoAdicionalPublico({
        token: getParamString(req.params.token) ?? '',
        codigo: req.body.codigo,
        lang,
        dispositivo: getDevice(req.headers['user-agent']),
        ip: req.ip ?? 'unknown',
      });

      if (result.locked) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
        res.status(429).json({
          code: 'CODE_LOCKED',
          message:
            'Demasiados intentos fallidos. Bloqueo temporal de 15 minutos activo.',
        });
        return;
      }

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);
