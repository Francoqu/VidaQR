import { query } from '../../db/pool.js';
import { decryptField, encryptField } from '../../utils/crypto.js';
import { notFound } from '../../utils/errors.js';

export type ModoAntispam = 'agrupar' | 'silenciar' | 'limitar';

export interface AjustesUsuario {
  notificarEscaneo: boolean;
  recordatorioRevisionMeses: 3 | 6 | 12;
  idioma: 'es-EC' | 'en';
  modoAntispam: ModoAntispam;
}

export interface NotificacionItem {
  id: string;
  accesoId: string | null;
  canal: 'email' | 'telegram' | 'in_app';
  estado: 'en_cola' | 'enviado' | 'entregado' | 'fallido' | 'leido';
  prioridad: number;
  esRespaldoDueno: boolean;
  titulo: string;
  mensaje: string;
  leida: boolean;
  creadoEn: string;
  procesadoEn: string | null;
}

export function buildMapUrl(ubicacionAproximada?: string | null): string | undefined {
  if (!ubicacionAproximada) return undefined;
  const m = ubicacionAproximada.match(
    /Lat\s*(-?\d+(?:\.\d+)?),\s*Lon\s*(-?\d+(?:\.\d+)?)/i
  );
  if (!m) return undefined;
  return `https://maps.google.com/?q=${m[1]},${m[2]}`;
}

export async function getAjustes(usuarioId: string): Promise<AjustesUsuario> {
  await query(
    `INSERT INTO ajustes_usuario (usuario_id) VALUES ($1) ON CONFLICT DO NOTHING`,
    [usuarioId]
  );
  const res = await query<{
    notificar_escaneo: boolean;
    recordatorio_revision_meses: 3 | 6 | 12;
    idioma: 'es-EC' | 'en';
    modo_antispam: ModoAntispam;
  }>(
    `SELECT notificar_escaneo, recordatorio_revision_meses, idioma, modo_antispam
     FROM ajustes_usuario WHERE usuario_id = $1`,
    [usuarioId]
  );
  const row = res.rows[0]!;
  return {
    notificarEscaneo: row.notificar_escaneo,
    recordatorioRevisionMeses: row.recordatorio_revision_meses,
    idioma: row.idioma,
    modoAntispam: row.modo_antispam,
  };
}

export async function updateAjustes(
  usuarioId: string,
  patch: Partial<AjustesUsuario>
): Promise<AjustesUsuario> {
  const current = await getAjustes(usuarioId);
  const next: AjustesUsuario = {
    notificarEscaneo: patch.notificarEscaneo ?? current.notificarEscaneo,
    recordatorioRevisionMeses:
      patch.recordatorioRevisionMeses ?? current.recordatorioRevisionMeses,
    idioma: patch.idioma ?? current.idioma,
    modoAntispam: patch.modoAntispam ?? current.modoAntispam,
  };

  await query(
    `UPDATE ajustes_usuario
     SET notificar_escaneo = $1,
         recordatorio_revision_meses = $2,
         idioma = $3,
         modo_antispam = $4,
         actualizado_en = now()
     WHERE usuario_id = $5`,
    [
      next.notificarEscaneo,
      next.recordatorioRevisionMeses,
      next.idioma,
      next.modoAntispam,
      usuarioId,
    ]
  );

  return next;
}

export async function enqueueScanAlerts(params: {
  usuarioId: string;
  fichaId: string;
  qrId: string;
  accesoId: string;
  qrEtiqueta: string;
  titularNombre: string;
  ubicacionAproximada?: string | null;
  horaTexto: string;
}): Promise<void> {
  const ajustes = await getAjustes(params.usuarioId);
  if (!ajustes.notificarEscaneo || ajustes.modoAntispam === 'silenciar') {
    return;
  }

  // Contar escaneos recientes (5 minutos) en este QR para agrupación anti-spam
  const recentRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM accesos
     WHERE qr_id = $1
       AND tipo_evento = 'escaneo'
       AND ocurrido_en >= now() - interval '5 minutes'`,
    [params.qrId]
  );
  const recentCount = Number(recentRes.rows[0]?.total ?? 1);

  const mapUrl = buildMapUrl(params.ubicacionAproximada);
  const locPart = params.ubicacionAproximada
    ? ` · Ubicación: ${params.ubicacionAproximada}${mapUrl ? ` (${mapUrl})` : ''}`
    : '';

  const isBurst = recentCount >= 2;
  const titulo = isBurst
    ? `Ráfaga detectada en "${params.qrEtiqueta}"`
    : `Escaneo de "${params.qrEtiqueta}"`;
  const mensaje = isBurst
    ? `${recentCount} escaneos en 5 minutos en el QR "${params.qrEtiqueta}" (${params.titularNombre}) a las ${params.horaTexto}${locPart}`
    : `Escaneo registrado a las ${params.horaTexto} en el QR "${params.qrEtiqueta}" de ${params.titularNombre}${locPart}`;

  // Si modo_antispam === 'limitar' y ya se envió/encoló un aviso en últimos 5 min, omitir
  if (ajustes.modoAntispam === 'limitar' && isBurst) {
    const existingRecent = await query<{ id: string }>(
      `SELECT id FROM notificaciones_outbox
       WHERE usuario_id = $1 AND canal IN ('email', 'telegram')
         AND creado_en >= now() - interval '5 minutes'
       LIMIT 1`,
      [params.usuarioId]
    );
    if (existingRecent.rows[0]) {
      return;
    }
  }

  // Si modo_antispam === 'agrupar' y hay avisos en_cola en últimos 5 min, actualizarlos en lugar de duplicar
  if (ajustes.modoAntispam === 'agrupar' && isBurst) {
    const queuedRes = await query<{ id: string }>(
      `SELECT id FROM notificaciones_outbox
       WHERE usuario_id = $1 AND estado = 'en_cola'
         AND canal IN ('email', 'telegram', 'in_app')
         AND creado_en >= now() - interval '5 minutes'`,
      [params.usuarioId]
    );
    if (queuedRes.rowCount && queuedRes.rowCount > 0) {
      await query(
        `UPDATE notificaciones_outbox
         SET titulo = $1, mensaje = $2
         WHERE usuario_id = $3 AND estado = 'en_cola'
           AND creado_en >= now() - interval '5 minutes'`,
        [titulo, mensaje, params.usuarioId]
      );
      return;
    }
  }

  // Notificación in_app para la campana
  await query(
    `INSERT INTO notificaciones_outbox (usuario_id, acceso_id, canal, estado, prioridad, titulo, mensaje)
     VALUES ($1, $2, 'in_app', 'entregado', 1, $3, $4)`,
    [params.usuarioId, params.accesoId, titulo, mensaje]
  );

  // Buscar contactos vinculados/aceptados ordenados por prioridad
  const contactosRes = await query<{
    id: string;
    orden_prioridad: number;
    canal_tipo: 'telegram' | 'correo';
    canal_destino_cifrado: string | null;
    telegram_chat_id_cifrado: string | null;
    canal_estado: string;
    consentimiento_estado: string;
  }>(
    `SELECT id, orden_prioridad, canal_tipo, canal_destino_cifrado,
            telegram_chat_id_cifrado, canal_estado, consentimiento_estado
     FROM contactos_emergencia
     WHERE ficha_id = $1
     ORDER BY orden_prioridad ASC`,
    [params.fichaId]
  );

  let enqueuedExternal = 0;

  for (const c of contactosRes.rows) {
    if (c.consentimiento_estado !== 'aceptado') continue;

    if (c.canal_tipo === 'telegram' && c.telegram_chat_id_cifrado) {
      await query(
        `INSERT INTO notificaciones_outbox (
           usuario_id, acceso_id, contacto_id, canal, estado, prioridad,
           destinatario_cifrado, titulo, mensaje
         ) VALUES ($1, $2, $3, 'telegram', 'en_cola', $4, $5, $6, $7)`,
        [
          params.usuarioId,
          params.accesoId,
          c.id,
          c.orden_prioridad,
          c.telegram_chat_id_cifrado,
          titulo,
          mensaje,
        ]
      );
      enqueuedExternal += 1;
    } else if (c.canal_tipo === 'correo' && c.canal_destino_cifrado) {
      await query(
        `INSERT INTO notificaciones_outbox (
           usuario_id, acceso_id, contacto_id, canal, estado, prioridad,
           destinatario_cifrado, titulo, mensaje
         ) VALUES ($1, $2, $3, 'email', 'en_cola', $4, $5, $6, $7)`,
        [
          params.usuarioId,
          params.accesoId,
          c.id,
          c.orden_prioridad,
          c.canal_destino_cifrado,
          titulo,
          mensaje,
        ]
      );
      enqueuedExternal += 1;
    }
  }

  // Respaldo: si no hay ningún contacto vinculado/aceptado, enviar al correo del dueño
  if (enqueuedExternal === 0) {
    const ownerRes = await query<{ correo: string }>(
      `SELECT correo FROM usuarios WHERE id = $1`,
      [params.usuarioId]
    );
    const ownerEmail = ownerRes.rows[0]?.correo;
    if (ownerEmail) {
      await query(
        `INSERT INTO notificaciones_outbox (
           usuario_id, acceso_id, canal, estado, prioridad,
           destinatario_cifrado, es_respaldo_dueno, titulo, mensaje
         ) VALUES ($1, $2, 'email', 'en_cola', 99, $3, TRUE, $4, $5)`,
        [
          params.usuarioId,
          params.accesoId,
          encryptField(ownerEmail),
          `[Respaldo] ${titulo}`,
          mensaje,
        ]
      );
    }
  }
}

export async function listarNotificaciones(usuarioId: string): Promise<{
  unreadCount: number;
  revisarAhora: boolean;
  sinContactoVinculado: boolean;
  items: NotificacionItem[];
}> {
  const [notifRes, unreadRes, fichaRes, contactRes] = await Promise.all([
    query<{
      id: string;
      acceso_id: string | null;
      canal: 'email' | 'telegram' | 'in_app';
      estado: 'en_cola' | 'enviado' | 'entregado' | 'fallido' | 'leido';
      prioridad: number;
      es_respaldo_dueno: boolean;
      titulo: string;
      mensaje: string;
      leida: boolean;
      creado_en: string;
      procesado_en: string | null;
    }>(
      `SELECT id, acceso_id, canal, estado, prioridad, es_respaldo_dueno,
              titulo, mensaje, leida, creado_en, procesado_en
       FROM notificaciones_outbox
       WHERE usuario_id = $1
       ORDER BY creado_en DESC
       LIMIT 50`,
      [usuarioId]
    ),
    query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM notificaciones_outbox
       WHERE usuario_id = $1 AND leida = FALSE`,
      [usuarioId]
    ),
    query<{ vencida: boolean }>(
      `SELECT EXISTS (
         SELECT 1
         FROM fichas f
         JOIN perfiles p ON p.id = f.perfil_id
         WHERE p.usuario_id = $1
           AND f.confirmada = TRUE
           AND COALESCE(f.confirmada_en, f.actualizada_en)
               + (f.proxima_revision_meses || ' months')::interval <= now()
       ) AS vencida`,
      [usuarioId]
    ),
    query<{ tiene_vinculado: boolean }>(
      `SELECT EXISTS (
         SELECT 1
         FROM contactos_emergencia c
         JOIN fichas f ON f.id = c.ficha_id
         JOIN perfiles p ON p.id = f.perfil_id
         WHERE p.usuario_id = $1
           AND c.consentimiento_estado = 'aceptado'
       ) AS tiene_vinculado`,
      [usuarioId]
    ),
  ]);

  return {
    unreadCount: Number(unreadRes.rows[0]?.total ?? 0),
    revisarAhora: Boolean(fichaRes.rows[0]?.vencida),
    sinContactoVinculado: !Boolean(contactRes.rows[0]?.tiene_vinculado),
    items: notifRes.rows.map((r) => ({
      id: r.id,
      accesoId: r.acceso_id,
      canal: r.canal,
      estado: r.estado,
      prioridad: r.prioridad,
      esRespaldoDueno: r.es_respaldo_dueno,
      titulo: r.titulo,
      mensaje: r.mensaje,
      leida: r.leida,
      creadoEn: r.creado_en,
      procesadoEn: r.procesado_en,
    })),
  };
}

export async function marcarNotificacionLeida(
  usuarioId: string,
  notificacionId: string
): Promise<void> {
  const upd = await query(
    `UPDATE notificaciones_outbox
     SET leida = TRUE
     WHERE id = $1 AND usuario_id = $2`,
    [notificacionId, usuarioId]
  );
  if (!upd.rowCount || upd.rowCount === 0) {
    throw notFound('Notificación no encontrada.');
  }
}

export async function marcarTodasLeidas(usuarioId: string): Promise<void> {
  await query(
    `UPDATE notificaciones_outbox SET leida = TRUE WHERE usuario_id = $1 AND leida = FALSE`,
    [usuarioId]
  );
}

export async function encolarAvisoPrueba(usuarioId: string): Promise<string> {
  const ownerRes = await query<{ correo: string; nombre: string }>(
    `SELECT correo, nombre FROM usuarios WHERE id = $1`,
    [usuarioId]
  );
  const owner = ownerRes.rows[0]!;
  const hora = new Date().toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const ins = await query<{ id: string }>(
    `INSERT INTO notificaciones_outbox (
       usuario_id, canal, estado, prioridad, destinatario_cifrado,
       es_respaldo_dueno, titulo, mensaje
     ) VALUES ($1, 'email', 'en_cola', 1, $2, TRUE, $3, $4)
     RETURNING id`,
    [
      usuarioId,
      encryptField(owner.correo),
      'Aviso de prueba — VidaQR',
      `Hola ${owner.nombre}, esta es una prueba de notificación de VidaQR enviada a las ${hora}.`,
    ]
  );
  return ins.rows[0]!.id;
}

export function decryptDestinatario(cifrado: string | null): string | null {
  if (!cifrado) return null;
  return decryptField(cifrado);
}
