import { query, withTransaction } from '../../db/pool.js';
import { generateReadableCode, sha256Hex } from '../../utils/crypto.js';
import { notFound } from '../../utils/errors.js';
import {
  assertPerfilOwnership,
  ensureFichaForPerfil,
  getActivePerfilId,
} from '../perfiles/perfiles.service.js';

export type CaducidadCodigo = '7d' | '30d' | 'sin_caducidad';

export interface CodigoAccesoPublico {
  id: string;
  contactoId: string | null;
  contactoNombre?: string;
  codigoMascarado: string;
  caducidad: CaducidadCodigo;
  expiraEn: string | null;
  ultimoUsoEn: string | null;
  revocado: boolean;
  creadoEn: string;
}

async function resolveFichaId(
  usuarioId: string,
  perfilIdInput?: string
): Promise<string> {
  const perfilId = perfilIdInput ?? (await getActivePerfilId(usuarioId));
  const perfil = await assertPerfilOwnership(perfilId, usuarioId);
  return withTransaction((client) =>
    ensureFichaForPerfil(client, perfilId, perfil.nombre)
  );
}

export async function crearCodigoAcceso(input: {
  usuarioId: string;
  contactoId: string;
  caducidad: CaducidadCodigo;
  perfilId?: string;
}): Promise<{ codigo: string; registro: CodigoAccesoPublico }> {
  const fichaId = await resolveFichaId(input.usuarioId, input.perfilId);

  const cRes = await query<{ id: string; nombre: string }>(
    `SELECT id, nombre FROM contactos_emergencia WHERE id = $1 AND ficha_id = $2`,
    [input.contactoId, fichaId]
  );
  const contacto = cRes.rows[0];
  if (!contacto) {
    throw notFound('Contacto de emergencia no encontrado.', 'CONTACT_NOT_FOUND');
  }

  const codigo = generateReadableCode(8);
  const codigoHash = sha256Hex(codigo);
  const codigoMascarado = `${codigo.slice(0, 4)}****`;

  const intervalSql =
    input.caducidad === '7d'
      ? `now() + interval '7 days'`
      : input.caducidad === '30d'
        ? `now() + interval '30 days'`
        : `NULL`;

  const res = await query<{
    id: string;
    contacto_id: string | null;
    codigo_mascarado: string;
    caducidad: CaducidadCodigo;
    expira_en: string | null;
    ultimo_uso_en: string | null;
    revocado: boolean;
    creado_en: string;
  }>(
    `INSERT INTO codigos_acceso (ficha_id, contacto_id, codigo_hash, codigo_mascarado, caducidad, expira_en)
     VALUES ($1, $2, $3, $4, $5, ${intervalSql})
     RETURNING id, contacto_id, codigo_mascarado, caducidad, expira_en, ultimo_uso_en, revocado, creado_en`,
    [fichaId, contacto.id, codigoHash, codigoMascarado, input.caducidad]
  );

  const row = res.rows[0]!;
  return {
    codigo, // Se devuelve UNA sola vez al crearse
    registro: {
      id: row.id,
      contactoId: row.contacto_id,
      contactoNombre: contacto.nombre,
      codigoMascarado: row.codigo_mascarado,
      caducidad: row.caducidad,
      expiraEn: row.expira_en,
      ultimoUsoEn: row.ultimo_uso_en,
      revocado: row.revocado,
      creadoEn: row.creado_en,
    },
  };
}

export async function listarCodigosAcceso(
  usuarioId: string,
  perfilIdInput?: string
): Promise<CodigoAccesoPublico[]> {
  const fichaId = await resolveFichaId(usuarioId, perfilIdInput);
  const res = await query<{
    id: string;
    contacto_id: string | null;
    contacto_nombre: string | null;
    codigo_mascarado: string;
    caducidad: CaducidadCodigo;
    expira_en: string | null;
    ultimo_uso_en: string | null;
    revocado: boolean;
    creado_en: string;
  }>(
    `SELECT ca.id, ca.contacto_id, c.nombre AS contacto_nombre,
            ca.codigo_mascarado, ca.caducidad, ca.expira_en,
            ca.ultimo_uso_en, ca.revocado, ca.creado_en
     FROM codigos_acceso ca
     LEFT JOIN contactos_emergencia c ON c.id = ca.contacto_id
     WHERE ca.ficha_id = $1
     ORDER BY ca.creado_en DESC`,
    [fichaId]
  );

  return res.rows.map((r) => ({
    id: r.id,
    contactoId: r.contacto_id,
    contactoNombre: r.contacto_nombre ?? undefined,
    codigoMascarado: r.codigo_mascarado,
    caducidad: r.caducidad,
    expiraEn: r.expira_en,
    ultimoUsoEn: r.ultimo_uso_en,
    revocado: r.revocado,
    creadoEn: r.creado_en,
  }));
}

export async function revocarCodigoAcceso(
  usuarioId: string,
  codigoId: string,
  perfilIdInput?: string
): Promise<void> {
  const fichaId = await resolveFichaId(usuarioId, perfilIdInput);
  const upd = await query(
    `UPDATE codigos_acceso SET revocado = TRUE WHERE id = $1 AND ficha_id = $2`,
    [codigoId, fichaId]
  );
  if (!upd.rowCount || upd.rowCount === 0) {
    throw notFound('Código de acceso no encontrado.', 'CODE_NOT_FOUND');
  }
}

export async function revocarTodosCodigosAcceso(
  usuarioId: string,
  perfilIdInput?: string
): Promise<{ revocados: number }> {
  const fichaId = await resolveFichaId(usuarioId, perfilIdInput);
  const upd = await query(
    `UPDATE codigos_acceso SET revocado = TRUE WHERE ficha_id = $1 AND revocado = FALSE`,
    [fichaId]
  );
  return { revocados: upd.rowCount ?? 0 };
}
