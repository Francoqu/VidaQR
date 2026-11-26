import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { runMigrations } from '../../db/migrate.js';
import { closePool, query } from '../../db/pool.js';
import {
  clearTelegramTestOutbox,
  getTelegramTestOutbox,
  processOutboxBatch,
} from '../../jobs/outboxWorker.js';
import { runDailyRemindersJob } from '../../jobs/remindersJob.js';
import { resetRateLimiters } from '../../middlewares/rateLimit.js';
import {
  clearTestEmailOutbox,
  getTestEmailOutbox,
} from '../../utils/email.js';

const app = createApp();

function extractCookie(setCookies: string[] | undefined, name: string): string {
  const found = setCookies?.find((c) => c.startsWith(`${name}=`));
  return found ? found.split(';')[0]! : '';
}

async function setupUserAndQr() {
  await request(app)
    .post('/api/v1/auth/registro')
    .send({
      nombre: 'María Torres',
      correo: 'maria.notif@test.ec',
      password: 'PasswordSeguro123',
      consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
    });

  const outbox = getTestEmailOutbox();
  const verCode = outbox[outbox.length - 1]!.code!;
  await request(app)
    .post('/api/v1/auth/verificar-correo')
    .send({ correo: 'maria.notif@test.ec', codigo: verCode });

  const loginRes = await request(app)
    .post('/api/v1/auth/ingresar')
    .send({ correo: 'maria.notif@test.ec', password: 'PasswordSeguro123' });
  const cookie = extractCookie(
    loginRes.headers['set-cookie'] as unknown as string[],
    'vidaqr_access'
  );

  await request(app)
    .put('/api/v1/ficha')
    .set('Cookie', [cookie])
    .send({ nombre: 'María Torres', tipoSangre: 'O+' });
  await request(app).post('/api/v1/ficha/confirmar').set('Cookie', [cookie]);

  const qrRes = await request(app).get('/api/v1/qr').set('Cookie', [cookie]);
  return {
    cookie,
    qrId: qrRes.body.qrs[0].id as string,
    token: qrRes.body.qrs[0].token as string,
  };
}

describe('Outbox, Worker, Telegram, Anti-spam y Recordatorios', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    clearTestEmailOutbox();
    clearTelegramTestOutbox();
    resetRateLimiters();
    await query('TRUNCATE TABLE usuarios CASCADE');
  });

  afterAll(async () => {
    await closePool();
  });

  it('envía respaldo al correo del dueño si no hay contactos vinculados', async () => {
    const { cookie, token } = await setupUserAndQr();
    clearTestEmailOutbox();

    // Verificar alerta de sinContactoVinculado en /notificaciones
    const notifRes = await request(app)
      .get('/api/v1/notificaciones')
      .set('Cookie', [cookie]);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.sinContactoVinculado).toBe(true);

    // Escanear QR
    const scanRes = await request(app).get(`/api/v1/publico/e/${token}`);
    expect(scanRes.status).toBe(200);

    const stats = await processOutboxBatch();
    expect(stats.delivered).toBe(1);

    const emails = getTestEmailOutbox();
    expect(emails.some((e) => e.to === 'maria.notif@test.ec' && e.subject.includes('[Respaldo]'))).toBe(true);
  });

  it('vincula Telegram por webhook, respeta orden de prioridad y reintenta con respaldo al dueño', async () => {
    const { cookie, token } = await setupUserAndQr();

    // Contacto 1 (Telegram, prioridad 1) y Contacto 2 (Correo, prioridad 2)
    const c1 = await request(app)
      .post('/api/v1/contactos')
      .set('Cookie', [cookie])
      .send({
        nombre: 'Carlos TG',
        parentesco: 'Esposo',
        telefono: '+593991112222',
        canalTipo: 'telegram',
        telegramOCorreo: '@carlostg',
      });
    const c2 = await request(app)
      .post('/api/v1/contactos')
      .set('Cookie', [cookie])
      .send({
        nombre: 'Rosa Mail',
        parentesco: 'Madre',
        telefono: '+593993334444',
        canalTipo: 'correo',
        telegramOCorreo: 'rosa@test.ec',
      });

    // Vincular Contacto 1 vía webhook /start <código>
    const tgCodeRes = await request(app)
      .post(`/api/v1/contactos/${c1.body.contacto.id}/telegram-codigo`)
      .set('Cookie', [cookie]);

    const webhookRes = await request(app)
      .post('/api/v1/telegram/webhook')
      .set(
        env.TELEGRAM_WEBHOOK_SECRET
          ? { 'x-telegram-bot-api-secret-token': env.TELEGRAM_WEBHOOK_SECRET }
          : {}
      )
      .send({
        message: {
          chat: { id: 987654321 },
          text: `/start ${tgCodeRes.body.codigo}`,
        },
      });
    expect(webhookRes.status).toBe(200);
    expect(webhookRes.body.linked).toBe(true);

    // Aceptar Contacto 2
    await request(app)
      .post(`/api/v1/contacto/confirmar/${c2.body.confirmTokenDebug}`)
      .send({ accion: 'aceptar' });

    clearTestEmailOutbox();
    clearTelegramTestOutbox();

    // Escanear QR
    await request(app).get(`/api/v1/publico/e/${token}`);

    // Simular fallo en Telegram -> debe reintentar y al agotar intentos encolar respaldo al dueño
    await processOutboxBatch({ simulateFailureForChannel: 'telegram' });
    // Procesar correo (Contacto 2)
    await query(`UPDATE notificaciones_outbox SET proximo_intento_en = now(), intentos = max_intentos - 1 WHERE canal = 'telegram'`);
    await processOutboxBatch({ simulateFailureForChannel: 'telegram' });
    // Procesar respaldo al dueño generado tras fallo definitivo de Telegram
    await processOutboxBatch();

    const emails = getTestEmailOutbox();
    expect(emails.some((e) => e.to === 'rosa@test.ec')).toBe(true);
    expect(emails.some((e) => e.to === 'maria.notif@test.ec' && e.subject.includes('[Respaldo]'))).toBe(true);
  });

  it('agrupa ráfagas anti-spam', async () => {
    const { cookie, token } = await setupUserAndQr();

    // 3 escaneos reales seguidos en modo 'agrupar' -> 1 solo aviso agrupado
    await request(app).get(`/api/v1/publico/e/${token}`);
    await request(app).get(`/api/v1/publico/e/${token}`);
    await request(app).get(`/api/v1/publico/e/${token}`);

    const queued = await query<{ titulo: string; mensaje: string }>(
      `SELECT titulo, mensaje FROM notificaciones_outbox WHERE estado = 'en_cola'`
    );
    expect(queued.rowCount).toBe(1);
    expect(queued.rows[0]!.mensaje).toContain('3 escaneos en 5 minutos');

    // Probar aviso manual y recordatorios diarios
    const testBtn = await request(app)
      .post('/api/v1/notificaciones/probar')
      .set('Cookie', [cookie]);
    expect(testBtn.status).toBe(200);
    expect(testBtn.body.enviado).toBe(true);

    // Forzar vencimiento de revisión para probar job diario
    await query(`UPDATE fichas SET confirmada_en = now() - interval '7 months'`);
    const remCount = await runDailyRemindersJob();
    expect(remCount).toBe(1);

    const notifsAfter = await request(app)
      .get('/api/v1/notificaciones')
      .set('Cookie', [cookie]);
    expect(notifsAfter.body.revisarAhora).toBe(true);
  });
});
