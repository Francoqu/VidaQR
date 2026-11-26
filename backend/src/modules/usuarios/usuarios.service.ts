import { query } from '../../db/pool.js';
import { hashIp } from '../../utils/crypto.js';
import { notFound } from '../../utils/errors.js';

export type EstadoCuenta =
  | 'sin_verificar'
  | 'verificada'
  | 'borrador'
  | 'confirmada'
  | 'qr_activo'
  | 'contacto_vinculado';

export type TipoConsentimiento =
  | 'aviso_general'
  | 'uso_ia'
  | 'consulta_cedula'
  | 'foto_cedula'
  | 'contacto_emergencia';

export interface EstadoCuentaResponse {
  estado: EstadoCuenta;
  verificado: boolean;
  tieneBorrador: boolean;
  borradorPaso: number;
  fichaConfirmada: boolean;
  tieneCambiosSinPublicar: boolean;
  tieneQrActivo: boolean;
  tieneContactoVinculado: boolean;
}

export interface ConsentimientoItem {
  tipo: TipoConsentimiento;
  titulo: string;
  descripcion: string;
  consecuenciaRetiro: string;
  aceptado: boolean;
  version: string | null;
  aceptadoEn: string | null;
  revocadoEn: string | null;
}

const CONSENT_CATALOG: Record<
  TipoConsentimiento,
  { titulo: string; descripcion: string; consecuenciaRetiro: string }
> = {
  aviso_general: {
    titulo: 'Aviso de privacidad y ficha médica',
    descripcion:
      'Autoriza almacenar tus datos médicos cifrados para emergencias (LOPDP Ecuador).',
    consecuenciaRetiro:
      'Si lo retiras, deberás eliminar tu cuenta o desactivar tus QR activos.',
  },
  uso_ia: {
    titulo: 'Asistente con Inteligencia Artificial',
    descripcion:
      'Permite estructurar tus respuestas de texto o dictado sin guardar prompts.',
    consecuenciaRetiro:
      'Seguirás pudiendo editar tu ficha manualmente mediante el formulario.',
  },
  consulta_cedula: {
    titulo: 'Consulta opcional de cédula',
    descripcion:
      'Autoriza consultar datos básicos de identidad con el proveedor externo.',
    consecuenciaRetiro:
      'Impide nuevas consultas; puedes desvincular los datos ya importados en cualquier momento.',
  },
  foto_cedula: {
    titulo: 'Uso de foto de cédula',
    descripcion:
      'Autoriza guardar cifrada tu foto (apagada por defecto en la ficha pública).',
    consecuenciaRetiro:
      'Se elimina la foto guardada y deja de mostrarse en tu ficha.',
  },
  contacto_emergencia: {
    titulo: 'Aceptación de contactos de emergencia',
    descripcion:
      'Registra el consentimiento para notificar a tus contactos designados en emergencias.',
    consecuenciaRetiro:
      'Se desactivan los avisos automáticos hacia los contactos.',
  },
};

export async function obtenerEstadoCuenta(
  usuarioId: string
): Promise<EstadoCuentaResponse> {
  const userRes = await query<{ verificado: boolean }>(
    `SELECT verificado FROM usuarios WHERE id = $1`,
    [usuarioId]
  );
  const user = userRes.rows[0];
  if (!user) throw notFound('Usuario no encontrado.');

  const fichaRes = await query<{
    id: string;
    confirmada: boolean;
    borrador_cifrado: string | null;
    borrador_paso: number | null;
    tiene_cambios_sin_publicar: boolean | null;
  }>(
    `SELECT f.id, f.confirmada, f.borrador_cifrado, f.borrador_paso, f.tiene_cambios_sin_publicar
     FROM fichas f
     JOIN perfiles p ON p.id = f.perfil_id
     WHERE p.usuario_id = $1
     ORDER BY p.es_principal DESC, f.actualizada_en DESC
     LIMIT 1`,
    [usuarioId]
  );
  const ficha = fichaRes.rows[0];

  const qrRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM qr_codigos q
     JOIN perfiles p ON p.id = q.perfil_id
     WHERE p.usuario_id = $1 AND q.activo = TRUE`,
    [usuarioId]
  );
  const tieneQrActivo = Number(qrRes.rows[0]?.total ?? '0') > 0;

  const contactoRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM contactos_emergencia c
     JOIN fichas f ON f.id = c.ficha_id
     JOIN perfiles p ON p.id = f.perfil_id
     WHERE p.usuario_id = $1
       AND (c.consentimiento_estado = 'aceptado' OR c.canal_estado = 'vinculado')`,
    [usuarioId]
  );
  const tieneContactoVinculado = Number(contactoRes.rows[0]?.total ?? '0') > 0;

  const verificado = Boolean(user.verificado);
  const tieneBorrador = Boolean(ficha?.borrador_cifrado);
  const fichaConfirmada = Boolean(ficha?.confirmada);
  const tieneCambiosSinPublicar = Boolean(ficha?.tiene_cambios_sin_publicar);

  let estado: EstadoCuenta = 'sin_verificar';
  if (!verificado) {
    estado = 'sin_verificar';
  } else if (tieneContactoVinculado) {
    estado = 'contacto_vinculado';
  } else if (tieneQrActivo) {
    estado = 'qr_activo';
  } else if (fichaConfirmada) {
    estado = 'confirmada';
  } else if (tieneBorrador) {
    estado = 'borrador';
  } else {
    estado = 'verificada';
  }

  return {
    estado,
    verificado,
    tieneBorrador,
    borradorPaso: ficha?.borrador_paso ?? 0,
    fichaConfirmada,
    tieneCambiosSinPublicar,
    tieneQrActivo,
    tieneContactoVinculado,
  };
}

export async function listarConsentimientos(
  usuarioId: string
): Promise<ConsentimientoItem[]> {
  const res = await query<{
    tipo: TipoConsentimiento;
    version: string;
    aceptado: boolean;
    aceptado_en: string;
    revocado_en: string | null;
  }>(
    `SELECT DISTINCT ON (tipo) tipo, version, aceptado, aceptado_en, revocado_en
     FROM consentimientos_usuario
     WHERE usuario_id = $1
     ORDER BY tipo, aceptado_en DESC`,
    [usuarioId]
  );

  const byType = new Map(res.rows.map((r) => [r.tipo, r]));

  return (Object.keys(CONSENT_CATALOG) as TipoConsentimiento[]).map((tipo) => {
    const meta = CONSENT_CATALOG[tipo];
    const row = byType.get(tipo);
    const activo = Boolean(row && row.aceptado && !row.revocado_en);
    return {
      tipo,
      titulo: meta.titulo,
      descripcion: meta.descripcion,
      consecuenciaRetiro: meta.consecuenciaRetiro,
      aceptado: activo,
      version: row?.version ?? null,
      aceptadoEn: row?.aceptado_en ?? null,
      revocadoEn: row?.revocado_en ?? null,
    };
  });
}

export async function registrarConsentimientoGranular(params: {
  usuarioId: string;
  tipo: TipoConsentimiento;
  version: string;
  ip: string;
}): Promise<ConsentimientoItem[]> {
  await query(
    `INSERT INTO consentimientos_usuario (usuario_id, tipo, version, aceptado, ip_hash)
     VALUES ($1, $2, $3, TRUE, $4)`,
    [params.usuarioId, params.tipo, params.version, hashIp(params.ip)]
  );
  return listarConsentimientos(params.usuarioId);
}

export async function revocarConsentimientoGranular(
  usuarioId: string,
  tipo: TipoConsentimiento
): Promise<ConsentimientoItem[]> {
  await query(
    `UPDATE consentimientos_usuario
     SET revocado_en = now(), aceptado = FALSE
     WHERE usuario_id = $1 AND tipo = $2 AND revocado_en IS NULL`,
    [usuarioId, tipo]
  );

  if (tipo === 'foto_cedula') {
    await query(
      `UPDATE perfiles SET foto_cifrada = NULL, actualizado_en = now() WHERE usuario_id = $1`,
      [usuarioId]
    );
  }

  return listarConsentimientos(usuarioId);
}
