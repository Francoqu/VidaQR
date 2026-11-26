import { AlertCircle, Check, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { CloudAuthShell } from '../layouts/CloudAuthShell';
import { useFichaStore } from '../store/useFichaStore';

const FEATURE_ITEMS = [
  {
    Icon: Plus,
    title: 'Qué guardamos',
    description:
      'Tipo de sangre, alergias graves, medicamentos, condiciones y contacto.',
  },
  {
    Icon: AlertCircle,
    title: 'Para qué',
    description:
      'Para que paramédicos actúen rápido si sufres un accidente.',
  },
  {
    Icon: Check,
    title: 'Tú decides',
    description:
      'Eliges qué datos se ven al escanear tu QR y cuáles llevan código.',
  },
] as const;

export function BienvenidaPage() {
  const navigate = useNavigate();
  const { consentChecked, setConsentChecked, acceptExplicitConsent } =
    useFichaStore();

  const handleStart = () => {
    if (!consentChecked) return;
    acceptExplicitConsent();
    navigate('/registro');
  };

  return (
    <CloudAuthShell
      backTo="/"
      backLabel="Volver a la página principal"
      maxWidthClass="max-w-[440px]"
      icon={<Logo size={36} />}
      title="Tu ficha médica de emergencia, a un escaneo de distancia"
      subtitle="Lleva tu información vital en un código QR para tu auto, moto, casco, billetera o celular."
    >
      <ul className="mt-5 space-y-3" aria-label="Cómo funciona VidaQR">
        {FEATURE_ITEMS.map(({ Icon, title, description }) => (
          <li key={title} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FEF3F2] text-[#D92D20]"
            >
              <Icon size={16} strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] leading-[18px] font-semibold text-[#101828]">
                {title}
              </p>
              <p className="mt-0.5 text-[12px] leading-[17px] text-[#475467]">
                {description}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-[14px] border border-[#EAECF0] bg-[#F2F4F7]/80 p-3.5">
        <label
          htmlFor="consent-checkbox"
          className="flex min-h-[44px] cursor-pointer items-start gap-3"
        >
          <input
            id="consent-checkbox"
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-[#98A2B3] accent-[#D92D20]"
          />
          <span className="text-[12px] leading-[18px] text-[#101828]">
            Autorizo el almacenamiento de mis datos médicos declarados para
            mostrarlos ante un escaneo de emergencia.{' '}
            <Link
              to="/privacidad-aviso"
              className="font-semibold text-[#1570EF] underline underline-offset-2"
            >
              Leer aviso de privacidad
            </Link>
          </span>
        </label>
      </div>

      <button
        type="button"
        disabled={!consentChecked}
        onClick={handleStart}
        style={{
          background: 'linear-gradient(180deg, #2D323E 0%, #101828 100%)',
        }}
        className="mt-4 h-[46px] w-full rounded-[12px] text-[15px] font-semibold text-white shadow-md transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
      >
        Aceptar y comenzar
      </button>

      <p className="mt-3 text-center text-[12px] leading-[15px] text-[#475467]">
        Toma unos 5 minutos · puedes escribir o hablar
      </p>
    </CloudAuthShell>
  );
}
