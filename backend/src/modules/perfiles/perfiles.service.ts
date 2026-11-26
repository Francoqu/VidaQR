import type { PoolClient } from 'pg';
import { query, withTransaction } from '../../db/pool.js';
import { encryptField } from '../../utils/crypto.js';
import { conflict, forbidden, notFound } from '../../utils/errors.js';

export const MAX_PERFILES_POR_USUARIO = 5;

export interface PerfilPublico {
  id: string;
  nombre: string;
  esPrincipal: boolean;
  parentescoTitular: string;
  creadoEn: string;
  actualizadoEn: string;
}

interface PerfilRow {
  id: string;
  usuario_id: string;
  nombre: string;
  es_principal: boolean;
  parentesco_titular: string;
  creado_en: string;
  actualizado_en: string;
}

function toPerfilPublico(row: PerfilRow): PerfilPublico {
  return {
    id: row.id,
    nombre: row.nombre,
    esPrincipal: row.es_principal,
    parentescoTitular: row.parentesco_titular,
    creadoEn: row.creado_en,
    actualizadoEn: row.actualizado_en,
  };
}

export async function assertPerfilOwnership(
  perfilId: string,
  usuarioId: string
): Promise<PerfilRow> {
  const res = await query<PerfilRow>(
    `SELECT id, usuario_id, nombre, es_principal, parentesco_titular, creado_en, actualizado_en
     FROM perfiles WHERE id = $1`,
    [perfilId]
  );
  const perfil = res.rows[0];
  if (!perfil) {
    throw notFound('Perfil no encontrado.', 'PROFILE_NOT_FOUND');
  }
  if (perfil.usuario_id !== usuarioId) {
    throw forbidden('No tienes acceso a este perfil.', 'FORBIDDEN_PROFILE');
  }
  return perfil;
}

export async function getActivePerfilId(usuarioId: string): Promise<string> {
  const userRes = await query<{ perfil_activo_id: string | null }>(
    `SELECT perfil_activo_id FROM usuarios WHERE id = $1`,
    [usuarioId]
  );
  const activeId = userRes.rows[0]?.perfil_activo_id;
  if (activeId) {
    const check = await query<{ id: string }>(
      `SELECT id FROM perfiles WHERE id = $1 AND usuario_id = $2`,
      [activeId, usuarioId]
    );
    if (check.rows[0]) return activeId;
  }

  const principalRes = await query<{ id: string }>(
    `SELECT id FROM perfiles WHERE usuario_id = $1 ORDER BY es_principal DESC, creado_en ASC LIMIT 1`,
    [usuarioId]
  );
  const firstId = principalRes.rows[0]?.id;
  if (!firstId) {
    throw notFound('No se encontró ningún perfil para esta cuenta.');
  }
  await query(`UPDATE usuarios SET perfil_activo_id = $1 WHERE id = $2`, [firstId, usuarioId]);
  return firstId;
}

export async function ensureFichaForPerfil(
  client: PoolClient,
  perfilId: string,
  nombreInicial: string
): Promise<string> {
  const existing = await client.query<{ id: string }>(
    `SELECT id FROM fichas WHERE perfil_id = $1`,
    [perfilId]
  );
  if (existing.rows[0]) return existing.rows[0].id;

  const fichaRes = await client.query<{ id: string }>(
    `INSERT INTO fichas (perfil_id, nombre_cifrado)
     VALUES ($1, $2)
     RETURNING id`,
    [perfilId, encryptField(nombreInicial)]
  );
  const fichaId = fichaRes.rows[0]!.id;

  await client.query(
    `INSERT INTO config_privacidad (ficha_id) VALUES ($1) ON CONFLICT DO NOTHING`,
    [fichaId]
  );

  return fichaId;
}

export async function listarPerfiles(usuarioId: string): Promise<{
  perfilActivoId: string;
  perfiles: PerfilPublico[];
}> {
  const perfilActivoId = await getActivePerfilId(usuarioId);
  const res = await query<PerfilRow>(
    `SELECT id, usuario_id, nombre, es_principal, parentesco_titular, creado_en, actualizado_en
     FROM perfiles
     WHERE usuario_id = $1
     ORDER BY es_principal DESC, creado_en ASC`,
    [usuarioId]
  );
  return {
    perfilActivoId,
    perfiles: res.rows.map(toPerfilPublico),
  };
}

export async function crearPerfil(input: {
  usuarioId: string;
  nombre: string;
  parentescoTitular: string;
}): Promise<PerfilPublico> {
  const countRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM perfiles WHERE usuario_id = $1`,
    [input.usuarioId]
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  if (total >= MAX_PERFILES_POR_USUARIO) {
    throw conflict(
      `Puedes administrar hasta ${MAX_PERFILES_POR_USUARIO} perfiles en tu cuenta.`,
      'MAX_PROFILES_REACHED'
    );
  }

  return withTransaction(async (client) => {
    const res = await client.query<PerfilRow>(
      `INSERT INTO perfiles (usuario_id, nombre, es_principal, parentesco_titular)
       VALUES ($1, $2, FALSE, $3)
       RETURNING id, usuario_id, nombre, es_principal, parentesco_titular, creado_en, actualizado_en`,
      [input.usuarioId, input.nombre, input.parentescoTitular]
    );
    const created = res.rows[0]!;
    await ensureFichaForPerfil(client, created.id, created.nombre);
    return toPerfilPublico(created);
  });
}

export async function actualizarPerfil(input: {
  usuarioId: string;
  perfilId: string;
  nombre?: string;
  parentescoTitular?: string;
}): Promise<PerfilPublico> {
  const current = await assertPerfilOwnership(input.perfilId, input.usuarioId);
  const nextNombre = input.nombre ?? current.nombre;
  const nextParentesco = input.parentescoTitular ?? current.parentesco_titular;

  const res = await query<PerfilRow>(
    `UPDATE perfiles
     SET nombre = $1, parentesco_titular = $2, actualizado_en = now()
     WHERE id = $3 AND usuario_id = $4
     RETURNING id, usuario_id, nombre, es_principal, parentesco_titular, creado_en, actualizado_en`,
    [nextNombre, nextParentesco, input.perfilId, input.usuarioId]
  );
  return toPerfilPublico(res.rows[0]!);
}

export async function eliminarPerfil(input: {
  usuarioId: string;
  perfilId: string;
}): Promise<void> {
  const perfil = await assertPerfilOwnership(input.perfilId, input.usuarioId);
  if (perfil.es_principal) {
    throw conflict(
      'No puedes eliminar tu perfil principal sin eliminar la cuenta.',
      'CANNOT_DELETE_PRIMARY_PROFILE'
    );
  }

  await withTransaction(async (client) => {
    await client.query(`DELETE FROM perfiles WHERE id = $1 AND usuario_id = $2`, [
      input.perfilId,
      input.usuarioId,
    ]);

    const principalRes = await client.query<{ id: string }>(
      `SELECT id FROM perfiles WHERE usuario_id = $1 AND es_principal = TRUE LIMIT 1`,
      [input.usuarioId]
    );
    if (principalRes.rows[0]) {
      await client.query(
        `UPDATE usuarios SET perfil_activo_id = $1 WHERE id = $2 AND perfil_activo_id = $3`,
        [principalRes.rows[0].id, input.usuarioId, input.perfilId]
      );
    }
  });
}

export async function activarPerfil(input: {
  usuarioId: string;
  perfilId: string;
}): Promise<{ perfilActivoId: string }> {
  await assertPerfilOwnership(input.perfilId, input.usuarioId);
  await query(`UPDATE usuarios SET perfil_activo_id = $1 WHERE id = $2`, [
    input.perfilId,
    input.usuarioId,
  ]);
  return { perfilActivoId: input.perfilId };
}
