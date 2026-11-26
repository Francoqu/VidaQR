import crypto from 'node:crypto';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { query, withTransaction } from '../../db/pool.js';
import {
  generateOtpCode,
  hashIp,
  sha256Hex,
  timingSafeEqualHex,
} from '../../utils/crypto.js';
import {
  sendPasswordRecoveryEmail,
  sendSecurityLoginAlertEmail,
  sendTwoFactorCodeEmail,
  sendVerificationEmail,
} from '../../utils/email.js';
import {
  badRequest,
  conflict,
  forbidden,
  tooManyRequests,
  unauthorized,
} from '../../utils/errors.js';

export interface PublicUsuario {
  id: string;
  nombre: string;
  correo: string;
  verificado: boolean;
  twoFactorEnabled: boolean;
}

interface UsuarioRow {
  id: string;
  nombre: string;
  correo: string;
  password_hash: string | null;
  verificado: boolean;
  two_factor_enabled: boolean;
}

interface CodigoRow {
  id: string;
  codigo_hash: string;
  intentos: number;
  max_intentos: number;
  expira_en: string;
  usado_en: string | null;
  creado_en: string;
}

interface RefreshJwtPayload {
  sub: string;
  sid: string;
  fid: string;
  jti: string;
  type: 'refresh';
}

interface TwoFaChallengePayload {
  sub: string;
  email: string;
  type: '2fa_challenge';
}

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_DAYS = 30;
const OTP_TTL_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;

function toPublicUsuario(row: UsuarioRow): PublicUsuario {
  return {
    id: row.id,
    nombre: row.nombre,
    correo: row.correo,
    verificado: row.verificado,
    twoFactorEnabled: row.two_factor_enabled,
  };
}

function signAccessToken(usuarioId: string, sesionId: string, correo: string): string {
  return jwt.sign(
    { sub: usuarioId, sid: sesionId, email: correo, type: 'access' },
    env.JWT_SECRET,
    { expiresIn: ACCESS_TTL_SECONDS }
  );
}

function signRefreshToken(usuarioId: string, sesionId: string, familiaId: string): string {
  return jwt.sign(
    {
      sub: usuarioId,
      sid: sesionId,
      fid: familiaId,
      jti: crypto.randomUUID(),
      type: 'refresh',
    },
    env.REFRESH_SECRET,
    { expiresIn: `${REFRESH_TTL_DAYS}d` }
  );
}

async function createVerificationCode(
  usuarioId: string,
  tipo: 'registro' | 'recuperacion' | '2fa_login' | '2fa_setup'
): Promise<string> {
  const code = generateOtpCode();
  const codeHash = sha256Hex(code);
  await query(
    `INSERT INTO codigos_verificacion (usuario_id, tipo, codigo_hash, expira_en)
     VALUES ($1, $2, $3, now() + ($4 || ' minutes')::interval)`,
    [usuarioId, tipo, codeHash, String(OTP_TTL_MINUTES)]
  );
  return code;
}

async function consumeVerificationCode(
  usuarioId: string,
  tipo: 'registro' | 'recuperacion' | '2fa_login' | '2fa_setup',
  codigo: string
): Promise<void> {
  const res = await query<CodigoRow>(
    `SELECT id, codigo_hash, intentos, max_intentos, expira_en, usado_en, creado_en
     FROM codigos_verificacion
     WHERE usuario_id = $1 AND tipo = $2 AND usado_en IS NULL
     ORDER BY creado_en DESC
     LIMIT 1`,
    [usuarioId, tipo]
  );

  const row = res.rows[0];
  if (!row) {
    throw badRequest('No hay un código activo. Solicita uno nuevo.', 'CODE_NOT_FOUND');
  }

  if (new Date(row.expira_en) <= new Date()) {
    throw badRequest('El código ha expirado. Solicita uno nuevo.', 'CODE_EXPIRED');
  }

  if (row.intentos >= row.max_intentos) {
    throw tooManyRequests(
      'Superaste el máximo de intentos permitidos. Solicita un nuevo código.',
      'MAX_CODE_ATTEMPTS'
    );
  }

  const submittedHash = sha256Hex(codigo.trim());
  if (!timingSafeEqualHex(submittedHash, row.codigo_hash)) {
    const nextIntentos = row.intentos + 1;
    await query(
      `UPDATE codigos_verificacion SET intentos = $1 WHERE id = $2`,
      [nextIntentos, row.id]
    );
    if (nextIntentos >= row.max_intentos) {
      throw tooManyRequests(
        'Superaste el máximo de intentos permitidos. Solicita un nuevo código.',
        'MAX_CODE_ATTEMPTS'
      );
    }
    throw badRequest('El código ingresado es incorrecto.', 'INVALID_CODE');
  }

  await query(
    `UPDATE codigos_verificacion SET usado_en = now() WHERE id = $1`,
    [row.id]
  );
}

async function createSessionTokens(
  usuario: UsuarioRow,
  dispositivo: string,
  ip: string
): Promise<{ accessToken: string; refreshToken: string; sesionId: string }> {
  const sesionId = crypto.randomUUID();
  const familiaId = crypto.randomUUID();
  const refreshToken = signRefreshToken(usuario.id, sesionId, familiaId);
  const refreshHash = sha256Hex(refreshToken);

  await query(
    `INSERT INTO sesiones (
       id, usuario_id, familia_id, refresh_token_hash, dispositivo, ip_hash, expira_en
     ) VALUES ($1, $2, $3, $4, $5, $6, now() + ($7 || ' days')::interval)`,
    [
      sesionId,
      usuario.id,
      familiaId,
      refreshHash,
      dispositivo.slice(0, 120) || 'Navegador web',
      hashIp(ip),
      String(REFRESH_TTL_DAYS),
    ]
  );

  const accessToken = signAccessToken(usuario.id, sesionId, usuario.correo);
  return { accessToken, refreshToken, sesionId };
}

export async function registrarUsuario(input: {
  nombre: string;
  correo: string;
  password: string;
  consentimiento: { aceptado: true; version: string };
  ip: string;
}): Promise<{ usuario: PublicUsuario }> {
  const existing = await query<{ id: string }>(
    `SELECT id FROM usuarios WHERE LOWER(correo) = LOWER($1)`,
    [input.correo]
  );
  if (existing.rowCount && existing.rowCount > 0) {
    throw conflict(
      'Este correo ya está registrado. Intenta ingresar o recuperar tu contraseña.',
      'EMAIL_EXISTS'
    );
  }

  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
  });

  const user = await withTransaction(async (client) => {
    const userRes = await client.query<UsuarioRow>(
      `INSERT INTO usuarios (nombre, correo, password_hash, verificado)
       VALUES ($1, $2, $3, FALSE)
       RETURNING id, nombre, correo, password_hash, verificado, two_factor_enabled`,
      [input.nombre, input.correo, passwordHash]
    );
    const created = userRes.rows[0]!;

    await client.query(
      `INSERT INTO consentimientos (usuario_id, version_aviso, aceptado, ip_hash)
       VALUES ($1, $2, TRUE, $3)`,
      [created.id, input.consentimiento.version, hashIp(input.ip)]
    );

    await client.query(
      `INSERT INTO ajustes_usuario (usuario_id) VALUES ($1)`,
      [created.id]
    );

    await client.query(
      `INSERT INTO perfiles (usuario_id, nombre, es_principal, parentesco_titular)
       VALUES ($1, $2, TRUE, 'Titular')`,
      [created.id, created.nombre]
    );

    return created;
  });

  const code = await createVerificationCode(user.id, 'registro');
  await sendVerificationEmail(user.correo, user.nombre, code);

  return { usuario: toPublicUsuario(user) };
}

export async function verificarCorreo(input: {
  correo: string;
  codigo: string;
}): Promise<{ verified: boolean }> {
  const userRes = await query<UsuarioRow>(
    `SELECT id, nombre, correo, password_hash, verificado, two_factor_enabled
     FROM usuarios WHERE LOWER(correo) = LOWER($1)`,
    [input.correo]
  );
  const user = userRes.rows[0];
  if (!user) {
    throw badRequest('El código ingresado es incorrecto o expiró.', 'INVALID_CODE');
  }

  if (user.verificado) {
    return { verified: true };
  }

  await consumeVerificationCode(user.id, 'registro', input.codigo);
  await query(`UPDATE usuarios SET verificado = TRUE, actualizado_en = now() WHERE id = $1`, [
    user.id,
  ]);

  return { verified: true };
}

export async function reenviarCodigoVerificacion(input: {
  correo: string;
}): Promise<{ sent: boolean }> {
  const userRes = await query<UsuarioRow>(
    `SELECT id, nombre, correo, password_hash, verificado, two_factor_enabled
     FROM usuarios WHERE LOWER(correo) = LOWER($1)`,
    [input.correo]
  );
  const user = userRes.rows[0];
  if (!user || user.verificado) {
    return { sent: true };
  }

  const lastRes = await query<{ creado_en: string }>(
    `SELECT creado_en FROM codigos_verificacion
     WHERE usuario_id = $1 AND tipo = 'registro'
     ORDER BY creado_en DESC LIMIT 1`,
    [user.id]
  );
  const last = lastRes.rows[0];
  if (last) {
    const elapsedSeconds = (Date.now() - new Date(last.creado_en).getTime()) / 1000;
    if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
      const wait = Math.ceil(RESEND_COOLDOWN_SECONDS - elapsedSeconds);
      throw tooManyRequests(
        `Debes esperar ${wait} segundos antes de solicitar otro código.`,
        'RESEND_COOLDOWN'
      );
    }
  }

  const code = await createVerificationCode(user.id, 'registro');
  await sendVerificationEmail(user.correo, user.nombre, code);
  return { sent: true };
}

export async function ingresarUsuario(input: {
  correo: string;
  password: string;
  dispositivo: string;
  ip: string;
}): Promise<
  | { requires2fa: true; challengeToken: string }
  | {
      requires2fa: false;
      usuario: PublicUsuario;
      accessToken: string;
      refreshToken: string;
    }
> {
  const userRes = await query<UsuarioRow>(
    `SELECT id, nombre, correo, password_hash, verificado, two_factor_enabled
     FROM usuarios WHERE LOWER(correo) = LOWER($1)`,
    [input.correo]
  );
  const user = userRes.rows[0];
  if (!user || !user.password_hash) {
    throw unauthorized(
      'Correo o contraseña incorrectos. Verifica tus datos.',
      'INVALID_CREDENTIALS'
    );
  }

  const validPass = await argon2.verify(user.password_hash, input.password);
  if (!validPass) {
    throw unauthorized(
      'Correo o contraseña incorrectos. Verifica tus datos.',
      'INVALID_CREDENTIALS'
    );
  }

  if (!user.verificado) {
    throw forbidden(
      'Debes verificar tu correo electrónico antes de ingresar.',
      'EMAIL_NOT_VERIFIED'
    );
  }

  if (user.two_factor_enabled) {
    const code = await createVerificationCode(user.id, '2fa_login');
    await sendTwoFactorCodeEmail(user.correo, user.nombre, code);
    const challengeToken = jwt.sign(
      { sub: user.id, email: user.correo, type: '2fa_challenge' },
      env.JWT_SECRET,
      { expiresIn: '10m' }
    );
    return { requires2fa: true, challengeToken };
  }

  const tokens = await createSessionTokens(user, input.dispositivo, input.ip);
  await sendSecurityLoginAlertEmail(
    user.correo,
    user.nombre,
    input.dispositivo,
    new Date().toISOString()
  );

  return {
    requires2fa: false,
    usuario: toPublicUsuario(user),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
}

export async function verificar2faLogin(input: {
  challengeToken: string;
  codigo: string;
  dispositivo: string;
  ip: string;
}): Promise<{
  usuario: PublicUsuario;
  accessToken: string;
  refreshToken: string;
}> {
  let payload: TwoFaChallengePayload;
  try {
    payload = jwt.verify(input.challengeToken, env.JWT_SECRET) as TwoFaChallengePayload;
  } catch {
    throw unauthorized('El desafío de verificación expiró o no es válido.', 'INVALID_CHALLENGE');
  }

  if (payload.type !== '2fa_challenge' || !payload.sub) {
    throw unauthorized('Token de desafío inválido.', 'INVALID_CHALLENGE');
  }

  const userRes = await query<UsuarioRow>(
    `SELECT id, nombre, correo, password_hash, verificado, two_factor_enabled
     FROM usuarios WHERE id = $1`,
    [payload.sub]
  );
  const user = userRes.rows[0];
  if (!user) {
    throw unauthorized();
  }

  await consumeVerificationCode(user.id, '2fa_login', input.codigo);
  const tokens = await createSessionTokens(user, input.dispositivo, input.ip);

  await sendSecurityLoginAlertEmail(
    user.correo,
    user.nombre,
    input.dispositivo,
    new Date().toISOString()
  );

  return {
    usuario: toPublicUsuario(user),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
}

export async function refrescarSesion(input: {
  refreshToken?: string;
  dispositivo: string;
  ip: string;
}): Promise<{ accessToken: string; refreshToken: string }> {
  if (!input.refreshToken) {
    throw unauthorized('No se encontró token de renovación.', 'NO_REFRESH_TOKEN');
  }

  let decoded: RefreshJwtPayload;
  try {
    decoded = jwt.verify(input.refreshToken, env.REFRESH_SECRET) as RefreshJwtPayload;
  } catch {
    throw unauthorized('Token de renovación inválido o expirado.', 'INVALID_REFRESH_TOKEN');
  }

  if (decoded.type !== 'refresh' || !decoded.sid || !decoded.fid || !decoded.sub) {
    throw unauthorized('Token de renovación inválido.', 'INVALID_REFRESH_TOKEN');
  }

  const sesionRes = await query<{
    id: string;
    usuario_id: string;
    familia_id: string;
    refresh_token_hash: string;
    revocada: boolean;
    expira_en: string;
  }>(
    `SELECT id, usuario_id, familia_id, refresh_token_hash, revocada, expira_en
     FROM sesiones WHERE id = $1`,
    [decoded.sid]
  );

  const sesion = sesionRes.rows[0];
  if (!sesion) {
    throw unauthorized('Sesión no encontrada.', 'INVALID_REFRESH_TOKEN');
  }

  const incomingHash = sha256Hex(input.refreshToken);
  const isHashMatch = timingSafeEqualHex(incomingHash, sesion.refresh_token_hash);

  // Detección de reutilización: token ya rotado o sesión previamente revocada
  if (sesion.revocada || !isHashMatch) {
    await query(
      `UPDATE sesiones
       SET revocada = TRUE, revocada_motivo = 'reuse_detected'
       WHERE familia_id = $1`,
      [sesion.familia_id]
    );
    throw unauthorized(
      'Detectamos reutilización de credenciales. Cerramos tu sesión por seguridad.',
      'REFRESH_REUSE_DETECTED'
    );
  }

  if (new Date(sesion.expira_en) <= new Date()) {
    await query(`UPDATE sesiones SET revocada = TRUE WHERE id = $1`, [sesion.id]);
    throw unauthorized('Tu sesión expiró. Ingresa nuevamente.', 'REFRESH_EXPIRED');
  }

  const userRes = await query<{ correo: string }>(
    `SELECT correo FROM usuarios WHERE id = $1`,
    [sesion.usuario_id]
  );
  const user = userRes.rows[0];
  if (!user) {
    throw unauthorized();
  }

  const nextRefresh = signRefreshToken(sesion.usuario_id, sesion.id, sesion.familia_id);
  const nextRefreshHash = sha256Hex(nextRefresh);

  await query(
    `UPDATE sesiones
     SET refresh_token_hash = $1,
         ultimo_uso_en = now(),
         dispositivo = $2,
         ip_hash = $3
     WHERE id = $4`,
    [
      nextRefreshHash,
      input.dispositivo.slice(0, 120) || 'Navegador web',
      hashIp(input.ip),
      sesion.id,
    ]
  );

  const nextAccess = signAccessToken(sesion.usuario_id, sesion.id, user.correo);
  return { accessToken: nextAccess, refreshToken: nextRefresh };
}

export async function salirSesion(sesionId: string): Promise<void> {
  await query(
    `UPDATE sesiones SET revocada = TRUE, revocada_motivo = 'logout' WHERE id = $1`,
    [sesionId]
  );
}

export async function salirDeTodo(usuarioId: string): Promise<void> {
  await query(
    `UPDATE sesiones SET revocada = TRUE, revocada_motivo = 'logout_all' WHERE usuario_id = $1`,
    [usuarioId]
  );
}

export async function solicitarRecuperacion(correo: string): Promise<{ message: string }> {
  const userRes = await query<UsuarioRow>(
    `SELECT id, nombre, correo, password_hash, verificado, two_factor_enabled
     FROM usuarios WHERE LOWER(correo) = LOWER($1)`,
    [correo]
  );
  const user = userRes.rows[0];

  if (user) {
    const code = await createVerificationCode(user.id, 'recuperacion');
    await sendPasswordRecoveryEmail(user.correo, user.nombre, code);
  }

  // Respuesta idéntica exista o no el correo
  return {
    message:
      'Si el correo está registrado en VidaQR, recibirás un código para restablecer tu contraseña.',
  };
}

export async function restablecerContrasena(input: {
  correo: string;
  codigo: string;
  nuevaPassword: string;
}): Promise<{ updated: boolean }> {
  const userRes = await query<UsuarioRow>(
    `SELECT id, nombre, correo, password_hash, verificado, two_factor_enabled
     FROM usuarios WHERE LOWER(correo) = LOWER($1)`,
    [input.correo]
  );
  const user = userRes.rows[0];
  if (!user) {
    throw badRequest('El código ingresado es incorrecto o expiró.', 'INVALID_CODE');
  }

  await consumeVerificationCode(user.id, 'recuperacion', input.codigo);
  const newHash = await argon2.hash(input.nuevaPassword, {
    type: argon2.argon2id,
  });

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE usuarios SET password_hash = $1, actualizado_en = now() WHERE id = $2`,
      [newHash, user.id]
    );
    await client.query(
      `UPDATE sesiones SET revocada = TRUE, revocada_motivo = 'password_reset' WHERE usuario_id = $1`,
      [user.id]
    );
  });

  return { updated: true };
}

export async function cambiarContrasena(input: {
  usuarioId: string;
  passwordActual: string;
  nuevaPassword: string;
}): Promise<{ updated: boolean }> {
  const userRes = await query<UsuarioRow>(
    `SELECT id, nombre, correo, password_hash, verificado, two_factor_enabled
     FROM usuarios WHERE id = $1`,
    [input.usuarioId]
  );
  const user = userRes.rows[0];
  if (!user || !user.password_hash) {
    throw unauthorized();
  }

  const ok = await argon2.verify(user.password_hash, input.passwordActual);
  if (!ok) {
    throw unauthorized('La contraseña actual es incorrecta.', 'INVALID_CREDENTIALS');
  }

  const newHash = await argon2.hash(input.nuevaPassword, {
    type: argon2.argon2id,
  });
  await query(
    `UPDATE usuarios SET password_hash = $1, actualizado_en = now() WHERE id = $2`,
    [newHash, user.id]
  );

  return { updated: true };
}

export async function activar2faPorCorreo(usuarioId: string): Promise<{ sent: boolean }> {
  const userRes = await query<UsuarioRow>(
    `SELECT id, nombre, correo, password_hash, verificado, two_factor_enabled
     FROM usuarios WHERE id = $1`,
    [usuarioId]
  );
  const user = userRes.rows[0];
  if (!user) throw unauthorized();

  const code = await createVerificationCode(user.id, '2fa_setup');
  await sendTwoFactorCodeEmail(user.correo, user.nombre, code);
  return { sent: true };
}

export async function verificarSetup2fa(input: {
  usuarioId: string;
  codigo: string;
}): Promise<{ twoFactorEnabled: boolean }> {
  await consumeVerificationCode(input.usuarioId, '2fa_setup', input.codigo);
  await query(
    `UPDATE usuarios SET two_factor_enabled = TRUE, actualizado_en = now() WHERE id = $1`,
    [input.usuarioId]
  );
  return { twoFactorEnabled: true };
}

export async function desactivar2fa(input: {
  usuarioId: string;
  password: string;
}): Promise<{ twoFactorEnabled: boolean }> {
  const userRes = await query<UsuarioRow>(
    `SELECT id, password_hash FROM usuarios WHERE id = $1`,
    [input.usuarioId]
  );
  const user = userRes.rows[0];
  if (!user || !user.password_hash) throw unauthorized();

  const ok = await argon2.verify(user.password_hash, input.password);
  if (!ok) {
    throw unauthorized('La contraseña ingresada es incorrecta.', 'INVALID_CREDENTIALS');
  }

  await query(
    `UPDATE usuarios SET two_factor_enabled = FALSE, actualizado_en = now() WHERE id = $1`,
    [input.usuarioId]
  );
  return { twoFactorEnabled: false };
}
