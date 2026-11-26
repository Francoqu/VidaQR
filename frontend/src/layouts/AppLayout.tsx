import { LogOut } from 'lucide-react';
import { type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BottomNav } from '../components/BottomNav';
import { NotificationBell } from '../components/NotificationBell';
import { OfflineBanner } from '../components/OfflineBanner';
import { Sidebar } from '../components/Sidebar';
import { logout } from '../services/authService';
import { useFichaStore } from '../store/useFichaStore';

interface AppLayoutProps {
  header?: ReactNode;
  footer?: ReactNode;
  showBottomNav?: boolean;
  desktopTitle?: string;
  children: ReactNode;
}

export function AppLayout({
  header,
  footer,
  showBottomNav = false,
  desktopTitle,
  children,
}: AppLayoutProps) {
  const navigate = useNavigate();
  const {
    ficha,
    usuario,
    textoGrande,
    altoContraste,
    logoutSession,
  } = useFichaStore();

  const displayName = usuario?.nombre ?? ficha.nombre;
  const initials = displayName
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      logoutSession();
      navigate('/ingresar');
    }
  };

  const a11yClasses = [
    textoGrande ? 'a11y-large-text' : '',
    altoContraste ? 'a11y-high-contrast' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`app-shell lg:flex-row ${a11yClasses}`}>
      {showBottomNav && <Sidebar />}

      {usuario && (
        <div className="absolute top-[calc(env(safe-area-inset-top)+0.5rem)] right-3 z-40 flex items-center gap-1.5 lg:top-3 lg:right-8">
          <NotificationBell />
          <Link
            to="/ajustes"
            aria-label="Perfil y ajustes"
            title="Perfil y ajustes"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#FEF3F2] text-[13px] font-bold text-[#D92D20] transition-colors hover:bg-[#FEE4E2]"
          >
            {initials || 'VQ'}
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] text-[#475467] transition-colors hover:bg-[#FEF3F2] hover:text-[#B42318]"
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Cabecera móvil/tablet */}
        <div className="lg:hidden">
          {header}
        </div>

        {/* Cabecera superior en PC (>=1024px) */}
        <div className="hidden lg:flex lg:h-16 lg:shrink-0 lg:items-center lg:justify-between lg:border-b lg:border-[#EAECF0] lg:bg-white lg:px-8">
          <div className="min-w-0 flex items-center gap-4">
            <h2 className="truncate text-[18px] font-bold text-[#101828]">
              {desktopTitle ?? 'VidaQR'}
            </h2>
          </div>
          <div aria-hidden="true" className="h-10 w-[136px]" />
        </div>

        <main className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[1100px] space-y-4">
            <OfflineBanner />
            {children}
          </div>
        </main>

        {footer && (
          <div className="lg:border-t lg:border-[#EAECF0] lg:bg-white">
            <div className="mx-auto w-full max-w-[1100px] lg:flex lg:justify-end lg:px-8">
              {footer}
            </div>
          </div>
        )}

        {showBottomNav && (
          <div className="lg:hidden">
            <BottomNav />
          </div>
        )}
      </div>

    </div>
  );
}
