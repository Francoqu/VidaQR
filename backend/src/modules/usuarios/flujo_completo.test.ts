import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import * as poolModule from '../../db/pool.js';
import { encryptField } from '../../utils/crypto.js';
import * as emailUtils from '../../utils/email.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PERFIL_ID = '22222222-2222-4222-8222-222222222222';
const FICHA_ID = '33333333-3333-4333-8333-333333333333';
const SID = '44444444-4444-4444-8444-444444444444';

function authHeader(): string {
  const token = jwt.sign(
    { sub: USER_ID, sid: SID, email: 'user@vida.qr', type: 'access' },
    env.JWT_SECRET,
    { expiresIn: '15m' }
  );
  return `Bearer ${token}`;
}

describe('Flujo completo: contactos post-confirmación, desvincular, vehículos 30d y documento extranjero', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('ningún correo ni mensaje sale al crear un contacto antes de confirmar la ficha', async () => {
    const emailSpy = vi.spyOn(emailUtils, 'sendContactConfirmationEmail').mockResolvedValue();

    vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string) => {
      if (sql.includes('FROM sesiones')) {
        return { rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }], rowCount: 1 } as never;
      }
      if (sql.includes('FROM perfiles WHERE id = $1')) {
        return { rows: [{ id: PERFIL_ID, usuario_id: USER_ID, nombre: 'Titular' }], rowCount: 1 } as never;
      }
      if (sql.includes('SELECT id FROM perfiles WHERE usuario_id')) {
        return { rows: [{ id: PERFIL_ID }], rowCount: 1 } as never;
      }
      if (sql.includes('SELECT nombre FROM usuarios')) {
        return { rows: [{ nombre: 'Titular' }], rowCount: 1 } as never;
      }
      if (sql.includes('SELECT COUNT(*)')) {
        return { rows: [{ total: '0' }], rowCount: 1 } as never;
      }
      if (sql.includes('INSERT INTO contactos_emergencia')) {
        return {
          rows: [{
            id: 'cnt-1',
            ficha_id: FICHA_ID,
            orden_prioridad: 1,
            nombre: 'Carlos Torres',
            parentesco: 'Esposo',
            telefono_cifrado: encryptField('+593991234567'),
            canal_tipo: 'correo',
            canal_destino_cifrado: encryptField('carlos@test.ec'),
            canal_estado: 'pendiente',
            consentimiento_estado: 'pendiente',
            consentimiento_fecha: null,
            creado_en: '2026-11-25T10:00:00Z',
          }],
          rowCount: 1,
        } as never;
      }
      return { rows: [], rowCount: 0 } as never;
    });

    vi.spyOn(poolModule, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes('SELECT id FROM fichas')) return { rows: [{ id: FICHA_ID }], rowCount: 1 };
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(mockClient as never);
    });

    const res = await request(app)
      .post('/api/v1/contactos')
      .set('Authorization', authHeader())
      .send({
        nombre: 'Carlos Torres',
        parentesco: 'Esposo',
        telefono: '+593991234567',
        canalTipo: 'correo',
        telegramOCorreo: 'carlos@test.ec',
      });

    expect(res.status).toBe(201);
    expect(emailSpy).not.toHaveBeenCalled();
  });

  it('desvincular cédula conserva nombre y fecha confirmados mientras borra cédula, foto y verificación', async () => {
    let executedUpdateSql = '';

    vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string) => {
      if (sql.includes('FROM sesiones')) {
        return { rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }], rowCount: 1 } as never;
      }
      if (sql.includes('FROM perfiles WHERE id = $1')) {
        return { rows: [{ id: PERFIL_ID, usuario_id: USER_ID, nombre: 'JUAN PEREZ' }], rowCount: 1 } as never;
      }
      if (sql.includes('SELECT id FROM perfiles WHERE usuario_id')) {
        return { rows: [{ id: PERFIL_ID }], rowCount: 1 } as never;
      }
      return { rows: [], rowCount: 0 } as never;
    });

    vi.spyOn(poolModule, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes('UPDATE perfiles')) executedUpdateSql = sql;
          if (sql.includes('SELECT cedula_hash')) return { rows: [{ cedula_hash: 'h' }], rowCount: 1 };
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(mockClient as never);
    });

    const res = await request(app)
      .delete('/api/v1/cedula')
      .set('Authorization', authHeader());

    expect(res.status).toBe(200);
    expect(executedUpdateSql).toContain('cedula_cifrada = NULL');
    expect(executedUpdateSql).toContain('foto_cifrada = NULL');
    expect(executedUpdateSql).toContain('cedula_verificada = FALSE');
    expect(executedUpdateSql).not.toContain('fecha_nacimiento_cifrada = NULL');
    expect(executedUpdateSql).not.toContain('nombre = NULL');
  });

  it('documento extranjero se guarda cifrado en documento_extranjero_cifrado', async () => {
    const queries: Array<{ sql: string; params: unknown[] | undefined }> = [];

    vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string, params?: unknown[]) => {
      queries.push({ sql, params });
      if (sql.includes('FROM sesiones')) {
        return { rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }], rowCount: 1 } as never;
      }
      if (sql.includes('FROM perfiles WHERE id = $1')) {
        return { rows: [{ id: PERFIL_ID, usuario_id: USER_ID, nombre: 'Foreign User' }], rowCount: 1 } as never;
      }
      if (sql.includes('SELECT id FROM perfiles WHERE usuario_id')) {
        return { rows: [{ id: PERFIL_ID }], rowCount: 1 } as never;
      }
      if (sql.includes('SELECT * FROM fichas WHERE id = $1')) {
        return {
          rows: [{
            id: FICHA_ID,
            perfil_id: PERFIL_ID,
            confirmada: false,
            idioma_preferido: 'es-EC',
            proxima_revision_meses: 6,
            donante_organos: 'no_declarado',
            seguro_declarado: false,
            actualizada_en: '2026-11-25T12:00:00Z',
          }],
          rowCount: 1,
        } as never;
      }
      if (sql.includes('UPDATE fichas')) {
        return {
          rows: [{
            id: FICHA_ID,
            perfil_id: PERFIL_ID,
            confirmada: false,
            idioma_preferido: 'es-EC',
            proxima_revision_meses: 6,
            donante_organos: 'no_declarado',
            seguro_declarado: false,
            actualizada_en: '2026-11-25T12:00:00Z',
          }],
          rowCount: 1,
        } as never;
      }
      return { rows: [], rowCount: 0 } as never;
    });

    vi.spyOn(poolModule, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes('SELECT id FROM fichas')) return { rows: [{ id: FICHA_ID }], rowCount: 1 };
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(mockClient as never);
    });

    const res = await request(app)
      .put('/api/v1/ficha')
      .set('Authorization', authHeader())
      .send({
        nombre: 'Foreign User',
        documentoExtranjero: 'PASAPORTE-998877',
        tipoSangre: 'O+',
        alergias: [],
        medicamentos: [],
        condiciones: [],
        dispositivosMedicos: [],
        donanteOrganos: 'no_declarado',
        seguroMedico: { aseguradora: '', poliza: '', declarado: false },
        idiomaPreferido: 'es-EC',
        proximaRevisionEnMeses: 6,
      });

    expect(res.status).toBe(200);
    const docQuery = queries.find((q) => q.sql.includes('documento_extranjero_cifrado'));
    expect(docQuery).toBeTruthy();
    expect(String(docQuery?.params?.[0])).not.toContain('PASAPORTE-998877');
  });
});
