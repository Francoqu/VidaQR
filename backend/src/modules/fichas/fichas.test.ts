import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { runMigrations } from '../../db/migrate.js';
import { closePool, query } from '../../db/pool.js';
import {
  clearTestEmailOutbox,
  getTestEmailOutbox,
} from '../../utils/email.js';
import { calcularCompletitud } from '../../utils/completitud.js';

const app = createApp();

function extractCookie(setCookies: string[] | undefined, name: string): string {
  const found = setCookies?.find((c) => c.startsWith(`${name}=`));
  return found ? found.split(';')[0]! : '';
}

async function createAuthenticatedUser(nombre: string, correo: string) {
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

  const setCookies = loginRes.headers['set-cookie'] as unknown as string[];
  return extractCookie(setCookies, 'vidaqr_access');
}

describe('Fichas, Perfiles, Privacidad, Contactos y Códigos', () => {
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

  it('cifra todos los campos sensibles en base sin texto plano, soporta borrador, confirmar, JSON y PDF', async () => {
    const cookie = await createAuthenticatedUser('María Torres', 'maria@test.ec');

    // Borrador
    const draftRes = await request(app)
      .put('/api/v1/ficha/borrador')
      .set('Cookie', [cookie])
      .send({ paso: 3, datos: { alergiaTemp: 'Penicilina' } });
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.paso).toBe(3);

    // Guardar ficha completa
    const saveRes = await request(app)
      .put('/api/v1/ficha')
      .set('Cookie', [cookie])
      .send({
        nombre: 'María Fernanda Torres',
        tipoSangre: 'O+',
        alergias: [
          {
            nombre: 'Penicilina',
            reaccion: 'anafilaxia',
            gravedad: 'grave',
            grave: true,
          },
        ],
        medicamentos: [{ nombre: 'Metformina', dosis: '850 mg', frecuencia: 'diario' }],
        condiciones: ['Diabetes tipo 2'],
        dispositivosMedicos: [{ nombre: 'Marcapasos', ubicacion: 'Pecho izquierdo' }],
        donanteOrganos: 'si',
        instruccionesRescatista: 'No administrar penicilina ni derivados.',
        idiomaPreferido: 'es-EC',
        seguroMedico: {
          aseguradora: 'Salud S.A.',
          poliza: 'POL-998877',
          declarado: true,
        },
      });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.confirmada).toBe(false);

    // Verificar que en BD NO hay texto plano
    const dbRow = await query<Record<string, unknown>>(
      `SELECT * FROM fichas WHERE id = $1`,
      [saveRes.body.id]
    );
    const raw = JSON.stringify(dbRow.rows[0]);
    expect(raw).not.toContain('Penicilina');
    expect(raw).not.toContain('Metformina');
    expect(raw).not.toContain('Marcapasos');
    expect(raw).not.toContain('POL-998877');
    expect(raw).not.toContain('No administrar penicilina');

    // Confirmar y generar resumen priorizado
    const confRes = await request(app)
      .post('/api/v1/ficha/confirmar')
      .set('Cookie', [cookie]);
    expect(confRes.status).toBe(200);
    expect(confRes.body.confirmada).toBe(true);
    expect(confRes.body.resumenPriorizado.length).toBeGreaterThan(0);

    // Exportar JSON
    const jsonRes = await request(app)
      .get('/api/v1/ficha/exportar')
      .set('Cookie', [cookie]);
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.ficha.tipoSangre).toBe('O+');

    // Exportar PDF
    const pdfRes = await request(app)
      .get('/api/v1/ficha/exportar-pdf')
      .set('Cookie', [cookie]);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfRes.body).toString('utf8', 0, 5)).toBe('%PDF-');
  });

  it('respeta límite de 5 perfiles y bloquea acceso IDOR entre usuarios', async () => {
    const cookieA = await createAuthenticatedUser('Usuario A', 'usera@test.ec');
    const cookieB = await createAuthenticatedUser('Usuario B', 'userb@test.ec');

    // Usuario A ya tiene 1 perfil principal; creamos 4 más (total 5)
    for (let i = 2; i <= 5; i += 1) {
      const res = await request(app)
        .post('/api/v1/perfiles')
        .set('Cookie', [cookieA])
        .send({ nombre: `Familiar ${i}`, parentescoTitular: 'Hijo' });
      expect(res.status).toBe(201);
    }

    // 6to perfil falla
    const sixth = await request(app)
      .post('/api/v1/perfiles')
      .set('Cookie', [cookieA])
      .send({ nombre: 'Familiar 6', parentescoTitular: 'Otro' });
    expect(sixth.status).toBe(409);
    expect(sixth.body.code).toBe('MAX_PROFILES_REACHED');

    const listA = await request(app)
      .get('/api/v1/perfiles')
      .set('Cookie', [cookieA]);
    expect(listA.body.perfiles).toHaveLength(5);
    const perfilAId = listA.body.perfiles[0].id;

    const listB = await request(app)
      .get('/api/v1/perfiles')
      .set('Cookie', [cookieB]);
    expect(listB.body.perfiles).toHaveLength(1);
    expect(listB.body.perfiles.map((perfil: { id: string }) => perfil.id))
      .not.toContain(perfilAId);

    const fichaA = await request(app)
      .get(`/api/v1/perfiles/${perfilAId}/ficha`)
      .set('Cookie', [cookieA]);
    expect(fichaA.status).toBe(200);
    expect(listA.body.perfiles[0].porcentajeCompletado)
      .toBe(calcularCompletitud(fichaA.body).porcentajeCompletado);

    // Usuario B intenta acceder al perfil/ficha/privacidad/contactos de A -> 403 IDOR
    const idorFicha = await request(app)
      .get(`/api/v1/perfiles/${perfilAId}/ficha`)
      .set('Cookie', [cookieB]);
    expect(idorFicha.status).toBe(403);

    const idorPriv = await request(app)
      .get(`/api/v1/perfiles/${perfilAId}/privacidad`)
      .set('Cookie', [cookieB]);
    expect(idorPriv.status).toBe(403);

    const idorDel = await request(app)
      .delete(`/api/v1/perfiles/${perfilAId}`)
      .set('Cookie', [cookieB]);
    expect(idorDel.status).toBe(403);
  });

  it('aplica privacidad segura por defecto y gestiona contactos, confirmación, rechazo y códigos', async () => {
    const cookie = await createAuthenticatedUser('Titular Quito', 'quito@test.ec');

    // Privacidad por defecto segura
    const privRes = await request(app)
      .get('/api/v1/privacidad')
      .set('Cookie', [cookie]);
    expect(privRes.status).toBe(200);
    expect(privRes.body.tipoSangre.visible).toBe(true);
    expect(privRes.body.alergias.visible).toBe(true);
    expect(privRes.body.condiciones.visible).toBe(true);
    expect(privRes.body.contactoEmergencia.visible).toBe(true);
    expect(privRes.body.medicamentos.visible).toBe(false);
    expect(privRes.body.seguroMedico.visible).toBe(false);
    expect(privRes.body.dispositivosMedicos.visible).toBe(false);

    // Crear hasta 3 contactos
    const c1 = await request(app)
      .post('/api/v1/contactos')
      .set('Cookie', [cookie])
      .send({
        nombre: 'Carlos Torres',
        parentesco: 'Esposo',
        telefono: '+593991112222',
        canalTipo: 'correo',
        telegramOCorreo: 'carlos@test.ec',
      });
    expect(c1.status).toBe(201);
    const token1 = c1.body.confirmTokenDebug;
    const contacto1Id = c1.body.contacto.id;

    const c2 = await request(app)
      .post('/api/v1/contactos')
      .set('Cookie', [cookie])
      .send({
        nombre: 'Rosa Morales',
        parentesco: 'Madre',
        telefono: '+593993334444',
        canalTipo: 'telegram',
        telegramOCorreo: '@rosamorales',
      });
    expect(c2.status).toBe(201);

    const c3 = await request(app)
      .post('/api/v1/contactos')
      .set('Cookie', [cookie])
      .send({
        nombre: 'Pedro Vega',
        parentesco: 'Hermano',
        telefono: '+593995556666',
        canalTipo: 'correo',
        telegramOCorreo: 'pedro@test.ec',
      });
    expect(c3.status).toBe(201);

    // 4to contacto falla
    const c4 = await request(app)
      .post('/api/v1/contactos')
      .set('Cookie', [cookie])
      .send({
        nombre: 'Extra',
        parentesco: 'Amigo',
        telefono: '+593997778888',
      });
    expect(c4.status).toBe(409);
    expect(c4.body.code).toBe('MAX_CONTACTS_REACHED');

    // Reordenar contactos
    const reorder = await request(app)
      .put('/api/v1/contactos/orden')
      .set('Cookie', [cookie])
      .send({
        orderedIds: [c3.body.contacto.id, c1.body.contacto.id, c2.body.contacto.id],
      });
    expect(reorder.status).toBe(200);
    expect(reorder.body.contactos[0].id).toBe(c3.body.contacto.id);

    // Confirmación pública de contacto (rechazo -> notifica al dueño)
    clearTestEmailOutbox();
    const infoConfirm = await request(app).get(`/api/v1/contacto/confirmar/${token1}`);
    expect(infoConfirm.status).toBe(200);
    expect(infoConfirm.body.contactoNombre).toBe('Carlos Torres');

    const rejectRes = await request(app)
      .post(`/api/v1/contacto/confirmar/${token1}`)
      .send({ accion: 'rechazar' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.estado).toBe('rechazado');

    const outboxAfterReject = getTestEmailOutbox();
    expect(outboxAfterReject.some((e) => e.to === 'quito@test.ec')).toBe(true);

    // Código de vinculación Telegram
    const tgCodeRes = await request(app)
      .post(`/api/v1/contactos/${c2.body.contacto.id}/telegram-codigo`)
      .set('Cookie', [cookie]);
    expect(tgCodeRes.status).toBe(201);
    expect(tgCodeRes.body.codigo).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);

    // Códigos de acceso por contacto (8 chars sin 0/O/1/I/l, solo hash en BD)
    const codeRes = await request(app)
      .post('/api/v1/codigos')
      .set('Cookie', [cookie])
      .send({ contactoId: contacto1Id, caducidad: '7d' });
    expect(codeRes.status).toBe(201);
    expect(codeRes.body.codigo).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);

    const listCodes = await request(app)
      .get('/api/v1/codigos')
      .set('Cookie', [cookie]);
    expect(listCodes.status).toBe(200);
    expect(listCodes.body.codigos[0].codigo).toBeUndefined();
    expect(listCodes.body.codigos[0].codigoMascarado).toMatch(/^.{4}\*\*\*\*$/);

    // Revocar todos
    const revAll = await request(app)
      .delete('/api/v1/codigos')
      .set('Cookie', [cookie]);
    expect(revAll.status).toBe(200);
    expect(revAll.body.revocados).toBe(1);

    // Borrado real en cascada pidiendo contraseña
    const badDel = await request(app)
      .delete('/api/v1/usuarios/yo')
      .set('Cookie', [cookie])
      .send({ password: 'WrongPassword' });
    expect(badDel.status).toBe(401);

    const goodDel = await request(app)
      .delete('/api/v1/usuarios/yo')
      .set('Cookie', [cookie])
      .send({ password: 'PasswordSeguro123' });
    expect(goodDel.status).toBe(204);
  });
});
