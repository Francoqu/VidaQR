import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import {
  parseOptionalUuidParam,
  parseUuidParam,
  validateBody,
} from '../../middlewares/validate.js';
import * as qrService from './qr.service.js';

export const qrRouter = Router({ mergeParams: true });

const tipoQrEnum = z.enum([
  'auto',
  'moto',
  'casco',
  'billetera',
  'celular',
  'otro',
]);

const crearQrSchema = z
  .object({
    tipo: tipoQrEnum,
    etiqueta: z
      .string()
      .trim()
      .min(1, 'Ingresa una etiqueta para identificar este QR.')
      .max(60, 'La etiqueta es demasiado larga.')
      .optional(),
    placa: z
      .string()
      .trim()
      .min(5, 'La placa es demasiado corta.')
      .max(12, 'La placa es demasiado larga.')
      .optional(),
    mostrarSangreEnAdhesivo: z.boolean().optional().default(false),
    mostrarAlergiaEnAdhesivo: z.boolean().optional().default(false),
  })
  .transform((data, ctx) => {
    const etiquetaFinal = data.etiqueta || (data.placa ? `Vehículo ${data.placa.toUpperCase()}` : '');
    if (!etiquetaFinal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['etiqueta'],
        message: 'Ingresa una etiqueta o placa para identificar este QR.',
      });
      return z.NEVER;
    }
    return {
      tipo: data.tipo,
      etiqueta: etiquetaFinal,
      mostrarSangreEnAdhesivo: data.mostrarSangreEnAdhesivo,
      mostrarAlergiaEnAdhesivo: data.mostrarAlergiaEnAdhesivo,
    };
  });

const actualizarQrSchema = z.object({
  tipo: tipoQrEnum.optional(),
  etiqueta: z.string().trim().min(1).max(60).optional(),
  mostrarSangreEnAdhesivo: z.boolean().optional(),
  mostrarAlergiaEnAdhesivo: z.boolean().optional(),
});

qrRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalUuidParam(req.params.perfilId);
    const qrs = await qrService.listarQrs(req.auth!.usuarioId, perfilId);
    res.status(200).json({ qrs });
  } catch (err) {
    next(err);
  }
});

qrRouter.post(
  '/',
  requireAuth,
  validateBody(crearQrSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalUuidParam(req.params.perfilId);
      const qr = await qrService.crearQr(
        req.auth!.usuarioId,
        req.body,
        perfilId
      );
      res.status(201).json({ qr });
    } catch (err) {
      next(err);
    }
  }
);

qrRouter.patch(
  '/:id',
  requireAuth,
  validateBody(actualizarQrSchema),
  async (req, res, next) => {
    try {
      const id = parseUuidParam(req.params.id, 'Identificador de QR');
      const qr = await qrService.actualizarQr(req.auth!.usuarioId, id, req.body);
      res.status(200).json({ qr });
    } catch (err) {
      next(err);
    }
  }
);

qrRouter.post('/:id/desactivar', requireAuth, async (req, res, next) => {
  try {
    const id = parseUuidParam(req.params.id, 'Identificador de QR');
    const qr = await qrService.desactivarQr(req.auth!.usuarioId, id);
    res.status(200).json({ qr });
  } catch (err) {
    next(err);
  }
});

qrRouter.post('/:id/regenerar', requireAuth, async (req, res, next) => {
  try {
    const id = parseUuidParam(req.params.id, 'Identificador de QR');
    const result = await qrService.regenerarQr(req.auth!.usuarioId, id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

qrRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = parseUuidParam(req.params.id, 'Identificador de QR');
    await qrService.eliminarQr(req.auth!.usuarioId, id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
