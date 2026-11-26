import { apiRequest, HttpError, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';
import type { Usuario } from '../types/ficha';

export interface AuthError extends Error {
  code?:
    | 'EMAIL_EXISTS'
    | 'INVALID_CREDENTIALS'
    | 'INVALID_CODE'
    | 'NETWORK_ERROR'
    | 'RATE_LIMIT_EXCEEDED';
}

function createAuthError(
  message: string,
  code: AuthError['code']
): AuthError {
  const err = new Error(message) as AuthError;
  err.code = code;
  return err;
}

function mapHttpToAuthError(err: unknown, fallbackMessage: string): AuthError {
  if (err instanceof HttpError) {
    const code =
      err.code === 'EMAIL_EXISTS' ||
      err.code === 'INVALID_CREDENTIALS' ||
      err.code === 'INVALID_CODE' ||
      err.code === 'NETWORK_ERROR' ||
      err.code === 'RATE_LIMIT_EXCEEDED'
        ? err.code
        : err.status === 409
          ? 'EMAIL_EXISTS'
          : err.status === 429
            ? 'RATE_LIMIT_EXCEEDED'
            : 'INVALID_CREDENTIALS';
    return createAuthError(err.message, code);
  }
  return createAuthError(fallbackMessage, 'NETWORK_ERROR');
}

const DEMO_USERS: Array<Usuario & { password: string }> = [
  {
    id: 'usr-demo-1',
    nombre: 'María Fernanda Torres',
    correo: 'maria@demo.com',
    password: 'Demo1234',
    verificado: true,
  },
];

let pendingVerificationCode = '123456';

export async function login(
  correo: string,
  password: string,
  options?: { forceError?: boolean }
): Promise<Usuario> {
  if (!USE_MOCKS && !options?.forceError) {
    try {
      const res = await apiRequest<{
        requires2fa?: boolean;
        usuario?: Usuario;
      }>('/auth/ingresar', {
        method: 'POST',
        body: JSON.stringify({ correo, password }),
      });
      if (!res.usuario) {
        throw createAuthError(
          'Se requiere verificación en dos pasos.',
          'INVALID_CREDENTIALS'
        );
      }
      return res.usuario;
    } catch (err) {
      throw mapHttpToAuthError(
        err,
        'Sin conexión. Revisa tu internet e intenta nuevamente.'
      );
    }
  }

  try {
    await simulateNetwork({ forceError: options?.forceError });
  } catch {
    throw createAuthError(
      'Sin conexión. Revisa tu internet e intenta nuevamente.',
      'NETWORK_ERROR'
    );
  }

  const normalizedEmail = correo.trim().toLowerCase();
  const found = DEMO_USERS.find(
    (u) => u.correo.toLowerCase() === normalizedEmail && u.password === password
  );

  if (!found) {
    throw createAuthError(
      'Correo o contraseña incorrectos. Verifica tus datos.',
      'INVALID_CREDENTIALS'
    );
  }

  return {
    id: found.id,
    nombre: found.nombre,
    correo: found.correo,
    verificado: found.verificado,
  };
}

export async function register(
  nombre: string,
  correo: string,
  password: string,
  options?: { forceError?: boolean; consentVersion?: string }
): Promise<Usuario> {
  if (!USE_MOCKS && !options?.forceError) {
    try {
      const res = await apiRequest<{ usuario: Usuario }>('/auth/registro', {
        method: 'POST',
        body: JSON.stringify({
          nombre,
          correo,
          password,
          consentimiento: {
            aceptado: true,
            version: options?.consentVersion ?? 'v1.0-EC-2026',
          },
        }),
      });
      return res.usuario;
    } catch (err) {
      throw mapHttpToAuthError(
        err,
        'Sin conexión. No pudimos completar tu registro.'
      );
    }
  }

  try {
    await simulateNetwork({ forceError: options?.forceError });
  } catch {
    throw createAuthError(
      'Sin conexión. No pudimos completar tu registro.',
      'NETWORK_ERROR'
    );
  }

  const normalizedEmail = correo.trim().toLowerCase();
  const exists = DEMO_USERS.some(
    (u) => u.correo.toLowerCase() === normalizedEmail
  );

  if (exists) {
    throw createAuthError(
      'Este correo ya está registrado. Intenta ingresar o recuperar tu contraseña.',
      'EMAIL_EXISTS'
    );
  }

  const newUser: Usuario & { password: string } = {
    id: `usr-${Date.now()}`,
    nombre: nombre.trim(),
    correo: normalizedEmail,
    password,
    verificado: false,
  };
  DEMO_USERS.push(newUser);
  pendingVerificationCode = '123456';

  return {
    id: newUser.id,
    nombre: newUser.nombre,
    correo: newUser.correo,
    verificado: false,
  };
}

export async function verifyEmailCode(
  correo: string,
  code: string,
  options?: { forceError?: boolean }
): Promise<{ verified: boolean }> {
  if (!USE_MOCKS && !options?.forceError) {
    try {
      return await apiRequest<{ verified: boolean }>('/auth/verificar-correo', {
        method: 'POST',
        body: JSON.stringify({ correo, codigo: code.trim() }),
      });
    } catch (err) {
      throw mapHttpToAuthError(
        err,
        'Sin conexión. No pudimos verificar el código.'
      );
    }
  }

  try {
    await simulateNetwork({ forceError: options?.forceError });
  } catch {
    throw createAuthError(
      'Sin conexión. No pudimos verificar el código.',
      'NETWORK_ERROR'
    );
  }

  if (code.trim() !== pendingVerificationCode) {
    throw createAuthError(
      'Código incorrecto. Revisa el código enviado a tu correo.',
      'INVALID_CODE'
    );
  }

  const user = DEMO_USERS.find(
    (u) => u.correo.toLowerCase() === correo.trim().toLowerCase()
  );
  if (user) {
    user.verificado = true;
  }

  return { verified: true };
}

export async function resendVerificationCode(
  correo: string,
  options?: { forceError?: boolean }
): Promise<{ sent: boolean }> {
  if (!USE_MOCKS && !options?.forceError) {
    try {
      return await apiRequest<{ sent: boolean }>('/auth/reenviar-codigo', {
        method: 'POST',
        body: JSON.stringify({ correo }),
      });
    } catch (err) {
      throw mapHttpToAuthError(
        err,
        'Sin conexión. No pudimos reenviar el código.'
      );
    }
  }

  try {
    await simulateNetwork({ forceError: options?.forceError });
  } catch {
    throw createAuthError(
      'Sin conexión. No pudimos reenviar el código.',
      'NETWORK_ERROR'
    );
  }
  pendingVerificationCode = '123456';
  return { sent: true };
}

export async function sendRecoveryEmail(
  correo: string,
  options?: { forceError?: boolean }
): Promise<{ sent: boolean }> {
  if (!USE_MOCKS && !options?.forceError) {
    try {
      await apiRequest<{ message: string }>('/auth/recuperar', {
        method: 'POST',
        body: JSON.stringify({ correo }),
      });
      return { sent: true };
    } catch (err) {
      throw mapHttpToAuthError(
        err,
        'Sin conexión. No pudimos enviar el enlace de recuperación.'
      );
    }
  }

  try {
    await simulateNetwork({ forceError: options?.forceError });
  } catch {
    throw createAuthError(
      'Sin conexión. No pudimos enviar el enlace de recuperación.',
      'NETWORK_ERROR'
    );
  }
  const normalized = correo.trim().toLowerCase();
  if (!normalized.includes('@')) {
    throw createAuthError(
      'Ingresa un correo electrónico válido.',
      'INVALID_CREDENTIALS'
    );
  }
  return { sent: true };
}

export async function resetPassword(
  correo: string,
  newPassword: string,
  options?: { forceError?: boolean; codigo?: string }
): Promise<{ updated: boolean }> {
  if (!USE_MOCKS && !options?.forceError) {
    try {
      return await apiRequest<{ updated: boolean }>('/auth/restablecer', {
        method: 'POST',
        body: JSON.stringify({
          correo,
          codigo: options?.codigo ?? '000000',
          nuevaPassword: newPassword,
        }),
      });
    } catch (err) {
      throw mapHttpToAuthError(
        err,
        'Sin conexión. No pudimos actualizar tu contraseña.'
      );
    }
  }

  try {
    await simulateNetwork({ forceError: options?.forceError });
  } catch {
    throw createAuthError(
      'Sin conexión. No pudimos actualizar tu contraseña.',
      'NETWORK_ERROR'
    );
  }

  const user = DEMO_USERS.find(
    (u) => u.correo.toLowerCase() === correo.trim().toLowerCase()
  );
  if (user) {
    user.password = newPassword;
  }
  return { updated: true };
}

export async function loginWithGoogle(options?: {
  forceError?: boolean;
}): Promise<Usuario> {
  try {
    await simulateNetwork({ forceError: options?.forceError });
  } catch {
    throw createAuthError(
      'Sin conexión. No pudimos conectar con Google.',
      'NETWORK_ERROR'
    );
  }
  return {
    id: DEMO_USERS[0]!.id,
    nombre: DEMO_USERS[0]!.nombre,
    correo: DEMO_USERS[0]!.correo,
    verificado: true,
  };
}

export async function logout(options?: { forceError?: boolean }): Promise<void> {
  if (!USE_MOCKS && !options?.forceError) {
    await apiRequest('/auth/salir', { method: 'POST' }).catch(() => {});
    return;
  }
  await simulateNetwork({ forceError: options?.forceError, minMs: 150, maxMs: 300 });
}

export async function activar2fa(): Promise<{ sent: boolean }> {
  if (!USE_MOCKS) {
    return apiRequest('/auth/2fa/activar', { method: 'POST' });
  }
  await simulateNetwork();
  return { sent: true };
}

export async function verificarSetup2fa(codigo: string): Promise<{ twoFactorEnabled: boolean }> {
  if (!USE_MOCKS) {
    return apiRequest('/auth/2fa/verificar', {
      method: 'POST',
      body: JSON.stringify({ codigo }),
    });
  }
  await simulateNetwork();
  if (codigo !== '123456') throw createAuthError('El código ingresado no es válido.', 'INVALID_CODE');
  return { twoFactorEnabled: true };
}

export async function desactivar2fa(password: string): Promise<{ twoFactorEnabled: boolean }> {
  if (!USE_MOCKS) {
    return apiRequest('/auth/2fa/desactivar', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  }
  await simulateNetwork();
  return { twoFactorEnabled: false };
}

export async function cambiarContrasena(input: {
  passwordActual: string;
  nuevaPassword: string;
}): Promise<void> {
  if (!USE_MOCKS) {
    await apiRequest('/auth/cambiar-contrasena', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  await simulateNetwork();
  const user = DEMO_USERS.find((item) => item.correo === 'maria@demo.com');
  if (!user || user.password !== input.passwordActual) {
    throw createAuthError('La contraseña actual es incorrecta.', 'INVALID_CREDENTIALS');
  }
  user.password = input.nuevaPassword;
}

export interface AuthSession {
  id: string;
  dispositivo: string;
  ultimoUsoEn: string;
  esActual: boolean;
}

let mockSessions: AuthSession[] = [
  { id: 'ses-actual', dispositivo: 'Este navegador · VidaQR Web', ultimoUsoEn: 'Ahora', esActual: true },
  { id: 'ses-movil', dispositivo: 'Android · Chrome', ultimoUsoEn: 'Hace 2 días', esActual: false },
];

export async function listarSesiones(): Promise<AuthSession[]> {
  if (!USE_MOCKS) {
    const result = await apiRequest<{ sesiones: AuthSession[] }>('/sesiones');
    return result.sesiones;
  }
  await simulateNetwork();
  return structuredClone(mockSessions);
}

export async function revocarSesion(id: string): Promise<void> {
  if (!USE_MOCKS) {
    await apiRequest(`/sesiones/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return;
  }
  await simulateNetwork();
  mockSessions = mockSessions.filter((session) => session.id !== id);
}

export async function cerrarOtrasSesionesRemotas(): Promise<void> {
  if (!USE_MOCKS) {
    const sessions = await listarSesiones();
    await Promise.all(sessions.filter((session) => !session.esActual).map((session) => revocarSesion(session.id)));
    return;
  }
  await simulateNetwork();
  mockSessions = mockSessions.filter((session) => session.esActual);
}
