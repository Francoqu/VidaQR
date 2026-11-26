import { AlertCircle, ShieldCheck } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import {
  confirmarCedula,
  consultarCedula,
  type DatosCedulaVistaPrevia,
} from '../services/cedulaService';
import { HttpError } from '../services/httpClient';
import { useFichaStore } from '../store/useFichaStore';
import { isoDateToDdMmAaaa, validarCedulaEcuatoriana } from '../utils/cedula';
import { Badge } from './Badge';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { InfoNote } from './InfoNote';
import { SuccessNote } from './SuccessNote';
import { TextField } from './TextField';

interface CedulaVerificationCardProps {
  onComplete: (result: {
    confirmed: boolean;
    nombreAplicado?: string;
    vehiculos?: string[];
  }) => void;
  onSkip?: () => void;
  skipLabel?: string;
  compact?: boolean;
  presentation?: 'default' | 'step-zero';
  onBackToChoice?: () => void;
}

export function CedulaVerificationCard({
  onComplete,
  onSkip,
  skipLabel = 'Omitir',
  compact = false,
  presentation = 'default',
  onBackToChoice,
}: CedulaVerificationCardProps) {
  const { perfilActivoId, ficha, applyCedulaData, updateFichaField } = useFichaStore();
  const [cedula, setCedula] = useState('');
  const [fechaIso, setFechaIso] = useState('');
  const [fechaError, setFechaError] = useState<string | null>(null);
  const [docExtranjero, setDocExtranjero] = useState(
    ficha.documentoExtranjero ?? ''
  );
  const [incluirFoto, setIncluirFoto] = useState(false);
  const [consentimientoConsulta, setConsentimientoConsulta] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<{
    token: string;
    datos: DatosCedulaVistaPrevia;
  } | null>(null);

  const errorRef = useRef<HTMLDivElement | null>(null);
  const idPrefix = useId().replaceAll(':', '');

  useEffect(() => {
    if (errorMsg) {
      errorRef.current?.focus();
    }
  }, [errorMsg]);

  const cedulaClean = cedula.replace(/\D/g, '').slice(0, 10);
  const cedulaTouched = cedulaClean.length === 10;
  const cedulaValida = cedulaTouched && validarCedulaEcuatoriana(cedulaClean);
  const stepZero = presentation === 'step-zero';
  const cedulaFieldId = `cedula-number-${idPrefix}`;
  const fechaFieldId = `cedula-birth-${idPrefix}`;
  const consentimientoFieldId = `cedula-consent-${idPrefix}`;
  const fotoFieldId = `cedula-photo-${idPrefix}`;
  const fechaMaxima = (() => {
    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  })();
  const fechaFutura = Boolean(fechaIso && fechaIso > fechaMaxima);
  const fechaErrorInline = fechaError ?? (fechaFutura ? 'La fecha de nacimiento no puede ser futura.' : null);
  const cedulaErrorInline =
    cedulaTouched && !cedulaValida
      ? 'Esta cédula no es válida. Verifica los 10 dígitos.'
      : undefined;

  useEffect(() => {
    if (fechaErrorInline) {
      document.getElementById(`${fechaFieldId}-error`)?.focus();
    }
  }, [fechaErrorInline, fechaFieldId]);

  const handleConsultar = async () => {
    setErrorMsg(null);
    setFechaError(null);
    if (!validarCedulaEcuatoriana(cedulaClean)) {
      document.getElementById(cedulaFieldId)?.focus();
      return;
    }
    if (!fechaIso) {
      setFechaError('Selecciona tu fecha de nacimiento para verificar tu identidad.');
      document.getElementById(fechaFieldId)?.focus();
      return;
    }
    if (fechaFutura) {
      setFechaError('La fecha de nacimiento no puede ser futura.');
      document.getElementById(fechaFieldId)?.focus();
      return;
    }
    if (!consentimientoConsulta) {
      setErrorMsg('Marca la casilla de consentimiento para consultar tu cédula.');
      return;
    }

    setLoading(true);
    try {
      const res = await consultarCedula({
        cedula: cedulaClean,
        fecha_nacimiento: isoDateToDdMmAaaa(fechaIso),
        perfil_id: perfilActivoId || '11111111-1111-4111-8111-111111111111',
        incluir_foto: incluirFoto,
      });
      setVistaPrevia({ token: res.token_verificacion, datos: res.vistaPrevia });
    } catch (err) {
      if (err instanceof HttpError) {
        if (err.status === 0) {
          setErrorMsg('Sin conexión. Revisa tu internet o continúa manualmente.');
        } else if (err.status === 429) {
          setErrorMsg('Alcanzaste el límite de consultas. Intenta más tarde.');
        } else if (err.status >= 500) {
          setErrorMsg('No pudimos consultar ahora; continúa manualmente.');
        } else if (err.status === 403 || err.code === 'CEDULA_VERIFICACION_FALLIDA') {
          setFechaError('La fecha no coincide con la cédula. Verifica tu fecha de nacimiento.');
          requestAnimationFrame(() => document.getElementById(fechaFieldId)?.focus());
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg('No pudimos consultar ahora; continúa manualmente.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmar = async () => {
    if (!vistaPrevia) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const tieneNombreManual =
        Boolean(ficha.nombre?.trim()) &&
        ficha.nombre.trim() !== 'María Fernanda Torres' &&
        ficha.nombre.trim() !== 'Titular';

      const confirmRes = await confirmarCedula({
        token_verificacion: vistaPrevia.token,
        conservar_nombre_actual: tieneNombreManual ? true : false,
        autorizar_foto: incluirFoto && Boolean(vistaPrevia.datos.foto_base64),
      });

      if (confirmRes.duplicadoDetectado) {
        setErrorMsg(
          confirmRes.mensaje ??
            'Esta cédula ya fue asociada previamente. Tu solicitud quedó marcada para revisión.'
        );
        setVistaPrevia(null);
        return;
      }

      applyCedulaData({
        nombre: tieneNombreManual ? undefined : vistaPrevia.datos.nombre_completo,
        cedulaEnmascarada:
          confirmRes.cedulaEnmascarada ??
          `${cedulaClean.slice(0, 3)}••••${cedulaClean.slice(7)}`,
        fechaNacimiento: vistaPrevia.datos.fecha_nacimiento,
        edad: vistaPrevia.datos.edad,
        genero: vistaPrevia.datos.genero,
        nacionalidad: vistaPrevia.datos.nacionalidad,
        fotoBase64:
          incluirFoto && vistaPrevia.datos.foto_base64
            ? vistaPrevia.datos.foto_base64
            : undefined,
        vehiculos: vistaPrevia.datos.vehiculos_registrados,
      });

      onComplete({
        confirmed: true,
        nombreAplicado: tieneNombreManual
          ? ficha.nombre
          : vistaPrevia.datos.nombre_completo,
        vehiculos: vistaPrevia.datos.vehiculos_registrados,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No pudimos guardar tu verificación. Intenta nuevamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDescartar = () => {
    if (!stepZero) {
      setVistaPrevia(null);
      setErrorMsg(null);
      onSkip?.();
      return;
    }
    setVistaPrevia(null);
    setFechaError('No confirmaste esta identidad. Revisa la fecha y vuelve a buscar.');
    requestAnimationFrame(() => document.getElementById(fechaFieldId)?.focus());
  };

  if (vistaPrevia) {
    return (
      <div
        aria-live="polite"
        className="space-y-4 rounded-[14px] border border-[#EAECF0] bg-white p-4 shadow-[0_2px_8px_rgba(16,24,40,0.04)]"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[16px] leading-[22px] font-bold text-[#101828]">¿Eres tú?</h3>
          {!stepZero && <Badge variant="warning">Verificación lista</Badge>}
        </div>

        <SuccessNote>
          Encontramos tus datos básicos. Confirma si deseas usarlos en tu ficha.
        </SuccessNote>

        <div className="flex items-start gap-3 rounded-[12px] border border-[#EAECF0] bg-[#F9FAFB] p-3">
          {incluirFoto && vistaPrevia.datos.foto_base64 && (
            <img
              src={vistaPrevia.datos.foto_base64}
              alt={`Foto de ${vistaPrevia.datos.nombre_completo}`}
              className="h-14 w-14 shrink-0 rounded-[10px] border border-[#EAECF0] object-cover"
            />
          )}
          <div className="min-w-0 space-y-1 text-[13px] leading-[18px] text-[#344054]">
            <p className="font-bold text-[#101828]">
              {vistaPrevia.datos.nombre_completo}
            </p>
            <p>
              Fecha de nacimiento:{' '}
              <span className="font-semibold text-[#101828]">
                {vistaPrevia.datos.fecha_nacimiento}
              </span>{' '}
              ({vistaPrevia.datos.edad} años)
            </p>
            {!stepZero && <p className="text-[12px] text-[#475467]">
              {vistaPrevia.datos.genero} · {vistaPrevia.datos.nacionalidad}
            </p>}
          </div>
        </div>

        {errorMsg && (
          <div
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2.5 text-[13px] text-[#B42318] focus:outline-none focus:ring-2 focus:ring-[#D92D20]"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="primary"
            loading={loading}
            onClick={handleConfirmar}
            className="min-h-[44px]"
          >
            Sí, soy yo
          </Button>
          <Button
            variant="secondary"
            disabled={loading}
            onClick={handleDescartar}
            className="min-h-[44px]"
          >
            No soy yo
          </Button>
        </div>
        {stepZero && onSkip && (
          <Button variant="link" fullWidth={false} className="min-h-[44px]" onClick={onSkip}>
            {skipLabel}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`space-y-4 rounded-[14px] border border-[#EAECF0] bg-white shadow-[0_2px_8px_rgba(16,24,40,0.04)] ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF3F2] text-[#D92D20]">
          <ShieldCheck size={20} aria-hidden="true" />
        </span>
        <h3 className="text-[16px] leading-[22px] font-bold text-[#101828]">
          {stepZero ? 'Autocompletar con tu cédula' : 'Consulta de cédula'}
        </h3>
      </div>

      <div aria-live="polite" className="space-y-3">
        <TextField
          id={cedulaFieldId}
          label={stepZero ? 'Cédula' : 'Número de cédula (Ecuador)'}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={10}
          autoComplete="off"
          placeholder="10 dígitos"
          value={cedulaClean}
          aria-invalid={cedulaErrorInline ? true : undefined}
          aria-describedby={cedulaErrorInline ? `${cedulaFieldId}-error` : undefined}
          onChange={(e) => {
            setCedula(e.target.value.replace(/\D/g, '').slice(0, 10));
            setErrorMsg(null);
          }}
          hint={!cedulaErrorInline ? (cedulaValida ? 'Cédula válida.' : 'Ingresa los 10 dígitos de tu cédula.') : undefined}
        />
        {cedulaErrorInline && <div id={`${cedulaFieldId}-error`} role="alert" tabIndex={-1} className="flex items-start gap-2 text-[12px] leading-[17px] text-[#B42318]"><AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" /><span>{cedulaErrorInline}</span></div>}

        <TextField
          id={fechaFieldId}
          label="Fecha de nacimiento"
          type="date"
          max={fechaMaxima}
          value={fechaIso}
          aria-invalid={fechaErrorInline ? true : undefined}
          aria-describedby={fechaErrorInline ? `${fechaFieldId}-error` : undefined}
          onChange={(e) => {
            setFechaIso(e.target.value);
            setFechaError(null);
            setErrorMsg(null);
          }}
          hint={!fechaErrorInline ? 'La usamos para verificar que eres el titular.' : undefined}
        />
        {fechaErrorInline && <div id={`${fechaFieldId}-error`} role="alert" tabIndex={-1} className="flex items-start gap-2 text-[12px] leading-[17px] text-[#B42318]"><AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" /><span>{fechaErrorInline}</span></div>}

        <Checkbox
          id={consentimientoFieldId}
          checked={consentimientoConsulta}
          onChange={(e) => setConsentimientoConsulta(e.target.checked)}
          label={stepZero ? 'Consiento la consulta de mi cédula para completar mis datos (obligatorio).' : 'Autorizo consultar mi cédula con el proveedor externo solo para prellenar mi nombre y datos básicos.'}
        />

        <Checkbox
          id={fotoFieldId}
          checked={incluirFoto}
          onChange={(e) => setIncluirFoto(e.target.checked)}
          label={stepZero ? 'También usar mi foto (opcional).' : 'También usar mi foto (opcional, apagado por defecto en la ficha pública)'}
        />

        {errorMsg && (
          <div
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            aria-live="assertive"
            className="flex items-start gap-2 rounded-[12px] border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2.5 text-[13px] text-[#B42318] focus:outline-none focus:ring-2 focus:ring-[#D92D20]"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {stepZero ? (
        <InfoNote>
          Usamos tu cédula solo para completar tu nombre y datos básicos. No guardamos antecedentes.
        </InfoNote>
      ) : (
        <InfoNote>
          Puedes omitir este paso y llenar tu ficha manualmente en cualquier momento.
        </InfoNote>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant="primary"
          loading={loading}
          disabled={!cedulaValida || !fechaIso || fechaFutura || !consentimientoConsulta}
          onClick={handleConsultar}
          className="min-h-[44px]"
        >
          Buscar mis datos
        </Button>
        {stepZero && onBackToChoice && (
          <Button variant="secondary" disabled={loading} onClick={onBackToChoice} className="min-h-[44px]">
            Volver
          </Button>
        )}
        {onSkip && !stepZero && (
          <Button
            variant="secondary"
            disabled={loading}
            onClick={onSkip}
            className="min-h-[44px]"
          >
            {skipLabel}
          </Button>
        )}
      </div>

      {stepZero && onSkip && (
        <Button variant="link" fullWidth={false} disabled={loading} className="min-h-[44px]" onClick={onSkip}>
          {skipLabel}
        </Button>
      )}

      {!stepZero && <div className="border-t border-[#EAECF0] pt-3 space-y-2">
        <TextField
          label="¿Eres extranjero? Documento de identidad (pasaporte u otro)"
          placeholder="Ej. Pasaporte AB123456 (opcional)"
          maxLength={60}
          value={docExtranjero}
          onChange={(e) => {
            setDocExtranjero(e.target.value);
            updateFichaField('documentoExtranjero', e.target.value);
          }}
          hint="Se guarda cifrado con el mismo control de privacidad (apagado por defecto)."
        />
      </div>}
    </div>
  );
}
