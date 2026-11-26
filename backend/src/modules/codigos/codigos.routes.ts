import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import {
  parseOptionalUuidParam,
  parseUuidParam,
  validateBody,
} from '../../middlewares/validate.js';
import * as codigosService from './codigos.service.js';

export const codigosRouter = Router({ mergeParams: true });

const crearCodigoSchema = z.object({
  contactoId: z.string().uuid('Identificador de contacto inválido.'),
  caducidad: z.enum(['7d', '30d', 'sin_caducidad']).default('30d'),
});

function parseOptionalPerfilId(raw: unknown): string | undefined {
  return parseOptionalUuidParam(raw, 'Identificador de perfil');
}

codigosRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const codigos = await codigosService.listarCodigosAcceso(
      req.auth!.usuarioId,
      perfilId
    );
    res.status(200).json({ codigos });
  } catch (err) {
    next(err);
  }
});

codigosRouter.post(
  '/',
  requireAuth,
  validateBody(crearCodigoSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalPerfilId(req.params.perfilId);
      const result = await codigosService.crearCodigoAcceso({
        usuarioId: req.auth!.usuarioId,
        contactoId: req.body.contactoId,
        caducidad: req.body.caducidad,
        perfilId,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

codigosRouter.delete('/:codigoId', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const codigoId = parseUuidParam(req.params.codigoId, 'Identificador de código');
    await codigosService.revocarCodigoAcceso(
      req.auth!.usuarioId,
      codigoId,
      perfilId
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

codigosRouter.delete('/', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const result = await codigosService.revocarTodosCodigosAcceso(
      req.auth!.usuarioId,
      perfilId
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
