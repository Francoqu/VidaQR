import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { validateBody } from '../../middlewares/validate.js';
import * as pilotoService from './piloto.service.js';

export const pilotoRouter = Router();

const tareaSchema = z.object({
  escenario: z.string().trim().min(1).max(80).default('ficha_publica'),
  nombreTarea: z.string().trim().min(2).max(120),
  tiempoMs: z.number().int().min(0).max(600000),
  exito: z.boolean().default(true),
  observaciones: z.string().trim().max(300).optional(),
  medioAcceso: z.enum(['qr', 'nfc', 'enlace']).default('qr'),
  familiaTelefono: z.string().trim().max(60).optional(),
  superficie: z.enum(['metal', 'vidrio', 'plástico', 'otro']).optional(),
  funda: z.enum(['sin funda', 'estándar', 'gruesa', 'metálica']).optional(),
  navegador: z.string().trim().max(100).optional(),
  nfcCompatible: z.boolean().optional(),
});

const susSchema = z.object({
  respuestas: z.array(z.number().int().min(1).max(5)).length(10),
});

pilotoRouter.post(
  '/tareas',
  requireAuth,
  validateBody(tareaSchema),
  async (req, res, next) => {
    try {
      const tarea = await pilotoService.registrarTareaPiloto({
        usuarioId: req.auth!.usuarioId,
        ...req.body,
      });
      res.status(201).json({ tarea });
    } catch (err) {
      next(err);
    }
  }
);

pilotoRouter.post(
  '/sus',
  requireAuth,
  validateBody(susSchema),
  async (req, res, next) => {
    try {
      const sus = await pilotoService.registrarEncuestaSus({
        usuarioId: req.auth!.usuarioId,
        respuestas: req.body.respuestas,
      });
      res.status(201).json(sus);
    } catch (err) {
      next(err);
    }
  }
);

pilotoRouter.get('/metricas', requireAuth, async (req, res, next) => {
  try {
    const metricas = await pilotoService.obtenerMetricasPiloto(
      req.auth!.usuarioId
    );
    res.status(200).json(metricas);
  } catch (err) {
    next(err);
  }
});

pilotoRouter.get('/chatbot-banco', requireAuth, async (req, res, next) => {
  try {
    const resultado = await pilotoService.ejecutarBancoChatbot(req.auth!.usuarioId);
    res.status(200).json(resultado);
  } catch (err) {
    next(err);
  }
});

pilotoRouter.get('/exportar-csv', requireAuth, async (req, res, next) => {
  try {
    const csv = await pilotoService.exportarPilotoCsv(req.auth!.usuarioId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="VidaQR-metricas-piloto.csv"'
    );
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
});
