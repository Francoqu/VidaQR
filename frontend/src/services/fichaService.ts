import { MOCK_FICHA, MOCK_PRIVACIDAD } from '../mocks/fichaMock';
import type { ConfigPrivacidad, Ficha } from '../types/ficha';
import { apiRequest, HttpError, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';

export { generateQr, regenerateQr } from './qrService';
export { getHistorialAccesos } from './accesosService';

/** GET /api/v1/ficha */
export async function getFicha(options?: {
  forceError?: boolean;
  perfilId?: string;
}): Promise<Ficha> {
  if (!USE_MOCKS && !options?.forceError) {
    const path = options?.perfilId
      ? `/perfiles/${encodeURIComponent(options.perfilId)}/ficha`
      : '/ficha';
    return apiRequest<Ficha>(path);
  }
  await simulateNetwork({ forceError: options?.forceError });
  return structuredClone(MOCK_FICHA);
}

/** PUT /api/v1/ficha */
export async function saveFicha(
  ficha: Ficha,
  options?: { forceError?: boolean }
): Promise<Ficha> {
  if (!USE_MOCKS && !options?.forceError) {
    return apiRequest<Ficha>('/ficha', {
      method: 'PUT',
      body: JSON.stringify(ficha),
    });
  }
  await simulateNetwork({ forceError: options?.forceError });
  return {
    ...structuredClone(ficha),
    actualizadaEn: 'Actualizada hoy',
  };
}

/** POST /api/v1/ficha/confirmar (atómica con contenido completo) */
export async function confirmFichaAtomic(
  ficha: Ficha,
  options?: { forceError?: boolean; perfilId?: string }
): Promise<Ficha> {
  if (!USE_MOCKS && !options?.forceError) {
    const path = options?.perfilId
      ? `/perfiles/${encodeURIComponent(options.perfilId)}/ficha/confirmar`
      : '/ficha/confirmar';
    return apiRequest<Ficha>(path, {
      method: 'POST',
      body: JSON.stringify(ficha),
    });
  }
  await simulateNetwork({ forceError: options?.forceError });
  return {
    ...structuredClone(ficha),
    actualizadaEn: 'Actualizada hoy',
  };
}

/** GET /api/v1/privacidad */
export async function getPrivacidad(options?: {
  forceError?: boolean;
}): Promise<ConfigPrivacidad> {
  if (!USE_MOCKS && !options?.forceError) {
    return apiRequest<ConfigPrivacidad>('/privacidad');
  }
  await simulateNetwork({ forceError: options?.forceError });
  return structuredClone(MOCK_PRIVACIDAD);
}

/** PUT /api/v1/privacidad */
export async function updatePrivacidad(
  config: ConfigPrivacidad,
  options?: { forceError?: boolean }
): Promise<ConfigPrivacidad> {
  if (!USE_MOCKS && !options?.forceError) {
    return apiRequest<ConfigPrivacidad>('/privacidad', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  }
  await simulateNetwork({ forceError: options?.forceError });
  return structuredClone(config);
}

/** GET /api/v1/publico/e/:token */
export async function getPublicFicha(
  id: string,
  options?: {
    forceError?: boolean;
    lang?: 'es' | 'en';
    medio?: 'qr' | 'nfc' | 'enlace';
  }
): Promise<{
  status: 'ok' | 'deactivated' | 'not_found';
  ficha?: Ficha;
  privacidad?: ConfigPrivacidad;
}> {
  if (!USE_MOCKS && !options?.forceError) {
    try {
      const qs = new URLSearchParams();
      if (options?.lang) qs.set('lang', options.lang);
      if (options?.medio === 'nfc') qs.set('m', 'n');
      else if (options?.medio === 'enlace') qs.set('m', 'l');
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      const data = await apiRequest<{ ficha: Ficha }>(
        `/publico/e/${encodeURIComponent(id)}${suffix}`
      );
      return {
        status: 'ok',
        ficha: data.ficha,
        privacidad: structuredClone(MOCK_PRIVACIDAD),
      };
    } catch (err) {
      if (err instanceof HttpError) {
        if (err.status === 410) return { status: 'deactivated' };
        if (err.status === 404) return { status: 'not_found' };
      }
      throw err;
    }
  }

  await simulateNetwork({ minMs: 180, maxMs: 360, forceError: options?.forceError });
  if (!id || id === 'no-existe') {
    return { status: 'not_found' };
  }
  if (id === 'desactivado') {
    return { status: 'deactivated' };
  }
  return {
    status: 'ok',
    ficha: { ...structuredClone(MOCK_FICHA), id },
    privacidad: structuredClone(MOCK_PRIVACIDAD),
  };
}

export type CodeVerifyStatus =
  | 'valid'
  | 'invalid'
  | 'expired'
  | 'revoked';

/** POST /api/v1/publico/e/:token/codigo */
export async function verifySeguroCode(
  id: string,
  code: string,
  options?: { forceError?: boolean }
): Promise<{ status: CodeVerifyStatus; aseguradora?: string; poliza?: string }> {
  if (!USE_MOCKS && !options?.forceError) {
    const res = await apiRequest<{
      status: CodeVerifyStatus;
      datosAdicionales?: {
        seguroMedico?: { aseguradora: string; poliza: string };
      };
    }>(`/publico/e/${encodeURIComponent(id)}/codigo`, {
      method: 'POST',
      body: JSON.stringify({ codigo: code }),
    });
    return {
      status: res.status,
      aseguradora: res.datosAdicionales?.seguroMedico?.aseguradora,
      poliza: res.datosAdicionales?.seguroMedico?.poliza,
    };
  }

  await simulateNetwork({ minMs: 150, maxMs: 300, forceError: options?.forceError });
  const normalized = code.trim().toUpperCase();
  if (normalized === 'EXP123') {
    return { status: 'expired' };
  }
  if (normalized === 'REV123') {
    return { status: 'revoked' };
  }
  if (
    normalized === (MOCK_FICHA.seguroMedico.codigoAcceso ?? '4829') ||
    normalized === 'VQ7K4M9P'
  ) {
    return {
      status: 'valid',
      aseguradora: MOCK_FICHA.seguroMedico.aseguradora,
      poliza: MOCK_FICHA.seguroMedico.poliza,
    };
  }
  return { status: 'invalid' };
}
