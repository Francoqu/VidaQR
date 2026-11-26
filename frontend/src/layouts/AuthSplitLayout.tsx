import { AlertCircle, Check, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Logo } from '../components/Logo';

const ACCESS_BENEFITS = [
  {
    Icon: Plus,
    title: 'Qué guardamos',
    description:
      'Tu tipo de sangre, alergias graves, medicamentos, condiciones y contacto de emergencia.',
  },
  {
    Icon: AlertCircle,
    title: 'Para qué',
    description:
      'Para que paramédicos o personal de salud actúen rápido si sufres un accidente y no puedes hablar.',
  },
  {
    Icon: Check,
    title: 'Tú decides',
    description:
      'Eliges exactamente qué datos se ven al escanear tu QR y cuáles requieren código.',
  },
] as const;

interface AuthSplitLayoutProps {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function AuthSplitLayout({
  header,
  footer,
  children,
}: AuthSplitLayoutProps) {
  return (
    <div className="min-h-[100dvh] w-full bg-[#F9FAFB] lg:grid lg:grid-cols-2">
      {/* Panel izquierdo en PC (>=1024px) */}
      <aside
        aria-label="Información de VidaQR"
        className="hidden lg:flex lg:flex-col lg:justify-center lg:bg-[#FEF3F2] lg:px-14 lg:py-12"
      >
        <div className="mx-auto max-w-[460px]">
          <div className="flex items-center gap-3">
            <Logo size={72} />
            <span className="text-[22px] font-bold tracking-tight text-[#101828]">
              VidaQR
            </span>
          </div>
          <h2 className="mt-6 text-[28px] leading-[34px] font-bold text-[#101828]">
            Tu ficha médica de emergencia, a un escaneo de distancia
          </h2>
          <ul className="mt-6 space-y-4">
            {ACCESS_BENEFITS.map(({ Icon, title, description }) => (
              <li key={title} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#D92D20] shadow-xs"
                >
                  <Icon size={18} strokeWidth={2.4} />
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-[#101828]">
                    {title}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-[19px] text-[#475467]">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Panel derecho: móvil exacto (<1024px) / tarjeta centrada máx 440px en PC */}
      <div className="flex min-h-[100dvh] flex-col bg-white lg:items-center lg:justify-center lg:bg-[#F9FAFB] lg:p-8">
        <div className="flex flex-1 flex-col w-full lg:flex-none lg:max-w-[440px] lg:overflow-hidden lg:rounded-[14px] lg:border lg:border-[#EAECF0] lg:bg-white lg:shadow-xs">
          {header}
          <main className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
            {children}
          </main>
          {footer}
        </div>
      </div>
    </div>
  );
}
