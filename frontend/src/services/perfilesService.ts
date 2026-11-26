import { apiRequest, USE_MOCKS } from './httpClient';
import { useFichaStore } from '../store/useFichaStore';

export interface FaltantePerfil {
  campo?: string;
  etiqueta: string;
  paso: number;
}

export interface PerfilCuenta {
  id: string;
  nombre: string;
  parentescoTitular: string;
  esPrincipal: boolean;
  porcentajeCompletado: number;
  faltantes: FaltantePerfil[];
  estadoQr: 'activo' | 'inactivo' | 'sin_qr';
  ultimaActualizacion?: string;
  cambiosSinPublicar: boolean;
  tieneContactoVinculado: boolean;
}

export async function getPerfilesCuenta(): Promise<PerfilCuenta[]> {
  if (!USE_MOCKS) {
    const response = await apiRequest<{ perfiles: PerfilCuenta[] }>('/perfiles');
    return response.perfiles;
  }

  const { perfiles } = useFichaStore.getState();
  return structuredClone(perfiles.map((perfil) => ({
    id: perfil.id,
    nombre: perfil.nombre,
    parentescoTitular: perfil.esPrincipal ? 'Tú' : perfil.parentescoTitular,
    esPrincipal: perfil.esPrincipal,
    porcentajeCompletado: perfil.esPrincipal ? 72 : perfil.ficha.nombre ? 10 : 0,
    faltantes: [
      ...(!(perfil.ficha.contactosEmergencia[0]?.nombre ?? perfil.ficha.contactoEmergencia.nombre)
        ? [{ campo: 'contactosEmergencia', etiqueta: 'Contacto de emergencia', paso: 6 }]
        : []),
      { campo: 'seguroMedico', etiqueta: 'Seguro médico', paso: 7 },
      { campo: 'otrosDatos', etiqueta: 'Otros datos', paso: 8 },
    ],
    estadoQr: perfil.qrs.some((qr) => qr.activo) ? 'activo' as const : perfil.qrs.length ? 'inactivo' as const : 'sin_qr' as const,
    ultimaActualizacion: perfil.ficha.actualizadaEn,
    cambiosSinPublicar: perfil.id === useFichaStore.getState().perfilActivoId && useFichaStore.getState().tieneCambiosSinPublicar,
    tieneContactoVinculado: perfil.ficha.contactosEmergencia.some((contacto) => contacto.canalEstado === 'vinculado' || contacto.consentimientoEstado === 'aceptado'),
  })));
}

export async function eliminarPerfilCuenta(perfilId: string): Promise<void> {
  if (!USE_MOCKS) {
    await apiRequest(`/perfiles/${encodeURIComponent(perfilId)}`, { method: 'DELETE' });
    return;
  }
}
