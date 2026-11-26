import { MOCK_QRS, MOCK_QR_INFO } from '../mocks/fichaMock';
import type { QrCodigo, TipoQr } from '../types/ficha';
import { apiRequest, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';

function randomToken(length = 22): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += chars.charAt(bytes[i]! % chars.length);
  }
  return result;
}

function getOrigin(): string {
  return typeof window !== 'undefined' ? window.location.origin : 'https://vida.qr';
}

export async function listQrs(options?: {
  forceError?: boolean;
  perfilId?: string;
}): Promise<QrCodigo[]> {
  if (!USE_MOCKS && !options?.forceError) {
    const path = options?.perfilId
      ? `/perfiles/${encodeURIComponent(options.perfilId)}/qr`
      : '/qr';
    const res = await apiRequest<{ qrs: QrCodigo[] }>(path);
    return res.qrs;
  }
  await simulateNetwork({ forceError: options?.forceError });
  return structuredClone(MOCK_QRS);
}

export async function createQr(
  input: {
    tipo: TipoQr;
    etiqueta: string;
    placa?: string;
    mostrarSangreEnAdhesivo?: boolean;
    mostrarAlergiaEnAdhesivo?: boolean;
  },
  options?: { forceError?: boolean }
): Promise<QrCodigo> {
  if (!USE_MOCKS && !options?.forceError) {
    const res = await apiRequest<{ qr: QrCodigo }>('/qr', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.qr;
  }

  await simulateNetwork({ forceError: options?.forceError });
  const token = randomToken(22);
  const origin = getOrigin();
  return {
    id: `qr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    token,
    shortUrl: `vida.qr/${token.slice(0, 9)}`,
    fullUrl: `${origin}/e/${token}`,
    tipo: input.tipo,
    etiqueta: input.etiqueta.trim(),
    activo: true,
    escaneosCount: 0,
    mostrarSangreEnAdhesivo: Boolean(input.mostrarSangreEnAdhesivo),
    mostrarAlergiaEnAdhesivo: Boolean(input.mostrarAlergiaEnAdhesivo),
    generadoEn: 'Hoy',
    desactivadoEn: null,
  };
}

export async function updateQr(
  id: string,
  input: {
    etiqueta?: string;
    tipo?: TipoQr;
    mostrarSangreEnAdhesivo?: boolean;
    mostrarAlergiaEnAdhesivo?: boolean;
  },
  options?: { forceError?: boolean }
): Promise<Partial<QrCodigo> & { id: string }> {
  if (!USE_MOCKS && !options?.forceError) {
    const res = await apiRequest<{ qr: QrCodigo }>(`/qr/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.qr;
  }
  await simulateNetwork({ forceError: options?.forceError });
  return { id, ...input };
}

export async function deleteQr(
  id: string,
  options?: { forceError?: boolean }
): Promise<void> {
  if (!USE_MOCKS && !options?.forceError) {
    await apiRequest(`/qr/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return;
  }
  await simulateNetwork({ forceError: options?.forceError });
}

export async function generateQr(
  fichaId: string,
  options?: { forceError?: boolean }
): Promise<QrCodigo> {
  if (!USE_MOCKS && !options?.forceError) {
    const qrs = await listQrs();
    if (qrs[0]) return qrs[0];
    return createQr({ tipo: 'billetera', etiqueta: 'Principal' });
  }

  await simulateNetwork({ forceError: options?.forceError });
  const origin = getOrigin();
  return {
    ...MOCK_QR_INFO,
    id: fichaId,
    shortUrl: `vida.qr/${fichaId}`,
    fullUrl: `${origin}/e/${fichaId}`,
    activo: true,
    generadoEn: 'Hoy',
  };
}

export async function regenerateQr(
  previous?: Partial<QrCodigo>,
  options?: { forceError?: boolean }
): Promise<QrCodigo> {
  if (!USE_MOCKS && !options?.forceError && previous?.id) {
    const res = await apiRequest<{ nuevo: QrCodigo }>(
      `/qr/${encodeURIComponent(previous.id)}/regenerar`,
      { method: 'POST' }
    );
    return res.nuevo;
  }

  await simulateNetwork({ forceError: options?.forceError });
  const token = randomToken(22);
  const origin = getOrigin();
  return {
    id: `qr-${Date.now()}`,
    token,
    shortUrl: `vida.qr/${token.slice(0, 9)}`,
    fullUrl: `${origin}/e/${token}`,
    tipo: previous?.tipo ?? 'billetera',
    etiqueta: previous?.etiqueta ?? 'Principal',
    activo: true,
    escaneosCount: 0,
    mostrarSangreEnAdhesivo: previous?.mostrarSangreEnAdhesivo ?? false,
    mostrarAlergiaEnAdhesivo: previous?.mostrarAlergiaEnAdhesivo ?? false,
    generadoEn: 'Hoy',
    desactivadoEn: null,
  };
}

export async function deactivateQr(
  id: string,
  options?: { forceError?: boolean }
): Promise<{ activo: boolean; desactivadoEn: string }> {
  if (!USE_MOCKS && !options?.forceError) {
    const res = await apiRequest<{ qr: QrCodigo }>(
      `/qr/${encodeURIComponent(id)}/desactivar`,
      { method: 'POST' }
    );
    return {
      activo: res.qr.activo,
      desactivadoEn: res.qr.desactivadoEn ?? 'Hoy',
    };
  }
  await simulateNetwork({ forceError: options?.forceError });
  return { activo: false, desactivadoEn: 'Hoy' };
}
