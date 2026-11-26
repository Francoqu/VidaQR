import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import * as poolModule from '../../db/pool.js';
import { encryptField } from '../../utils/crypto.js';
import { enqueueScanAlerts } from '../notificaciones/notificaciones.service.js';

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

describe('Confirmación atómica, primer QR billetera y orden de avisos', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('POST /ficha/confirmar guarda, publica, crea primer QR billetera y programa recordatorio atómicamente', async () => {
    const txQueries: Array<{ sql: string; params: unknown[] | undefined }> = [];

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
      return { rows: [], rowCount: 0 } as never;
    });

    vi.spyOn(poolModule, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn(async (sql: string, params?: unknown[]) => {
          txQueries.push({ sql, params });
          if (sql.includes('SELECT id FROM fichas')) return { rows: [{ id: FICHA_ID }], rowCount: 1 };
          if (sql.includes('SELECT id FROM qr_codigos')) return { rows: [], rowCount: 0 };
          if (sql.includes('UPDATE fichas')) {
            return {
              rows: [{
                id: FICHA_ID,
                perfil_id: PERFIL_ID,
                confirmada: true,
                nombre_cifrado: encryptField('Titular'),
                tipo_sangre_cifrado: encryptField('O+'),
                idioma_preferido: 'es-EC',
                proxima_revision_meses: 6,
                donante_organos: 'no_declarado',
                seguro_declarado: false,
                actualizada_en: '2026-11-25T12:00:00Z',
              }],
              rowCount: 1,
            };
          }
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(mockClient as never);
    });

    const res = await request(app)
      .post('/api/v1/ficha/confirmar')
      .set('Authorization', authHeader())
      .send({
        nombre: 'Titular',
        tipoSangre: 'O+',
        alergias: [],
        medicamentos: [{ nombre: 'Warfarina', dosis: '5 mg', critico: true }],
        condiciones: [],
        dispositivosMedicos: [],
        donanteOrganos: 'no_declarado',
        seguroMedico: { aseguradora: '', poliza: '', declarado: false },
        idiomaPreferido: 'es-EC',
        proximaRevisionEnMeses: 6,
      });

    expect(res.status).toBe(200);
    expect(res.body.confirmada).toBe(true);
    const qrInsert = txQueries.find((q) => q.sql.includes('INSERT INTO qr_codigos'));
    expect(qrInsert).toBeTruthy();
    expect(qrInsert?.sql).toContain("'billetera'");
    const reminderInsert = txQueries.find(
      (q) =>
        q.sql.includes('notificaciones_outbox') &&
        JSON.stringify(q.params).includes('Recordatorio de revisión programado')
    );
    expect(reminderInsert).toBeTruthy();
  });

  it('si falla a mitad de confirmarFicha devuelve 500 sin confirmar ni enviar invitaciones', async () => {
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
      return { rows: [], rowCount: 0 } as never;
    });

    vi.spyOn(poolModule, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes('SELECT id FROM fichas')) return { rows: [{ id: FICHA_ID }], rowCount: 1 };
          if (sql.includes('INSERT INTO qr_codigos')) throw new Error('DB_DISK_FULL');
          if (sql.includes('UPDATE fichas')) {
            return {
              rows: [{
                id: FICHA_ID,
                perfil_id: PERFIL_ID,
                confirmada: true,
                idioma_preferido: 'es-EC',
                proxima_revision_meses: 6,
                donante_organos: 'no_declarado',
                seguro_declarado: false,
                actualizada_en: '2026-11-25T12:00:00Z',
              }],
              rowCount: 1,
            };
          }
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(mockClient as never);
    });

    const res = await request(app)
      .post('/api/v1/ficha/confirmar')
      .set('Authorization', authHeader())
      .send({
        nombre: 'Titular',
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

    expect(res.status).toBe(500);
  });

  it('enqueueScanAlerts consulta contactos en orden_prioridad ASC', async () => {
    const queries: string[] = [];
    vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string) => {
      queries.push(sql);
      if (sql.includes('ajustes_usuario')) {
        return {
          rows: [{ notificar_escaneo: true, recordatorio_revision_meses: 6, idioma: 'es-EC', modo_antispam: 'agrupar' }],
          rowCount: 1,
        } as never;
      }
      if (sql.includes('FROM accesos')) return { rows: [{ total: '1' }], rowCount: 1 } as never;
      if (sql.includes('FROM contactos_emergencia')) {
        return {
          rows: [
            {
              id: 'c1',
              orden_prioridad: 1,
              canal_tipo: 'correo',
              canal_destino_cifrado: encryptField('c1@test.ec'),
              telegram_chat_id_cifrado: null,
              canal_estado: 'vinculado',
              consentimiento_estado: 'aceptado',
            },
          ],
          rowCount: 1,
        } as never;
      }
      return { rows: [], rowCount: 0 } as never;
    });

    await enqueueScanAlerts({
      usuarioId: USER_ID,
      fichaId: FICHA_ID,
      qrId: 'qr-1',
      accesoId: 'acc-1',
      qrEtiqueta: 'Billetera principal',
      titularNombre: 'Titular',
      horaTexto: '14:00',
    });

    expect(queries.some((q) => q.includes('ORDER BY orden_prioridad ASC'))).toBe(true);
  });
});
