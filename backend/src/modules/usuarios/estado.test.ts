import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import * as poolModule from '../../db/pool.js';
import { encryptField, encryptJsonField } from '../../utils/crypto.js';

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

describe('Máquina de estados, consentimientos granulares y snapshot publicado', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/v1/usuarios/yo/estado devuelve cada estado según BD', async () => {
    const scenarios = [
      { verificado: false, confirmada: false, borrador: null, qrs: '0', contactos: '0', expected: 'sin_verificar' },
      { verificado: true, confirmada: false, borrador: null, qrs: '0', contactos: '0', expected: 'verificada' },
      { verificado: true, confirmada: false, borrador: 'enc', qrs: '0', contactos: '0', expected: 'borrador' },
      { verificado: true, confirmada: true, borrador: null, qrs: '0', contactos: '0', expected: 'confirmada' },
      { verificado: true, confirmada: true, borrador: null, qrs: '1', contactos: '0', expected: 'qr_activo' },
      { verificado: true, confirmada: true, borrador: null, qrs: '1', contactos: '1', expected: 'contacto_vinculado' },
    ];

    for (const sc of scenarios) {
      vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string) => {
        if (sql.includes('FROM sesiones')) {
          return { rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }], rowCount: 1 } as never;
        }
        if (sql.includes('SELECT verificado FROM usuarios')) {
          return { rows: [{ verificado: sc.verificado }], rowCount: 1 } as never;
        }
        if (sql.includes('FROM fichas f')) {
          return {
            rows: [{
              id: FICHA_ID,
              confirmada: sc.confirmada,
              borrador_cifrado: sc.borrador,
              borrador_paso: sc.borrador ? 4 : 0,
              tiene_cambios_sin_publicar: false,
            }],
            rowCount: 1,
          } as never;
        }
        if (sql.includes('FROM qr_codigos')) {
          return { rows: [{ total: sc.qrs }], rowCount: 1 } as never;
        }
        if (sql.includes('FROM contactos_emergencia')) {
          return { rows: [{ total: sc.contactos }], rowCount: 1 } as never;
        }
        if (sql.includes('ajustes_usuario')) {
        return { rows: [{ notificar_escaneo: false }], rowCount: 1 } as never;
      }
      if (sql.includes('FROM usuarios')) {
        return { rows: [{ correo: 'u@test.ec', nombre: 'Titular Confirmado', notificar_escaneo: false }], rowCount: 1 } as never;
      }
      return { rows: [], rowCount: 0 } as never;
      });

      const res = await request(app)
        .get('/api/v1/usuarios/yo/estado')
        .set('Authorization', authHeader());

      expect(res.status).toBe(200);
      expect(res.body.estado).toBe(sc.expected);
    }
  });

  it('GET y DELETE /api/v1/usuarios/yo/consentimientos permiten listar y revocar consentimientos', async () => {
    let revoked = false;
    vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string) => {
      if (sql.includes('FROM sesiones')) {
        return { rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }], rowCount: 1 } as never;
      }
      if (sql.includes('UPDATE consentimientos_usuario')) {
        revoked = true;
        return { rows: [], rowCount: 1 } as never;
      }
      if (sql.includes('FROM consentimientos_usuario')) {
        return {
          rows: [
            {
              tipo: 'uso_ia',
              version: 'v1.0-EC-2026',
              aceptado: !revoked,
              aceptado_en: '2026-11-25T10:00:00Z',
              revocado_en: revoked ? '2026-11-25T11:00:00Z' : null,
            },
          ],
          rowCount: 1,
        } as never;
      }
      if (sql.includes('ajustes_usuario')) {
        return { rows: [{ notificar_escaneo: false }], rowCount: 1 } as never;
      }
      if (sql.includes('FROM usuarios')) {
        return { rows: [{ correo: 'u@test.ec', nombre: 'Titular Confirmado', notificar_escaneo: false }], rowCount: 1 } as never;
      }
      return { rows: [], rowCount: 0 } as never;
    });

    const listRes = await request(app)
      .get('/api/v1/usuarios/yo/consentimientos')
      .set('Authorization', authHeader());
    expect(listRes.status).toBe(200);
    expect(listRes.body.consentimientos.find((c: { tipo: string }) => c.tipo === 'uso_ia').aceptado).toBe(true);

    const delRes = await request(app)
      .delete('/api/v1/usuarios/yo/consentimientos/uso_ia')
      .set('Authorization', authHeader());
    expect(delRes.status).toBe(200);
    expect(delRes.body.consentimientos.find((c: { tipo: string }) => c.tipo === 'uso_ia').aceptado).toBe(false);
  });

  it('la ficha pública devuelve siempre la versión publicada y NO refleja ediciones en borrador sin confirmar', async () => {
    const publishedSnapshot = encryptJsonField({
      nombre: 'Titular Confirmado',
      tipoSangre: 'O+',
      alergias: [],
      medicamentos: [],
      condiciones: [],
      dispositivosMedicos: [],
      donanteOrganos: 'no_declarado',
      instruccionesRescatista: 'No declarado',
      seguroMedico: { aseguradora: 'No declarado', poliza: 'No declarado', declarado: false },
    });

    vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string) => {
      if (sql.includes('FROM sesiones')) {
        return { rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }], rowCount: 1 } as never;
      }
      if (sql.includes('FROM perfiles WHERE id = $1')) {
        return { rows: [{ id: PERFIL_ID, usuario_id: USER_ID, nombre: 'Titular Confirmado' }], rowCount: 1 } as never;
      }
      if (sql.includes('SELECT id FROM perfiles WHERE usuario_id')) {
        return { rows: [{ id: PERFIL_ID }], rowCount: 1 } as never;
      }
      if (sql.includes('SELECT * FROM fichas WHERE id = $1')) {
        return {
          rows: [{
            id: FICHA_ID,
            perfil_id: PERFIL_ID,
            confirmada: true,
            nombre_cifrado: encryptField('Titular Confirmado'),
            tipo_sangre_cifrado: encryptField('O+'),
            idioma_preferido: 'es-EC',
            proxima_revision_meses: 6,
            donante_organos: 'no_declarado',
            seguro_declarado: false,
            actualizada_en: '2026-11-25T12:00:00Z',
          }],
          rowCount: 1,
        } as never;
      }
      if (sql.includes('UPDATE fichas') && sql.includes('tiene_cambios_sin_publicar = TRUE')) {
        return {
          rows: [{
            id: FICHA_ID,
            perfil_id: PERFIL_ID,
            confirmada: true,
            tiene_cambios_sin_publicar: true,
            idioma_preferido: 'es-EC',
            proxima_revision_meses: 6,
            donante_organos: 'no_declarado',
            seguro_declarado: false,
            actualizada_en: '2026-11-25T12:05:00Z',
          }],
          rowCount: 1,
        } as never;
      }
      if (sql.includes('FROM qr_codigos q')) {
        return {
          rows: [{
            qr_id: 'qr-1',
            qr_etiqueta: 'Principal',
            perfil_id: PERFIL_ID,
            usuario_id: USER_ID,
            activo: true,
            ficha_id: FICHA_ID,
            confirmada: true,
            nombre_cifrado: encryptField('Titular Confirmado'),
            tipo_sangre_cifrado: encryptField('O+'),
            publicada_cifrada: publishedSnapshot,
            actualizada_en: '2026-11-25T12:00:00Z',
            perfil_nombre: 'Titular Confirmado',
            tipo_sangre_visible: true,
            alergias_visible: false,
            medicamentos_visible: false,
            condiciones_visible: false,
            contacto_emergencia_visible: false,
            seguro_medico_visible: false,
            dispositivos_medicos_visible: false,
            donante_organos_visible: false,
            instrucciones_rescatista_visible: false,
            donante_organos: 'no_declarado',
            seguro_declarado: false,
          }],
          rowCount: 1,
        } as never;
      }
      if (sql.includes('ajustes_usuario')) {
        return { rows: [{ notificar_escaneo: false }], rowCount: 1 } as never;
      }
      if (sql.includes('FROM usuarios')) {
        return { rows: [{ correo: 'u@test.ec', nombre: 'Titular Confirmado', notificar_escaneo: false }], rowCount: 1 } as never;
      }
      return { rows: [], rowCount: 0 } as never;
    });

    vi.spyOn(poolModule, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes('SELECT id FROM fichas')) return { rows: [{ id: FICHA_ID }], rowCount: 1 };
          if (sql.includes('INSERT INTO accesos')) return { rows: [{ id: 'acc-1' }], rowCount: 1 };
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(mockClient as never);
    });

    const editRes = await request(app)
      .put('/api/v1/ficha')
      .set('Authorization', authHeader())
      .send({
        nombre: 'Nombre Editado Sin Confirmar',
        tipoSangre: 'AB-',
        alergias: [],
        medicamentos: [],
        condiciones: [],
        dispositivosMedicos: [],
        donanteOrganos: 'no_declarado',
        instruccionesRescatista: 'No declarado',
        seguroMedico: { aseguradora: '', poliza: '', declarado: false },
        idiomaPreferido: 'es-EC',
        proximaRevisionEnMeses: 6,
      });

    expect(editRes.status).toBe(200);
    expect(editRes.body.tieneCambiosSinPublicar).toBe(true);

    const pubRes = await request(app).get('/api/v1/publico/e/TOKEN123');
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.ficha.nombre).toBe('Titular Confirmado');
    expect(pubRes.body.ficha.tipoSangre).toBe('O+');
  });
});
