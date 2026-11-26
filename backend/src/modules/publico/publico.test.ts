import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { runMigrations } from '../../db/migrate.js';
import { closePool, query } from '../../db/pool.js';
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

async function setupConfirmedUserWithQr() {
  await request(app)
    .post('/api/v1/auth/registro')
    .send({
      nombre: 'María Torres',
      correo: 'maria.pub@test.ec',
      password: 'PasswordSeguro123',
      consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
    });

  const outbox = getTestEmailOutbox();
  const verCode = outbox[outbox.length - 1]!.code!;
  await request(app)
    .post('/api/v1/auth/verificar-correo')
    .send({ correo: 'maria.pub@test.ec', codigo: verCode });

  const loginRes = await request(app)
    .post('/api/v1/auth/ingresar')
    .send({ correo: 'maria.pub@test.ec', password: 'PasswordSeguro123' });
  const cookie = extractCookie(
    loginRes.headers['set-cookie'] as unknown as string[],
    'vidaqr_access'
  );

  await request(app)
    .put('/api/v1/ficha')
    .set('Cookie', [cookie])
    .send({
      nombre: 'María Torres',
      tipoSangre: 'O+',
      alergias: [
        {
          nombre: 'Penicilina',
          reaccion: 'dificultad para respirar',
          gravedad: 'grave',
          grave: true,
        },
      ],
      medicamentos: [{ nombre: 'Metformina', dosis: '850 mg', frecuencia: 'todos los días' }],
      condiciones: ['Diabetes tipo 2'],
      seguroMedico: { aseguradora: 'Salud S.A.', poliza: 'POL-777', declarado: true },
      donanteOrganos: 'si',
      instruccionesRescatista: 'Llamar al contacto principal.',
    });

  const cRes = await request(app)
    .post('/api/v1/contactos')
    .set('Cookie', [cookie])
    .send({
      nombre: 'Carlos Torres',
      parentesco: 'Esposo',
      telefono: '+593991112222',
      canalTipo: 'correo',
      telegramOCorreo: 'carlos.pub@test.ec',
    });

  const codeRes = await request(app)
    .post('/api/v1/codigos')
    .set('Cookie', [cookie])
    .send({ contactoId: cRes.body.contacto.id, caducidad: '30d' });

  await request(app)
    .post('/api/v1/ficha/confirmar')
    .set('Cookie', [cookie]);

  const qrList = await request(app)
    .get('/api/v1/qr')
    .set('Cookie', [cookie]);

  return {
    cookie,
    qrId: qrList.body.qrs[0].id as string,
    token: qrList.body.qrs[0].token as string,
    accessCode: codeRes.body.codigo as string,
  };
}

describe('Ficha Pública, Accesos y Rate Limit', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    clearTestEmailOutbox();
    resetRateLimiters();
    await query('TRUNCATE TABLE usuarios CASCADE');
    await query('TRUNCATE TABLE bloqueos');
  });

  afterAll(async () => {
    await closePool();
  });

  it('filtra campos ocultos en el servidor, traduce ?lang=en y devuelve Cache-Control: no-store', async () => {
    const { token } = await setupConfirmedUserWithQr();

    const esRes = await request(app).get(`/api/v1/publico/e/${token}?lang=es`);
    expect(esRes.status).toBe(200);
    expect(esRes.headers['cache-control']).toBe('no-store');
    expect(esRes.body.ficha.tipoSangre).toBe('O+');
    expect(esRes.body.ficha.alergias[0].nombre).toBe('Penicilina');
    // Por defecto medicamentos, seguroMedico, donanteOrganos están ocultos -> NO viajan
    expect(esRes.body.ficha.medicamentos).toBeUndefined();
    expect(esRes.body.ficha.seguroMedico).toBeUndefined();
    expect(esRes.body.ficha.donanteOrganos).toBeUndefined();

    const enRes = await request(app).get(`/api/v1/publico/e/${token}?lang=en`);
    expect(enRes.status).toBe(200);
    expect(enRes.body.lang).toBe('en');
    expect(enRes.body.etiquetas.emergenciaMedica).toBe('MEDICAL EMERGENCY');
    expect(enRes.body.ficha.alergias[0].nombre).toBe('Penicillin');
    expect(enRes.body.ficha.condiciones[0]).toBe('Type 2 Diabetes');
  });

  it('devuelve 404 para token inexistente y 410 para QR desactivado', async () => {
    const { cookie, qrId, token } = await setupConfirmedUserWithQr();

    const notFoundRes = await request(app).get('/api/v1/publico/e/token-inexistente-xyz');
    expect(notFoundRes.status).toBe(404);

    await request(app)
      .post(`/api/v1/qr/${qrId}/desactivar`)
      .set('Cookie', [cookie]);

    const deactRes = await request(app).get(`/api/v1/publico/e/${token}`);
    expect(deactRes.status).toBe(410);
    expect(deactRes.body.message).toBe('Este código ya no está activo');
  });

  it('redondea ubicación y bloquea tras 5 intentos fallidos de código adicional', async () => {
    const { token, accessCode } = await setupConfirmedUserWithQr();

    const locRes = await request(app)
      .post(`/api/v1/publico/e/${token}/ubicacion`)
      .send({ lat: -0.180653, lon: -78.467834 });
    expect(locRes.status).toBe(201);
    expect(locRes.body.ubicacionAproximada).toBe('Lat -0.18, Lon -78.47');

    // Código válido primero
    const okCode = await request(app)
      .post(`/api/v1/publico/e/${token}/codigo`)
      .send({ codigo: accessCode });
    expect(okCode.status).toBe(200);
    expect(okCode.body.status).toBe('valid');
    expect(okCode.body.datosAdicionales.seguroMedico.poliza).toBe('POL-777');

    // 5 intentos fallidos -> bloqueo 15 min (429 en el 6to)
    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app)
        .post(`/api/v1/publico/e/${token}/codigo`)
        .send({ codigo: 'ZZZZ9999' });
      expect(bad.status).toBe(200);
      expect(bad.body.status).toBe('invalid');
    }

    const locked = await request(app)
      .post(`/api/v1/publico/e/${token}/codigo`)
      .send({ codigo: accessCode });
    expect(locked.status).toBe(429);
    expect(locked.body.code).toBe('CODE_LOCKED');
    expect(locked.headers['retry-after']).toBeDefined();
  });

  it('/accesos agrupa ráfagas y exporta CSV', async () => {
    const { cookie, token } = await setupConfirmedUserWithQr();

    // Generar 5 escaneos reales para probar ráfaga
    for (let i = 0; i < 5; i += 1) {
      await request(app).get(`/api/v1/publico/e/${token}`);
    }

    const accRes = await request(app)
      .get('/api/v1/accesos')
      .set('Cookie', [cookie]);
    expect(accRes.status).toBe(200);
    expect(accRes.body.accesos.length).toBeGreaterThanOrEqual(5);
    expect(accRes.body.rafagas.length).toBeGreaterThanOrEqual(1);

    // Marcar sospechoso
    const firstId = accRes.body.accesos[0].id;
    const patchRes = await request(app)
      .patch(`/api/v1/accesos/${firstId}`)
      .set('Cookie', [cookie])
      .send({ sospechoso: true });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.acceso.sospechoso).toBe(true);

    // Exportar CSV
    const csvRes = await request(app)
      .get('/api/v1/accesos/exportar-csv')
      .set('Cookie', [cookie]);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
  });

  it('aplica rate limit 429 con Retry-After por token público (10/min)', async () => {
    const { token } = await setupConfirmedUserWithQr();

    for (let i = 0; i < 10; i += 1) {
      const r = await request(app).get(`/api/v1/publico/e/${token}`);
      expect(r.status).toBe(200);
    }

    const eleventh = await request(app).get(`/api/v1/publico/e/${token}`);
    expect(eleventh.status).toBe(429);
    expect(eleventh.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(eleventh.headers['retry-after']).toBeDefined();
  });

  it('registra y devuelve el medio de cada acceso: QR, NFC o enlace', async () => {
    const { cookie, token } = await setupConfirmedUserWithQr();

    await request(app).get(`/api/v1/publico/e/${token}`);
    await request(app).get(`/api/v1/publico/e/${token}?m=n`);
    await request(app).get(`/api/v1/publico/e/${token}?m=l`);

    const rows = await query<{ medio: string; total: string }>(
      `SELECT a.medio, COUNT(*)::text AS total FROM accesos a
       JOIN qr_codigos q ON q.id = a.qr_id
       WHERE q.codigo_corto = $1 GROUP BY a.medio`,
      [token]
    );
    expect(Object.fromEntries(rows.rows.map((row) => [row.medio, Number(row.total)]))).toEqual({
      qr: 1,
      nfc: 1,
      enlace: 1,
    });

    const history = await request(app)
      .get('/api/v1/accesos')
      .set('Cookie', [cookie]);
    expect(new Set(history.body.accesos.map((item: { medio: string }) => item.medio))).toEqual(
      new Set(['qr', 'nfc', 'enlace'])
    );
  });
});
