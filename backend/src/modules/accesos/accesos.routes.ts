import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { parseUuidParam, validateBody } from '../../middlewares/validate.js';
import * as accesosService from './accesos.service.js';

export const accesosRouter = Router();

const marcarSospechosoSchema = z.object({
  sospechoso: z.boolean(),
});

accesosRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20) || 20));
    const sospechoso =
      req.query.sospechoso === 'true'
        ? true
        : req.query.sospechoso === 'false'
          ? false
          : undefined;

    const result = await accesosService.listarAccesos({
      usuarioId: req.auth!.usuarioId,
      perfilId:
        typeof req.query.perfilId === 'string' ? req.query.perfilId : undefined,
      qrId: typeof req.query.qrId === 'string' ? req.query.qrId : undefined,
      tipo: typeof req.query.tipo === 'string' ? req.query.tipo : undefined,
      sospechoso,
      desde: typeof req.query.desde === 'string' ? req.query.desde : undefined,
      hasta: typeof req.query.hasta === 'string' ? req.query.hasta : undefined,
      page,
      limit,
    });

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

accesosRouter.get('/exportar-csv', requireAuth, async (req, res, next) => {
  try {
    const csv = await accesosService.exportarAccesosCsv(req.auth!.usuarioId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="VidaQR-historial-accesos.csv"'
    );
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
});

accesosRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = parseUuidParam(req.params.id, 'Identificador de acceso');
    const item = await accesosService.obtenerAccesoDetalle(
      req.auth!.usuarioId,
      id
    );
    res.status(200).json({ acceso: item });
  } catch (err) {
    next(err);
  }
});

accesosRouter.patch(
  '/:id',
  requireAuth,
  validateBody(marcarSospechosoSchema),
  async (req, res, next) => {
    try {
      const id = parseUuidParam(req.params.id, 'Identificador de acceso');
      const item = await accesosService.marcarAccesoSospechoso(
        req.auth!.usuarioId,
        id,
        req.body.sospechoso
      );
      res.status(200).json({ acceso: item });
    } catch (err) {
      next(err);
    }
  }
);
