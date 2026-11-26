import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import {
  buildMapUrl,
  decryptDestinatario,
} from '../modules/notificaciones/notificaciones.service.js';
import { encryptField } from '../utils/crypto.js';
import { sendScanAlertEmail } from '../utils/email.js';

export interface OutboxProcessStats {
  processed: number;
  delivered: number;
  retried: number;
  failed: number;
}

const telegramTestOutbox: Array<{ chatId: string; text: string; sentAt: string }> = [];

export function getTelegramTestOutbox() {
  return [...telegramTestOutbox];
}

export function clearTelegramTestOutbox() {
  telegramTestOutbox.length = 0;
}

async function sendTelegramMessage(chatId: string, text: string): Promise<void> {
  if (env.NODE_ENV === 'test' || !env.TELEGRAM_BOT_TOKEN) {
    telegramTestOutbox.push({
      chatId,
      text,
      sentAt: new Date().toISOString(),
    });
    return;
  }

  const endpoint = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
    }),
  });
  if (!res.ok) {
    throw new Error(`Telegram API error: ${res.status}`);
  }
}

export async function processOutboxBatch(options?: {
  simulateFailureForChannel?: 'telegram' | 'email';
}): Promise<OutboxProcessStats> {
  const rowsRes = await query<{
    id: string;
    usuario_id: string;
    acceso_id: string | null;
    canal: 'email' | 'telegram' | 'in_app';
    prioridad: number;
    destinatario_cifrado: string | null;
    titulo: string;
    mensaje: string;
    intentos: number;
    max_intentos: number;
    es_respaldo_dueno: boolean;
  }>(
    `SELECT id, usuario_id, acceso_id, canal, prioridad, destinatario_cifrado,
            titulo, mensaje, intentos, max_intentos, es_respaldo_dueno
     FROM notificaciones_outbox
     WHERE estado = 'en_cola'
       AND canal IN ('email', 'telegram')
       AND proximo_intento_en <= now()
     ORDER BY prioridad ASC, creado_en ASC
     LIMIT 25`
  );

  const stats: OutboxProcessStats = {
    processed: 0,
    delivered: 0,
    retried: 0,
    failed: 0,
  };

  for (const row of rowsRes.rows) {
    stats.processed += 1;
    try {
      if (options?.simulateFailureForChannel === row.canal) {
        throw new Error(`Fallo simulado de envío por ${row.canal}`);
      }

      const destinatario = decryptDestinatario(row.destinatario_cifrado);
      if (!destinatario) {
        throw new Error('Destinatario no configurado');
      }

      if (row.canal === 'telegram') {
        await sendTelegramMessage(destinatario, `${row.titulo}\n\n${row.mensaje}`);
      } else {
        await sendScanAlertEmail({
          to: destinatario,
          subject: `${row.titulo} — VidaQR`,
          titulo: row.titulo,
          mensaje: row.mensaje,
          mapaUrl: buildMapUrl(row.mensaje),
        });
      }

      await query(
        `UPDATE notificaciones_outbox
         SET estado = 'entregado',
             procesado_en = now()
         WHERE id = $1`,
        [row.id]
      );
      stats.delivered += 1;
    } catch (err) {
      const nextIntentos = row.intentos + 1;
      const errMsg = err instanceof Error ? err.message : 'Error de envío';

      if (nextIntentos < row.max_intentos) {
        const backoffSeconds = Math.pow(2, nextIntentos) * 15;
        await query(
          `UPDATE notificaciones_outbox
           SET intentos = $1,
               ultimo_error = $2,
               proximo_intento_en = now() + ($3 || ' seconds')::interval
           WHERE id = $4`,
          [nextIntentos, errMsg.slice(0, 250), String(backoffSeconds), row.id]
        );
        stats.retried += 1;
      } else {
        await query(
          `UPDATE notificaciones_outbox
           SET estado = 'fallido',
               intentos = $1,
               ultimo_error = $2,
               procesado_en = now()
           WHERE id = $3`,
          [nextIntentos, errMsg.slice(0, 250), row.id]
        );
        stats.failed += 1;

        // Respaldo automático al correo del dueño si falló un contacto
        if (!row.es_respaldo_dueno) {
          const ownerRes = await query<{ correo: string }>(
            `SELECT correo FROM usuarios WHERE id = $1`,
            [row.usuario_id]
          );
          const ownerEmail = ownerRes.rows[0]?.correo;
          if (ownerEmail) {
            await query(
              `INSERT INTO notificaciones_outbox (
                 usuario_id, acceso_id, canal, estado, prioridad,
                 destinatario_cifrado, es_respaldo_dueno, titulo, mensaje
               ) VALUES ($1, $2, 'email', 'en_cola', 99, $3, TRUE, $4, $5)`,
              [
                row.usuario_id,
                row.acceso_id,
                encryptField(ownerEmail),
                `[Respaldo] ${row.titulo}`,
                row.mensaje,
              ]
            );
          }
        }
      }
    }
  }

  return stats;
}

export function startOutboxWorker(): NodeJS.Timeout {
  const timer = setInterval(() => {
    void processOutboxBatch().catch(() => {
      // No exponer errores sensibles en stdout
    });
  }, 15_000);
  timer.unref();
  return timer;
}
