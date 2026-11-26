import { env } from '../../config/env.js';
import { query, withTransaction } from '../../db/pool.js';
import {
  decryptField,
  encryptField,
  generateReadableCode,
  generateSecureToken,
  sha256Hex,
} from '../../utils/crypto.js';
import {
  sendContactConfirmationEmail,
  sendContactRejectedOwnerEmail,
} from '../../utils/email.js';
import { badRequest, conflict, notFound } from '../../utils/errors.js';
import {
  assertPerfilOwnership,
  ensureFichaForPerfil,
  getActivePerfilId,
} from '../perfiles/perfiles.service.js';

export const MAX_CONTACTOS_POR_PERFIL = 3;

export interface ContactoPublico {
  id: string;
  ordenPrioridad: number;
  nombre: string;
  parentesco: string;
  telefono: string;
  canalTipo: 'telegram' | 'correo';
  telegramOCorreo?: string;
  canalEstado: 'pendiente' | 'vinculado';
  consentimientoEstado: 'pendiente' | 'aceptado' | 'rechazado';
  creadoEn: string;
}

interface ContactoRow {
  id: string;
  ficha_id: string;
  orden_prioridad: number;
  nombre: string;
  parentesco: string;
  telefono_cifrado: string;
  canal_tipo: 'telegram' | 'correo';
  canal_destino_cifrado: string | null;
  canal_estado: 'pendiente' | 'vinculado';
  consentimiento_estado: 'pendiente' | 'aceptado' | 'rechazado';
  creado_en: string;
}

function toContactoPublico(row: ContactoRow): ContactoPublico {
  return {
    id: row.id,
    ordenPrioridad: row.orden_prioridad,
    nombre: row.nombre,
    parentesco: row.parentesco,
    telefono: decryptField(row.telefono_cifrado),
    canalTipo: row.canal_tipo,
    telegramOCorreo: row.canal_destino_cifrado
      ? decryptField(row.canal_destino_cifrado)
      : undefined,
    canalEstado: row.canal_estado,
    consentimientoEstado: row.consentimiento_estado,
    creadoEn: row.creado_en,
  };
}

async function resolveFichaAndOwner(
  usuarioId: string,
  perfilIdInput?: string
): Promise<{ fichaId: string; ownerName: string }> {
  const perfilId = perfilIdInput ?? (await getActivePerfilId(usuarioId));
  const perfil = await assertPerfilOwnership(perfilId, usuarioId);
  const fichaId = await withTransaction((client) =>
    ensureFichaForPerfil(client, perfilId, perfil.nombre)
  );
  const userRes = await query<{ nombre: string }>(
    `SELECT nombre FROM usuarios WHERE id = $1`,
    [usuarioId]
  );
  return { fichaId, ownerName: userRes.rows[0]?.nombre ?? perfil.nombre };
}

export async function listarContactos(
  usuarioId: string,
  perfilIdInput?: string
): Promise<ContactoPublico[]> {
  const { fichaId } = await resolveFichaAndOwner(usuarioId, perfilIdInput);
  const res = await query<ContactoRow>(
    `SELECT * FROM contactos_emergencia WHERE ficha_id = $1 ORDER BY orden_prioridad ASC, creado_en ASC`,
    [fichaId]
  );
  return res.rows.map(toContactoPublico);
}

export async function crearContacto(
  usuarioId: string,
  input: {
    nombre: string;
    parentesco: string;
    telefono: string;
    canalTipo: 'telegram' | 'correo';
    telegramOCorreo?: string;
  },
  perfilIdInput?: string
): Promise<{ contacto: ContactoPublico; confirmTokenDebug?: string }> {
  const { fichaId, ownerName } = await resolveFichaAndOwner(usuarioId, perfilIdInput);

  const countRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM contactos_emergencia WHERE ficha_id = $1`,
    [fichaId]
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  if (total >= MAX_CONTACTOS_POR_PERFIL) {
    throw conflict(
      `Puedes registrar hasta ${MAX_CONTACTOS_POR_PERFIL} contactos de emergencia por perfil.`,
      'MAX_CONTACTS_REACHED'
    );
  }

  const nextOrden = total + 1;
  const rawToken = generateSecureToken(24);
  const tokenHash = sha256Hex(rawToken);
  const confirmUrl = `${env.FRONTEND_URL}/contacto/confirmar/${rawToken}`;

  const res = await query<ContactoRow>(
    `INSERT INTO contactos_emergencia (
       ficha_id, orden_prioridad, nombre, parentesco, telefono_cifrado,
       canal_tipo, canal_destino_cifrado, confirmacion_token_hash, confirmacion_expira_en,
       consentimiento_estado, invitacion_enviada
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() + interval '7 days', 'pendiente', FALSE)
     RETURNING *`,
    [
      fichaId,
      nextOrden,
      input.nombre,
      input.parentesco,
      encryptField(input.telefono),
      input.canalTipo,
      input.telegramOCorreo ? encryptField(input.telegramOCorreo) : null,
      tokenHash,
    ]
  );
  const created = res.rows[0]!;

  // No se envía correo ni mensaje al crear el contacto; solo tras confirmar la ficha.
  void ownerName;
  void confirmUrl;

  return {
    contacto: toContactoPublico(created),
    ...(env.NODE_ENV === 'test' ? { confirmTokenDebug: rawToken } : {}),
  };
}

/**
 * Envía invitaciones pendientes a los contactos SOLO después de confirmar la ficha.
 */
export async function enviarInvitacionesPendientes(
  fichaId: string,
  ownerName: string
): Promise<number> {
  const pendientes = await query<ContactoRow>(
    `SELECT * FROM contactos_emergencia
     WHERE ficha_id = $1 AND consentimiento_estado = 'pendiente' AND COALESCE(invitacion_enviada, FALSE) = FALSE`,
    [fichaId]
  );

  let enviados = 0;
  for (const c of pendientes.rows) {
    const rawToken = generateSecureToken(24);
    const tokenHash = sha256Hex(rawToken);
    const confirmUrl = `${env.FRONTEND_URL}/contacto/confirmar/${rawToken}`;

    await query(
      `UPDATE contactos_emergencia
       SET confirmacion_token_hash = $1,
           confirmacion_expira_en = now() + interval '7 days',
           invitacion_enviada = TRUE
       WHERE id = $2`,
      [tokenHash, c.id]
    );

    if (c.canal_tipo === 'correo' && c.canal_destino_cifrado) {
      const email = decryptField(c.canal_destino_cifrado);
      await sendContactConfirmationEmail({
        to: email,
        contactName: c.nombre,
        ownerName,
        confirmUrl,
      });
      enviados += 1;
    } else if (c.canal_tipo === 'telegram' && c.canal_destino_cifrado) {
      await query(
        `INSERT INTO notificaciones_outbox (usuario_id, canal, estado, titulo, mensaje)
         SELECT p.usuario_id, 'telegram', 'pendiente', $2, $3
         FROM fichas f JOIN perfiles p ON p.id = f.perfil_id WHERE f.id = $1`,
        [
          fichaId,
          'Invitación a contacto de emergencia',
          `${ownerName} te registró como contacto en VidaQR. Confirma en ${confirmUrl}`,
        ]
      );
      enviados += 1;
    }
  }
  return enviados;
}

export async function actualizarContacto(
  usuarioId: string,
  contactoId: string,
  input: {
    nombre?: string;
    parentesco?: string;
    telefono?: string;
    canalTipo?: 'telegram' | 'correo';
    telegramOCorreo?: string;
  },
  perfilIdInput?: string
): Promise<ContactoPublico> {
  const { fichaId } = await resolveFichaAndOwner(usuarioId, perfilIdInput);
  const curRes = await query<ContactoRow>(
    `SELECT * FROM contactos_emergencia WHERE id = $1 AND ficha_id = $2`,
    [contactoId, fichaId]
  );
  const current = curRes.rows[0];
  if (!current) {
    throw notFound('Contacto de emergencia no encontrado.', 'CONTACT_NOT_FOUND');
  }

  const nextNombre = input.nombre ?? current.nombre;
  const nextParentesco = input.parentesco ?? current.parentesco;
  const nextTelCifrado = input.telefono
    ? encryptField(input.telefono)
    : current.telefono_cifrado;
  const nextCanalTipo = input.canalTipo ?? current.canal_tipo;
  const nextCanalDestino =
    input.telegramOCorreo !== undefined
      ? input.telegramOCorreo
        ? encryptField(input.telegramOCorreo)
        : null
      : current.canal_destino_cifrado;

  const upd = await query<ContactoRow>(
    `UPDATE contactos_emergencia
     SET nombre = $1,
         parentesco = $2,
         telefono_cifrado = $3,
         canal_tipo = $4,
         canal_destino_cifrado = $5
     WHERE id = $6 AND ficha_id = $7
     RETURNING *`,
    [
      nextNombre,
      nextParentesco,
      nextTelCifrado,
      nextCanalTipo,
      nextCanalDestino,
      contactoId,
      fichaId,
    ]
  );

  return toContactoPublico(upd.rows[0]!);
}

export async function eliminarContacto(
  usuarioId: string,
  contactoId: string,
  perfilIdInput?: string
): Promise<void> {
  const { fichaId } = await resolveFichaAndOwner(usuarioId, perfilIdInput);
  const del = await query(
    `DELETE FROM contactos_emergencia WHERE id = $1 AND ficha_id = $2`,
    [contactoId, fichaId]
  );
  if (!del.rowCount || del.rowCount === 0) {
    throw notFound('Contacto de emergencia no encontrado.', 'CONTACT_NOT_FOUND');
  }

  // Recompactar orden_prioridad 1..N
  const rest = await query<{ id: string }>(
    `SELECT id FROM contactos_emergencia WHERE ficha_id = $1 ORDER BY orden_prioridad ASC`,
    [fichaId]
  );
  for (let i = 0; i < rest.rows.length; i += 1) {
    await query(
      `UPDATE contactos_emergencia SET orden_prioridad = $1 WHERE id = $2`,
      [i + 1, rest.rows[i]!.id]
    );
  }
}

export async function reordenarContactos(
  usuarioId: string,
  orderedIds: string[],
  perfilIdInput?: string
): Promise<ContactoPublico[]> {
  const { fichaId } = await resolveFichaAndOwner(usuarioId, perfilIdInput);
  const existing = await query<{ id: string }>(
    `SELECT id FROM contactos_emergencia WHERE ficha_id = $1`,
    [fichaId]
  );
  const existingIds = new Set(existing.rows.map((r) => r.id));

  if (
    orderedIds.length !== existingIds.size ||
    orderedIds.some((id) => !existingIds.has(id))
  ) {
    throw badRequest(
      'La lista de contactos para reordenar no coincide con los contactos del perfil.'
    );
  }

  await withTransaction(async (client) => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      await client.query(
        `UPDATE contactos_emergencia SET orden_prioridad = $1 WHERE id = $2 AND ficha_id = $3`,
        [i + 1, orderedIds[i], fichaId]
      );
    }
  });

  return listarContactos(usuarioId, perfilIdInput);
}

export async function generarCodigoVinculacionTelegram(
  usuarioId: string,
  contactoId: string,
  perfilIdInput?: string
): Promise<{ codigo: string; expiraEn: string }> {
  const { fichaId } = await resolveFichaAndOwner(usuarioId, perfilIdInput);
  const check = await query<{ id: string }>(
    `SELECT id FROM contactos_emergencia WHERE id = $1 AND ficha_id = $2`,
    [contactoId, fichaId]
  );
  if (!check.rows[0]) {
    throw notFound('Contacto de emergencia no encontrado.', 'CONTACT_NOT_FOUND');
  }

  const codigo = generateReadableCode(8);
  const codeHash = sha256Hex(codigo);
  const upd = await query<{ telegram_link_expira_en: string }>(
    `UPDATE contactos_emergencia
     SET telegram_link_code_hash = $1,
         telegram_link_expira_en = now() + interval '15 minutes'
     WHERE id = $2
     RETURNING telegram_link_expira_en`,
    [codeHash, contactoId]
  );

  return {
    codigo,
    expiraEn: upd.rows[0]!.telegram_link_expira_en,
  };
}

export async function obtenerInfoConfirmacionContacto(token: string): Promise<{
  contactoNombre: string;
  titularNombre: string;
  consentimientoEstado: string;
}> {
  const tokenHash = sha256Hex(token);
  const res = await query<{
    nombre: string;
    consentimiento_estado: string;
    confirmacion_expira_en: string | null;
    titular_nombre: string;
  }>(
    `SELECT c.nombre, c.consentimiento_estado, c.confirmacion_expira_en, u.nombre AS titular_nombre
     FROM contactos_emergencia c
     JOIN fichas f ON f.id = c.ficha_id
     JOIN perfiles p ON p.id = f.perfil_id
     JOIN usuarios u ON u.id = p.usuario_id
     WHERE c.confirmacion_token_hash = $1`,
    [tokenHash]
  );

  const row = res.rows[0];
  if (!row) {
    throw notFound('El enlace de confirmación no es válido o ya fue utilizado.');
  }
  if (
    row.confirmacion_expira_en &&
    new Date(row.confirmacion_expira_en) <= new Date()
  ) {
    throw badRequest('Este enlace de confirmación ha caducado.', 'TOKEN_EXPIRED');
  }

  return {
    contactoNombre: row.nombre,
    titularNombre: row.titular_nombre,
    consentimientoEstado: row.consentimiento_estado,
  };
}

export async function responderConfirmacionContacto(
  token: string,
  accion: 'aceptar' | 'rechazar'
): Promise<{ estado: 'aceptado' | 'rechazado' }> {
  const tokenHash = sha256Hex(token);
  const res = await query<{
    id: string;
    nombre: string;
    confirmacion_expira_en: string | null;
    usuario_id: string;
    titular_nombre: string;
    titular_correo: string;
  }>(
    `SELECT c.id, c.nombre, c.confirmacion_expira_en,
            u.id AS usuario_id, u.nombre AS titular_nombre, u.correo AS titular_correo
     FROM contactos_emergencia c
     JOIN fichas f ON f.id = c.ficha_id
     JOIN perfiles p ON p.id = f.perfil_id
     JOIN usuarios u ON u.id = p.usuario_id
     WHERE c.confirmacion_token_hash = $1`,
    [tokenHash]
  );

  const row = res.rows[0];
  if (!row) {
    throw notFound('El enlace de confirmación no es válido o ya fue utilizado.');
  }
  if (
    row.confirmacion_expira_en &&
    new Date(row.confirmacion_expira_en) <= new Date()
  ) {
    throw badRequest('Este enlace de confirmación ha caducado.', 'TOKEN_EXPIRED');
  }

  const estado = accion === 'aceptar' ? 'aceptado' : 'rechazado';

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE contactos_emergencia
       SET consentimiento_estado = $1,
           consentimiento_fecha = now(),
           confirmacion_token_hash = NULL
       WHERE id = $2`,
      [estado, row.id]
    );

    if (estado === 'rechazado') {
      await client.query(
        `INSERT INTO notificaciones_outbox (usuario_id, canal, estado, titulo, mensaje)
         VALUES ($1, 'in_app', 'pendiente', $2, $3)`,
        [
          row.usuario_id,
          'Contacto rechazó la invitación',
          `${row.nombre} rechazó ser tu contacto de emergencia y no recibirá avisos.`,
        ]
      );
    }
  });

  if (estado === 'rechazado') {
    await sendContactRejectedOwnerEmail({
      to: row.titular_correo,
      ownerName: row.titular_nombre,
      contactName: row.nombre,
    });
  }

  return { estado };
}
