import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RouteMetadata } from './components/RouteMetadata';
import { Skeleton } from './components/Skeleton';
import { PublicFichaPage } from './pages/PublicFichaPage';

const AjustesPage = lazy(() =>
  import('./pages/AjustesPage').then((m) => ({ default: m.AjustesPage }))
);
const AsistentePage = lazy(() =>
  import('./pages/AsistentePage').then((m) => ({ default: m.AsistentePage }))
);
const AyudaPage = lazy(() =>
  import('./pages/AyudaPage').then((m) => ({ default: m.AyudaPage }))
);
const BienvenidaPage = lazy(() =>
  import('./pages/BienvenidaPage').then((m) => ({ default: m.BienvenidaPage }))
);
const ContactoSoportePage = lazy(() =>
  import('./pages/ContactoSoportePage').then((m) => ({
    default: m.ContactoSoportePage,
  }))
);
const ContactosPage = lazy(() =>
  import('./pages/ContactosPage').then((m) => ({ default: m.ContactosPage }))
);
const FormularioPage = lazy(() =>
  import('./pages/FormularioPage').then((m) => ({ default: m.FormularioPage }))
);
const HistorialPage = lazy(() =>
  import('./pages/HistorialPage').then((m) => ({ default: m.HistorialPage }))
);
const IngresarPage = lazy(() =>
  import('./pages/IngresarPage').then((m) => ({ default: m.IngresarPage }))
);
const Landing = lazy(() =>
  import('./pages/Landing').then((m) => ({ default: m.Landing }))
);
const InicioPage = lazy(() =>
  import('./pages/InicioPage').then((m) => ({ default: m.InicioPage }))
);
const MiQrPage = lazy(() =>
  import('./pages/MiQrPage').then((m) => ({ default: m.MiQrPage }))
);
const QrPerfilPage = lazy(() =>
  import('./pages/QrPerfilPage').then((m) => ({ default: m.QrPerfilPage }))
);
const PilotoPage = lazy(() =>
  import('./pages/PilotoPage').then((m) => ({ default: m.PilotoPage }))
);
const PrivacidadAvisoPage = lazy(() =>
  import('./pages/PrivacidadAvisoPage').then((m) => ({
    default: m.PrivacidadAvisoPage,
  }))
);
const PrivacidadPage = lazy(() =>
  import('./pages/PrivacidadPage').then((m) => ({ default: m.PrivacidadPage }))
);
const RecuperarPage = lazy(() =>
  import('./pages/RecuperarPage').then((m) => ({ default: m.RecuperarPage }))
);
const RegistroPage = lazy(() =>
  import('./pages/RegistroPage').then((m) => ({ default: m.RegistroPage }))
);
const TerminosPage = lazy(() =>
  import('./pages/TerminosPage').then((m) => ({ default: m.TerminosPage }))
);
const VerificarCorreoPage = lazy(() =>
  import('./pages/VerificarCorreoPage').then((m) => ({
    default: m.VerificarCorreoPage,
  }))
);

const RedirectIfAuthenticated = lazy(() =>
  import('./components/RouteGuards').then((m) => ({
    default: m.RedirectIfAuthenticated,
  }))
);
const RedirectorInicial = lazy(() =>
  import('./components/RedirectorInicial').then((m) => ({
    default: m.RedirectorInicial,
  }))
);
const RequireAuthAndConsent = lazy(() =>
  import('./components/RouteGuards').then((m) => ({
    default: m.RequireAuthAndConsent,
  }))
);
const RequireConsentForOnboarding = lazy(() =>
  import('./components/RouteGuards').then((m) => ({
    default: m.RequireConsentForOnboarding,
  }))
);

function RouteFallback() {
  return (
    <div className="app-shell p-4 space-y-3">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <RouteMetadata />
      <Suspense fallback={<RouteFallback />}>
        <div className="route-transition">
          <Routes>
          {/* Landing pública */}
          <Route path="/" element={<Landing />} />

          {/* Ruta pública crítica: carga mínima sin login ni BottomNav */}
          <Route path="/e/:id" element={<PublicFichaPage />} />

          <Route path="/privacidad-aviso" element={<PrivacidadAvisoPage />} />
          <Route path="/terminos" element={<TerminosPage />} />
          <Route path="/ayuda" element={<AyudaPage />} />
          <Route path="/contacto" element={<ContactoSoportePage />} />
          <Route path="/recuperar" element={<RecuperarPage />} />

          <Route element={<RedirectIfAuthenticated />}>
            <Route path="/comenzar" element={<BienvenidaPage />} />
            <Route path="/ingresar" element={<IngresarPage />} />
          </Route>

          <Route element={<RequireConsentForOnboarding />}>
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/verificar-correo" element={<VerificarCorreoPage />} />
          </Route>

          <Route element={<RequireAuthAndConsent />}>
            <Route path="/redirector" element={<RedirectorInicial />} />
            <Route path="/asistente" element={<AsistentePage />} />
            <Route path="/formulario" element={<FormularioPage />} />
            <Route path="/ficha" element={<FormularioPage />} />
            <Route path="/privacidad" element={<PrivacidadPage />} />
            <Route path="/revision" element={<Navigate to="/mi-qr" replace />} />
            <Route path="/mi-qr" element={<MiQrPage />} />
            <Route path="/qr/:perfilId" element={<QrPerfilPage />} />
            <Route path="/inicio" element={<InicioPage />} />
            <Route path="/historial" element={<HistorialPage />} />
            <Route path="/ajustes" element={<AjustesPage />} />
            <Route path="/contactos" element={<ContactosPage />} />
            <Route path="/piloto" element={<PilotoPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
