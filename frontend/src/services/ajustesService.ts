import type { AjustesUsuario } from '../types/ficha';
import { apiRequest, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';

let currentAjustes: AjustesUsuario = {
  notificarEscaneo: true,
  recordatorioRevisionMeses: 6,
  idioma: 'es-EC',
  modoAntispam: 'agrupar',
};

export async function getAjustes(options?: {
  forceError?: boolean;
}): Promise<AjustesUsuario> {
  if (!USE_MOCKS && !options?.forceError) {
    return apiRequest<AjustesUsuario>('/ajustes');
  }
  await simulateNetwork({ forceError: options?.forceError });
  return structuredClone(currentAjustes);
}

export async function updateAjustes(
  next: Partial<AjustesUsuario>,
  options?: { forceError?: boolean }
): Promise<AjustesUsuario> {
  if (!USE_MOCKS && !options?.forceError) {
    return apiRequest<AjustesUsuario>('/ajustes', {
      method: 'PATCH',
      body: JSON.stringify(next),
    });
  }
  await simulateNetwork({ forceError: options?.forceError });
  currentAjustes = { ...currentAjustes, ...next };
  return structuredClone(currentAjustes);
}

export async function probarAvisoNotificacion(options?: {
  forceError?: boolean;
}): Promise<{ enviado: boolean; mensaje: string }> {
  if (!USE_MOCKS && !options?.forceError) {
    await apiRequest('/notificaciones/probar', { method: 'POST' });
    return {
      enviado: true,
      mensaje: 'Aviso de prueba enviado correctamente a tu canal configurado.',
    };
  }
  await simulateNetwork({ forceError: options?.forceError });
  return {
    enviado: true,
    mensaje: 'Aviso de prueba enviado correctamente a tu canal configurado.',
  };
}
