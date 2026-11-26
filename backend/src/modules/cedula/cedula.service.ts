import { env } from '../../config/env.js';
import { query, withTransaction } from '../../db/pool.js';
import {
  calcularIndiceCiegoCedula,
  enmascararCedula,
  validarCedulaEcuatoriana,
} from '../../utils/cedula.js';
import {
  decryptField,
  decryptJsonField,
  encryptField,
  encryptJsonField,
  generateSecureToken,
  hashIp,
  sha256Hex,
} from '../../utils/crypto.js';
import {
  AppError,
  badRequest,
  forbidden,
  notFound,
  tooManyRequests,
} from '../../utils/errors.js';
import {
  assertPerfilOwnership,
  ensureFichaForPerfil,
  getActivePerfilId,
} from '../perfiles/perfiles.service.js';
import type { ConfirmarCedulaInput, ConsultarCedulaInput } from './cedula.schemas.js';
import {
  type DatosCedulaMinimizados,
  mapearRespuestaCedulaProveedor,
} from './mapeo.js';

export type CedulaProviderFn = (cedula: string) => Promise<unknown>;

interface RateBucket {
  count: number;
  resetAt: number;
}

interface FailureLock {
  failures: number;
  lockedUntil: number;
}

const userHourBuckets = new Map<string, RateBucket>();
const ipDayBuckets = new Map<string, RateBucket>();
const dateFailureLocks = new Map<string, FailureLock>();

let providerOverride: CedulaProviderFn | null = null;

export function setCedulaProviderForTest(fn: CedulaProviderFn | null): void {
  providerOverride = fn;
}

export function resetCedulaRateLimits(): void {
  userHourBuckets.clear();
  ipDayBuckets.clear();
  dateFailureLocks.clear();
}

function getBlindIndexKey(): string {
  return env.CEDULA_HASH_KEY || env.FIELD_ENCRYPTION_KEY;
}

function checkWindowLimit(
  store: Map<string, RateBucket>,
  key: string,
  limit: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const current = store.get(key);
  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) {
    return false;
  }
  current.count += 1;
  return true;
}

function assertNotLocked(lockKey: string): void {
  const entry = dateFailureLocks.get(lockKey);
  if (entry && entry.lockedUntil > Date.now()) {
    throw new AppError(
      423,
      'CEDULA_VERIFICACION_BLOQUEADA',
      'Demasiados intentos fallidos de verificación. Intenta nuevamente en 15 minutos.'
    );
  }
}

function registerDateFailure(lockKey: string): void {
  const now = Date.now();
  const current = dateFailureLocks.get(lockKey);
  const nextFailures =
    !current || (current.lockedUntil > 0 && current.lockedUntil <= now)
      ? 1
      : current.failures + 1;
  const lockedUntil = nextFailures >= 3 ? now + 15 * 60 * 1000 : 0;
  dateFailureLocks.set(lockKey, { failures: nextFailures, lockedUntil });
}

function clearDateFailures(lockKey: string): void {
  dateFailureLocks.delete(lockKey);
}

function buildMockResponse(cedula: string): unknown {
  if (cedula === '1726361957') {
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
          foto_base64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
          firma_base64: 'SENSIBLE_NO_USAR',
          ruc: '1726361957001',
          razon_social: 'COMERCIAL EJEMPLO',
          estado_ruc: 'ACTIVO',
          actividad_economica: 'SERVICIOS',
          puntos_licencia: 30,
          multas_ant_count: 2,
          vehiculos_registrados: ['PBX1234', 'PCQ5678'],
          pensiones_alimenticias_supa: [{ monto: 120 }],
          causas_judiciales_count: 1,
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

  return {
    status: 'ok',
    data: {
      cedula,
      resumen: {
        nombre_completo: 'CIUDADANO DEMO ECUADOR',
        fecha_nacimiento: '01/01/1990',
        genero: 'FEMENINO',
        nacionalidad: 'ECUATORIANA',
        vehiculos_registrados: [],
        causas_judiciales_count: 0,
        pensiones_alimenticias_supa: [],
      },
    },
  };
}

async function fetchFromDatoEcWithRetry(cedula: string): Promise<unknown> {
  if (!providerOverride && env.CEDULA_API_MODE === 'mock') {
    return buildMockResponse(cedula);
  }
  if (!providerOverride && (!env.CEDULA_API_URL || !env.CEDULA_API_KEY)) {
    throw new AppError(
      502,
      'CEDULA_PROVEEDOR_NO_CONFIGURADO',
      'El servicio de consulta de cédula no está configurado.'
    );
  }

  const baseUrl = env.CEDULA_API_URL.replace(/\/+$/, '');
  const url = `${baseUrl}/${encodeURIComponent(cedula)}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.CEDULA_API_TIMEOUT_MS);
    try {
      if (providerOverride) {
        return await providerOverride(cedula);
      }

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'x-api-key': env.CEDULA_API_KEY,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (response.status === 404) {
        throw notFound(
          'No encontramos información para esa cédula.',
          'CEDULA_NO_ENCONTRADA'
        );
      }

      if (!response.ok) {
        if (response.status >= 500 && attempt === 0) {
          lastError = new Error(`HTTP_${response.status}`);
          continue;
        }
        throw new AppError(
          502,
          'CEDULA_PROVEEDOR_NO_DISPONIBLE',
          'El servicio de consulta de cédula no está disponible en este momento. Puedes llenar tu ficha manualmente.'
        );
      }

      return await response.json();
    } catch (err) {
      if (err instanceof AppError) throw err;
      lastError = err;
      if (attempt === 0) continue;
    } finally {
      clearTimeout(timer);
    }
  }

  void lastError;
  throw new AppError(
    502,
    'CEDULA_PROVEEDOR_NO_DISPONIBLE',
    'El servicio de consulta de cédula no respondió a tiempo. Puedes llenar tu ficha manualmente.'
  );
}

async function registrarAuditoria(params: {
  usuarioId: string;
  perfilId: string | null;
  cedulaHash: string;
  ipHash: string;
  resultado: string;
}): Promise<void> {
  await query(
    `INSERT INTO cedula_auditoria (usuario_id, perfil_id, cedula_hash, ip_hash, resultado)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      params.usuarioId,
      params.perfilId,
      params.cedulaHash,
      params.ipHash,
      params.resultado,
    ]
  );
}

interface PayloadTokenVerificacion extends DatosCedulaMinimizados {
  cedula: string;
}

export async function consultarCedula(params: {
  usuarioId: string;
  ip: string;
  input: ConsultarCedulaInput;
}) {
  const { usuarioId, ip, input } = params;
  if (!validarCedulaEcuatoriana(input.cedula)) {
    throw badRequest('La cédula ecuatoriana ingresada no es válida.', 'CEDULA_INVALIDA');
  }

  await assertPerfilOwnership(input.perfil_id, usuarioId);

  const ipHashed = hashIp(ip);
  const lockKey = `${usuarioId}:${input.perfil_id}`;
  assertNotLocked(lockKey);

  const userAllowed = checkWindowLimit(
    userHourBuckets,
    usuarioId,
    5,
    60 * 60 * 1000
  );
  if (!userAllowed) {
    throw tooManyRequests(
      'Alcanzaste el límite de 5 consultas de cédula por hora.',
      'CEDULA_RATE_LIMIT_USUARIO'
    );
  }

  const ipAllowed = checkWindowLimit(
    ipDayBuckets,
    ipHashed,
    20,
    24 * 60 * 60 * 1000
  );
  if (!ipAllowed) {
    throw tooManyRequests(
      'Se alcanzó el límite diario de consultas desde esta dirección.',
      'CEDULA_RATE_LIMIT_IP'
    );
  }

  const cedulaHash = calcularIndiceCiegoCedula(input.cedula, getBlindIndexKey());

  let rawResponse: unknown;
  try {
    rawResponse = await fetchFromDatoEcWithRetry(input.cedula);
  } catch (err) {
    await registrarAuditoria({
      usuarioId,
      perfilId: input.perfil_id,
      cedulaHash,
      ipHash: ipHashed,
      resultado: 'error_proveedor',
    });
    throw err;
  }

  let mapped: DatosCedulaMinimizados;
  try {
    mapped = mapearRespuestaCedulaProveedor(rawResponse, {
      incluirFoto: input.incluir_foto,
    });
  } catch {
    await registrarAuditoria({
      usuarioId,
      perfilId: input.perfil_id,
      cedulaHash,
      ipHash: ipHashed,
      resultado: 'formato_inesperado',
    });
    throw new AppError(
      502,
      'CEDULA_FORMATO_INESPERADO',
      'El servicio externo devolvió una respuesta con formato inesperado.'
    );
  }

  // Verificación de titularidad por fecha de nacimiento
  if (mapped.fecha_nacimiento !== input.fecha_nacimiento.trim()) {
    registerDateFailure(lockKey);
    await registrarAuditoria({
      usuarioId,
      perfilId: input.perfil_id,
      cedulaHash,
      ipHash: ipHashed,
      resultado: 'fecha_no_coincide',
    });
    throw forbidden('No pudimos verificar estos datos.', 'CEDULA_VERIFICACION_FALLIDA');
  }

  clearDateFailures(lockKey);

  const rawToken = generateSecureToken(24);
  const tokenHash = sha256Hex(rawToken);
  const payload: PayloadTokenVerificacion = {
    cedula: input.cedula.trim(),
    ...mapped,
  };
  const payloadCifrado = encryptJsonField(payload);

  await query(
    `INSERT INTO cedula_verificacion_tokens
       (token_hash, usuario_id, perfil_id, payload_cifrado, incluir_foto, expira_en)
     VALUES ($1, $2, $3, $4, $5, now() + interval '10 minutes')`,
    [tokenHash, usuarioId, input.perfil_id, payloadCifrado, input.incluir_foto]
  );

  await registrarAuditoria({
    usuarioId,
    perfilId: input.perfil_id,
    cedulaHash,
    ipHash: ipHashed,
    resultado: 'verificada',
  });

  return {
    token_verificacion: rawToken,
    expira_en_segundos: 600,
    vistaPrevia: mapped,
  };
}

export async function confirmarCedula(params: {
  usuarioId: string;
  ip: string;
  input: ConfirmarCedulaInput;
}) {
  const { usuarioId, ip, input } = params;
  const tokenHash = sha256Hex(input.token_verificacion);
  const ipHashed = hashIp(ip);

  const tokenRes = await query<{
    id: string;
    usuario_id: string;
    perfil_id: string;
    payload_cifrado: string;
    incluir_foto: boolean;
    usado: boolean;
    expira_en: string;
  }>(
    `SELECT id, usuario_id, perfil_id, payload_cifrado, incluir_foto, usado, expira_en
     FROM cedula_verificacion_tokens
     WHERE token_hash = $1`,
    [tokenHash]
  );

  const tokenRow = tokenRes.rows[0];
  if (!tokenRow) {
    throw notFound('Token de verificación no encontrado o expirado.', 'TOKEN_INVALIDO');
  }
  if (tokenRow.usuario_id !== usuarioId) {
    throw forbidden('No puedes utilizar un token que pertenece a otro usuario.', 'FORBIDDEN');
  }
  if (tokenRow.usado || new Date(tokenRow.expira_en) <= new Date()) {
    throw badRequest('El token de verificación ya fue usado o expiró.', 'TOKEN_EXPIRADO');
  }

  const payload = decryptJsonField<PayloadTokenVerificacion>(tokenRow.payload_cifrado);
  const cedulaHash = calcularIndiceCiegoCedula(payload.cedula, getBlindIndexKey());

  return withTransaction(async (client) => {
    const consumeRes = await client.query<{ id: string }>(
      `UPDATE cedula_verificacion_tokens
       SET usado = TRUE
       WHERE id = $1 AND usado = FALSE
       RETURNING id`,
      [tokenRow.id]
    );
    if (consumeRes.rowCount === 0) {
      throw badRequest('El token de verificación ya fue utilizado.', 'TOKEN_USADO');
    }

    const perfilRes = await client.query<{ nombre: string; es_principal?: boolean }>(
      `SELECT nombre, es_principal FROM perfiles WHERE id = $1 AND usuario_id = $2`,
      [tokenRow.perfil_id, usuarioId]
    );
    const perfilActual = perfilRes.rows[0];
    if (!perfilActual) {
      throw notFound('Perfil no encontrado.');
    }

    // Verificar duplicado en otra cuenta sin revelar a quién pertenece
    const dupRes = await client.query<{ id: string }>(
      `SELECT id FROM perfiles
       WHERE cedula_hash = $1 AND usuario_id <> $2
       LIMIT 1`,
      [cedulaHash, usuarioId]
    );

    let avisoFamiliarDuplicado: string | undefined;
    if (dupRes.rowCount && dupRes.rowCount > 0) {
      await client.query(
        `UPDATE perfiles
         SET cedula_revision_duplicado = TRUE, actualizado_en = now()
         WHERE id = $1`,
        [tokenRow.perfil_id]
      );
      await client.query(
        `INSERT INTO cedula_auditoria (usuario_id, perfil_id, cedula_hash, ip_hash, resultado)
         VALUES ($1, $2, $3, $4, 'duplicado_detectado')`,
        [usuarioId, tokenRow.perfil_id, cedulaHash, ipHashed]
      );

      if (perfilActual.es_principal !== false) {
        return {
          confirmada: false,
          duplicadoDetectado: true,
          requiereRevision: true,
          mensaje:
            'Esta cédula ya fue asociada previamente. Tu solicitud quedó marcada para revisión sin revelar datos de terceros.',
        };
      }

      // Perfil familiar: puede coexistir con la cuenta propia de esa persona; avisar sin bloquear ni revelar terceros
      avisoFamiliarDuplicado =
        'Esta cédula ya existe en otra cuenta. El perfil familiar se vinculó igualmente sin revelar información de terceros.';
    }

    const fichaId = await ensureFichaForPerfil(
      client,
      tokenRow.perfil_id,
      perfilActual.nombre
    );
    const fichaRes = await client.query<{ nombre_cifrado: string | null }>(
      `SELECT nombre_cifrado FROM fichas WHERE id = $1`,
      [fichaId]
    );
    const nombreFichaActual = fichaRes.rows[0]?.nombre_cifrado
      ? decryptField(fichaRes.rows[0].nombre_cifrado).trim()
      : perfilActual.nombre.trim();

    const tieneNombreManualDistinto =
      Boolean(nombreFichaActual) &&
      nombreFichaActual !== 'Titular' &&
      nombreFichaActual !== 'Nuevo perfil' &&
      nombreFichaActual.toUpperCase() !== payload.nombre_completo.toUpperCase();

    let conflictoNombre:
      | { actual: string; verificado: string; mensaje: string }
      | undefined;
    let actualizarNombre = true;

    if (tieneNombreManualDistinto) {
      if (input.conservar_nombre_actual === false) {
        actualizarNombre = true;
      } else {
        actualizarNombre = false;
        if (input.conservar_nombre_actual === undefined) {
          conflictoNombre = {
            actual: nombreFichaActual,
            verificado: payload.nombre_completo,
            mensaje:
              'Ya tienes un nombre escrito manualmente; conservamos tu texto actual. Puedes elegir cuál conservar.',
          };
        }
      }
    }

    const fotoCifrada =
      input.autorizar_foto && tokenRow.incluir_foto && payload.foto_base64
        ? encryptField(payload.foto_base64)
        : null;

    await client.query(
      `UPDATE perfiles
       SET nombre = CASE WHEN $1 THEN $2 ELSE nombre END,
           cedula_cifrada = $3,
           cedula_hash = $4,
           fecha_nacimiento_cifrada = $5,
           edad = $6,
           edad_calculada_en = CURRENT_DATE,
           genero = $7,
           nacionalidad = $8,
           foto_cifrada = COALESCE($9, foto_cifrada),
           cedula_verificada = TRUE,
           cedula_verificada_en = now(),
           cedula_proveedor = 'datoec',
           cedula_revision_duplicado = FALSE,
           actualizado_en = now()
       WHERE id = $10`,
      [
        actualizarNombre,
        payload.nombre_completo,
        encryptField(payload.cedula),
        cedulaHash,
        encryptField(payload.fecha_nacimiento),
        payload.edad,
        payload.genero,
        payload.nacionalidad,
        fotoCifrada,
        tokenRow.perfil_id,
      ]
    );

    if (actualizarNombre) {
      await client.query(
        `UPDATE fichas SET nombre_cifrado = $1, actualizada_en = now() WHERE id = $2`,
        [encryptField(payload.nombre_completo), fichaId]
      );
    }

    if (payload.vehiculos_registrados.length > 0) {
      await client.query(
        `INSERT INTO cedula_vehiculos_sugeridos
           (usuario_id, perfil_id, placas_cifradas, expira_en)
         VALUES ($1, $2, $3, now() + interval '30 days')
         ON CONFLICT (perfil_id) DO UPDATE
         SET placas_cifradas = EXCLUDED.placas_cifradas,
             expira_en = EXCLUDED.expira_en,
             creado_en = now()`,
        [
          usuarioId,
          tokenRow.perfil_id,
          encryptJsonField(payload.vehiculos_registrados),
        ]
      );
    }

    await client.query(
      `INSERT INTO cedula_auditoria (usuario_id, perfil_id, cedula_hash, ip_hash, resultado)
       VALUES ($1, $2, $3, $4, 'confirmada')`,
      [usuarioId, tokenRow.perfil_id, cedulaHash, ipHashed]
    );

    return {
      confirmada: true,
      duplicadoDetectado: Boolean(avisoFamiliarDuplicado),
      ...(avisoFamiliarDuplicado ? { avisoFamiliarDuplicado } : {}),
      perfilId: tokenRow.perfil_id,
      cedulaEnmascarada: enmascararCedula(payload.cedula),
      cedulaVerificada: true,
      fotoGuardada: Boolean(fotoCifrada),
      vehiculosSugeridosCount: payload.vehiculos_registrados.length,
      ...(conflictoNombre ? { conflictoNombre } : {}),
    };
  });
}

export async function desvincularCedula(params: {
  usuarioId: string;
  ip: string;
  perfilIdInput?: string;
}): Promise<{ desvinculada: boolean; perfilId: string }> {
  const perfilId = params.perfilIdInput ?? (await getActivePerfilId(params.usuarioId));
  await assertPerfilOwnership(perfilId, params.usuarioId);
  const ipHashed = hashIp(params.ip);

  return withTransaction(async (client) => {
    const existing = await client.query<{ cedula_hash: string | null }>(
      `SELECT cedula_hash FROM perfiles WHERE id = $1`,
      [perfilId]
    );
    const cedulaHash = existing.rows[0]?.cedula_hash ?? 'none';

    // Al desvincular se borran cédula, foto, bandera de verificación y placas sugeridas.
    // El nombre y la fecha ya confirmados quedan como datos editables.
    await client.query(
      `UPDATE perfiles
       SET cedula_cifrada = NULL,
           cedula_hash = NULL,
           foto_cifrada = NULL,
           cedula_verificada = FALSE,
           cedula_verificada_en = NULL,
           cedula_proveedor = NULL,
           cedula_revision_duplicado = FALSE,
           actualizado_en = now()
       WHERE id = $1`,
      [perfilId]
    );

    await client.query(
      `DELETE FROM cedula_vehiculos_sugeridos WHERE perfil_id = $1`,
      [perfilId]
    );
    await client.query(
      `DELETE FROM cedula_verificacion_tokens WHERE perfil_id = $1`,
      [perfilId]
    );
    await client.query(
      `INSERT INTO cedula_auditoria (usuario_id, perfil_id, cedula_hash, ip_hash, resultado)
       VALUES ($1, $2, $3, $4, 'desvinculada')`,
      [params.usuarioId, perfilId, cedulaHash, ipHashed]
    );

    return { desvinculada: true, perfilId };
  });
}

export async function obtenerVehiculosSugeridos(params: {
  usuarioId: string;
  perfilIdInput?: string;
}): Promise<{ perfilId: string; placas: string[] }> {
  const perfilId = params.perfilIdInput ?? (await getActivePerfilId(params.usuarioId));
  await assertPerfilOwnership(perfilId, params.usuarioId);

  const res = await query<{ placas_cifradas: string; expira_en: string }>(
    `SELECT placas_cifradas, expira_en
     FROM cedula_vehiculos_sugeridos
     WHERE perfil_id = $1 AND usuario_id = $2`,
    [perfilId, params.usuarioId]
  );
  const row = res.rows[0];
  if (!row || new Date(row.expira_en) <= new Date()) {
    if (row) {
      await query(`DELETE FROM cedula_vehiculos_sugeridos WHERE perfil_id = $1`, [
        perfilId,
      ]);
    }
    return { perfilId, placas: [] };
  }

  return {
    perfilId,
    placas: decryptJsonField<string[]>(row.placas_cifradas),
  };
}

export async function rechazarVehiculosSugeridos(params: {
  usuarioId: string;
  perfilIdInput?: string;
}): Promise<void> {
  const perfilId = params.perfilIdInput ?? (await getActivePerfilId(params.usuarioId));
  await assertPerfilOwnership(perfilId, params.usuarioId);

  await query(
    `DELETE FROM cedula_vehiculos_sugeridos WHERE perfil_id = $1 AND usuario_id = $2`,
    [perfilId, params.usuarioId]
  );
}
