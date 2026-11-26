import { Navigate, Outlet } from 'react-router-dom';
import { useFichaStore } from '../store/useFichaStore';

/**
 * Protege rutas de la app autenticada:
 * - Sin consentimiento explícito -> /
 * - Sin sesión -> /ingresar
 */
export function RequireAuthAndConsent() {
  const { consentRecord, usuario } = useFichaStore();

  if (!consentRecord.accepted) {
    return <Navigate to="/comenzar" replace />;
  }
  if (!usuario) {
    return <Navigate to="/ingresar" replace />;
  }
  return <Outlet />;
}

/**
 * Protege rutas de registro/verificación:
 * - Sin consentimiento explícito -> /
 * - Con sesión y ficha guardada -> /inicio
 */
export function RequireConsentForOnboarding() {
  const { consentRecord, usuario, fichaConfirmada } = useFichaStore();

  if (!consentRecord.accepted) {
    return <Navigate to="/comenzar" replace />;
  }
  if (usuario && fichaConfirmada) {
    return <Navigate to="/inicio" replace />;
  }
  return <Outlet />;
}

/**
 * Para / e /ingresar:
 * - Con sesión y ficha guardada -> /inicio
 */
export function RedirectIfAuthenticated() {
  const { usuario, fichaConfirmada } = useFichaStore();

  if (usuario && fichaConfirmada) {
    return <Navigate to="/inicio" replace />;
  }
  return <Outlet />;
}
