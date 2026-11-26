import { Eye, EyeOff, Lock, Mail, User, UserPlus } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorState } from '../components/ErrorState';
import { CloudAuthShell, GoogleIcon } from '../layouts/CloudAuthShell';
import { loginWithGoogle, register } from '../services/authService';
import { useFichaStore } from '../store/useFichaStore';

function getPasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
  color: string;
} {
  if (!password) return { score: 0, label: '', color: 'bg-[#EAECF0]' };
  let points = 0;
  if (password.length >= 8) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) points += 1;

  if (points <= 1) {
    return { score: 1, label: 'Débil', color: 'bg-[#D92D20]' };
  }
  if (points === 2) {
    return { score: 2, label: 'Media', color: 'bg-[#B54708]' };
  }
  return { score: 3, label: 'Fuerte', color: 'bg-[#12B76A]' };
}

export function RegistroPage() {
  const navigate = useNavigate();
  const { setUsuario } = useFichaStore();

  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (nombre.trim().length < 3) {
      e.nombre = 'Ingresa tu nombre completo (mínimo 3 caracteres).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      e.correo = 'Ingresa un correo electrónico válido.';
    }
    if (password.length < 8) {
      e.password = 'La contraseña debe tener al menos 8 caracteres.';
    }
    if (confirmPassword !== password) {
      e.confirmPassword = 'Las contraseñas no coinciden.';
    }
    return e;
  }, [nombre, correo, password, confirmPassword]);

  const isValid = Object.keys(errors).length === 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched({
      nombre: true,
      correo: true,
      password: true,
      confirmPassword: true,
    });
    if (!isValid) return;

    setLoading(true);
    setSubmitError(null);
    try {
      const usuario = await register(nombre, correo, password);
      setUsuario(usuario, { hasSavedFicha: false });
      navigate('/verificar-correo');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'No pudimos completar tu registro. Intenta nuevamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setGoogleLoading(true);
    setSubmitError(null);
    try {
      const usuario = await loginWithGoogle();
      setUsuario(usuario, { hasSavedFicha: false });
      navigate('/asistente?paso=3');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'No pudimos registrarte con Google.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <CloudAuthShell
      backTo="/"
      backLabel="Volver a la página principal"
      icon={<UserPlus size={22} strokeWidth={2.2} aria-hidden="true" />}
      title="Crea tu cuenta"
      subtitle="Protege tu ficha médica de emergencia y edítala cuando quieras."
    >
      {submitError && (
        <div className="mt-4">
          <ErrorState message={submitError} />
        </div>
      )}

      <form
        id="registro-form"
        onSubmit={handleSubmit}
        className="mt-5 space-y-3"
        noValidate
      >
        <div>
          <label htmlFor="reg-nombre" className="sr-only">
            Nombre completo
          </label>
          <div className="relative">
            <User
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              id="reg-nombre"
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, nombre: true }))}
              placeholder="Nombre completo"
              autoComplete="name"
              aria-invalid={touched.nombre && errors.nombre ? true : undefined}
              className={`h-[46px] w-full rounded-[12px] border bg-[#F2F4F7]/90 pl-10 pr-3.5 text-[14px] text-[#101828] placeholder:text-[#98A2B3] focus:bg-white focus:outline-none ${
                touched.nombre && errors.nombre
                  ? 'border-[#D92D20]'
                  : 'border-[#EAECF0] focus:border-[#1570EF]'
              }`}
            />
          </div>
          {touched.nombre && errors.nombre && (
            <p role="alert" className="mt-1 text-[12px] text-[#D92D20]">
              {errors.nombre}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="reg-email" className="sr-only">
            Correo electrónico
          </label>
          <div className="relative">
            <Mail
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              id="reg-email"
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, correo: true }))}
              placeholder="Correo electrónico"
              autoComplete="email"
              aria-invalid={touched.correo && errors.correo ? true : undefined}
              className={`h-[46px] w-full rounded-[12px] border bg-[#F2F4F7]/90 pl-10 pr-3.5 text-[14px] text-[#101828] placeholder:text-[#98A2B3] focus:bg-white focus:outline-none ${
                touched.correo && errors.correo
                  ? 'border-[#D92D20]'
                  : 'border-[#EAECF0] focus:border-[#1570EF]'
              }`}
            />
          </div>
          {touched.correo && errors.correo && (
            <p role="alert" className="mt-1 text-[12px] text-[#D92D20]">
              {errors.correo}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="reg-password" className="sr-only">
            Contraseña
          </label>
          <div className="relative">
            <Lock
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              id="reg-password"
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              placeholder="Contraseña (mín. 8 caracteres)"
              autoComplete="new-password"
              aria-invalid={
                touched.password && errors.password ? true : undefined
              }
              className={`h-[46px] w-full rounded-[12px] border bg-[#F2F4F7]/90 pl-10 pr-11 text-[14px] text-[#101828] placeholder:text-[#98A2B3] focus:bg-white focus:outline-none ${
                touched.password && errors.password
                  ? 'border-[#D92D20]'
                  : 'border-[#EAECF0] focus:border-[#1570EF]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#475467] hover:bg-black/5"
            >
              {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          {password.length > 0 && (
            <div className="pt-1.5" aria-live="polite">
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3].map((level) => (
                  <span
                    key={level}
                    className={`h-1.5 rounded-full transition-colors ${
                      strength.score >= level ? strength.color : 'bg-[#EAECF0]'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-[#475467]">
                Fortaleza: <span className="font-semibold">{strength.label}</span>
              </p>
            </div>
          )}

          {touched.password && errors.password && (
            <p role="alert" className="mt-1 text-[12px] text-[#D92D20]">
              {errors.password}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="reg-confirm" className="sr-only">
            Repetir contraseña
          </label>
          <div className="relative">
            <Lock
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              id="reg-confirm"
              type={showConfirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
              placeholder="Repetir contraseña"
              autoComplete="new-password"
              aria-invalid={
                touched.confirmPassword && errors.confirmPassword
                  ? true
                  : undefined
              }
              className={`h-[46px] w-full rounded-[12px] border bg-[#F2F4F7]/90 pl-10 pr-11 text-[14px] text-[#101828] placeholder:text-[#98A2B3] focus:bg-white focus:outline-none ${
                touched.confirmPassword && errors.confirmPassword
                  ? 'border-[#D92D20]'
                  : 'border-[#EAECF0] focus:border-[#1570EF]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={
                showConfirm ? 'Ocultar confirmación' : 'Mostrar confirmación'
              }
              className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#475467] hover:bg-black/5"
            >
              {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {touched.confirmPassword && errors.confirmPassword && (
            <p role="alert" className="mt-1 text-[12px] text-[#D92D20]">
              {errors.confirmPassword}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || googleLoading || (!isValid && Object.keys(touched).length > 0)}
          style={{
            background: 'linear-gradient(180deg, #2D323E 0%, #101828 100%)',
          }}
          className="h-[46px] w-full rounded-[12px] text-[15px] font-semibold text-white shadow-md transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          {loading ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <span className="h-px flex-1 border-t border-dashed border-[#D0D5DD]" />
        <span className="text-[12px] text-[#475467]">O regístrate con</span>
        <span className="h-px flex-1 border-t border-dashed border-[#D0D5DD]" />
      </div>

      <button
        type="button"
        onClick={handleGoogleRegister}
        disabled={loading || googleLoading}
        className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-[#EAECF0] bg-white px-4 text-[14px] font-semibold text-[#101828] shadow-xs transition-colors hover:bg-[#F9FAFB] disabled:opacity-50"
      >
        <GoogleIcon />
        <span>{googleLoading ? 'Conectando...' : 'Continuar con Google'}</span>
      </button>

      <p className="mt-4 text-center text-[12px] text-[#475467]">
        ¿Ya tienes cuenta?{' '}
        <Link
          to="/ingresar"
          className="font-semibold text-[#1570EF] hover:underline"
        >
          Ingresar
        </Link>
      </p>
    </CloudAuthShell>
  );
}
