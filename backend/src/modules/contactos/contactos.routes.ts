import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import {
  getParamString,
  parseOptionalUuidParam,
  parseUuidParam,
  validateBody,
} from '../../middlewares/validate.js';
import * as contactosService from './contactos.service.js';

export const contactosRouter = Router({ mergeParams: true });
export const contactosPublicRouter = Router();

const crearContactoSchema = z.object({
  nombre: z.string().trim().min(2).max(120),
  parentesco: z.string().trim().min(2).max(60).default('Familiar'),
  telefono: z.string().trim().min(7).max(30),
  canalTipo: z.enum(['telegram', 'correo']).default('telegram'),
  telegramOCorreo: z.string().trim().max(120).optional(),
});

const actualizarContactoSchema = crearContactoSchema.partial();

const reordenarSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1).max(3),
});

const confirmarAccionSchema = z.object({
  accion: z.enum(['aceptar', 'rechazar']),
});

function parseOptionalPerfilId(raw: unknown): string | undefined {
  return parseOptionalUuidParam(raw, 'Identificador de perfil');
}

function parseUuid(raw: unknown): string {
  return parseUuidParam(raw, 'Identificador de contacto');
}

contactosRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const contactos = await contactosService.listarContactos(
      req.auth!.usuarioId,
      perfilId
    );
    res.status(200).json({ contactos });
  } catch (err) {
    next(err);
  }
});

contactosRouter.post(
  '/',
  requireAuth,
  validateBody(crearContactoSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalPerfilId(req.params.perfilId);
      const result = await contactosService.crearContacto(
        req.auth!.usuarioId,
        req.body,
        perfilId
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

contactosRouter.put(
  '/orden',
  requireAuth,
  validateBody(reordenarSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalPerfilId(req.params.perfilId);
      const contactos = await contactosService.reordenarContactos(
        req.auth!.usuarioId,
        req.body.orderedIds,
        perfilId
      );
      res.status(200).json({ contactos });
    } catch (err) {
      next(err);
    }
  }
);

contactosRouter.patch(
  '/:contactoId',
  requireAuth,
  validateBody(actualizarContactoSchema),
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalPerfilId(req.params.perfilId);
      const contactoId = parseUuid(req.params.contactoId!);
      const contacto = await contactosService.actualizarContacto(
        req.auth!.usuarioId,
        contactoId,
        req.body,
        perfilId
      );
      res.status(200).json({ contacto });
    } catch (err) {
      next(err);
    }
  }
);

contactosRouter.delete('/:contactoId', requireAuth, async (req, res, next) => {
  try {
    const perfilId = parseOptionalPerfilId(req.params.perfilId);
    const contactoId = parseUuid(req.params.contactoId!);
    await contactosService.eliminarContacto(
      req.auth!.usuarioId,
      contactoId,
      perfilId
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

contactosRouter.post(
  '/:contactoId/telegram-codigo',
  requireAuth,
  async (req, res, next) => {
    try {
      const perfilId = parseOptionalPerfilId(req.params.perfilId);
      const contactoId = parseUuid(req.params.contactoId!);
      const result = await contactosService.generarCodigoVinculacionTelegram(
        req.auth!.usuarioId,
        contactoId,
        perfilId
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

// Rutas públicas de confirmación de contacto (/api/v1/contacto/confirmar/:token)
contactosPublicRouter.get('/confirmar/:token', async (req, res, next) => {
  try {
    const info = await contactosService.obtenerInfoConfirmacionContacto(
      getParamString(req.params.token) ?? ''
    );
    res.status(200).json(info);
  } catch (err) {
    next(err);
  }
});

contactosPublicRouter.post(
  '/confirmar/:token',
  validateBody(confirmarAccionSchema),
  async (req, res, next) => {
    try {
      const result = await contactosService.responderConfirmacionContacto(
        getParamString(req.params.token) ?? '',
        req.body.accion
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);
