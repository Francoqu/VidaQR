import { Router } from 'express';
import { env } from '../../config/env.js';
import { query } from '../../db/pool.js';
import { encryptField, sha256Hex } from '../../utils/crypto.js';
import { unauthorized } from '../../utils/errors.js';

export const telegramRouter = Router();

interface TelegramUpdate {
  message?: {
    chat?: { id: number | string };
    text?: string;
  };
}

async function replyTelegram(chatId: string, text: string): Promise<void> {
  if (env.NODE_ENV === 'test' || !env.TELEGRAM_BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  }).catch(() => {});
}

telegramRouter.post('/webhook', async (req, res, next) => {
  try {
    if (env.TELEGRAM_WEBHOOK_SECRET) {
      const incomingSecret = req.headers['x-telegram-bot-api-secret-token'];
      if (incomingSecret !== env.TELEGRAM_WEBHOOK_SECRET) {
        throw unauthorized('Secreto de webhook inválido.', 'INVALID_WEBHOOK_SECRET');
      }
    }

    const update = req.body as TelegramUpdate;
    const chatIdRaw = update?.message?.chat?.id;
    const text = (update?.message?.text ?? '').trim();

    if (!chatIdRaw || !text) {
      res.status(200).json({ ok: true });
      return;
    }

    const chatId = String(chatIdRaw);

    if (text.startsWith('/start')) {
      const parts = text.split(/\s+/);
      const codigo = parts[1]?.trim().toUpperCase();

      if (!codigo) {
        const helpMsg =
          'Hola, soy el bot de VidaQR. Para vincular este chat como contacto de emergencia, envía /start seguido del código de 8 caracteres que te compartió el titular.';
        await replyTelegram(chatId, helpMsg);
        res.status(200).json({ ok: true, linked: false, reply: helpMsg });
        return;
      }

      const codeHash = sha256Hex(codigo);
      const found = await query<{
        id: string;
        nombre: string;
        telegram_link_expira_en: string | null;
      }>(
        `SELECT id, nombre, telegram_link_expira_en
         FROM contactos_emergencia
         WHERE telegram_link_code_hash = $1`,
        [codeHash]
      );

      const contacto = found.rows[0];
      if (
        !contacto ||
        !contacto.telegram_link_expira_en ||
        new Date(contacto.telegram_link_expira_en) <= new Date()
      ) {
        const errMsg =
          'El código de vinculación no es válido o ha caducado. Solicita uno nuevo en VidaQR.';
        await replyTelegram(chatId, errMsg);
        res.status(200).json({ ok: true, linked: false, reply: errMsg });
        return;
      }

      await query(
        `UPDATE contactos_emergencia
         SET telegram_chat_id_cifrado = $1,
             canal_tipo = 'telegram',
             canal_estado = 'vinculado',
             consentimiento_estado = 'aceptado',
             consentimiento_fecha = COALESCE(consentimiento_fecha, now()),
             telegram_link_code_hash = NULL,
             telegram_link_expira_en = NULL
         WHERE id = $2`,
        [encryptField(chatId), contacto.id]
      );

      const okMsg = `Listo, ${contacto.nombre}. Tu chat quedó vinculado a VidaQR para recibir avisos de emergencia.`;
      await replyTelegram(chatId, okMsg);
      res.status(200).json({ ok: true, linked: true, reply: okMsg });
      return;
    }

    const defaultHelp =
      'Comandos disponibles en VidaQR:\n/start <código> — Vincular tu chat como contacto de emergencia.\n/ayuda — Ver esta guía.';
    await replyTelegram(chatId, defaultHelp);
    res.status(200).json({ ok: true, reply: defaultHelp });
  } catch (err) {
    next(err);
  }
});
