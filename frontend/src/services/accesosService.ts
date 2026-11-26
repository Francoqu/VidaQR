import { MOCK_HISTORIAL } from '../mocks/fichaMock';
import type { RegistroAcceso } from '../types/ficha';
import { apiRequest, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';

const sessionScans: RegistroAcceso[] = [];

export async function getHistorialAccesos(options?: {
  forceError?: boolean;
}): Promise<RegistroAcceso[]> {
  if (!USE_MOCKS && !options?.forceError) {
    const res = await apiRequest<{
      accesos: Array<{
        id: string;
        ocurridoEn: string;
        ubicacionAproximada: string | null;
        dispositivo: string;
        medio?: 'qr' | 'nfc' | 'enlace';
      }>;
    }>('/accesos');
    return res.accesos.map((a) => {
      const d = new Date(a.ocurridoEn);
      return {
        id: a.id,
        fecha: d.toLocaleDateString('es-EC'),
        hora: d.toLocaleTimeString('es-EC', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        ubicacionAproximada:
          a.ubicacionAproximada ?? 'Ubicación aproximada no compartida',
        dispositivo: a.dispositivo,
        medio: a.medio ?? 'qr',
      };
    });
  }

  await simulateNetwork({ forceError: options?.forceError });
  return [...structuredClone(sessionScans), ...structuredClone(MOCK_HISTORIAL)];
}

export async function registrar(
  fichaId: string,
  ubicacionAproximada?: string
): Promise<RegistroAcceso> {
  if (!USE_MOCKS && ubicacionAproximada) {
    const m = ubicacionAproximada.match(
      /Lat\s*(-?\d+(?:\.\d+)?),\s*Lon\s*(-?\d+(?:\.\d+)?)/i
    );
    if (m) {
      await apiRequest(`/publico/e/${encodeURIComponent(fichaId)}/ubicacion`, {
        method: 'POST',
        body: JSON.stringify({ lat: Number(m[1]), lon: Number(m[2]) }),
      }).catch(() => {});
    }
  }

  await simulateNetwork({ minMs: 120, maxMs: 250 });
  const now = new Date();
  const hora = now.toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const entry: RegistroAcceso = {
    id: `scan-${Date.now()}`,
    fecha: 'Hoy',
    hora,
    ubicacionAproximada:
      ubicacionAproximada ??
      `Escaneo registrado (${fichaId}) · ubicación no compartida`,
    dispositivo:
      typeof navigator !== 'undefined' && /Mobile|Android|iPhone/i.test(navigator.userAgent)
        ? 'Móvil · Navegador'
        : 'Web · Navegador',
  };
  sessionScans.unshift(entry);
  return entry;
}
