import { query } from '../../db/pool.js';
import { notFound } from '../../utils/errors.js';

export interface AccesoItem {
  id: string;
  qrId: string;
  qrEtiqueta: string;
  perfilId: string;
  tipoEvento: string;
  medio: 'qr' | 'nfc' | 'enlace';
  sospechoso: boolean;
  ubicacionAproximada: string | null;
  dispositivo: string;
  ocurridoEn: string;
}

export interface RafagaResumen {
  qrId: string;
  etiqueta: string;
  cantidad: number;
  ventanaMinutos: number;
  resumen: string;
  inicio: string;
  fin: string;
}

interface AccesoDbRow {
  id: string;
  qr_id: string;
  qr_etiqueta: string;
  perfil_id: string;
  tipo_evento: string;
  medio: 'qr' | 'nfc' | 'enlace';
  sospechoso: boolean;
  ubicacion_aproximada: string | null;
  dispositivo: string;
  ocurrido_en: string;
}

function toAccesoItem(row: AccesoDbRow): AccesoItem {
  return {
    id: row.id,
    qrId: row.qr_id,
    qrEtiqueta: row.qr_etiqueta,
    perfilId: row.perfil_id,
    tipoEvento: row.tipo_evento,
    medio: row.medio,
    sospechoso: row.sospechoso,
    ubicacionAproximada: row.ubicacion_aproximada,
    dispositivo: row.dispositivo,
    ocurridoEn: row.ocurrido_en,
  };
}

function detectBursts(items: AccesoItem[]): RafagaResumen[] {
  const byQr = new Map<string, AccesoItem[]>();
  for (const item of items) {
    const arr = byQr.get(item.qrId) ?? [];
    arr.push(item);
    byQr.set(item.qrId, arr);
  }

  const rafagas: RafagaResumen[] = [];
  const FIVE_MIN_MS = 5 * 60 * 1000;

  for (const [qrId, list] of byQr.entries()) {
    const sorted = [...list].sort(
      (a, b) => new Date(a.ocurridoEn).getTime() - new Date(b.ocurridoEn).getTime()
    );
    let left = 0;
    let bestCount = 0;
    let bestStart = '';
    let bestEnd = '';

    for (let right = 0; right < sorted.length; right += 1) {
      const rightMs = new Date(sorted[right]!.ocurridoEn).getTime();
      while (rightMs - new Date(sorted[left]!.ocurridoEn).getTime() > FIVE_MIN_MS) {
        left += 1;
      }
      const count = right - left + 1;
      if (count > bestCount) {
        bestCount = count;
        bestStart = sorted[left]!.ocurridoEn;
        bestEnd = sorted[right]!.ocurridoEn;
      }
    }

    if (bestCount >= 5) {
      rafagas.push({
        qrId,
        etiqueta: sorted[0]!.qrEtiqueta,
        cantidad: bestCount,
        ventanaMinutos: 5,
        resumen: `${bestCount} escaneos en 5 minutos`,
        inicio: bestStart,
        fin: bestEnd,
      });
    }
  }

  return rafagas;
}

export async function listarAccesos(params: {
  usuarioId: string;
  perfilId?: string;
  qrId?: string;
  tipo?: string;
  sospechoso?: boolean;
  desde?: string;
  hasta?: string;
  page: number;
  limit: number;
}) {
  const conditions: string[] = ['p.usuario_id = $1'];
  const values: unknown[] = [params.usuarioId];
  let idx = 2;

  if (params.perfilId) {
    conditions.push(`q.perfil_id = $${idx++}`);
    values.push(params.perfilId);
  }
  if (params.qrId) {
    conditions.push(`a.qr_id = $${idx++}`);
    values.push(params.qrId);
  }
  if (params.tipo) {
    conditions.push(`a.tipo_evento = $${idx++}`);
    values.push(params.tipo);
  }
  if (params.sospechoso !== undefined) {
    conditions.push(`a.sospechoso = $${idx++}`);
    values.push(params.sospechoso);
  }
  if (params.desde) {
    conditions.push(`a.ocurrido_en >= $${idx++}`);
    values.push(params.desde);
  }
  if (params.hasta) {
    conditions.push(`a.ocurrido_en <= $${idx++}`);
    values.push(params.hasta);
  }

  const whereSql = conditions.join(' AND ');
  const offset = (params.page - 1) * params.limit;

  const countRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM accesos a
     JOIN qr_codigos q ON q.id = a.qr_id
     JOIN perfiles p ON p.id = q.perfil_id
     WHERE ${whereSql}`,
    values
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const listRes = await query<AccesoDbRow>(
    `SELECT a.id, a.qr_id, q.etiqueta AS qr_etiqueta, q.perfil_id,
            a.tipo_evento, a.medio, a.sospechoso,
            a.ubicacion_aproximada, a.dispositivo, a.ocurrido_en
     FROM accesos a
     JOIN qr_codigos q ON q.id = a.qr_id
     JOIN perfiles p ON p.id = q.perfil_id
     WHERE ${whereSql}
     ORDER BY a.ocurrido_en DESC
     LIMIT $${idx++} OFFSET $${idx++}`,
    [...values, params.limit, offset]
  );

  const items = listRes.rows.map(toAccesoItem);
  const rafagas = detectBursts(items);

  return {
    page: params.page,
    limit: params.limit,
    total,
    accesos: items,
    rafagas,
  };
}

export async function obtenerAccesoDetalle(
  usuarioId: string,
  accesoId: string
): Promise<AccesoItem> {
  const res = await query<AccesoDbRow>(
    `SELECT a.id, a.qr_id, q.etiqueta AS qr_etiqueta, q.perfil_id,
            a.tipo_evento, a.medio, a.sospechoso,
            a.ubicacion_aproximada, a.dispositivo, a.ocurrido_en
     FROM accesos a
     JOIN qr_codigos q ON q.id = a.qr_id
     JOIN perfiles p ON p.id = q.perfil_id
     WHERE a.id = $1 AND p.usuario_id = $2`,
    [accesoId, usuarioId]
  );
  const row = res.rows[0];
  if (!row) {
    throw notFound('Registro de acceso no encontrado.');
  }
  return toAccesoItem(row);
}

export async function marcarAccesoSospechoso(
  usuarioId: string,
  accesoId: string,
  sospechoso: boolean
): Promise<AccesoItem> {
  await obtenerAccesoDetalle(usuarioId, accesoId);
  await query(`UPDATE accesos SET sospechoso = $1 WHERE id = $2`, [
    sospechoso,
    accesoId,
  ]);
  return obtenerAccesoDetalle(usuarioId, accesoId);
}

function csvSafeCell(val: string | boolean | null): string {
  const str = val === null ? '' : String(val);
  // Neutraliza inyección de fórmulas en Excel/LibreOffice
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replaceAll('"', '""')}"`;
}

export async function exportarAccesosCsv(usuarioId: string): Promise<string> {
  const data = await listarAccesos({
    usuarioId,
    page: 1,
    limit: 1000,
  });

  const headers = [
    'ID',
    'Fecha y hora',
    'QR',
    'Tipo de evento',
    'Medio',
    'Sospechoso',
    'Ubicacion aproximada',
    'Dispositivo',
  ];

  const lines = [headers.map(csvSafeCell).join(',')];
  for (const item of data.accesos) {
    lines.push(
      [
        item.id,
        item.ocurridoEn,
        item.qrEtiqueta,
        item.tipoEvento,
        item.medio,
        item.sospechoso ? 'Sí' : 'No',
        item.ubicacionAproximada ?? 'No compartida',
        item.dispositivo,
      ]
        .map(csvSafeCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}
