import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import {
  parseOptionalUuidParam,
  validateBody,
} from '../../middlewares/validate.js';
import * as privacidadService from './privacidad.service.js';

export const privacidadRouter = Router({ mergeParams: true });

const campoSchema = z
  .object({
    visible: z.boolean(),
    soloConCodigo: z.boolean().optional(),
  })
  .optional();

const updatePrivacidadSchema = z.object({
  tipoSangre: campoSchema,
  alergias: campoSchema,
  medicamentos: campoSchema,
  condiciones: campoSchema,
  contactoEmergencia: campoSchema,
  seguroMedico: campoSchema,
  dispositivosMedicos: campoSchema,
  donanteOrganos: campoSchema,
  instruccionesRescatista: campoSchema,
  cedula: campoSchema,
  foto: campoSchema,
  edad: campoSchema,
  fechaNacimiento: campoSchema,
});

function parseOptionalPerfilId(raw: unknown): string | undefined {
  return parseOptionalUuidParam(raw, 'Identificador de perfil');
}

privacidadRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const config = await privacidadService.getPrivacidad(req.auth!.usuarioId, perfilId);
    res.status(200).json(config);
  } catch (err) {
    next(err);
  }
});

privacidadRouter.put(
  '/',
  requireAuth,
  validateBody(updatePrivacidadSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalPerfilId(req.params.perfilId);
      const config = await privacidadService.updatePrivacidad(
        req.auth!.usuarioId,
        req.body,
        perfilId
      );
      res.status(200).json(config);
    } catch (err) {
      next(err);
    }
  }
);
