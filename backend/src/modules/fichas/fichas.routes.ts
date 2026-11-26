import { Router } from 'express';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import {
  parseOptionalUuidParam,
  validateBody,
} from '../../middlewares/validate.js';
import { saveBorradorSchema, saveFichaSchema } from './fichas.schemas.js';
import * as fichasService from './fichas.service.js';

export const fichasRouter = Router({ mergeParams: true });

function parseOptionalPerfilId(raw: unknown): string | undefined {
  return parseOptionalUuidParam(raw, 'Identificador de perfil');
}

fichasRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const ficha = await fichasService.getFicha(req.auth!.usuarioId, perfilId);
    res.status(200).json(ficha);
  } catch (err) {
    next(err);
  }
});

fichasRouter.put(
  '/',
  requireAuth,
  validateBody(saveFichaSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalPerfilId(req.params.perfilId);
      const ficha = await fichasService.saveFicha(
        req.auth!.usuarioId,
        req.body,
        perfilId
      );
      res.status(200).json(ficha);
    } catch (err) {
      next(err);
    }
  }
);

fichasRouter.get('/borrador', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const result = await fichasService.getBorrador(req.auth!.usuarioId, perfilId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

fichasRouter.put(
  '/borrador',
  requireAuth,
  validateBody(saveBorradorSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalPerfilId(req.params.perfilId);
      const result = await fichasService.saveBorrador(
        req.auth!.usuarioId,
        req.body.paso,
        req.body.datos,
        perfilId
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

fichasRouter.post('/confirmar', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const hasBody =
      req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0;
    const parsedBody = hasBody ? saveFichaSchema.parse(req.body) : undefined;
    const ficha = await fichasService.confirmarFicha(
      req.auth!.usuarioId,
      perfilId,
      parsedBody
    );
    res.status(200).json(ficha);
  } catch (err) {
    next(err);
  }
});

fichasRouter.get('/exportar', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const data = await fichasService.exportarFichaJson(
      req.auth!.usuarioId,
      perfilId
    );
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
});

fichasRouter.get('/exportar-pdf', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const pdfBuffer = await fichasService.exportarFichaPdf(
      req.auth!.usuarioId,
      perfilId
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="VidaQR-ficha-medica.pdf"'
    );
    res.status(200).send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});
