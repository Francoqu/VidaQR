import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { runMigrations } from '../../db/migrate.js';
import { closePool, query } from '../../db/pool.js';
import {
  clearTestEmailOutbox,
  getTestEmailOutbox,
} from '../../utils/email.js';
import { generateQrToken } from './qr.service.js';

const app = createApp();

function extractCookie(setCookies: string[] | undefined, name: string): string {
  const found = setCookies?.find((c) => c.startsWith(`${name}=`));
  return found ? found.split(';')[0]! : '';
}

async function createAuthCookie(nombre: string, correo: string) {
  await request(app)
    .post('/api/v1/auth/registro')
    .send({
      nombre,
      correo,
      password: 'PasswordSeguro123',
      consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
    });

  const outbox = getTestEmailOutbox();
  const code = outbox[outbox.length - 1]!.code!;
  await request(app)
    .post('/api/v1/auth/verificar-correo')
    .send({ correo, codigo: code });

  const loginRes = await request(app)
    .post('/api/v1/auth/ingresar')
    .send({ correo, password: 'PasswordSeguro123' });

  return extractCookie(
    loginRes.headers['set-cookie'] as unknown as string[],
    'vidaqr_access'
  );
}

describe('Múltiples QR por perfil', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    clearTestEmailOutbox();
    await query('TRUNCATE TABLE usuarios CASCADE');
  });

  afterAll(async () => {
    await closePool();
  });

  it('genera tokens únicos base64url >= 128 bits y no secuenciales', () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const t = generateQrToken();
      expect(t).toMatch(/^[A-Za-z0-9_-]{22}$/);
      tokens.add(t);
    }
    expect(tokens.size).toBe(50);
  });

  it('permite crear hasta 8 QRs, desactivar uno sin afectar otros, regenerar y eliminar', async () => {
    const cookie = await createAuthCookie('Diego Ruiz', 'diego@test.ec');

    // Crear 8 QRs
    const createdIds: string[] = [];
    for (let i = 1; i <= 8; i += 1) {
      const res = await request(app)
        .post('/api/v1/qr')
        .set('Cookie', [cookie])
        .send({
          tipo: i === 1 ? 'casco' : 'billetera',
          etiqueta: `QR ${i}`,
          mostrarSangreEnAdhesivo: i === 1,
        });
      expect(res.status).toBe(201);
      expect(res.body.qr.token).toMatch(/^[A-Za-z0-9_-]{22}$/);
      expect(res.body.qr.fullUrl).toContain(`/e/${res.body.qr.token}`);
      createdIds.push(res.body.qr.id);
    }

    // 9no QR debe fallar con 409
    const ninth = await request(app)
      .post('/api/v1/qr')
      .set('Cookie', [cookie])
      .send({ tipo: 'auto', etiqueta: 'Extra' });
    expect(ninth.status).toBe(409);
    expect(ninth.body.code).toBe('MAX_QRS_REACHED');

    // Renombrar QR 1
    const patchRes = await request(app)
      .patch(`/api/v1/qr/${createdIds[0]}`)
      .set('Cookie', [cookie])
      .send({ etiqueta: 'Casco rojo', mostrarAlergiaEnAdhesivo: true });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.qr.etiqueta).toBe('Casco rojo');
    expect(patchRes.body.qr.mostrarAlergiaEnAdhesivo).toBe(true);

    // Desactivar QR 2 -> QR 1 sigue activo
    const deactRes = await request(app)
      .post(`/api/v1/qr/${createdIds[1]}/desactivar`)
      .set('Cookie', [cookie]);
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.qr.activo).toBe(false);

    const listRes = await request(app)
      .get('/api/v1/qr')
      .set('Cookie', [cookie]);
    const qr1 = listRes.body.qrs.find((q: { id: string }) => q.id === createdIds[0]);
    const qr2 = listRes.body.qrs.find((q: { id: string }) => q.id === createdIds[1]);
    expect(qr1.activo).toBe(true);
    expect(qr2.activo).toBe(false);

    // Regenerar QR 1 -> desactiva el anterior y crea uno nuevo con mismo tipo y etiqueta
    const regenRes = await request(app)
      .post(`/api/v1/qr/${createdIds[0]}/regenerar`)
      .set('Cookie', [cookie]);
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.anterior.activo).toBe(false);
    expect(regenRes.body.nuevo.activo).toBe(true);
    expect(regenRes.body.nuevo.token).not.toBe(regenRes.body.anterior.token);
    expect(regenRes.body.nuevo.etiqueta).toBe('Casco rojo');
    expect(regenRes.body.nuevo.tipo).toBe('casco');

    // Eliminar un QR
    const delRes = await request(app)
      .delete(`/api/v1/qr/${createdIds[2]}`)
      .set('Cookie', [cookie]);
    expect(delRes.status).toBe(204);
  });
});
