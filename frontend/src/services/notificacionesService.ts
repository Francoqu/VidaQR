import { MOCK_HISTORIAL } from '../mocks/fichaMock';
import { apiRequest, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';

export interface Notificacion {
  id: string;
  accesoId: string | null;
  canal: 'email' | 'telegram' | 'in_app';
  estado: 'en_cola' | 'enviado' | 'entregado' | 'fallido' | 'leido';
  prioridad: number;
  esRespaldoDueno: boolean;
  titulo: string;
  mensaje: string;
  leida: boolean;
  creadoEn: string;
  procesadoEn: string | null;
}

export interface BandejaNotificaciones {
  unreadCount: number;
  revisarAhora: boolean;
  sinContactoVinculado: boolean;
  items: Notificacion[];
}

let demoItems: Notificacion[] = MOCK_HISTORIAL.slice(0, 5).map((acceso) => ({
  id: `demo-${acceso.id}`,
  accesoId: acceso.id,
  canal: 'in_app',
  estado: 'entregado',
  prioridad: 1,
  esRespaldoDueno: false,
  titulo: 'Nuevo escaneo de tu QR',
  mensaje: `${acceso.fecha} · ${acceso.hora} · ${acceso.ubicacionAproximada}`,
  leida: false,
  creadoEn: new Date().toISOString(),
  procesadoEn: new Date().toISOString(),
}));

function getDemoFeed(): BandejaNotificaciones {
  return {
    unreadCount: demoItems.filter((item) => !item.leida).length,
    revisarAhora: false,
    sinContactoVinculado: false,
    items: structuredClone(demoItems),
  };
}

export async function getNotificaciones(): Promise<BandejaNotificaciones> {
  if (!USE_MOCKS) {
    return apiRequest<BandejaNotificaciones>('/notificaciones');
  }
  await simulateNetwork({ minMs: 100, maxMs: 220 });
  return getDemoFeed();
}

export async function marcarNotificacionLeida(id: string): Promise<void> {
  if (!USE_MOCKS) {
    await apiRequest(`/notificaciones/${encodeURIComponent(id)}/leer`, {
      method: 'PATCH',
    });
    return;
  }
  await simulateNetwork({ minMs: 80, maxMs: 160 });
  demoItems = demoItems.map((item) =>
    item.id === id ? { ...item, leida: true, estado: 'leido' } : item
  );
}

export async function marcarTodasNotificacionesLeidas(): Promise<void> {
  if (!USE_MOCKS) {
    await apiRequest('/notificaciones/leer-todas', { method: 'POST' });
    return;
  }
  await simulateNetwork({ minMs: 80, maxMs: 160 });
  demoItems = demoItems.map((item) => ({ ...item, leida: true, estado: 'leido' }));
}
