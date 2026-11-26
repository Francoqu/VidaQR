import { query } from '../db/pool.js';
import { sendReviewReminderEmail } from '../utils/email.js';

export async function runDailyRemindersJob(): Promise<number> {
  const dueRes = await query<{
    usuario_id: string;
    correo: string;
    nombre: string;
    proxima_revision_meses: number;
  }>(
    `SELECT DISTINCT u.id AS usuario_id, u.correo, u.nombre, f.proxima_revision_meses
     FROM fichas f
     JOIN perfiles p ON p.id = f.perfil_id
     JOIN usuarios u ON u.id = p.usuario_id
     LEFT JOIN ajustes_usuario a ON a.usuario_id = u.id
     WHERE f.confirmada = TRUE
       AND COALESCE(f.confirmada_en, f.actualizada_en)
           + (f.proxima_revision_meses || ' months')::interval <= now()
       AND (a.ultimo_recordatorio_en IS NULL OR a.ultimo_recordatorio_en <= now() - interval '30 days')`
  );

  let sentCount = 0;
  for (const row of dueRes.rows) {
    await sendReviewReminderEmail({
      to: row.correo,
      nombre: row.nombre,
      meses: row.proxima_revision_meses,
    });

    await query(
      `INSERT INTO notificaciones_outbox (usuario_id, canal, estado, prioridad, titulo, mensaje)
       VALUES ($1, 'in_app', 'entregado', 1, $2, $3)`,
      [
        row.usuario_id,
        'Revisar ahora: actualización de ficha médica',
        `Han pasado ${row.proxima_revision_meses} meses desde tu última revisión. Verifica tus datos médicos y contactos.`,
      ]
    );

    await query(
      `INSERT INTO ajustes_usuario (usuario_id, ultimo_recordatorio_en)
       VALUES ($1, now())
       ON CONFLICT (usuario_id) DO UPDATE SET ultimo_recordatorio_en = now()`,
      [row.usuario_id]
    );
    sentCount += 1;
  }

  return sentCount;
}

export function startDailyRemindersJob(): NodeJS.Timeout {
  const timer = setInterval(() => {
    void runDailyRemindersJob().catch(() => {});
  }, 24 * 60 * 60 * 1000);
  timer.unref();
  return timer;
}
