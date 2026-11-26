import 'dotenv/config';
import { env } from '../src/config/env.js';

async function registerTelegramWebhook() {
  if (!env.TELEGRAM_BOT_TOKEN) {
    console.error('TELEGRAM_BOT_TOKEN no está configurado en .env');
    process.exit(1);
  }

  const webhookUrl = `${env.PUBLIC_BASE_URL.replace(/\/+$/, '')}/api/v1/telegram/webhook`;
  const endpoint = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/setWebhook`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: webhookUrl,
      ...(env.TELEGRAM_WEBHOOK_SECRET
        ? { secret_token: env.TELEGRAM_WEBHOOK_SECRET }
        : {}),
      allowed_updates: ['message'],
    }),
  });

  const data = (await res.json()) as { ok: boolean; description?: string };
  if (!res.ok || !data.ok) {
    console.error('Error al registrar webhook de Telegram:', data.description ?? res.statusText);
    process.exit(1);
  }

  console.log(`Webhook de Telegram registrado correctamente en: ${webhookUrl}`);
}

void registerTelegramWebhook();
