import { Router } from 'express';
import { z } from 'zod';
import { processOutboxBatch } from '../../jobs/outboxWorker.js';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { parseUuidParam, validateBody } from '../../middlewares/validate.js';
import * as notifService from './notificaciones.service.js';

export const notificacionesRouter = Router();
export const ajustesRouter = Router();

const updateAjustesSchema = z.object({
  notificarEscaneo: z.boolean().optional(),
  recordatorioRevisionMeses: z
    .union([z.literal(3), z.literal(6), z.literal(12)])
    .optional(),
  idioma: z.enum(['es-EC', 'en']).optional(),
  modoAntispam: z.enum(['agrupar', 'silenciar', 'limitar']).optional(),
});

notificacionesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const data = await notifService.listarNotificaciones(req.auth!.usuarioId);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
});

notificacionesRouter.post('/leer-todas', requireAuth, async (req, res, next) => {
  try {
    await notifService.marcarTodasLeidas(req.auth!.usuarioId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

notificacionesRouter.post('/probar', requireAuth, async (req, res, next) => {
  try {
    const id = await notifService.encolarAvisoPrueba(req.auth!.usuarioId);
    const stats = await processOutboxBatch();
    res.status(200).json({
      enviado: true,
      notificacionId: id,
      stats,
    });
  } catch (err) {
    next(err);
  }
});

notificacionesRouter.patch('/:id/leer', requireAuth, async (req, res, next) => {
  try {
    const id = parseUuidParam(req.params.id, 'Identificador de notificación');
    await notifService.marcarNotificacionLeida(req.auth!.usuarioId, id);
    res.status(200).json({ leida: true });
  } catch (err) {
    next(err);
  }
});

ajustesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const ajustes = await notifService.getAjustes(req.auth!.usuarioId);
    res.status(200).json(ajustes);
  } catch (err) {
    next(err);
  }
});

ajustesRouter.patch(
  '/',
  requireAuth,
  validateBody(updateAjustesSchema),
  async (req, res, next) => {
    try {
      const ajustes = await notifService.updateAjustes(
        req.auth!.usuarioId,
        req.body
      );
      res.status(200).json(ajustes);
    } catch (err) {
      next(err);
    }
  }
);
