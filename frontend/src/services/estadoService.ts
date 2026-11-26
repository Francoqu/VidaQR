import { apiRequest, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';

export type EstadoCuenta =
  | 'sin_verificar'
  | 'verificada'
  | 'borrador'
  | 'confirmada'
  | 'qr_activo'
  | 'contacto_vinculado';

export type TipoConsentimiento =
  | 'aviso_general'
  | 'uso_ia'
  | 'consulta_cedula'
  | 'foto_cedula'
  | 'contacto_emergencia';

export interface EstadoCuentaResponse {
  estado: EstadoCuenta;
  verificado: boolean;
  tieneBorrador: boolean;
  borradorPaso: number;
  fichaConfirmada: boolean;
  tieneCambiosSinPublicar: boolean;
  tieneQrActivo: boolean;
  tieneContactoVinculado: boolean;
}

export interface ConsentimientoItem {
  tipo: TipoConsentimiento;
  titulo: string;
  descripcion: string;
  consecuenciaRetiro: string;
  aceptado: boolean;
  version: string | null;
  aceptadoEn: string | null;
  revocadoEn: string | null;
}

const DEFAULT_CONSENTIMIENTOS: ConsentimientoItem[] = [
  {
    tipo: 'aviso_general',
    titulo: 'Aviso de privacidad y ficha médica',
    descripcion: 'Autoriza almacenar tus datos médicos cifrados para emergencias (LOPDP Ecuador).',
    consecuenciaRetiro: 'Si lo retiras, deberás eliminar tu cuenta o desactivar tus QR activos.',
    aceptado: true,
    version: 'v1.0-EC-2026',
    aceptadoEn: new Date().toISOString(),
    revocadoEn: null,
  },
  {
    tipo: 'uso_ia',
    titulo: 'Asistente con Inteligencia Artificial',
    descripcion: 'Permite estructurar tus respuestas de texto o dictado sin guardar prompts.',
    consecuenciaRetiro: 'Seguirás pudiendo editar tu ficha manualmente mediante el formulario.',
    aceptado: true,
    version: 'v1.0-EC-2026',
    aceptadoEn: new Date().toISOString(),
    revocadoEn: null,
  },
  {
    tipo: 'consulta_cedula',
    titulo: 'Consulta opcional de cédula',
    descripcion: 'Autoriza consultar datos básicos de identidad con el proveedor externo.',
    consecuenciaRetiro: 'Impide nuevas consultas; puedes desvincular los datos ya importados en cualquier momento.',
    aceptado: false,
    version: null,
    aceptadoEn: null,
    revocadoEn: null,
  },
  {
    tipo: 'foto_cedula',
    titulo: 'Uso de foto de cédula',
    descripcion: 'Autoriza guardar cifrada tu foto (apagada por defecto en la ficha pública).',
    consecuenciaRetiro: 'Se elimina la foto guardada y deja de mostrarse en tu ficha.',
    aceptado: false,
    version: null,
    aceptadoEn: null,
    revocadoEn: null,
  },
  {
    tipo: 'contacto_emergencia',
    titulo: 'Aceptación de contactos de emergencia',
    descripcion: 'Registra el consentimiento para notificar a tus contactos designados en emergencias.',
    consecuenciaRetiro: 'Se desactivan los avisos automáticos hacia los contactos.',
    aceptado: true,
    version: 'v1.0-EC-2026',
    aceptadoEn: new Date().toISOString(),
    revocadoEn: null,
  },
];

let mockConsentimientos = structuredClone(DEFAULT_CONSENTIMIENTOS);

export async function getEstadoCuenta(fallback?: Partial<EstadoCuentaResponse>): Promise<EstadoCuentaResponse> {
  if (!USE_MOCKS) {
    return apiRequest<EstadoCuentaResponse>('/usuarios/yo/estado');
  }
  await simulateNetwork();
  const verificado = fallback?.verificado ?? true;
  const fichaConfirmada = fallback?.fichaConfirmada ?? false;
  const tieneBorrador = fallback?.tieneBorrador ?? false;
  const tieneQrActivo = fallback?.tieneQrActivo ?? false;
  const tieneContactoVinculado = fallback?.tieneContactoVinculado ?? false;

  let estado: EstadoCuenta = 'sin_verificar';
  if (!verificado) estado = 'sin_verificar';
  else if (tieneContactoVinculado) estado = 'contacto_vinculado';
  else if (tieneQrActivo) estado = 'qr_activo';
  else if (fichaConfirmada) estado = 'confirmada';
  else if (tieneBorrador) estado = 'borrador';
  else estado = 'verificada';

  return {
    estado,
    verificado,
    tieneBorrador,
    borradorPaso: fallback?.borradorPaso ?? 1,
    fichaConfirmada,
    tieneCambiosSinPublicar: fallback?.tieneCambiosSinPublicar ?? false,
    tieneQrActivo,
    tieneContactoVinculado,
  };
}

export async function saveBorradorServidor(
  paso: number,
  datos: Record<string, unknown>
): Promise<void> {
  if (USE_MOCKS) return;
  await apiRequest('/ficha/borrador', {
    method: 'PUT',
    body: JSON.stringify({ paso, datos }),
  });
}

/**
 * Si existen borradores legados `vidaqr_draft_v1*` en localStorage,
 * los sube una sola vez al servidor y los elimina del navegador.
 */
export async function migrateAndPurgeLegacyDrafts(): Promise<void> {
  if (typeof window === 'undefined') return;
  const keysToRemove: string[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (key && key.startsWith('vidaqr_draft_v1')) {
      keysToRemove.push(key);
    }
  }

  for (const key of keysToRemove) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw && !USE_MOCKS) {
        const parsed = JSON.parse(raw) as {
          draftStepNumber?: number;
          ficha?: Record<string, unknown>;
        };
        if (parsed.ficha) {
          await saveBorradorServidor(parsed.draftStepNumber ?? 1, parsed.ficha).catch(
            () => {}
          );
        }
      }
    } catch {
      // Ignore malformed legacy draft
    } finally {
      window.localStorage.removeItem(key);
    }
  }
}

export async function getConsentimientos(): Promise<ConsentimientoItem[]> {
  if (!USE_MOCKS) {
    const res = await apiRequest<{ consentimientos: ConsentimientoItem[] }>(
      '/usuarios/yo/consentimientos'
    );
    return res.consentimientos;
  }
  await simulateNetwork();
  return structuredClone(mockConsentimientos);
}

export async function revocarConsentimiento(
  tipo: TipoConsentimiento
): Promise<ConsentimientoItem[]> {
  if (!USE_MOCKS) {
    const res = await apiRequest<{ consentimientos: ConsentimientoItem[] }>(
      `/usuarios/yo/consentimientos/${encodeURIComponent(tipo)}`,
      { method: 'DELETE' }
    );
    return res.consentimientos;
  }
  await simulateNetwork();
  mockConsentimientos = mockConsentimientos.map((c) =>
    c.tipo === tipo
      ? { ...c, aceptado: false, revocadoEn: new Date().toISOString() }
      : c
  );
  return structuredClone(mockConsentimientos);
}
