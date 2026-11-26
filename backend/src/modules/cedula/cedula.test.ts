import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import * as poolModule from '../../db/pool.js';
import { encryptField, encryptJsonField } from '../../utils/crypto.js';
import {
  resetCedulaRateLimits,
  setCedulaProviderForTest,
} from './cedula.service.js';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const PERFIL_A = '33333333-3333-4333-8333-333333333333';
const SID_A = '44444444-4444-4444-8444-444444444444';

function makeAuthHeader(usuarioId = USER_A): string {
  const token = jwt.sign(
    { sub: usuarioId, sid: SID_A, email: 'test@vida.qr', type: 'access' },
    env.JWT_SECRET,
    { expiresIn: '15m' }
  );
  return `Bearer ${token}`;
}

function buildFullDatoEcPayload() {
  return {
    status: 'ok',
    data: {
      cedula: '1726361957',
      resumen: {
        nombre_completo: 'PEREZ PEREZ JUAN CARLOS',
        condicion_cedula: 'CIUDADANO',
        fecha_nacimiento: '15/04/1995',
        lugar_nacimiento: 'PICHINCHA / QUITO',
        estado_civil: 'CASADO',
        conyuge: 'MARIA LOPEZ',
        genero: 'MASCULINO',
        nacionalidad: 'ECUATORIANA',
        foto_base64: 'data:image/png;base64,FOTO_SECRETA',
        firma_base64: 'FIRMA_SECRETA',
        ruc: '1726361957001',
        razon_social: 'EMPRESA X',
        estado_ruc: 'ACTIVO',
        actividad_economica: 'SERVICIOS',
        puntos_licencia: 30,
        multas_ant_count: 4,
        vehiculos_registrados: ['PBX1234', 'PCQ5678'],
        pensiones_alimenticias_supa: [{ monto: 200 }],
        causas_judiciales_count: 2,
        impedimento_laboral: false,
        titulos_registrados: ['INGENIERO'],
      },
      modulos: {
        registro_civil: true,
        sri_ruc: true,
        sri_vehicular: true,
        ant: true,
        supa: true,
        funcion_judicial: true,
        senescyt: true,
        supercias: false,
      },
    },
  };
}

describe('Módulo Cédula (validación, minimización, verificación, IDOR, duplicados)', () => {
  const app = createApp();
  let queryCalls: Array<{ sql: string; params: unknown[] | undefined }> = [];

  beforeEach(() => {
    resetCedulaRateLimits();
    setCedulaProviderForTest(null);
    vi.restoreAllMocks();
    queryCalls = [];

    vi.spyOn(poolModule, 'query').mockImplementation(
      async (sql: string, params?: unknown[]) => {
        queryCalls.push({ sql, params });
        if (sql.includes('FROM sesiones')) {
          return {
            rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }],
            rowCount: 1,
          } as never;
        }
        if (sql.includes('FROM perfiles WHERE id = $1')) {
          return {
            rows: [{ id: PERFIL_A, usuario_id: USER_A, nombre: 'Titular' }],
            rowCount: 1,
          } as never;
        }
        if (sql.includes('SELECT id FROM perfiles WHERE usuario_id')) {
          return { rows: [{ id: PERFIL_A }], rowCount: 1 } as never;
        }
        if (sql.includes('FROM cedula_vehiculos_sugeridos')) {
          return {
            rows: [
              {
                placas_cifradas: encryptJsonField(['PBX1234', 'PCQ5678']),
                expira_en: new Date(Date.now() + 3600000).toISOString(),
              },
            ],
            rowCount: 1,
          } as never;
        }
        return { rows: [], rowCount: 0 } as never;
      }
    );
  });

  it('cédula inválida es rechazada por Zod/módulo 10 SIN llamar a la API externa', async () => {
    const providerSpy = vi.fn();
    setCedulaProviderForTest(providerSpy);

    const res = await request(app)
      .post('/api/v1/cedula/consultar')
      .set('Authorization', makeAuthHeader())
      .send({
        cedula: '1726361958', // dígito verificador incorrecto
        fecha_nacimiento: '15/04/1995',
        perfil_id: PERFIL_A,
      });

    expect(res.status).toBe(400);
    expect(providerSpy).not.toHaveBeenCalled();
  });

  it('fecha de nacimiento incorrecta devuelve error genérico sin revelar datos y bloquea tras 3 fallos', async () => {
    setCedulaProviderForTest(async () => buildFullDatoEcPayload());

    for (let i = 0; i < 3; i += 1) {
      const res = await request(app)
        .post('/api/v1/cedula/consultar')
        .set('Authorization', makeAuthHeader())
        .send({
          cedula: '1726361957',
          fecha_nacimiento: '01/01/1980',
          perfil_id: PERFIL_A,
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toBe('No pudimos verificar estos datos.');
      expect(JSON.stringify(res.body)).not.toContain('PEREZ');
      expect(JSON.stringify(res.body)).not.toContain('15/04/1995');
    }

    const lockedRes = await request(app)
      .post('/api/v1/cedula/consultar')
      .set('Authorization', makeAuthHeader())
      .send({
        cedula: '1726361957',
        fecha_nacimiento: '15/04/1995',
        perfil_id: PERFIL_A,
      });

    expect(lockedRes.status).toBe(423);
  });

  it('nunca devuelve campos descartados, no guarda payload completo en BD ni logs, y foto solo si incluir_foto=true', async () => {
    const logSpy = vi.spyOn(console, 'log');
    const infoSpy = vi.spyOn(console, 'info');
    setCedulaProviderForTest(async () => buildFullDatoEcPayload());

    const sinFoto = await request(app)
      .post('/api/v1/cedula/consultar')
      .set('Authorization', makeAuthHeader())
      .send({
        cedula: '1726361957',
        fecha_nacimiento: '15/04/1995',
        perfil_id: PERFIL_A,
      });

    expect(sinFoto.status).toBe(200);
    expect(sinFoto.body.token_verificacion).toBeTruthy();
    expect(sinFoto.body.vistaPrevia.nombre_completo).toBe('PEREZ PEREZ JUAN CARLOS');
    expect(sinFoto.body.vistaPrevia.vehiculos_registrados).toEqual(['PBX1234', 'PCQ5678']);
    expect(sinFoto.body.vistaPrevia.foto_base64).toBeUndefined();

    const bodyJson = JSON.stringify(sinFoto.body);
    for (const forbiddenField of [
      'causas_judiciales',
      'pensiones_alimenticias',
      'multas_ant',
      'firma_base64',
      'ruc',
      'conyuge',
      'titulos_registrados',
      'modulos',
    ]) {
      expect(bodyJson).not.toContain(forbiddenField);
    }

    // Verificar que ningún log ni query SQL incluya campos sensibles ni cédula en claro en auditoría
    const allQueriesJson = JSON.stringify(queryCalls);
    expect(allQueriesJson).not.toContain('causas_judiciales');
    expect(allQueriesJson).not.toContain('pensiones_alimenticias');
    expect(allQueriesJson).not.toContain('1726361957');
    expect(logSpy).not.toHaveBeenCalled();
    expect(infoSpy).not.toHaveBeenCalled();

    const conFoto = await request(app)
      .post('/api/v1/cedula/consultar')
      .set('Authorization', makeAuthHeader())
      .send({
        cedula: '1726361957',
        fecha_nacimiento: '15/04/1995',
        perfil_id: PERFIL_A,
        incluir_foto: true,
      });

    expect(conFoto.status).toBe(200);
    expect(conFoto.body.vistaPrevia.foto_base64).toBe(
      'data:image/png;base64,FOTO_SECRETA'
    );
  });

  it('aplica rate limit de 5 consultas por hora por usuario', async () => {
    setCedulaProviderForTest(async () => buildFullDatoEcPayload());

    for (let i = 0; i < 5; i += 1) {
      const ok = await request(app)
        .post('/api/v1/cedula/consultar')
        .set('Authorization', makeAuthHeader())
        .send({
          cedula: '1726361957',
          fecha_nacimiento: '15/04/1995',
          perfil_id: PERFIL_A,
        });
      expect(ok.status).toBe(200);
    }

    const limited = await request(app)
      .post('/api/v1/cedula/consultar')
      .set('Authorization', makeAuthHeader())
      .send({
        cedula: '1726361957',
        fecha_nacimiento: '15/04/1995',
        perfil_id: PERFIL_A,
      });
    expect(limited.status).toBe(429);
  });

  it('si la API externa cae devuelve 502 claro sin romper el flujo', async () => {
    setCedulaProviderForTest(async () => {
      throw new Error('ECONNREFUSED');
    });

    const res = await request(app)
      .post('/api/v1/cedula/consultar')
      .set('Authorization', makeAuthHeader())
      .send({
        cedula: '1726361957',
        fecha_nacimiento: '15/04/1995',
        perfil_id: PERFIL_A,
      });

    expect(res.status).toBe(502);
  });

  it('bloquea IDOR: otro usuario no puede usar el token de verificación', async () => {
    const tokenPayload = encryptJsonField({
      cedula: '1726361957',
      nombre_completo: 'PEREZ PEREZ JUAN CARLOS',
      fecha_nacimiento: '15/04/1995',
      edad: 31,
      genero: 'MASCULINO',
      nacionalidad: 'ECUATORIANA',
      vehiculos_registrados: [],
    });

    vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string) => {
      if (sql.includes('FROM sesiones')) {
        return {
          rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }],
          rowCount: 1,
        } as never;
      }
      if (sql.includes('FROM cedula_verificacion_tokens')) {
        return {
          rows: [
            {
              id: 'tok-1',
              usuario_id: USER_A,
              perfil_id: PERFIL_A,
              payload_cifrado: tokenPayload,
              incluir_foto: false,
              usado: false,
              expira_en: new Date(Date.now() + 600000).toISOString(),
            },
          ],
          rowCount: 1,
        } as never;
      }
      return { rows: [], rowCount: 0 } as never;
    });

    const res = await request(app)
      .post('/api/v1/cedula/confirmar')
      .set('Authorization', makeAuthHeader(USER_B))
      .send({ token_verificacion: 'token_valido_de_usuario_a_123456' });

    expect(res.status).toBe(403);
  });

  it('detecta duplicado en otra cuenta sin revelar a quién pertenece y marca para revisión', async () => {
    const tokenPayload = encryptJsonField({
      cedula: '1726361957',
      nombre_completo: 'PEREZ PEREZ JUAN CARLOS',
      fecha_nacimiento: '15/04/1995',
      edad: 31,
      genero: 'MASCULINO',
      nacionalidad: 'ECUATORIANA',
      vehiculos_registrados: [],
    });

    vi.spyOn(poolModule, 'query').mockImplementation(async (sql: string) => {
      if (sql.includes('FROM sesiones')) {
        return {
          rows: [{ revocada: false, expira_en: new Date(Date.now() + 60000).toISOString() }],
          rowCount: 1,
        } as never;
      }
      if (sql.includes('FROM cedula_verificacion_tokens')) {
        return {
          rows: [
            {
              id: 'tok-1',
              usuario_id: USER_A,
              perfil_id: PERFIL_A,
              payload_cifrado: tokenPayload,
              incluir_foto: false,
              usado: false,
              expira_en: new Date(Date.now() + 600000).toISOString(),
            },
          ],
          rowCount: 1,
        } as never;
      }
      return { rows: [], rowCount: 0 } as never;
    });

    vi.spyOn(poolModule, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes('UPDATE cedula_verificacion_tokens')) {
            return { rows: [{ id: 'tok-1' }], rowCount: 1 };
          }
          if (sql.includes('SELECT nombre, es_principal FROM perfiles')) {
            return { rows: [{ nombre: 'Titular', es_principal: true }], rowCount: 1 };
          }
          if (sql.includes('SELECT id FROM perfiles') && sql.includes('usuario_id <>')) {
            return { rows: [{ id: 'otro-perfil-secreto' }], rowCount: 1 };
          }
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(mockClient as never);
    });

    const res = await request(app)
      .post('/api/v1/cedula/confirmar')
      .set('Authorization', makeAuthHeader(USER_A))
      .send({ token_verificacion: 'token_valido_de_usuario_a_123456' });

    expect(res.status).toBe(200);
    expect(res.body.duplicadoDetectado).toBe(true);
    expect(res.body.requiereRevision).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('otro-perfil-secreto');
  });

  it('devuelve vehículos sugeridos, permite rechazarlos y permite desvincular con DELETE /cedula', async () => {
    const sugRes = await request(app)
      .get('/api/v1/cedula/vehiculos-sugeridos')
      .set('Authorization', makeAuthHeader());
    expect(sugRes.status).toBe(200);
    expect(sugRes.body.placas).toEqual(['PBX1234', 'PCQ5678']);

    const rejRes = await request(app)
      .delete('/api/v1/cedula/vehiculos-sugeridos')
      .set('Authorization', makeAuthHeader());
    expect(rejRes.status).toBe(204);

    vi.spyOn(poolModule, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes('SELECT cedula_hash FROM perfiles')) {
            return { rows: [{ cedula_hash: encryptField('hash') }], rowCount: 1 };
          }
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(mockClient as never);
    });

    const delRes = await request(app)
      .delete('/api/v1/cedula')
      .set('Authorization', makeAuthHeader());
    expect(delRes.status).toBe(200);
    expect(delRes.body.desvinculada).toBe(true);
  });
});
