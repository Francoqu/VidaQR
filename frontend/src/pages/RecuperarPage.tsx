import { Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorState } from '../components/ErrorState';
import { InfoNote } from '../components/InfoNote';
import { SuccessNote } from '../components/SuccessNote';
import { CloudAuthShell } from '../layouts/CloudAuthShell';
import { resetPassword, sendRecoveryEmail } from '../services/authService';

export function RecuperarPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [correo, setCorreo] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestLink = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await sendRecoveryEmail(correo);
      setStep('reset');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudimos enviar el enlace.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await resetPassword(correo, newPassword);
      setStep('done');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudimos cambiar tu contraseña.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <CloudAuthShell
      backTo="/ingresar"
      backLabel="Volver a ingresar"
      icon={<KeyRound size={22} strokeWidth={2.2} aria-hidden="true" />}
      title="Recuperar contraseña"
      subtitle={
        step === 'request'
          ? 'Solicita un enlace de recuperación para tu cuenta.'
          : step === 'reset'
            ? 'Define tu nueva contraseña segura.'
            : 'Contraseña actualizada correctamente.'
      }
    >
      {error && (
        <div className="mt-4">
          <ErrorState message={error} />
        </div>
      )}

      {step === 'request' && (
        <form
          id="recovery-request-form"
          onSubmit={handleRequestLink}
          className="mt-4 space-y-3.5"
        >
          <InfoNote>
            Ingresa el correo con el que creaste tu cuenta VidaQR para
            continuar.
          </InfoNote>

          <div className="relative">
            <label htmlFor="rec-email" className="sr-only">
              Correo electrónico
            </label>
            <Mail
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              id="rec-email"
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="maria@demo.com"
              autoComplete="email"
              className="h-[46px] w-full rounded-[12px] border border-[#EAECF0] bg-[#F2F4F7]/90 pl-10 pr-3.5 text-[14px] text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1570EF] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              background: 'linear-gradient(180deg, #2D323E 0%, #101828 100%)',
            }}
            className="h-[46px] w-full rounded-[12px] text-[15px] font-semibold text-white shadow-md transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {loading ? 'Enviando...' : 'Enviar enlace'}
          </button>
        </form>
      )}

      {step === 'reset' && (
        <form
          id="recovery-reset-form"
          onSubmit={handleResetPassword}
          className="mt-4 space-y-3"
        >
          <SuccessNote>
            Enlace verificado para <strong>{correo}</strong>.
          </SuccessNote>

          <div className="relative">
            <label htmlFor="rec-new-pass" className="sr-only">
              Nueva contraseña
            </label>
            <Lock
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              id="rec-new-pass"
              type={showPass ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nueva contraseña (mín. 8 caracteres)"
              className="h-[46px] w-full rounded-[12px] border border-[#EAECF0] bg-[#F2F4F7]/90 pl-10 pr-11 text-[14px] text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1570EF] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#475467]"
            >
              {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <div className="relative">
            <label htmlFor="rec-confirm-pass" className="sr-only">
              Confirmar contraseña
            </label>
            <Lock
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              id="rec-confirm-pass"
              type={showPass ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirmar contraseña"
              className="h-[46px] w-full rounded-[12px] border border-[#EAECF0] bg-[#F2F4F7]/90 pl-10 pr-3.5 text-[14px] text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1570EF] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              background: 'linear-gradient(180deg, #2D323E 0%, #101828 100%)',
            }}
            className="h-[46px] w-full rounded-[12px] text-[15px] font-semibold text-white shadow-md transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {loading ? 'Guardando...' : 'Guardar nueva contraseña'}
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="mt-4 space-y-4">
          <SuccessNote>
            Tu contraseña se actualizó correctamente. Ya puedes ingresar con tu
            nueva clave.
          </SuccessNote>
          <button
            type="button"
            onClick={() => navigate('/ingresar')}
            style={{
              background: 'linear-gradient(180deg, #2D323E 0%, #101828 100%)',
            }}
            className="h-[46px] w-full rounded-[12px] text-[15px] font-semibold text-white shadow-md transition-opacity hover:opacity-95"
          >
            Volver a ingresar
          </button>
        </div>
      )}
    </CloudAuthShell>
  );
}
