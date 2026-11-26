import {
  calcularEdadDesdeDdMmAaaa,
  enmascararCedula,
  validarCedulaEcuatoriana,
} from '../utils/cedula';
import { apiRequest, HttpError, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';

export interface ConsultarCedulaPayload {
  cedula: string;
  fecha_nacimiento: string; // dd/mm/aaaa
  perfil_id: string;
  incluir_foto?: boolean;
}

export interface DatosCedulaVistaPrevia {
  nombre_completo: string;
  fecha_nacimiento: string;
  edad: number;
  genero: string;
  nacionalidad: string;
  vehiculos_registrados: string[];
  foto_base64?: string;
}

export interface ConsultarCedulaResponse {
  token_verificacion: string;
  expira_en_segundos: number;
  vistaPrevia: DatosCedulaVistaPrevia;
}

export interface ConfirmarCedulaPayload {
  token_verificacion: string;
  conservar_nombre_actual?: boolean;
  autorizar_foto?: boolean;
}

export interface ConfirmarCedulaResponse {
  confirmada: boolean;
  duplicadoDetectado: boolean;
  requiereRevision?: boolean;
  mensaje?: string;
  perfilId?: string;
  cedulaEnmascarada?: string;
  cedulaVerificada?: boolean;
  fotoGuardada?: boolean;
  vehiculosSugeridosCount?: number;
  conflictoNombre?: {
    actual: string;
    verificado: string;
    mensaje: string;
  };
}

const MOCK_PHOTO_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="16" fill="#F2F4F7"/><circle cx="48" cy="36" r="16" fill="#98A2B3"/><path d="M20 82c4-16 18-24 28-24s24 8 28 24" fill="#98A2B3"/></svg>'
  );

const mockTokens = new Map<
  string,
  { cedula: string; vistaPrevia: DatosCedulaVistaPrevia; incluirFoto: boolean }
>();
let mockVehiculosSugeridos: string[] = ['PBX1234'];

export async function consultarCedula(
  payload: ConsultarCedulaPayload,
  options?: { forceError?: boolean }
): Promise<ConsultarCedulaResponse> {
  if (!validarCedulaEcuatoriana(payload.cedula)) {
    throw new HttpError(
      400,
      'CEDULA_INVALIDA',
      'Ingresa una cédula ecuatoriana válida de 10 dígitos.'
    );
  }

  if (!USE_MOCKS && !options?.forceError) {
    try {
      return await apiRequest<ConsultarCedulaResponse>('/cedula/consultar', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof HttpError) {
        if (err.status === 429) {
          throw new HttpError(
            429,
            err.code,
            'Alcanzaste el límite de consultas. Intenta más tarde.'
          );
        }
        if (err.status >= 500) {
          throw new HttpError(
            err.status,
            err.code,
            'No pudimos consultar ahora; continúa manualmente.'
          );
        }
        if (err.status === 403) {
          throw new HttpError(
            403,
            err.code,
            'No pudimos verificar estos datos, revisa la cédula y la fecha.'
          );
        }
      }
      throw err;
    }
  }

  await simulateNetwork({ forceError: options?.forceError });

  const isJuanCarlos = payload.cedula.trim() === '1726361957';
  const expectedFecha = isJuanCarlos ? '15/04/1995' : '01/01/1990';
  if (payload.fecha_nacimiento.trim() !== expectedFecha) {
    throw new HttpError(
      403,
      'CEDULA_VERIFICACION_FALLIDA',
      'No pudimos verificar estos datos, revisa la cédula y la fecha.'
    );
  }

  const vistaPrevia: DatosCedulaVistaPrevia = {
    nombre_completo: isJuanCarlos
      ? 'PEREZ PEREZ JUAN CARLOS'
      : 'CIUDADANO DEMO ECUADOR',
    fecha_nacimiento: expectedFecha,
    edad: calcularEdadDesdeDdMmAaaa(expectedFecha),
    genero: isJuanCarlos ? 'MASCULINO' : 'FEMENINO',
    nacionalidad: 'ECUATORIANA',
    vehiculos_registrados: isJuanCarlos ? ['PBX1234'] : [],
    ...(payload.incluir_foto ? { foto_base64: MOCK_PHOTO_DATA_URL } : {}),
  };

  const token = `mock-tok-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  mockTokens.set(token, {
    cedula: payload.cedula.trim(),
    vistaPrevia,
    incluirFoto: Boolean(payload.incluir_foto),
  });
  mockVehiculosSugeridos = vistaPrevia.vehiculos_registrados;

  return {
    token_verificacion: token,
    expira_en_segundos: 600,
    vistaPrevia,
  };
}

export async function confirmarCedula(
  payload: ConfirmarCedulaPayload,
  options?: { forceError?: boolean }
): Promise<ConfirmarCedulaResponse> {
  if (!USE_MOCKS && !options?.forceError) {
    return apiRequest<ConfirmarCedulaResponse>('/cedula/confirmar', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  await simulateNetwork({ forceError: options?.forceError });
  const stored = mockTokens.get(payload.token_verificacion);
  if (!stored) {
    throw new HttpError(400, 'TOKEN_INVALIDO', 'La verificación expiró. Vuelve a consultar.');
  }
  mockTokens.delete(payload.token_verificacion);

  return {
    confirmada: true,
    duplicadoDetectado: false,
    cedulaEnmascarada: enmascararCedula(stored.cedula),
    cedulaVerificada: true,
    fotoGuardada: Boolean(payload.autorizar_foto && stored.vistaPrevia.foto_base64),
    vehiculosSugeridosCount: stored.vistaPrevia.vehiculos_registrados.length,
  };
}

export async function desvincularCedula(
  perfilId?: string,
  options?: { forceError?: boolean }
): Promise<{ desvinculada: boolean }> {
  if (!USE_MOCKS && !options?.forceError) {
    const queryStr = perfilId ? `?perfil_id=${encodeURIComponent(perfilId)}` : '';
    return apiRequest<{ desvinculada: boolean }>(`/cedula${queryStr}`, {
      method: 'DELETE',
    });
  }

  await simulateNetwork({ forceError: options?.forceError });
  mockVehiculosSugeridos = [];
  return { desvinculada: true };
}

export async function obtenerVehiculosSugeridos(
  perfilId?: string,
  options?: { forceError?: boolean }
): Promise<string[]> {
  if (!USE_MOCKS && !options?.forceError) {
    const queryStr = perfilId ? `?perfil_id=${encodeURIComponent(perfilId)}` : '';
    const res = await apiRequest<{ placas: string[] }>(
      `/cedula/vehiculos-sugeridos${queryStr}`
    );
    return res.placas;
  }

  await simulateNetwork({ forceError: options?.forceError });
  return [...mockVehiculosSugeridos];
}

export async function rechazarVehiculosSugeridos(
  perfilId?: string,
  options?: { forceError?: boolean }
): Promise<void> {
  if (!USE_MOCKS && !options?.forceError) {
    const queryStr = perfilId ? `?perfil_id=${encodeURIComponent(perfilId)}` : '';
    await apiRequest(`/cedula/vehiculos-sugeridos${queryStr}`, {
      method: 'DELETE',
    });
    return;
  }

  await simulateNetwork({ forceError: options?.forceError });
  mockVehiculosSugeridos = [];
}
