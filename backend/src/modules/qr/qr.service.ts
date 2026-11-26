import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { query, withTransaction } from '../../db/pool.js';
import { generateSecureToken, sha256Hex } from '../../utils/crypto.js';
import { conflict, notFound } from '../../utils/errors.js';
import {
  assertPerfilOwnership,
  getActivePerfilId,
} from '../perfiles/perfiles.service.js';

export const MAX_QRS_POR_PERFIL = 8;

export type TipoQr =
  | 'auto'
  | 'moto'
  | 'casco'
  | 'billetera'
  | 'celular'
  | 'otro'
  | 'general';

export interface QrCodigoPublico {
  id: string;
  perfilId: string;
  token: string;
  shortUrl: string;
  fullUrl: string;
  tipo: TipoQr;
  etiqueta: string;
  activo: boolean;
  escaneosCount: number;
  mostrarSangreEnAdhesivo: boolean;
  mostrarAlergiaEnAdhesivo: boolean;
  generadoEn: string;
  desactivadoEn: string | null;
}

interface QrRow {
  id: string;
  perfil_id: string;
  codigo_corto: string;
  etiqueta: string;
  tipo: TipoQr;
  activo: boolean;
  escaneos_count: number;
  mostrar_sangre_en_adhesivo: boolean;
  mostrar_alergia_en_adhesivo: boolean;
  generado_en: string;
  desactivado_en: string | null;
}

/**
 * Token aleatorio >= 128 bits (16 bytes = 22 caracteres en base64url), no secuencial.
 */
export function generateQrToken(): string {
  return crypto.randomBytes(16).toString('base64url');
}

function toQrPublico(row: QrRow): QrCodigoPublico {
  const base = env.PUBLIC_BASE_URL.replace(/\/+$/, '');
  const fullUrl = `${base}/e/${row.codigo_corto}`;
  const shortHost = base.replace(/^https?:\/\//, '');
  return {
    id: row.id,
    perfilId: row.perfil_id,
    token: row.codigo_corto,
    shortUrl: `${shortHost}/e/${row.codigo_corto}`,
    fullUrl,
    tipo: row.tipo,
    etiqueta: row.etiqueta,
    activo: row.activo,
    escaneosCount: row.escaneos_count,
    mostrarSangreEnAdhesivo: row.mostrar_sangre_en_adhesivo,
    mostrarAlergiaEnAdhesivo: row.mostrar_alergia_en_adhesivo,
    generadoEn: row.generado_en,
    desactivadoEn: row.desactivado_en,
  };
}

async function resolvePerfilId(
  usuarioId: string,
  perfilIdInput?: string
): Promise<string> {
  const perfilId = perfilIdInput ?? (await getActivePerfilId(usuarioId));
  await assertPerfilOwnership(perfilId, usuarioId);
  return perfilId;
}

async function assertQrOwnership(
  qrId: string,
  usuarioId: string
): Promise<QrRow> {
  const res = await query<QrRow & { usuario_id: string }>(
    `SELECT q.*, p.usuario_id
     FROM qr_codigos q
     JOIN perfiles p ON p.id = q.perfil_id
     WHERE q.id = $1`,
    [qrId]
  );
  const row = res.rows[0];
  if (!row || row.usuario_id !== usuarioId) {
    throw notFound('Código QR no encontrado.', 'QR_NOT_FOUND');
  }
  return row;
}

export async function listarQrs(
  usuarioId: string,
  perfilIdInput?: string
): Promise<QrCodigoPublico[]> {
  const perfilId = await resolvePerfilId(usuarioId, perfilIdInput);
  const res = await query<QrRow>(
    `SELECT * FROM qr_codigos
     WHERE perfil_id = $1
     ORDER BY activo DESC, generado_en DESC`,
    [perfilId]
  );
  return res.rows.map(toQrPublico);
}

export async function crearQr(
  usuarioId: string,
  input: {
    tipo: TipoQr;
    etiqueta: string;
    mostrarSangreEnAdhesivo?: boolean;
    mostrarAlergiaEnAdhesivo?: boolean;
  },
  perfilIdInput?: string
): Promise<QrCodigoPublico> {
  const perfilId = await resolvePerfilId(usuarioId, perfilIdInput);

  const countRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM qr_codigos WHERE perfil_id = $1`,
    [perfilId]
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  if (total >= MAX_QRS_POR_PERFIL) {
    throw conflict(
      `Puedes tener hasta ${MAX_QRS_POR_PERFIL} códigos QR por perfil.`,
      'MAX_QRS_REACHED'
    );
  }

  const token = generateQrToken();
  const res = await query<QrRow>(
    `INSERT INTO qr_codigos (
       perfil_id, codigo_corto, etiqueta, tipo, activo,
       mostrar_sangre_en_adhesivo, mostrar_alergia_en_adhesivo
     ) VALUES ($1, $2, $3, $4, TRUE, $5, $6)
     RETURNING *`,
    [
      perfilId,
      token,
      input.etiqueta,
      input.tipo,
      input.mostrarSangreEnAdhesivo ?? false,
      input.mostrarAlergiaEnAdhesivo ?? false,
    ]
  );

  return toQrPublico(res.rows[0]!);
}

export async function actualizarQr(
  usuarioId: string,
  qrId: string,
  input: {
    etiqueta?: string;
    tipo?: TipoQr;
    mostrarSangreEnAdhesivo?: boolean;
    mostrarAlergiaEnAdhesivo?: boolean;
  }
): Promise<QrCodigoPublico> {
  const current = await assertQrOwnership(qrId, usuarioId);

  const res = await query<QrRow>(
    `UPDATE qr_codigos
     SET etiqueta = $1,
         tipo = $2,
         mostrar_sangre_en_adhesivo = $3,
         mostrar_alergia_en_adhesivo = $4
     WHERE id = $5
     RETURNING *`,
    [
      input.etiqueta ?? current.etiqueta,
      input.tipo ?? current.tipo,
      input.mostrarSangreEnAdhesivo ?? current.mostrar_sangre_en_adhesivo,
      input.mostrarAlergiaEnAdhesivo ?? current.mostrar_alergia_en_adhesivo,
      qrId,
    ]
  );

  return toQrPublico(res.rows[0]!);
}

export async function desactivarQr(
  usuarioId: string,
  qrId: string
): Promise<QrCodigoPublico> {
  await assertQrOwnership(qrId, usuarioId);

  const updated = await withTransaction(async (client) => {
    const res = await client.query<QrRow>(
      `UPDATE qr_codigos
       SET activo = FALSE, desactivado_en = COALESCE(desactivado_en, now())
       WHERE id = $1
       RETURNING *`,
      [qrId]
    );
    await client.query(
      `INSERT INTO accesos (qr_id, tipo_evento, ubicacion_aproximada, dispositivo)
       VALUES ($1, 'qr_desactivado', 'Desactivación manual por el titular', 'Titular · VidaQR')`,
      [qrId]
    );
    return res.rows[0]!;
  });

  return toQrPublico(updated);
}

export async function regenerarQr(
  usuarioId: string,
  qrId: string
): Promise<{ anterior: QrCodigoPublico; nuevo: QrCodigoPublico }> {
  const current = await assertQrOwnership(qrId, usuarioId);

  return withTransaction(async (client) => {
    const oldRes = await client.query<QrRow>(
      `UPDATE qr_codigos
       SET activo = FALSE, desactivado_en = COALESCE(desactivado_en, now())
       WHERE id = $1
       RETURNING *`,
      [qrId]
    );
    await client.query(
      `INSERT INTO accesos (qr_id, tipo_evento, ubicacion_aproximada, dispositivo)
       VALUES ($1, 'qr_regenerado', 'QR reemplazado por uno nuevo', 'Titular · VidaQR')`,
      [qrId]
    );

    const newToken = generateQrToken();
    const newRes = await client.query<QrRow>(
      `INSERT INTO qr_codigos (
         perfil_id, codigo_corto, etiqueta, tipo, activo,
         mostrar_sangre_en_adhesivo, mostrar_alergia_en_adhesivo
       ) VALUES ($1, $2, $3, $4, TRUE, $5, $6)
       RETURNING *`,
      [
        current.perfil_id,
        newToken,
        current.etiqueta,
        current.tipo,
        current.mostrar_sangre_en_adhesivo,
        current.mostrar_alergia_en_adhesivo,
      ]
    );

    return {
      anterior: toQrPublico(oldRes.rows[0]!),
      nuevo: toQrPublico(newRes.rows[0]!),
    };
  });
}

export async function eliminarQr(usuarioId: string, qrId: string): Promise<void> {
  await assertQrOwnership(qrId, usuarioId);
  await query(`DELETE FROM qr_codigos WHERE id = $1`, [qrId]);
}
