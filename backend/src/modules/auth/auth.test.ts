import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { runMigrations } from '../../db/migrate.js';
import { closePool, query } from '../../db/pool.js';
import {
  clearTestEmailOutbox,
  getTestEmailOutbox,
} from '../../utils/email.js';

const app = createApp();

function extractCookie(setCookies: string[] | undefined, name: string): string | undefined {
  if (!setCookies) return undefined;
  const found = setCookies.find((c) => c.startsWith(`${name}=`));
  return found ? found.split(';')[0] : undefined;
}

describe('Auth, Sesiones, 2FA y Usuarios API', () => {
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

  it('registra usuario con consentimiento, verifica correo, rechaza duplicados y maneja cooldown', async () => {
    const res = await request(app)
      .post('/api/v1/auth/registro')
      .send({
        nombre: 'Ana Lucía Pérez',
        correo: 'ana@ejemplo.ec',
        password: 'PasswordSeguro123',
        consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
      });

    expect(res.status).toBe(201);
    expect(res.body.usuario.correo).toBe('ana@ejemplo.ec');
    expect(res.body.usuario.verificado).toBe(false);

    // Correo duplicado
    const dup = await request(app)
      .post('/api/v1/auth/registro')
      .send({
        nombre: 'Ana Lucía Pérez',
        correo: 'ana@ejemplo.ec',
        password: 'PasswordSeguro123',
        consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
      });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('EMAIL_EXISTS');

    // Cooldown de 60 s en reenvío
    const resend = await request(app)
      .post('/api/v1/auth/reenviar-codigo')
      .send({ correo: 'ana@ejemplo.ec' });
    expect(resend.status).toBe(429);
    expect(resend.body.code).toBe('RESEND_COOLDOWN');

    // Verificar con código enviado al correo
    const outbox = getTestEmailOutbox();
    expect(outbox.length).toBeGreaterThanOrEqual(1);
    const codigo = outbox[0]!.code!;
    expect(codigo).toMatch(/^\d{6}$/);

    const verify = await request(app)
      .post('/api/v1/auth/verificar-correo')
      .send({ correo: 'ana@ejemplo.ec', codigo });
    expect(verify.status).toBe(200);
    expect(verify.body.verified).toBe(true);
  });

  it('rechaza código expirado y bloquea tras superar máximo de intentos', async () => {
    await request(app)
      .post('/api/v1/auth/registro')
      .send({
        nombre: 'Carlos Mendoza',
        correo: 'carlos@ejemplo.ec',
        password: 'PasswordSeguro123',
        consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
      });

    // 5 intentos fallidos
    for (let i = 0; i < 4; i += 1) {
      const bad = await request(app)
        .post('/api/v1/auth/verificar-correo')
        .send({ correo: 'carlos@ejemplo.ec', codigo: '000000' });
      expect(bad.status).toBe(400);
      expect(bad.body.code).toBe('INVALID_CODE');
    }

    const fifth = await request(app)
      .post('/api/v1/auth/verificar-correo')
      .send({ correo: 'carlos@ejemplo.ec', codigo: '000000' });
    expect(fifth.status).toBe(429);
    expect(fifth.body.code).toBe('MAX_CODE_ATTEMPTS');

    // Simular expiración en nuevo código
    await query(
      `UPDATE codigos_verificacion SET expira_en = now() - interval '1 minute', intentos = 0`
    );
    const expired = await request(app)
      .post('/api/v1/auth/verificar-correo')
      .send({ correo: 'carlos@ejemplo.ec', codigo: '123456' });
    expect(expired.status).toBe(400);
    expect(expired.body.code).toBe('CODE_EXPIRED');
  });

  it('permite login, refresh rotativo y revoca la familia ante reutilización', async () => {
    await request(app)
      .post('/api/v1/auth/registro')
      .send({
        nombre: 'Sofía Andrade',
        correo: 'sofia@ejemplo.ec',
        password: 'PasswordSeguro123',
        consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
      });

    const regCode = getTestEmailOutbox()[0]!.code!;
    await request(app)
      .post('/api/v1/auth/verificar-correo')
      .send({ correo: 'sofia@ejemplo.ec', codigo: regCode });

    clearTestEmailOutbox();

    const loginRes = await request(app)
      .post('/api/v1/auth/ingresar')
      .set('User-Agent', 'VitestAgent/1.0')
      .send({ correo: 'sofia@ejemplo.ec', password: 'PasswordSeguro123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.usuario.correo).toBe('sofia@ejemplo.ec');

    // Aviso de seguridad enviado
    const alerts = getTestEmailOutbox();
    expect(alerts.some((e) => e.subject.includes('nuevo inicio de sesión'))).toBe(true);

    const setCookies = loginRes.headers['set-cookie'] as unknown as string[];
    const accessCookie1 = extractCookie(setCookies, 'vidaqr_access')!;
    const refreshCookie1 = extractCookie(setCookies, 'vidaqr_refresh')!;
    expect(accessCookie1).toBeDefined();
    expect(refreshCookie1).toBeDefined();

    // GET /usuarios/yo y GET /sesiones
    const meRes = await request(app)
      .get('/api/v1/usuarios/yo')
      .set('Cookie', [accessCookie1]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.nombre).toBe('Sofía Andrade');

    const sesRes = await request(app)
      .get('/api/v1/sesiones')
      .set('Cookie', [accessCookie1]);
    expect(sesRes.status).toBe(200);
    expect(sesRes.body.sesiones).toHaveLength(1);
    expect(sesRes.body.sesiones[0].esActual).toBe(true);

    // Refresh rotativo exitoso
    const refreshRes = await request(app)
      .post('/api/v1/auth/refrescar')
      .set('Cookie', [refreshCookie1]);
    expect(refreshRes.status).toBe(200);
    const newCookies = refreshRes.headers['set-cookie'] as unknown as string[];
    const refreshCookie2 = extractCookie(newCookies, 'vidaqr_refresh')!;
    expect(refreshCookie2).toBeDefined();
    expect(refreshCookie2).not.toBe(refreshCookie1);

    // Reutilización del refreshCookie1 -> debe fallar e invalidar toda la familia
    const reuseRes = await request(app)
      .post('/api/v1/auth/refrescar')
      .set('Cookie', [refreshCookie1]);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.code).toBe('REFRESH_REUSE_DETECTED');

    // Incluso refreshCookie2 debe quedar revocado tras detectar reutilización
    const afterReuse = await request(app)
      .post('/api/v1/auth/refrescar')
      .set('Cookie', [refreshCookie2]);
    expect(afterReuse.status).toBe(401);
  });

  it('recuperación devuelve respuesta idéntica exista o no el correo y permite restablecer', async () => {
    await request(app)
      .post('/api/v1/auth/registro')
      .send({
        nombre: 'Luis Cevallos',
        correo: 'luis@ejemplo.ec',
        password: 'PasswordSeguro123',
        consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
      });
    const verCode = getTestEmailOutbox()[0]!.code!;
    await request(app)
      .post('/api/v1/auth/verificar-correo')
      .send({ correo: 'luis@ejemplo.ec', codigo: verCode });

    clearTestEmailOutbox();

    const recExiste = await request(app)
      .post('/api/v1/auth/recuperar')
      .send({ correo: 'luis@ejemplo.ec' });
    const recNoExiste = await request(app)
      .post('/api/v1/auth/recuperar')
      .send({ correo: 'noexiste@ejemplo.ec' });

    expect(recExiste.status).toBe(200);
    expect(recNoExiste.status).toBe(200);
    expect(recExiste.body.message).toBe(recNoExiste.body.message);

    const recCode = getTestEmailOutbox()[0]!.code!;
    const resetRes = await request(app)
      .post('/api/v1/auth/restablecer')
      .send({
        correo: 'luis@ejemplo.ec',
        codigo: recCode,
        nuevaPassword: 'NuevaPassword999',
      });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app)
      .post('/api/v1/auth/ingresar')
      .send({ correo: 'luis@ejemplo.ec', password: 'NuevaPassword999' });
    expect(loginNew.status).toBe(200);
  });

  it('permite activar, usar en login y desactivar 2FA opcional por correo', async () => {
    await request(app)
      .post('/api/v1/auth/registro')
      .send({
        nombre: 'Elena Paredes',
        correo: 'elena@ejemplo.ec',
        password: 'PasswordSeguro123',
        consentimiento: { aceptado: true, version: 'v1.0-EC-2026' },
      });
    const verCode = getTestEmailOutbox()[0]!.code!;
    await request(app)
      .post('/api/v1/auth/verificar-correo')
      .send({ correo: 'elena@ejemplo.ec', codigo: verCode });

    const loginRes = await request(app)
      .post('/api/v1/auth/ingresar')
      .send({ correo: 'elena@ejemplo.ec', password: 'PasswordSeguro123' });
    const accessCookie = extractCookie(
      loginRes.headers['set-cookie'] as unknown as string[],
      'vidaqr_access'
    )!;

    clearTestEmailOutbox();

    // Activar 2FA
    const actRes = await request(app)
      .post('/api/v1/auth/2fa/activar')
      .set('Cookie', [accessCookie]);
    expect(actRes.status).toBe(200);

    const setupCode = getTestEmailOutbox()[0]!.code!;
    const verSetup = await request(app)
      .post('/api/v1/auth/2fa/verificar')
      .set('Cookie', [accessCookie])
      .send({ codigo: setupCode });
    expect(verSetup.status).toBe(200);
    expect(verSetup.body.twoFactorEnabled).toBe(true);

    clearTestEmailOutbox();

    // Nuevo login requiere 2FA
    const login2fa = await request(app)
      .post('/api/v1/auth/ingresar')
      .send({ correo: 'elena@ejemplo.ec', password: 'PasswordSeguro123' });
    expect(login2fa.status).toBe(200);
    expect(login2fa.body.requires2fa).toBe(true);
    expect(login2fa.body.challengeToken).toBeDefined();

    const loginCode = getTestEmailOutbox()[0]!.code!;
    const complete2fa = await request(app)
      .post('/api/v1/auth/2fa/verificar-login')
      .send({
        challengeToken: login2fa.body.challengeToken,
        codigo: loginCode,
      });
    expect(complete2fa.status).toBe(200);
    expect(complete2fa.body.usuario.twoFactorEnabled).toBe(true);

    const newAccessCookie = extractCookie(
      complete2fa.headers['set-cookie'] as unknown as string[],
      'vidaqr_access'
    )!;

    // Desactivar 2FA
    const deact = await request(app)
      .post('/api/v1/auth/2fa/desactivar')
      .set('Cookie', [newAccessCookie])
      .send({ password: 'PasswordSeguro123' });
    expect(deact.status).toBe(200);
    expect(deact.body.twoFactorEnabled).toBe(false);
  });
});
