import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../db/pool.js';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { badRequest, notFound } from '../../utils/errors.js';

export const sesionesRouter = Router();

sesionesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const result = await query<{
      id: string;
      dispositivo: string;
      ultimo_uso_en: string;
      creado_en: string;
      expira_en: string;
    }>(
      `SELECT id, dispositivo, ultimo_uso_en, creado_en, expira_en
       FROM sesiones
       WHERE usuario_id = $1 AND revocada = FALSE AND expira_en > now()
       ORDER BY ultimo_uso_en DESC`,
      [req.auth!.usuarioId]
    );

    res.status(200).json({
      sesiones: result.rows.map((s) => ({
        id: s.id,
        dispositivo: s.dispositivo,
        ultimoUsoEn: s.ultimo_uso_en,
        creadoEn: s.creado_en,
        expiraEn: s.expira_en,
        esActual: s.id === req.auth!.sesionId,
      })),
    });
  } catch (err) {
    next(err);
  }
});

sesionesRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const parsedId = z.string().uuid('ID de sesión inválido.').safeParse(req.params.id);
    if (!parsedId.success) {
      throw badRequest('El identificador de sesión no es válido.');
    }

    const result = await query(
      `UPDATE sesiones
       SET revocada = TRUE, revocada_motivo = 'manual_revoke'
       WHERE id = $1 AND usuario_id = $2 AND revocada = FALSE`,
      [parsedId.data, req.auth!.usuarioId]
    );

    if (!result.rowCount || result.rowCount === 0) {
      throw notFound('Sesión no encontrada o ya revocada.');
    }

    res.status(200).json({ revocada: true });
  } catch (err) {
    next(err);
  }
});
