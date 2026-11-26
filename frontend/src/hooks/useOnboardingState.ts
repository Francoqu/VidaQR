import { useEffect, useState } from 'react';
import {
  getEstadoCuenta,
  type EstadoCuentaResponse,
} from '../services/estadoService';
import { useFichaStore } from '../store/useFichaStore';

export function resolveRouteForEstado(res: EstadoCuentaResponse): string {
  switch (res.estado) {
    case 'sin_verificar':
      return '/verificar-correo';
    case 'verificada':
      return '/asistente?paso=0';
    case 'borrador':
      return `/asistente?paso=${res.borradorPaso || 1}&continuar=1`;
    case 'confirmada':
    case 'qr_activo':
    case 'contacto_vinculado':
      return '/inicio';
  }
}

export function useOnboardingState() {
  const { usuario, fichaConfirmada, ficha, qrs, draftStepNumber, tieneCambiosSinPublicar } =
    useFichaStore();
  const [estadoInfo, setEstadoInfo] = useState<EstadoCuentaResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(usuario));

  useEffect(() => {
    if (!usuario) {
      setEstadoInfo(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    getEstadoCuenta({
      verificado: usuario.verificado,
      fichaConfirmada,
      tieneBorrador: Boolean(ficha.tipoSangre || ficha.alergias.length > 0),
      borradorPaso: draftStepNumber || 1,
      tieneCambiosSinPublicar,
      tieneQrActivo: qrs.some((q) => q.activo),
      tieneContactoVinculado: ficha.contactosEmergencia.some(
        (c) => c.consentimientoEstado === 'aceptado' || c.canalEstado === 'vinculado'
      ),
    })
      .then((res) => {
        if (!cancelled) {
          setEstadoInfo(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    usuario,
    fichaConfirmada,
    ficha.tipoSangre,
    ficha.alergias.length,
    ficha.contactosEmergencia,
    qrs,
    draftStepNumber,
    tieneCambiosSinPublicar,
  ]);

  return {
    loading,
    estadoInfo,
    targetRoute: estadoInfo ? resolveRouteForEstado(estadoInfo) : null,
  };
}
