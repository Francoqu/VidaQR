import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../db/pool.js';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { validateBody } from '../../middlewares/validate.js';
import { notFound } from '../../utils/errors.js';
import { eliminarCuentaEnCascada } from '../fichas/fichas.service.js';
import {
  listarConsentimientos,
  obtenerEstadoCuenta,
  registrarConsentimientoGranular,
  revocarConsentimientoGranular,
  type TipoConsentimiento,
} from './usuarios.service.js';

export const usuariosRouter = Router();

const updateYoSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(3, 'El nombre debe tener al menos 3 caracteres.')
    .max(120, 'El nombre es demasiado largo.'),
});

usuariosRouter.get('/yo', requireAuth, async (req, res, next) => {
  try {
    const result = await query<{
      id: string;
      nombre: string;
      correo: string;
      verificado: boolean;
      two_factor_enabled: boolean;
      creado_en: string;
    }>(
      `SELECT id, nombre, correo, verificado, two_factor_enabled, creado_en
       FROM usuarios WHERE id = $1`,
      [req.auth!.usuarioId]
    );
    const user = result.rows[0];
    if (!user) throw notFound('Usuario no encontrado.');

    res.status(200).json({
      id: user.id,
      nombre: user.nombre,
      correo: user.correo,
      verificado: user.verificado,
      twoFactorEnabled: user.two_factor_enabled,
      creadoEn: user.creado_en,
    });
  } catch (err) {
    next(err);
  }
});

usuariosRouter.patch(
  '/yo',
  requireAuth,
  validateBody(updateYoSchema),
  async (req, res, next) => {
    try {
      const result = await query<{
        id: string;
        nombre: string;
        correo: string;
        verificado: boolean;
        two_factor_enabled: boolean;
      }>(
        `UPDATE usuarios
         SET nombre = $1, actualizado_en = now()
         WHERE id = $2
         RETURNING id, nombre, correo, verificado, two_factor_enabled`,
        [req.body.nombre, req.auth!.usuarioId]
      );
      const user = result.rows[0];
      if (!user) throw notFound('Usuario no encontrado.');

      res.status(200).json({
        id: user.id,
        nombre: user.nombre,
        correo: user.correo,
        verificado: user.verificado,
        twoFactorEnabled: user.two_factor_enabled,
      });
    } catch (err) {
      next(err);
    }
  }
);

const tipoConsentimientoEnum = z.enum([
  'aviso_general',
  'uso_ia',
  'consulta_cedula',
  'foto_cedula',
  'contacto_emergencia',
]);

usuariosRouter.get('/yo/estado', requireAuth, async (req, res, next) => {
  try {
    const estado = await obtenerEstadoCuenta(req.auth!.usuarioId);
    res.status(200).json(estado);
  } catch (err) {
    next(err);
  }
});

usuariosRouter.get('/yo/consentimientos', requireAuth, async (req, res, next) => {
  try {
    const consentimientos = await listarConsentimientos(req.auth!.usuarioId);
    res.status(200).json({ consentimientos });
  } catch (err) {
    next(err);
  }
});

usuariosRouter.put(
  '/yo/consentimientos/:tipo',
  requireAuth,
  async (req, res, next) => {
    try {
      const tipo = tipoConsentimientoEnum.parse(req.params.tipo) as TipoConsentimiento;
      const version =
        typeof req.body?.version === 'string' && req.body.version.trim()
          ? req.body.version.trim()
          : 'v1.0-EC-2026';
      const consentimientos = await registrarConsentimientoGranular({
        usuarioId: req.auth!.usuarioId,
        tipo,
        version,
        ip: req.ip ?? 'unknown',
      });
      res.status(200).json({ consentimientos });
    } catch (err) {
      next(err);
    }
  }
);

usuariosRouter.delete(
  '/yo/consentimientos/:tipo',
  requireAuth,
  async (req, res, next) => {
    try {
      const tipo = tipoConsentimientoEnum.parse(req.params.tipo) as TipoConsentimiento;
      const consentimientos = await revocarConsentimientoGranular(
        req.auth!.usuarioId,
        tipo
      );
      res.status(200).json({ consentimientos });
    } catch (err) {
      next(err);
    }
  }
);

const deleteCuentaSchema = z.object({
  password: z.string().min(1, 'Ingresa tu contraseña para confirmar el borrado.'),
});

usuariosRouter.delete(
  '/yo',
  requireAuth,
  validateBody(deleteCuentaSchema),
  async (req, res, next) => {
    try {
      await eliminarCuentaEnCascada(req.auth!.usuarioId, req.body.password);
      res.clearCookie('vidaqr_access', { path: '/' });
      res.clearCookie('vidaqr_refresh', { path: '/' });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);
