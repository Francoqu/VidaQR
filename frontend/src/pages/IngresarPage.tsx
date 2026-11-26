import { Eye, EyeOff, Loader2, Lock, LogIn, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorState } from '../components/ErrorState';
import { CloudAuthShell, GoogleIcon } from '../layouts/CloudAuthShell';
import { login, loginWithGoogle } from '../services/authService';
import { useFichaStore } from '../store/useFichaStore';

export function IngresarPage() {
  const navigate = useNavigate();
  const { setUsuario, acceptExplicitConsent, consentRecord } = useFichaStore();

  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completeLogin = (
    usuario: { id: string; nombre: string; correo: string; verificado: boolean },
    isDemoUser: boolean
  ) => {
    if (!consentRecord.accepted) {
      acceptExplicitConsent();
    }
    setUsuario(usuario, { hasSavedFicha: isDemoUser });
    navigate('/redirector');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!correo.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const usuario = await login(correo, password);
      const isDemoUser = usuario.correo.toLowerCase() === 'maria@demo.com';
      completeLogin(usuario, isDemoUser);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos iniciar sesión. Intenta nuevamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      const usuario = await loginWithGoogle();
      completeLogin(usuario, true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos iniciar sesión con Google.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <CloudAuthShell
      backTo="/"
      backLabel="Volver a la página principal"
      icon={<LogIn size={22} strokeWidth={2.2} aria-hidden="true" />}
      title="Ingresa con tu correo"
      subtitle="Accede a tu ficha médica de emergencia y gestiona tus códigos QR."
    >
      {error && (
        <div className="mt-4">
          <ErrorState message={error} />
        </div>
      )}

      <form
        id="login-form"
        onSubmit={handleSubmit}
        className="mt-5 space-y-3"
        noValidate
      >
        <div className="relative">
          <label htmlFor="login-email" className="sr-only">
            Correo electrónico
          </label>
          <Mail
            size={17}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
          />
          <input
            id="login-email"
            type="email"
            value={correo}
            onChange={(e) => {
              setCorreo(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Correo electrónico"
            autoComplete="email"
            className="h-[46px] w-full rounded-[12px] border border-[#EAECF0] bg-[#F2F4F7]/90 pl-10 pr-3.5 text-[14px] text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#1570EF] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="relative">
          <label htmlFor="login-password" className="sr-only">
            Contraseña
          </label>
          <Lock
            size={17}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
          />
          <input
            id="login-password"
            type={showPass ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Contraseña"
            autoComplete="current-password"
            className="h-[46px] w-full rounded-[12px] border border-[#EAECF0] bg-[#F2F4F7]/90 pl-10 pr-11 text-[14px] text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#1570EF] focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#475467] transition-colors hover:bg-black/5"
          >
            {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>

        <div className="flex justify-end">
          <Link
            to="/recuperar"
            className="inline-flex min-h-[44px] items-center text-[12px] font-medium text-[#475467] hover:text-[#101828] hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading || googleLoading}
          aria-busy={loading || undefined}
          style={{
            background: 'linear-gradient(180deg, #2D323E 0%, #101828 100%)',
          }}
          className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[12px] text-[15px] font-semibold text-white shadow-md transition-all duration-150 hover:opacity-95 active:scale-[0.99] disabled:opacity-50"
        >
          {loading && <Loader2 size={17} className="animate-spin" aria-hidden="true" />}
          <span>{loading ? 'Ingresando...' : 'Ingresar'}</span>
        </button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <span className="h-px flex-1 border-t border-dashed border-[#D0D5DD]" />
        <span className="text-[12px] text-[#475467]">O ingresa con</span>
        <span className="h-px flex-1 border-t border-dashed border-[#D0D5DD]" />
      </div>

      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading || googleLoading}
        aria-busy={googleLoading || undefined}
        className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-[#EAECF0] bg-white px-4 text-[14px] font-semibold text-[#101828] shadow-xs transition-all duration-150 hover:bg-[#F9FAFB] active:scale-[0.99] disabled:opacity-50"
      >
        {googleLoading ? (
          <Loader2 size={17} className="animate-spin" aria-hidden="true" />
        ) : (
          <GoogleIcon />
        )}
        <span>{googleLoading ? 'Conectando...' : 'Continuar con Google'}</span>
      </button>

      <p className="mt-4 text-center text-[12px] text-[#475467]">
        ¿No tienes cuenta?{' '}
        <Link
          to="/comenzar"
          className="font-semibold text-[#1570EF] hover:underline"
        >
          Crear cuenta
        </Link>
      </p>
    </CloudAuthShell>
  );
}
