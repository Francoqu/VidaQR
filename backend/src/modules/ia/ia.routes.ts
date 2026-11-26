import { Router } from 'express';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { iaRateLimit } from '../../middlewares/rateLimit.js';
import { validateBody } from '../../middlewares/validate.js';
import {
  estructurarRequestSchema,
  resumenRequestSchema,
} from './ia.schemas.js';
import * as iaService from './ia.service.js';

export const iaRouter = Router();

iaRouter.post(
  '/estructurar',
  requireAuth,
  iaRateLimit,
  validateBody(estructurarRequestSchema),
  async (req, res, next) => {
    try {
      const result = await iaService.estructurarTexto({
        texto: req.body.texto,
        paso: req.body.paso,
        modo: req.body.modo,
        contexto: req.body.contexto,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

iaRouter.post(
  '/resumen',
  requireAuth,
  iaRateLimit,
  validateBody(resumenRequestSchema),
  (req, res) => {
    const resumen = iaService.generarResumenPriorizado(req.body);
    res.status(200).json({ resumen });
  }
);
