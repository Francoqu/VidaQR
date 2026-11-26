import { ArrowLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { CloudBackdrop } from '../components/landing/CloudBackdrop';

interface CloudAuthShellProps {
  backTo?: string;
  backLabel?: string;
  maxWidthClass?: string;
  icon: ReactNode;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function CloudAuthShell({
  backTo = '/',
  backLabel = 'Volver a la página principal',
  maxWidthClass = 'max-w-[400px]',
  icon,
  title,
  subtitle,
  children,
}: CloudAuthShellProps) {
  const [videoError, setVideoError] = useState(false);

  return (
    <div
      style={{
        background: 'linear-gradient(180deg, #CFE9FA 0%, #FFFFFF 100%)',
      }}
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 py-16"
    >
      {/* Fondo infinito de nubes */}
      {!videoError && <CloudBackdrop onError={() => setVideoError(true)} />}

      {/* Navegación superior izquierda */}
      <header className="safe-top absolute top-5 left-5 z-20">
        <Link
          to={backTo}
          aria-label={backLabel}
          style={{
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
          className="inline-flex h-[44px] items-center gap-2 rounded-full border border-white/70 bg-white/65 px-3.5 text-[14px] font-semibold text-[#101828] shadow-xs transition-colors hover:bg-white/90"
        >
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" />
          <Logo size={24} />
          <span>VidaQR</span>
        </Link>
      </header>

      {/* Tarjeta central estilo cristal */}
      <main
        style={{
          background:
            'linear-gradient(180deg, rgba(224, 244, 255, 0.88) 0%, rgba(255, 255, 255, 0.96) 42%)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: '0 24px 60px rgba(16, 24, 40, 0.14)',
        }}
        className={`relative z-20 w-full ${maxWidthClass} rounded-[24px] border border-white/90 px-6 py-7 sm:px-7`}
      >
        <div className="mx-auto flex h-[52px] w-[52px] items-center justify-center rounded-[14px] border border-white bg-white shadow-sm text-[#101828]">
          {icon}
        </div>

        <h1 className="mt-4 text-center text-[22px] leading-[28px] font-bold text-[#101828]">
          {title}
        </h1>
        <p className="mx-auto mt-1.5 max-w-[300px] text-center text-[13px] leading-[19px] text-[#475467]">
          {subtitle}
        </p>

        {children}
      </main>
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}
