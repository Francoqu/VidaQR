import {
  AlertTriangle,
  ArrowLeft,
  Lock,
  MapPin,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ErrorState } from '../components/ErrorState';
import { InfoNote } from '../components/InfoNote';
import { Logo } from '../components/Logo';
import { OfflineBanner } from '../components/OfflineBanner';
import { Skeleton } from '../components/Skeleton';
import { WarningNote } from '../components/WarningNote';
import { PublicLayout } from '../layouts/PublicLayout';
import { registrar } from '../services/accesosService';
import { getPublicFicha, verifySeguroCode } from '../services/fichaService';
import { useFichaStore } from '../store/useFichaStore';
import type { FichaMedica, PrivacidadConfig } from '../types/ficha';

const CACHE_PREFIX = 'vidaqr_public_cache_';
const MAX_CODE_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;

export function PublicFichaPage() {
  const { id = '' } = useParams();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';

  return (
    <PublicFichaContent
      key={`${id}-${isPreview ? 'preview' : 'live'}`}
      id={id}
      isPreview={isPreview}
    />
  );
}

const MED_DICT_EN: Record<string, string> = {
  penicilina: 'Penicillin',
  metformina: 'Metformin',
  'diabetes tipo 2': 'Type 2 Diabetes',
  hipertensión: 'Hypertension',
  asma: 'Asthma',
  'dificultad para respirar': 'shortness of breath',
  'todos los días': 'daily',
  'no sé': 'Unknown',
};

function tr(val: string, lang: 'es' | 'en'): string {
  if (lang === 'es') return val;
  return MED_DICT_EN[val.trim().toLowerCase()] ?? val;
}

function PublicFichaContent({
  id,
  isPreview,
}: {
  id: string;
  isPreview: boolean;
}) {
  const navigate = useNavigate();
  const storeFicha = useFichaStore((s) => s.ficha);
  const storePrivacidad = useFichaStore((s) => s.privacidad);
  const storeResumen = useFichaStore((s) => s.resumenPriorizado);
  const textoGrande = useFichaStore((s) => s.textoGrande);
  const altoContraste = useFichaStore((s) => s.altoContraste);

  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [contactIdx, setContactIdx] = useState(0);
  const [loading, setLoading] = useState(!isPreview);
  const [statusError, setStatusError] = useState<
    'deactivated' | 'not_found' | 'server_error' | null
  >(null);
  const [offlineCached, setOfflineCached] = useState(false);

  const [fetchedFicha, setFetchedFicha] = useState<FichaMedica | null>(null);
  const [fetchedPrivacidad, setFetchedPrivacidad] =
    useState<PrivacidadConfig | null>(null);

  const [locationState, setLocationState] = useState<
    'idle' | 'sharing' | 'shared' | 'denied'
  >('idle');

  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutLeft, setLockoutLeft] = useState(0);
  const [unlockedSeguro, setUnlockedSeguro] = useState<{
    aseguradora: string;
    poliza: string;
  } | null>(null);
  const [verifyingCode, setVerifyingCode] = useState(false);

  const loadData = useCallback(() => {
    if (isPreview) return;
    setLoading(true);
    setStatusError(null);
    setOfflineCached(false);

    getPublicFicha(id)
      .then((res) => {
        if (res.status === 'deactivated') {
          setStatusError('deactivated');
        } else if (res.status === 'not_found' || !res.ficha || !res.privacidad) {
          setStatusError('not_found');
        } else {
          setFetchedFicha(res.ficha);
          setFetchedPrivacidad(res.privacidad);
          try {
            window.localStorage.setItem(
              `${CACHE_PREFIX}${id}`,
              JSON.stringify({ ficha: res.ficha, privacidad: res.privacidad })
            );
          } catch {
            // Ignore cache quota errors
          }
          void registrar(id);
        }
        setLoading(false);
      })
      .catch(() => {
        try {
          const cached = window.localStorage.getItem(`${CACHE_PREFIX}${id}`);
          if (cached) {
            const parsed = JSON.parse(cached) as {
              ficha: FichaMedica;
              privacidad: PrivacidadConfig;
            };
            setFetchedFicha(parsed.ficha);
            setFetchedPrivacidad(parsed.privacidad);
            setOfflineCached(true);
            setLoading(false);
            return;
          }
        } catch {
          // Ignore parse errors
        }
        setStatusError('server_error');
        setLoading(false);
      });
  }, [id, isPreview]);

  useEffect(() => {
    if (!isPreview) {
      loadData();
    }
  }, [isPreview, loadData]);

  useEffect(() => {
    if (lockoutLeft <= 0) return;
    const timer = setInterval(() => {
      setLockoutLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutLeft]);

  const ficha = isPreview ? storeFicha : fetchedFicha;
  const privacidad = isPreview ? storePrivacidad : fetchedPrivacidad;

  const handleShareLocation = () => {
    if (!navigator.geolocation) {
      setLocationState('denied');
      return;
    }
    setLocationState('sharing');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `Lat ${pos.coords.latitude.toFixed(3)}, Lon ${pos.coords.longitude.toFixed(3)}`;
        void registrar(id, coords);
        setLocationState('shared');
      },
      () => {
        setLocationState('denied');
      },
      { enableHighAccuracy: false, timeout: 5000 }
    );
  };

  const handleUnlockSeguro = async (e: FormEvent) => {
    e.preventDefault();
    if (lockoutLeft > 0) return;

    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;

    setVerifyingCode(true);
    setCodeError(null);

    const contactCode = ficha?.contactosEmergencia.find(
      (c) => c.codigoAcceso?.codigo.toUpperCase() === trimmed
    )?.codigoAcceso;

    if (contactCode) {
      setVerifyingCode(false);
      if (contactCode.revocado) {
        setCodeError('Este código fue revocado por el titular.');
        return;
      }
      if (ficha) {
        setUnlockedSeguro({
          aseguradora: ficha.seguroMedico.aseguradora,
          poliza: ficha.seguroMedico.poliza,
        });
        return;
      }
    }

    const result = await verifySeguroCode(id, code);
    setVerifyingCode(false);

    if (result.status === 'valid' && result.aseguradora && result.poliza) {
      setUnlockedSeguro({
        aseguradora: result.aseguradora,
        poliza: result.poliza,
      });
      setFailedAttempts(0);
      return;
    }

    if (result.status === 'expired') {
      setCodeError('Este código ha caducado. Solicita uno nuevo al contacto.');
      return;
    }

    if (result.status === 'revoked') {
      setCodeError('Este código fue revocado por el titular.');
      return;
    }

    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    if (nextAttempts >= MAX_CODE_ATTEMPTS) {
      setLockoutLeft(LOCKOUT_SECONDS);
      setCodeError(
        `Demasiados intentos fallidos. Bloqueo temporal de ${LOCKOUT_SECONDS} s.`
      );
    } else {
      setCodeError(
        `Código incorrecto (${nextAttempts}/${MAX_CODE_ATTEMPTS} intentos).`
      );
    }
  };

  const contactos =
    ficha?.contactosEmergencia && ficha.contactosEmergencia.length > 0
      ? ficha.contactosEmergencia
      : ficha?.contactoEmergencia
        ? [ficha.contactoEmergencia]
        : [];
  const primaryContact = contactos[contactIdx % Math.max(1, contactos.length)];
  const secondaryContacts = contactos.filter(
    (_, idx) => idx !== contactIdx % Math.max(1, contactos.length)
  );

  const resumenCorto =
    storeResumen.length > 0
      ? storeResumen.map((i) => `${i.etiqueta}: ${i.valor}`).join(' · ')
      : ficha
        ? `${ficha.alergias.find((a) => a.grave)?.nombre ? `Alergia grave a ${ficha.alergias.find((a) => a.grave)?.nombre} · ` : ''}Sangre ${ficha.tipoSangre}${ficha.condiciones[0] ? ` · ${ficha.condiciones[0]}` : ''}`
        : '';

  return (
    <div
      className={`${textoGrande && isPreview ? 'a11y-large-text' : ''} ${altoContraste && isPreview ? 'a11y-high-contrast' : ''
        }`}
    >
      <PublicLayout
        header={
          <header className="safe-top shrink-0 bg-[#B42318] px-4 py-3 text-white">
            {isPreview && (
              <div className="mb-2 flex items-center justify-between rounded-[8px] bg-white/15 px-2.5 py-1 text-[12px] font-semibold">
                <span>Así lo ve un rescatista</span>
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="inline-flex items-center gap-1 underline"
                >
                  <ArrowLeft size={14} /> Volver
                </button>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Logo size={36} className="border border-white/30" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] leading-[15px] font-bold uppercase tracking-wider text-white">
                    {lang === 'en' ? 'MEDICAL EMERGENCY' : 'EMERGENCIA MÉDICA'}
                  </p>
                  <h1 className="truncate text-[20px] leading-[24px] font-bold text-white">
                    {ficha ? ficha.nombre : 'VidaQR'}
                  </h1>
                </div>
              </div>
              <div
                role="group"
                aria-label="Idioma de la ficha pública"
                className="flex shrink-0 overflow-hidden rounded-[8px] border border-white/30 bg-white/10 text-[12px] font-bold"
              >
                <button
                  type="button"
                  onClick={() => setLang('es')}
                  className={`px-2.5 py-1 ${lang === 'es' ? 'bg-white text-[#B42318]' : 'text-white'
                    }`}
                >
                  ES
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 ${lang === 'en' ? 'bg-white text-[#B42318]' : 'text-white'
                    }`}
                >
                  EN
                </button>
              </div>
            </div>
          </header>
        }
      >
        <OfflineBanner onReconnect={loadData} />
        {offlineCached && (
          <WarningNote>
            Sin conexión · Mostrando la última versión guardada en este
            dispositivo.
          </WarningNote>
        )}

        {loading && (
          <div role="status" aria-label="Cargando ficha de emergencia" className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}

        {!loading && statusError === 'deactivated' && (
          <div
            role="alert"
            className="rounded-[14px] border border-[#EAECF0] bg-[#F9FAFB] p-5 text-center space-y-2"
          >
            <ShieldAlert className="mx-auto text-[#B54708]" size={28} aria-hidden="true" />
            <h2 className="text-[18px] font-bold text-[#101828]">
              Este código ya no está activo
            </h2>
            <p className="text-[14px] text-[#475467]">
              El titular desactivó o regeneró este código QR.
            </p>
          </div>
        )}

        {!loading && statusError === 'not_found' && (
          <ErrorState
            title="Ficha no encontrada"
            message="El código escaneado no corresponde a ninguna ficha médica activa."
          />
        )}

        {!loading && statusError === 'server_error' && (
          <ErrorState
            title="Error de conexión"
            message="No pudimos cargar la ficha médica. Verifica tu señal."
            onRetry={loadData}
          />
        )}

        {!loading && !statusError && ficha && privacidad && (
          <>
            <article
              aria-label={lang === 'en' ? 'Emergency medical ID' : 'Ficha médica de emergencia'}
              className="mx-auto flex w-full max-w-[1440px] shrink-0 flex-col overflow-hidden rounded-[24px] border-t-[5px] border-x border-b border-[#E4E7EC] border-t-[#B42318] bg-white shadow-[0_18px_48px_rgba(16,24,40,0.10)] md:my-auto"
            >
              <div className="border-b border-[#EAECF0] bg-white px-5 pt-5 pb-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[#B42318]">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#FEF3F2]">
                      <AlertTriangle size={17} strokeWidth={2.5} aria-hidden="true" />
                    </span>
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.13em]">
                      {lang === 'en' ? 'Emergency medical ID' : 'Ficha de emergencia'}
                    </span>
                  </div>
                  <span className="min-w-0 max-w-[58%] break-all rounded-[9px] bg-[#F2F4F7] px-2.5 py-1 font-mono text-[10px] leading-[14px] font-semibold tracking-wide text-[#475467]">
                    ID QR · {id.toUpperCase()}
                  </span>
                </div>

                <div className="mt-5 flex items-end justify-between gap-3">
                  <div className="min-w-0 flex-1 flex items-center gap-3">
                    {privacidad.foto?.visible && ficha.fotoBase64 && (
                      <img
                        src={ficha.fotoBase64}
                        alt={`Foto de ${ficha.nombre}`}
                        className="h-14 w-14 shrink-0 rounded-[12px] border border-[#EAECF0] object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#667085]">
                        {lang === 'en' ? 'Patient name' : 'Nombre del titular'}
                      </p>
                      <h1 className="mt-1 break-words text-[28px] leading-[31px] font-extrabold tracking-[-0.035em] text-[#101828] lg:text-[34px] lg:leading-[38px]">
                        {ficha.nombre}
                      </h1>
                      {privacidad.cedula?.visible && ficha.cedulaEnmascarada && (
                        <p className="mt-1 text-[13px] font-medium text-[#475467]">
                          Cédula: {ficha.cedulaEnmascarada}
                        </p>
                      )}
                    </div>
                  </div>
                  {privacidad.tipoSangre.visible && (
                    <div className="shrink-0 rounded-[15px] bg-[#FEF3F2] px-3.5 py-2.5 text-center ring-1 ring-inset ring-[#FECDCA]">
                      <p className="text-[11px] leading-3 font-bold uppercase tracking-[0.1em] text-[#912018]">
                        {lang === 'en' ? 'Blood type' : 'Tipo de sangre'}
                      </p>
                      <p className="mt-0.5 text-[24px] leading-[28px] font-extrabold text-[#B42318]">
                        {tr(ficha.tipoSangre, lang)}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Alergias (críticas primero) */}
              {privacidad.alergias.visible && ficha.alergias.length > 0 && (
                <section
                  aria-label={lang === 'en' ? 'Allergies' : 'Alergias'}
                  className="rounded-[14px] border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3"
                >
                  <h2 className="text-[12px] font-semibold uppercase tracking-wide text-[#912018]">
                    {lang === 'en' ? 'Allergies' : 'Alergias'}
                  </h2>
                  <ul className="mt-1.5 space-y-1">
                    {ficha.alergias.map((alergia) => (
                      <li
                        key={alergia.nombre}
                        className="flex flex-wrap items-center gap-2 text-[16px] leading-[22px] font-bold text-[#912018]"
                      >
                        <span>{tr(alergia.nombre, lang)}</span>
                        {alergia.reaccion && (
                          <span className="text-[13px] font-medium text-[#B42318]">
                            · {tr(alergia.reaccion, lang)}
                          </span>
                        )}
                        {alergia.grave && (
                          <Badge variant="danger">
                            {lang === 'en' ? 'SEVERE' : 'GRAVE'}
                          </Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* c. Medicamentos (todos si visible, o solo críticos si protegido) */}
              {(() => {
                const medsVisibles = privacidad.medicamentos.visible
                  ? ficha.medicamentos
                  : ficha.medicamentos.filter((m) => m.critico);
                if (medsVisibles.length === 0) return null;
                return (
                  <section
                    aria-label="Medicamentos"
                    className="rounded-[14px] border border-[#EAECF0] bg-white px-4 py-3"
                  >
                    <h2 className="text-[12px] font-semibold uppercase tracking-wide text-[#475467]">
                      Medicamentos habituales
                    </h2>
                    <ul className="mt-1 space-y-1">
                      {medsVisibles.map((med) => (
                        <li
                          key={med.nombre}
                          className="flex flex-wrap items-center gap-2 text-[16px] leading-[22px] font-semibold text-[#101828]"
                        >
                          <span>
                            {med.nombre} {med.dosis ?? ''}{' '}
                            {med.frecuencia ? `· ${med.frecuencia}` : ''}
                          </span>
                          {med.critico && <Badge variant="danger">CRÍTICO</Badge>}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })()}

              <div className="grid grid-cols-1 gap-2.5">
                {privacidad.condiciones.visible &&
                  ficha.condiciones.length > 0 && (
                    <div className="rounded-[14px] border border-[#98A2B3] bg-white px-4 py-3">
                      <p className="text-[12px] font-semibold uppercase tracking-wide text-[#475467]">
                        {lang === 'en' ? 'Medical conditions' : 'Condiciones importantes'}
                      </p>
                      <p className="mt-0.5 text-[20px] leading-[26px] font-bold text-[#101828]">
                        {ficha.condiciones.map((c) => tr(c, lang)).join(', ')}
                      </p>
                    </div>
                  )}
              </div>

              {/* c. Medicamentos */}
              {privacidad.medicamentos.visible && ficha.medicamentos.length > 0 && (
                <section
                  aria-label="Medicamentos"
                  className="rounded-[14px] border border-[#EAECF0] bg-white px-4 py-3"
                >
                  <h2 className="text-[12px] font-semibold uppercase tracking-wide text-[#475467]">
                    Medicamentos habituales
                  </h2>
                  <ul className="mt-1 space-y-0.5">
                    {ficha.medicamentos.map((med) => (
                      <li
                        key={med.nombre}
                        className="text-[16px] leading-[22px] font-semibold text-[#101828]"
                      >
                        {med.nombre} {med.dosis ?? ''}{' '}
                        {med.frecuencia ? `· ${med.frecuencia}` : ''}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* d. Llamada directa a contactos de emergencia (>=56px) */}
              {privacidad.contactoEmergencia.visible && primaryContact && (
                <section aria-label="Contactos de emergencia" className="space-y-2">
                  <a
                    href={`tel:${primaryContact.telefono.replace(/\s+/g, '')}`}
                    className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-[#D92D20] px-5 py-3.5 text-[17px] font-bold text-white shadow-xs hover:bg-[#B42318]"
                  >
                    <Phone size={20} aria-hidden="true" />
                    <span>
                      {lang === 'en' ? 'Call' : 'Llamar a'} {primaryContact.nombre}
                    </span>
                  </a>
                  <p className="text-center text-[12px] text-[#475467]">
                    {primaryContact.parentesco} · {primaryContact.telefono}
                  </p>

                  {contactos.length > 1 && (
                    <Button
                      variant="secondary"
                      onClick={() => setContactIdx((prev) => prev + 1)}
                    >
                      {lang === 'en'
                        ? 'Call next contact'
                        : 'Llamar al siguiente contacto'}
                    </Button>
                  )}

                  {secondaryContacts.map((sec, idx) => (
                    <a
                      key={sec.id ?? `${sec.nombre}-${idx}`}
                      href={`tel:${sec.telefono.replace(/\s+/g, '')}`}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] border border-[#98A2B3] bg-white px-4 py-2.5 text-[15px] font-semibold text-[#101828] hover:bg-[#F9FAFB]"
                    >
                      <Phone size={17} aria-hidden="true" />
                      <span>
                        Llamar a {sec.nombre} ({sec.parentesco})
                      </span>
                    </a>
                  ))}
                </section>
              )}

              {/* e. Resumen priorizado */}
              {resumenCorto && (
                <p className="rounded-[12px] bg-[#F2F4F7] px-3.5 py-2.5 text-[13px] leading-[19px] text-[#101828]">
                  <strong>Resumen rápido:</strong> {resumenCorto}
                </p>
              )}

              {/* Ubicación opcional no bloqueante */}
              {!isPreview && (
                <div className="rounded-[14px] border border-[#EAECF0] bg-[#EFF8FF] p-3 text-[13px] text-[#101828]">
                  {locationState === 'shared' ? (
                    <p className="font-medium text-[#067647]">
                      Ubicación aproximada compartida con los contactos de
                      emergencia.
                    </p>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[12px] leading-[17px] text-[#1570EF]">
                        <MapPin size={16} className="shrink-0" aria-hidden="true" />
                        Compartir mi ubicación aproximada con los contactos
                        (opcional)
                      </span>
                      <button
                        type="button"
                        disabled={locationState === 'sharing'}
                        onClick={handleShareLocation}
                        className="min-h-[36px] shrink-0 rounded-[10px] bg-[#1570EF] px-3 text-[12px] font-semibold text-white"
                      >
                        {locationState === 'sharing' ? 'Enviando...' : 'Compartir'}
                      </button>
                    </div>
                  )}
                  {locationState === 'denied' && (
                    <p className="mt-1 text-[11px] text-[#475467]">
                      No se compartió la ubicación. Puedes continuar con la atención
                      normalmente.
                    </p>
                  )}
                </div>
              )}

              {/* Solo con código */}
              {(privacidad.seguroMedico.soloConCodigo ||
                !privacidad.seguroMedico.visible) && (
                  <section
                    aria-label="Datos protegidos con código"
                    className="rounded-[14px] border border-[#EAECF0] bg-[#F9FAFB] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Lock size={16} className="text-[#B54708]" aria-hidden="true" />
                        <span className="text-[14px] font-semibold text-[#101828]">
                          Seguro médico
                        </span>
                      </div>
                      <Badge variant="warning">Solo con código</Badge>
                    </div>

                    {unlockedSeguro ? (
                      <div className="mt-2.5 rounded-[10px] bg-white p-3 border border-[#EAECF0]">
                        <p className="text-[15px] font-semibold text-[#101828]">
                          {unlockedSeguro.aseguradora}
                        </p>
                        <p className="text-[13px] text-[#475467]">
                          Póliza {unlockedSeguro.poliza}
                        </p>
                      </div>
                    ) : (
                      <form onSubmit={handleUnlockSeguro} className="mt-2.5 space-y-2">
                        <label
                          htmlFor="seguro-code"
                          className="block text-[12px] text-[#475467]"
                        >
                          Ingresa el código de acceso proporcionado por el titular
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="seguro-code"
                            type="text"
                            maxLength={10}
                            disabled={lockoutLeft > 0}
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            placeholder="Ingresar código"
                            className="h-[44px] min-w-0 flex-1 rounded-[12px] border border-[#98A2B3] bg-white px-3 text-[15px] text-[#101828] disabled:bg-[#F2F4F7]"
                          />
                          <Button
                            type="submit"
                            variant="secondary"
                            fullWidth={false}
                            loading={verifyingCode}
                            disabled={lockoutLeft > 0 || !code.trim()}
                            className="h-[44px] px-4"
                          >
                            Ver
                          </Button>
                        </div>
                        {lockoutLeft > 0 && (
                          <p role="alert" className="text-[12px] font-semibold text-[#D92D20]">
                            Bloqueo temporal activo. Intenta nuevamente en {lockoutLeft} s.
                          </p>
                        )}
                        {codeError && lockoutLeft === 0 && (
                          <p role="alert" className="text-[12px] text-[#D92D20]">
                            {codeError}
                          </p>
                        )}
                      </form>
                    )}
                  </section>
                )}
            </article>

    { isPreview && (
      <InfoNote>
        Vista previa de cómo verá la ficha el rescatista al escanear tu
        QR.
      </InfoNote>
    )}

{/* f. Pie */ }
<footer className="pt-1 pb-3 text-center text-[12px] leading-[17px] text-[#475467]">
  <p>
    {lang === 'en' ? 'Last updated:' : 'Última actualización:'}{' '}
    {ficha.actualizadaEn}
  </p>
  <p className="font-medium text-[#101828]">
    {lang === 'en'
      ? 'User-declared data; not verified by medical personnel'
      : 'Datos declarados por el usuario; no verificados por personal médico'}
  </p>
</footer>
          </>
        )}
      </PublicLayout>
    </div>
  );
}
