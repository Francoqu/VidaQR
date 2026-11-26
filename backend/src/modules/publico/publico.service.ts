import { query, withTransaction } from '../../db/pool.js';
import { enmascararCedula } from '../../utils/cedula.js';
import {
  decryptField,
  decryptJsonField,
  hashIp,
  sha256Hex,
  timingSafeEqualHex,
} from '../../utils/crypto.js';
import { AppError, notFound } from '../../utils/errors.js';
import { enqueueScanAlerts } from '../notificaciones/notificaciones.service.js';
import { getUiLabels, translateTerm, type PublicLang } from './i18n.js';

interface PublicQrFichaRow {
  qr_id: string;
  qr_etiqueta: string;
  perfil_id: string;
  usuario_id: string;
  activo: boolean;
  ficha_id: string;
  confirmada: boolean;
  nombre_cifrado: string | null;
  tipo_sangre_cifrado: string | null;
  alergias_cifrado: string | null;
  medicamentos_cifrado: string | null;
  condiciones_cifrado: string | null;
  dispositivos_medicos_cifrado: string | null;
  donante_organos: 'si' | 'no' | 'no_declarado';
  instrucciones_rescatista_cifrado: string | null;
  seguro_aseguradora_cifrado: string | null;
  seguro_poliza_cifrado: string | null;
  seguro_declarado: boolean;
  resumen_priorizado_cifrado: string | null;
  publicada_cifrada?: string | null;
  actualizada_en: string;
  perfil_nombre: string;
  cedula_cifrada?: string | null;
  documento_extranjero_cifrado?: string | null;
  foto_cifrada?: string | null;
  edad?: number | null;
  fecha_nacimiento_cifrada?: string | null;
  // Privacidad
  tipo_sangre_visible: boolean;
  alergias_visible: boolean;
  medicamentos_visible: boolean;
  condiciones_visible: boolean;
  contacto_emergencia_visible: boolean;
  seguro_medico_visible: boolean;
  dispositivos_medicos_visible: boolean;
  donante_organos_visible: boolean;
  instrucciones_rescatista_visible: boolean;
  cedula_visible?: boolean;
  foto_visible?: boolean;
  edad_visible?: boolean;
  fecha_nacimiento_visible?: boolean;
}

async function uniformNotFoundDelay(): Promise<void> {
  // Simula trabajo de consulta/hash para mantener tiempo uniforme en 404
  sha256Hex(`dummy:${Date.now()}`);
  await new Promise((r) => setTimeout(r, 15));
}

function decryptOr(val: string | null, fallback = 'No declarado'): string {
  if (!val) return fallback;
  const out = decryptField(val).trim();
  return out.length > 0 ? out : fallback;
}

export async function getPublicFichaByToken(params: {
  token: string;
  lang: PublicLang;
  medio: 'qr' | 'nfc' | 'enlace';
  dispositivo: string;
  ip: string;
}) {
  const res = await query<PublicQrFichaRow>(
    `SELECT q.id AS qr_id, q.etiqueta AS qr_etiqueta, q.perfil_id, p.usuario_id, q.activo,
            f.id AS ficha_id, f.confirmada, f.nombre_cifrado,
            f.tipo_sangre_cifrado, f.alergias_cifrado, f.medicamentos_cifrado,
            f.condiciones_cifrado, f.dispositivos_medicos_cifrado,
            f.donante_organos, f.instrucciones_rescatista_cifrado,
            f.seguro_aseguradora_cifrado, f.seguro_poliza_cifrado, f.seguro_declarado,
            f.resumen_priorizado_cifrado, f.publicada_cifrada, f.actualizada_en,
            p.nombre AS perfil_nombre,
            p.cedula_cifrada, p.documento_extranjero_cifrado, p.foto_cifrada, p.edad, p.fecha_nacimiento_cifrada,
            cp.tipo_sangre_visible, cp.alergias_visible, cp.medicamentos_visible,
            cp.condiciones_visible, cp.contacto_emergencia_visible,
            cp.seguro_medico_visible, cp.dispositivos_medicos_visible,
            cp.donante_organos_visible, cp.instrucciones_rescatista_visible,
            cp.cedula_visible, cp.foto_visible, cp.edad_visible, cp.fecha_nacimiento_visible
     FROM qr_codigos q
     JOIN perfiles p ON p.id = q.perfil_id
     JOIN fichas f ON f.perfil_id = p.id
     JOIN config_privacidad cp ON cp.ficha_id = f.id
     WHERE q.codigo_corto = $1`,
    [params.token]
  );

  const row = res.rows[0];
  if (!row || !row.confirmada) {
    await uniformNotFoundDelay();
    throw notFound('Ficha no encontrada.');
  }

  if (!row.activo) {
    throw new AppError(410, 'QR_DEACTIVATED', 'Este código ya no está activo');
  }

  const labels = getUiLabels(params.lang);
  const published = row.publicada_cifrada
    ? decryptJsonField<{
        nombre: string;
        tipoSangre: string;
        alergias: Array<{ nombre: string; reaccion?: string; gravedad: string; grave: boolean }>;
        medicamentos: Array<{ nombre: string; dosis?: string; frecuencia?: string }>;
        condiciones: string[];
        dispositivosMedicos: Array<{ nombre: string; ubicacion?: string }>;
        donanteOrganos: string;
        instruccionesRescatista: string;
        seguroMedico: { aseguradora: string; poliza: string; declarado: boolean };
      }>(row.publicada_cifrada)
    : null;

  const nombre = published?.nombre ?? decryptOr(row.nombre_cifrado, row.perfil_nombre);

  // Filtrado estricto EN EL SERVIDOR: los campos ocultos NO viajan en la respuesta
  const fichaPublica: Record<string, unknown> = {
    nombre,
    actualizadaEn: row.actualizada_en,
    avisoDatosDeclarados: labels.avisoDatosDeclarados,
  };

  if (row.cedula_visible && row.cedula_cifrada) {
    fichaPublica.cedula = enmascararCedula(decryptField(row.cedula_cifrada));
  } else if (row.cedula_visible && row.documento_extranjero_cifrado) {
    fichaPublica.documentoExtranjero = decryptField(row.documento_extranjero_cifrado);
  }

  if (row.foto_visible && row.foto_cifrada) {
    fichaPublica.fotoBase64 = decryptField(row.foto_cifrada);
  }

  if (row.edad_visible && row.edad !== null && row.edad !== undefined) {
    fichaPublica.edad = row.edad;
  }

  if (row.fecha_nacimiento_visible && row.fecha_nacimiento_cifrada) {
    fichaPublica.fechaNacimiento = decryptField(row.fecha_nacimiento_cifrada);
  }

  if (row.tipo_sangre_visible) {
    fichaPublica.tipoSangre = translateTerm(
      published?.tipoSangre ?? decryptOr(row.tipo_sangre_cifrado),
      params.lang
    );
  }

  if (row.alergias_visible) {
    const alergias = row.alergias_cifrado
      ? decryptJsonField<
          Array<{
            nombre: string;
            reaccion?: string;
            gravedad: string;
            grave: boolean;
          }>
        >(row.alergias_cifrado)
      : [];
    fichaPublica.alergias = alergias.map((a) => ({
      nombre: translateTerm(a.nombre, params.lang),
      ...(a.reaccion ? { reaccion: translateTerm(a.reaccion, params.lang) } : {}),
      gravedad: translateTerm(a.gravedad, params.lang),
      grave: a.grave,
    }));
  }

  if (row.condiciones_visible) {
    const condiciones = row.condiciones_cifrado
      ? decryptJsonField<string[]>(row.condiciones_cifrado)
      : [];
    fichaPublica.condiciones = condiciones.map((c) =>
      translateTerm(c, params.lang)
    );
  }

  const medsSource =
    published?.medicamentos ??
    (row.medicamentos_cifrado
      ? decryptJsonField<
          Array<{ nombre: string; dosis?: string; frecuencia?: string; critico?: boolean }>
        >(row.medicamentos_cifrado)
      : []);

  const medsVisibles = row.medicamentos_visible
    ? medsSource
    : medsSource.filter((m) => Boolean((m as { critico?: boolean }).critico));

  if (medsVisibles.length > 0) {
    fichaPublica.medicamentos = medsVisibles.map((m) => ({
      nombre: translateTerm(m.nombre, params.lang),
      ...(m.dosis ? { dosis: m.dosis } : {}),
      ...(m.frecuencia
        ? { frecuencia: translateTerm(m.frecuencia, params.lang) }
        : {}),
      ...((m as { critico?: boolean }).critico ? { critico: true } : {}),
    }));
  }

  if (row.dispositivos_medicos_visible) {
    const disp = row.dispositivos_medicos_cifrado
      ? decryptJsonField<Array<{ nombre: string; ubicacion?: string }>>(
          row.dispositivos_medicos_cifrado
        )
      : [];
    fichaPublica.dispositivosMedicos = disp;
  }

  if (row.donante_organos_visible) {
    fichaPublica.donanteOrganos = translateTerm(row.donante_organos, params.lang);
  }

  if (row.instrucciones_rescatista_visible) {
    fichaPublica.instruccionesRescatista = decryptOr(
      row.instrucciones_rescatista_cifrado
    );
  }

  if (row.seguro_medico_visible) {
    fichaPublica.seguroMedico = {
      aseguradora: decryptOr(row.seguro_aseguradora_cifrado),
      poliza: decryptOr(row.seguro_poliza_cifrado),
      declarado: row.seguro_declarado,
    };
  }

  if (row.contacto_emergencia_visible) {
    const cRes = await query<{
      orden_prioridad: number;
      nombre: string;
      parentesco: string;
      telefono_cifrado: string;
    }>(
      `SELECT orden_prioridad, nombre, parentesco, telefono_cifrado
       FROM contactos_emergencia
       WHERE ficha_id = $1
       ORDER BY orden_prioridad ASC`,
      [row.ficha_id]
    );
    fichaPublica.contactos = cRes.rows.map((c) => ({
      ordenPrioridad: c.orden_prioridad,
      nombre: c.nombre,
      parentesco: c.parentesco,
      telefono: decryptField(c.telefono_cifrado),
    }));
  }

  if (row.resumen_priorizado_cifrado) {
    const resumen = decryptJsonField<
      Array<{ categoria: string; etiqueta: string; valor: string; critico: boolean }>
    >(row.resumen_priorizado_cifrado);
    fichaPublica.resumenPriorizado = resumen;
  }

  // Registrar acceso, incrementar contador y encolar alertas
  const ipHashed = hashIp(params.ip);
  const accesoId = await withTransaction(async (client) => {
    const accRes = await client.query<{ id: string }>(
      `INSERT INTO accesos (qr_id, tipo_evento, dispositivo, ip_hash, medio)
       VALUES ($1, 'escaneo', $2, $3, $4)
       RETURNING id`,
      [
        row.qr_id,
        params.dispositivo.slice(0, 120) || 'Navegador web',
        ipHashed,
        params.medio,
      ]
    );
    await client.query(
      `UPDATE qr_codigos SET escaneos_count = escaneos_count + 1 WHERE id = $1`,
      [row.qr_id]
    );
    return accRes.rows[0]!.id;
  });

  const horaTexto = new Date().toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
  });
  await enqueueScanAlerts({
    usuarioId: row.usuario_id,
    fichaId: row.ficha_id,
    qrId: row.qr_id,
    accesoId,
    qrEtiqueta: row.qr_etiqueta,
    titularNombre: nombre,
    horaTexto,
  });

  return {
    lang: params.lang,
    etiquetas: labels,
    ficha: fichaPublica,
  };
}

export async function registrarUbicacionAproximada(params: {
  token: string;
  lat: number;
  lon: number;
  dispositivo: string;
  ip: string;
}): Promise<{ registrada: boolean; ubicacionAproximada: string }> {
  const qrRes = await query<{ id: string; activo: boolean }>(
    `SELECT id, activo FROM qr_codigos WHERE codigo_corto = $1`,
    [params.token]
  );
  const qr = qrRes.rows[0];
  if (!qr) {
    await uniformNotFoundDelay();
    throw notFound('Ficha no encontrada.');
  }
  if (!qr.activo) {
    throw new AppError(410, 'QR_DEACTIVATED', 'Este código ya no está activo');
  }

  // Redondeo en servidor a 2 decimales (~1.1 km de precisión reducida)
  const latRound = Math.round(params.lat * 100) / 100;
  const lonRound = Math.round(params.lon * 100) / 100;
  const approx = `Lat ${latRound.toFixed(2)}, Lon ${lonRound.toFixed(2)}`;

  await query(
    `INSERT INTO accesos (qr_id, tipo_evento, ubicacion_aproximada, dispositivo, ip_hash)
     VALUES ($1, 'escaneo', $2, $3, $4)`,
    [qr.id, approx, params.dispositivo.slice(0, 120), hashIp(params.ip)]
  );

  return { registrada: true, ubicacionAproximada: approx };
}

export async function verificarCodigoAdicionalPublico(params: {
  token: string;
  codigo: string;
  lang: PublicLang;
  dispositivo: string;
  ip: string;
}) {
  const res = await query<PublicQrFichaRow>(
    `SELECT q.id AS qr_id, p.usuario_id, q.activo,
            p.cedula_cifrada,
            f.id AS ficha_id, f.confirmada,
            f.medicamentos_cifrado, f.dispositivos_medicos_cifrado,
            f.donante_organos, f.instrucciones_rescatista_cifrado,
            f.seguro_aseguradora_cifrado, f.seguro_poliza_cifrado, f.seguro_declarado
     FROM qr_codigos q
     JOIN perfiles p ON p.id = q.perfil_id
     JOIN fichas f ON f.perfil_id = p.id
     WHERE q.codigo_corto = $1`,
    [params.token]
  );

  const row = res.rows[0];
  if (!row || !row.confirmada) {
    await uniformNotFoundDelay();
    throw notFound('Ficha no encontrada.');
  }
  if (!row.activo) {
    throw new AppError(410, 'QR_DEACTIVATED', 'Este código ya no está activo');
  }

  const ipHashed = hashIp(params.ip);
  const lockKey = `codigo:${row.qr_id}:${ipHashed}`;

  const lockRes = await query<{ intentos: number; bloqueado_hasta: string | null }>(
    `SELECT intentos, bloqueado_hasta FROM bloqueos WHERE clave = $1`,
    [lockKey]
  );
  const lock = lockRes.rows[0];
  if (lock?.bloqueado_hasta && new Date(lock.bloqueado_hasta) > new Date()) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((new Date(lock.bloqueado_hasta).getTime() - Date.now()) / 1000)
    );
    return {
      locked: true as const,
      retryAfterSec,
    };
  }

  const submittedHash = sha256Hex(params.codigo.trim().toUpperCase());
  const codesRes = await query<{
    id: string;
    codigo_hash: string;
    expira_en: string | null;
    revocado: boolean;
  }>(
    `SELECT id, codigo_hash, expira_en, revocado
     FROM codigos_acceso WHERE ficha_id = $1`,
    [row.ficha_id]
  );

  // Comparación en tiempo constante recorriendo los códigos de la ficha
  let matched: (typeof codesRes.rows)[number] | null = null;
  for (const c of codesRes.rows) {
    if (timingSafeEqualHex(submittedHash, c.codigo_hash)) {
      matched = c;
    }
  }

  const registrarFallo = async (status: 'invalid' | 'expired' | 'revoked') => {
    const nextIntentos = (lock?.intentos ?? 0) + 1;
    const shouldLock = nextIntentos >= 5;

    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO accesos (qr_id, tipo_evento, dispositivo, ip_hash)
         VALUES ($1, 'codigo_fallido', $2, $3)`,
        [row.qr_id, params.dispositivo.slice(0, 120), ipHashed]
      );

      await client.query(
        `INSERT INTO bloqueos (clave, intentos, bloqueado_hasta, actualizado_en)
         VALUES ($1, $2, ${shouldLock ? "now() + interval '15 minutes'" : 'NULL'}, now())
         ON CONFLICT (clave) DO UPDATE
         SET intentos = $2,
             bloqueado_hasta = ${shouldLock ? "now() + interval '15 minutes'" : 'NULL'},
             actualizado_en = now()`,
        [lockKey, nextIntentos]
      );

      if (shouldLock) {
        await client.query(
          `INSERT INTO notificaciones_outbox (usuario_id, canal, estado, titulo, mensaje)
           VALUES ($1, 'in_app', 'pendiente', $2, $3)`,
          [
            row.usuario_id,
            'Alerta de seguridad: intentos fallidos de código',
            'Se detectaron 5 intentos fallidos de código adicional en tu ficha QR. Bloqueo temporal de 15 minutos activado.',
          ]
        );
      }
    });

    return {
      locked: false as const,
      status,
      intentosRestantes: Math.max(0, 5 - nextIntentos),
    };
  };

  if (!matched) {
    return registrarFallo('invalid');
  }
  if (matched.revocado) {
    return registrarFallo('revoked');
  }
  if (matched.expira_en && new Date(matched.expira_en) <= new Date()) {
    return registrarFallo('expired');
  }

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE codigos_acceso SET ultimo_uso_en = now() WHERE id = $1`,
      [matched!.id]
    );
    await client.query(`DELETE FROM bloqueos WHERE clave = $1`, [lockKey]);
    await client.query(
      `INSERT INTO accesos (qr_id, tipo_evento, dispositivo, ip_hash)
       VALUES ($1, 'codigo_usado', $2, $3)`,
      [row.qr_id, params.dispositivo.slice(0, 120), ipHashed]
    );
  });

  const meds = row.medicamentos_cifrado
    ? decryptJsonField<Array<{ nombre: string; dosis?: string; frecuencia?: string }>>(
        row.medicamentos_cifrado
      )
    : [];
  const disp = row.dispositivos_medicos_cifrado
    ? decryptJsonField<Array<{ nombre: string; ubicacion?: string }>>(
        row.dispositivos_medicos_cifrado
      )
    : [];

  return {
    locked: false as const,
    status: 'valid' as const,
    datosAdicionales: {
      seguroMedico: {
        aseguradora: decryptOr(row.seguro_aseguradora_cifrado),
        poliza: decryptOr(row.seguro_poliza_cifrado),
        declarado: row.seguro_declarado,
      },
      medicamentos: meds.map((m) => ({
        nombre: translateTerm(m.nombre, params.lang),
        ...(m.dosis ? { dosis: m.dosis } : {}),
        ...(m.frecuencia
          ? { frecuencia: translateTerm(m.frecuencia, params.lang) }
          : {}),
      })),
      dispositivosMedicos: disp,
      donanteOrganos: translateTerm(row.donante_organos, params.lang),
      instruccionesRescatista: decryptOr(row.instrucciones_rescatista_cifrado),
      ...(row.cedula_cifrada ? { cedula: decryptField(row.cedula_cifrada) } : {}),
    },
  };
}
