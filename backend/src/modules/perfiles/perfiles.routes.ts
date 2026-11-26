import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { parseUuidParam, validateBody } from '../../middlewares/validate.js';
import * as perfilesService from './perfiles.service.js';
import { getFicha } from '../fichas/fichas.service.js';
import { listarQrs } from '../qr/qr.service.js';
import { calcularCompletitud } from '../../utils/completitud.js';
import { listarContactos } from '../contactos/contactos.service.js';

export const perfilesRouter = Router();

const crearPerfilSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(120, 'El nombre es demasiado largo.'),
  parentescoTitular: z
    .string()
    .trim()
    .min(2, 'Indica el parentesco.')
    .max(60, 'El parentesco es demasiado largo.')
    .default('Familiar'),
});

const actualizarPerfilSchema = z.object({
  nombre: z.string().trim().min(2).max(120).optional(),
  parentescoTitular: z.string().trim().min(2).max(60).optional(),
});

function parseUuid(raw: unknown): string {
  return parseUuidParam(raw, 'Identificador de perfil');
}

perfilesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const result = await perfilesService.listarPerfiles(req.auth!.usuarioId);
    const perfiles = await Promise.all(result.perfiles.map(async (perfil) => {
      const [ficha, qrs, contactos] = await Promise.all([
        getFicha(req.auth!.usuarioId, perfil.id),
        listarQrs(req.auth!.usuarioId, perfil.id),
        listarContactos(req.auth!.usuarioId, perfil.id),
      ]);
      const completitud = calcularCompletitud(ficha);
      return {
        ...perfil,
        porcentajeCompletado: completitud.porcentajeCompletado,
        faltantes: completitud.faltantes,
        estadoQr: qrs.some((qr) => qr.activo) ? 'activo' : qrs.length > 0 ? 'inactivo' : 'sin_qr',
        ultimaActualizacion: ficha.actualizadaEn,
        cambiosSinPublicar: Boolean(ficha.tieneCambiosSinPublicar),
        tieneContactoVinculado: contactos.some((contacto) =>
          contacto.canalEstado === 'vinculado' || contacto.consentimientoEstado === 'aceptado'
        ),
      };
    }));
    res.status(200).json({ ...result, perfiles });
  } catch (err) {
    next(err);
  }
});

perfilesRouter.post(
  '/',
  requireAuth,
  validateBody(crearPerfilSchema),
  async (req, res, next) => {
    try {
      const perfil = await perfilesService.crearPerfil({
        usuarioId: req.auth!.usuarioId,
        ...req.body,
      });
      res.status(201).json({ perfil });
    } catch (err) {
      next(err);
    }
  }
);

perfilesRouter.patch(
  '/:perfilId',
  requireAuth,
  validateBody(actualizarPerfilSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseUuid(req.params.perfilId!);
      const perfil = await perfilesService.actualizarPerfil({
        usuarioId: req.auth!.usuarioId,
        perfilId,
        ...req.body,
      });
      res.status(200).json({ perfil });
    } catch (err) {
      next(err);
    }
  }
);

perfilesRouter.delete('/:perfilId', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseUuid(req.params.perfilId!);
    await perfilesService.eliminarPerfil({
      usuarioId: req.auth!.usuarioId,
      perfilId,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

perfilesRouter.post('/:perfilId/activar', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseUuid(req.params.perfilId!);
    const result = await perfilesService.activarPerfil({
      usuarioId: req.auth!.usuarioId,
      perfilId,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
