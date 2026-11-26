import { MailCheck } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorState } from '../components/ErrorState';
import { InfoNote } from '../components/InfoNote';
import { SuccessNote } from '../components/SuccessNote';
import { CloudAuthShell } from '../layouts/CloudAuthShell';
import {
  resendVerificationCode,
  verifyEmailCode,
} from '../services/authService';
import { USE_MOCKS } from '../services/httpClient';
import { useFichaStore } from '../store/useFichaStore';

const CODE_LENGTH = 6;

export function VerificarCorreoPage() {
  const navigate = useNavigate();
  const { usuario, markEmailVerified } = useFichaStore();
  const email = usuario?.correo ?? 'tu correo';

  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resentMessage, setResentMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(30);

  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const code = digits.join('');

  const handleChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    const char = clean.slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = char;
      return next;
    });
    setError(null);

    if (index < CODE_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, CODE_LENGTH);
    if (!pasted) return;

    const next = Array(CODE_LENGTH).fill('');
    pasted.split('').forEach((ch, idx) => {
      next[idx] = ch;
    });
    setDigits(next);
    setError(null);
    const focusIdx = Math.min(pasted.length, CODE_LENGTH - 1);
    inputsRef.current[focusIdx]?.focus();
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length < CODE_LENGTH) {
      setError('Ingresa los 6 dígitos del código.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await verifyEmailCode(email, code);
      markEmailVerified();
      navigate('/redirector');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código incorrecto.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setError(null);
    setResentMessage(null);
    try {
      await resendVerificationCode(email);
      setCooldown(30);
      setResentMessage('Enviamos un nuevo código a tu correo.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudimos reenviar el código.'
      );
    }
  };

  return (
    <CloudAuthShell
      backTo="/registro"
      backLabel="Volver a registro"
      icon={<MailCheck size={22} strokeWidth={2.2} aria-hidden="true" />}
      title="Revisa tu correo"
      subtitle={`Enviamos un código de 6 dígitos a ${email}`}
    >
      <div className="mt-4 space-y-3">
        {USE_MOCKS && (
          <InfoNote>
            Código demo para pruebas: <strong>123456</strong>. Puedes pegarlo
            directamente en la primera casilla.
          </InfoNote>
        )}

        {resentMessage && <SuccessNote>{resentMessage}</SuccessNote>}
        {error && <ErrorState message={error} />}
      </div>

      <form id="verify-form" onSubmit={handleVerify} className="mt-4 space-y-4">
        <fieldset>
          <legend className="mb-2 text-[12px] font-semibold text-[#475467]">
            Código de verificación
          </legend>
          <div className="grid grid-cols-6 gap-2">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputsRef.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                aria-label={`Dígito ${index + 1} de 6`}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                className="h-[50px] w-full rounded-[12px] border border-[#EAECF0] bg-[#F2F4F7]/90 text-center text-[20px] font-bold text-[#101828] focus:border-[#1570EF] focus:bg-white focus:outline-none"
              />
            ))}
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={loading || code.length < CODE_LENGTH}
          style={{
            background: 'linear-gradient(180deg, #2D323E 0%, #101828 100%)',
          }}
          className="h-[46px] w-full rounded-[12px] text-[15px] font-semibold text-white shadow-md transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          {loading ? 'Verificando...' : 'Verificar código'}
        </button>

        <div className="text-center">
          <button
            type="button"
            disabled={cooldown > 0}
            onClick={handleResend}
            className="inline-flex min-h-[40px] items-center text-[13px] font-semibold text-[#1570EF] hover:underline disabled:text-[#98A2B3] disabled:no-underline"
          >
            {cooldown > 0
              ? `Reenviar código en ${cooldown}s`
              : 'Reenviar código'}
          </button>
        </div>
      </form>
    </CloudAuthShell>
  );
}
