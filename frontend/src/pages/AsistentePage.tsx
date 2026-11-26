import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { CedulaVerificationCard } from '../components/CedulaVerificationCard';
import { ChatBubble } from '../components/ChatBubble';
import { ChatInputBar } from '../components/ChatInputBar';
import { InfoNote } from '../components/InfoNote';
import { Modal } from '../components/Modal';
import { ProgressBar } from '../components/ProgressBar';
import { QuickReplyChips } from '../components/QuickReplyChips';
import { SummaryRow } from '../components/SummaryRow';
import { WarningNote } from '../components/WarningNote';
import { PASOS_ASISTENTE } from '../config/pasosAsistente';
import { useSpeechDictation } from '../hooks/useSpeechDictation';
import { estructurar, type StructuredExtraction } from '../services/iaService';
import { createEmptyFicha, useFichaStore } from '../store/useFichaStore';
import type { Alergia, ChatMessage, ContactoEmergencia, QuickReplyChipOption } from '../types/ficha';

export function AsistentePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { draftStepNumber } = useFichaStore();
  const rawParam = searchParams.get('paso');
  const stepParam = rawParam !== null
    ? Number(rawParam)
    : searchParams.get('nuevo') === '1' ? 1 : draftStepNumber || 3;

  const stepIndex = useMemo(() => {
    const idx = PASOS_ASISTENTE.findIndex(
      (s) => s.stepNumber === stepParam
    );
    return idx >= 0 ? idx : 2;
  }, [stepParam]);

  if (searchParams.get('modo') === 'actualizacion') {
    return <AsistenteActualizacionView />;
  }

  if (stepParam === 0) {
    return (
      <AsistenteCedulaStepView
        continuar={searchParams.get('continuar') === '1'}
        onGoToStep={(paso) => setSearchParams({ paso: String(paso) })}
      />
    );
  }

  return (
    <AsistenteStepView
      key={PASOS_ASISTENTE[stepIndex].stepNumber}
      stepIndex={stepIndex}
    />
  );
}

function AsistenteActualizacionView() {
  const navigate = useNavigate();
  const {
    ficha,
    addAlergia,
    addMedicamento,
    removeAlergia,
    removeMedicamento,
    updateFichaField,
  } = useFichaStore();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'update-welcome',
      sender: 'bot',
      text: 'Cuéntame qué cambió en tu ficha. Te mostraré la propuesta antes de guardarla.',
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [pending, setPending] = useState<StructuredExtraction['propuestaActualizacion']>();
  const [iaError, setIaError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, pending, isTyping]);

  const handleAnswer = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isTyping) return;
    setMessages((prev) => [...prev, { id: `update-u-${Date.now()}`, sender: 'user', text }]);
    setInputValue('');
    setPending(undefined);
    setIaError(null);
    setIsTyping(true);
    try {
      const result = await estructurar(text, 4, {
        modo: 'actualizacion',
        contexto: {
          alergiasActuales: ficha.alergias.map((item) => item.nombre),
          medicamentosActuales: ficha.medicamentos.map((item) => item.nombre),
        },
      });
      setPending(result.propuestaActualizacion);
      setMessages((prev) => [...prev, {
        id: `update-b-${Date.now()}`,
        sender: 'bot',
        text: result.reply,
      }]);
    } catch {
      setIaError('No pudimos interpretar el cambio. Puedes seguir editando la ficha manualmente.');
    } finally {
      setIsTyping(false);
    }
  }, [ficha.alergias, ficha.medicamentos, isTyping]);

  const clearAndExit = () => {
    setMessages([]);
    setPending(undefined);
    setInputValue('');
    navigate('/inicio');
  };

  const confirmPendingChange = () => {
    if (!pending) return;
    if (pending.entidad === 'medicamento') {
      if (pending.accion === 'quitar' || pending.accion === 'cambiar') {
        const index = ficha.medicamentos.findIndex(
          (item) => item.nombre.toLocaleLowerCase('es-EC') === pending.nombre.toLocaleLowerCase('es-EC') ||
            item.nombre.toLocaleLowerCase('es-EC') === pending.antes?.toLocaleLowerCase('es-EC')
        );
        if (index >= 0) removeMedicamento(index);
      }
      if (pending.accion === 'agregar' || pending.accion === 'cambiar') {
        addMedicamento({
          nombre: pending.despues ?? pending.nombre,
          ...(pending.dosis ? { dosis: pending.dosis } : {}),
          ...(pending.frecuencia ? { frecuencia: pending.frecuencia } : {}),
        });
      }
    } else if (pending.entidad === 'alergia') {
      if (pending.accion === 'quitar' || pending.accion === 'cambiar') {
        const index = ficha.alergias.findIndex(
          (item) => item.nombre.toLocaleLowerCase('es-EC') === (pending.antes ?? pending.nombre).toLocaleLowerCase('es-EC')
        );
        if (index >= 0) removeAlergia(index);
      }
      if (pending.accion === 'agregar' || pending.accion === 'cambiar') {
        const allergy: Alergia = {
          nombre: pending.despues ?? pending.nombre,
          reaccion: pending.reaccion,
          gravedad: 'moderada',
          grave: false,
        };
        addAlergia(allergy);
      }
    } else if (pending.entidad === 'contacto' && pending.telefono) {
      const current = ficha.contactosEmergencia[0] ?? ficha.contactoEmergencia;
      const replacement: ContactoEmergencia = {
        ...current,
        nombre: pending.nombre,
        parentesco: pending.parentesco ?? current.parentesco,
        telefono: pending.telefono,
      };
      updateFichaField('contactosEmergencia', [
        replacement,
        ...ficha.contactosEmergencia.slice(1),
      ]);
    }
    clearAndExit();
  };

  const { isListening, speechNotice, toggleDictation } = useSpeechDictation(
    useCallback((transcript: string) => setInputValue(transcript), [])
  );
  const contactoActual = ficha.contactosEmergencia[0] ?? ficha.contactoEmergencia;
  const beforeText = pending?.antes ?? (pending?.entidad === 'contacto'
    ? `${contactoActual.nombre || 'Sin nombre'} · ${contactoActual.telefono || 'Sin teléfono'}`
    : 'No registrado');
  const afterText = pending?.despues ?? (pending?.accion === 'quitar' ? 'Se quitará de la ficha' : pending?.nombre ?? '');

  return (
    <div className="min-h-[100dvh] h-[100dvh] w-full overflow-hidden bg-[#F2F4F7] flex flex-col">
      <div className="mx-auto flex h-full w-full max-w-[1440px] flex-1 overflow-hidden lg:gap-8 lg:p-8 xl:gap-10 xl:p-10">
        <div className="flex h-full w-full flex-col overflow-hidden bg-white lg:w-[68%] lg:rounded-[20px] lg:border lg:border-[#EAECF0] lg:shadow-[0_18px_48px_rgba(16,24,40,0.08)]">
          <AppHeader
            title="Actualizar mi ficha"
            subtitle="Revisa cada cambio antes de guardarlo"
            onBack={clearAndExit}
          />
          <InfoNote>
            La conversación vive solo mientras esta pantalla esté abierta. Confirmar guarda el cambio en tu borrador; publicar la ficha es un paso aparte.
          </InfoNote>
          <main ref={scrollRef} aria-live="polite" aria-label="Actualización de ficha" className="flex-1 overflow-y-auto px-4 py-3">
            <div className="mx-auto max-w-[640px] space-y-3">
              {messages.map((msg) => <ChatBubble key={msg.id} message={msg} />)}
              {isTyping && <p role="status" className="text-[13px] text-[#475467]">Revisando el cambio…</p>}
              {iaError && <p role="alert" className="rounded-[12px] bg-[#FEF3F2] p-3 text-[13px] text-[#B42318]">{iaError}</p>}
              {pending && (
                <section aria-label="Propuesta de cambio" className="rounded-[14px] border border-[#B2DDFF] bg-[#F5FAFF] p-4">
                  <h2 className="text-[15px] font-bold text-[#101828]">Antes → Después</h2>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-[10px] bg-white p-3">
                      <p className="text-[11px] font-semibold text-[#667085]">ANTES</p>
                      <p className="mt-1 text-[14px] text-[#344054]">{beforeText}</p>
                    </div>
                    <div className="rounded-[10px] bg-white p-3">
                      <p className="text-[11px] font-semibold text-[#667085]">DESPUÉS</p>
                      <p className="mt-1 text-[14px] font-semibold text-[#101828]">{afterText}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-[12px] text-[#475467]">El cambio irá a tu borrador y no se publicará todavía.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="primary" fullWidth={false} onClick={confirmPendingChange}>Confirmar cambio</Button>
                    <Button variant="secondary" fullWidth={false} onClick={clearAndExit}>Cancelar</Button>
                  </div>
                </section>
              )}
            </div>
          </main>
          <ChatInputBar
            value={inputValue}
            onChange={setInputValue}
            onSend={() => void handleAnswer(inputValue)}
            onMicClick={toggleDictation}
            isListening={isListening}
            speechNotice={speechNotice}
            placeholder="Ej. ya no tomo metformina"
          />
        </div>
        <aside className="hidden lg:flex lg:w-[40%] lg:flex-col">
          <div className="rounded-[14px] border border-[#EAECF0] bg-white p-5 space-y-2">
            <h2 className="text-[15px] font-bold text-[#101828]">Cambios seguros</h2>
            <p className="text-[13px] leading-[19px] text-[#475467]">Si la ficha no contiene el medicamento o el nombre es dudoso, te pediremos aclararlo. Nada se guarda hasta que confirmes.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function AsistenteCedulaStepView({
  continuar,
  onGoToStep,
}: {
  continuar?: boolean;
  onGoToStep: (paso: number) => void;
}) {
  const navigate = useNavigate();
  const ficha = useFichaStore((state) => state.ficha);
  const reduceMotion = useReducedMotion();
  const [showCedulaForm, setShowCedulaForm] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 's0-m1',
      sender: 'bot',
      text: '¿Eres de Ecuador? Puedo completar tus datos con tu cédula.',
    },
  ]);

  const handleSkip = () => onGoToStep(1);

  return (
    <div className="min-h-[100dvh] h-[100dvh] w-full overflow-hidden bg-[#F2F4F7] flex flex-col">
      <div className="mx-auto flex h-full w-full max-w-[1440px] flex-1 overflow-hidden lg:gap-8 lg:p-8 xl:gap-10 xl:p-10">
        <div className="flex h-full w-full flex-col overflow-hidden bg-white lg:w-[68%] lg:rounded-[20px] lg:border lg:border-[#EAECF0] lg:shadow-[0_18px_48px_rgba(16,24,40,0.08)]">
          <header className="safe-top shrink-0 border-b border-[#EAECF0] bg-white px-4 py-3 lg:px-7">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label="Volver a la pantalla anterior"
                onClick={() => navigate('/comenzar')}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#101828] transition-colors duration-150 hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"
              >
                <ArrowLeft size={20} aria-hidden="true" />
              </button>
              <h1 className="min-w-0 truncate text-[18px] leading-[22px] font-bold text-[#101828]">
                Antes de empezar
              </h1>
              <Badge variant="warning">Opcional</Badge>
            </div>
            <p className="pl-[52px] text-[13px] leading-[19px] text-[#475467]">
              Consulta de cédula · Ecuador
            </p>
          </header>

          <main
            aria-live="polite"
            aria-label="Paso opcional de cédula ecuatoriana"
            className="flex-1 overflow-y-auto px-4 py-6 lg:flex lg:flex-col lg:justify-center lg:px-10 lg:py-10"
          >
            <div className="mx-auto w-full max-w-[520px] space-y-4">
              {continuar && (
                <InfoNote>
                  Continuar donde ibas: retomaste tu borrador guardado en el servidor.
                </InfoNote>
              )}
              {messages.map((msg) => (
                <ChatBubble key={msg.id} message={msg} />
              ))}

              {!showCedulaForm && (
                <p className="pl-9 text-[13px] leading-[19px] text-[#475467]">
                  Es opcional y toma menos de un minuto.
                </p>
              )}

              <AnimatePresence mode="wait" initial={false}>
                {!showCedulaForm ? (
                  <motion.div
                    key="cedula-choice"
                    initial={{ opacity: 0, y: reduceMotion ? 0 : 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reduceMotion ? 0 : -4 }}
                    transition={{ duration: reduceMotion ? 0 : 0.18 }}
                    className="mx-auto grid w-full max-w-[420px] grid-cols-1 gap-3 pt-1 sm:grid-cols-2"
                  >
                    <Button
                      variant="primary"
                      className="min-h-[48px]"
                      onClick={() => setShowCedulaForm(true)}
                    >
                      Sí, usar mi cédula
                    </Button>
                    <Button
                      variant="secondary"
                      className="min-h-[48px]"
                      onClick={handleSkip}
                    >
                      Omitir por ahora
                    </Button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="cedula-form"
                    initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
                    transition={{ duration: reduceMotion ? 0 : 0.2 }}
                  >
                    <CedulaVerificationCard
                      presentation="step-zero"
                      compact
                      onComplete={() => {
                        setMessages((prev) => [
                          ...prev,
                          {
                            id: `b0-done-${Date.now()}`,
                            sender: 'bot',
                            text: 'Listo, completé tus datos',
                          },
                        ]);
                        setTimeout(() => onGoToStep(2), 450);
                      }}
                      onSkip={handleSkip}
                      onBackToChoice={() => setShowCedulaForm(false)}
                      skipLabel="Omitir y escribir mis datos"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </main>
        </div>

        <aside className="hidden lg:flex lg:w-[32%] lg:flex-col lg:justify-center">
          <div className="rounded-[14px] border border-[#EAECF0] bg-white p-6 shadow-[0_2px_8px_rgba(16,24,40,0.04)] xl:p-7">
            <h2 className="text-[18px] leading-[24px] font-bold text-[#101828]">
              Tu ficha hasta ahora
            </h2>
            <p className="mt-1 text-[13px] leading-[19px] text-[#475467]">
              Revisarás y completarás estos datos antes de publicar tu ficha.
            </p>
            <dl className="mt-5 divide-y divide-[#EAECF0] rounded-[12px] border border-[#EAECF0] px-4">
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="text-[13px] text-[#475467]">Nombre</dt>
                <dd className="text-right text-[13px] font-semibold text-[#101828]">{ficha.nombre || 'Pendiente'}</dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="text-[13px] text-[#475467]">Tipo de sangre</dt>
                <dd className="text-right text-[13px] font-semibold text-[#101828]">{ficha.tipoSangre || 'Pendiente'}</dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="text-[13px] text-[#475467]">Alergias</dt>
                <dd className="text-right text-[13px] font-semibold text-[#101828]">{ficha.alergias.length ? ficha.alergias.map((item) => item.nombre).join(', ') : 'Pendiente'}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}

function AsistenteStepView({ stepIndex }: { stepIndex: number }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo');
  const isNewProfile = searchParams.get('nuevo') === '1';
  const {
    ficha,
    perfilActivoId,
    setDraftStepNumber,
    confirmAndSaveFicha,
    createProfileDraft,
    isSaving,
    error: saveError,
    updateFichaField,
    addAlergia,
    addMedicamento,
    addCondicion,
    addContacto,
  } = useFichaStore();

  const currentStep = PASOS_ASISTENTE[stepIndex];
  const [subStepIndex, setSubStepIndex] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>(
    currentStep.initialMessages
  );
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [iaError, setIaError] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const createdProfileRef = useRef(!isNewProfile);
  const emptyProfileView = useMemo(() => createEmptyFicha(), []);
  const displayFicha = isNewProfile ? emptyProfileView : ficha;
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isNewProfile) setDraftStepNumber(currentStep.stepNumber);
  }, [currentStep.stepNumber, isNewProfile, setDraftStepNumber]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, isTyping]);

  const currentSubStep =
    currentStep.subSteps[subStepIndex] ??
    currentStep.subSteps[currentStep.subSteps.length - 1];

  const handleAnswer = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isTyping) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        sender: 'user',
        text,
      };

      setMessages((prev) => [...prev, userMsg]);
      setInputValue('');
      setIaError(null);
      setIsTyping(true);

      try {
        const structured = await estructurar(text, currentStep.stepNumber);

        if (isNewProfile && !createdProfileRef.current && currentStep.stepNumber === 1) {
          const newPerfilId = await createProfileDraft({
            nombre: structured.nombre || text,
            parentescoTitular: 'Familiar',
          });
          if (!newPerfilId) {
            throw new Error('No pudimos crear una persona nueva. Revisa el límite de cinco perfiles e intenta de nuevo.');
          }
          createdProfileRef.current = true;
          setSearchParams({ perfil: newPerfilId, paso: '1' });
        }

        if (structured.nombre) updateFichaField('nombre', structured.nombre);
        if (structured.tipoSangre)
          updateFichaField('tipoSangre', structured.tipoSangre);
        if (structured.alergias)
          structured.alergias.forEach((al) => addAlergia(al));
        if (structured.medicamentos)
          structured.medicamentos.forEach((med) => addMedicamento(med));
        if (structured.condiciones)
          structured.condiciones.forEach((c) => addCondicion(c));
        if (structured.contacto) {
          if (ficha.contactosEmergencia.length === 0) {
            updateFichaField('contactosEmergencia', [structured.contacto]);
          } else {
            addContacto(structured.contacto);
          }
        }
        if (structured.seguro) {
          updateFichaField('seguroMedico', {
            ...ficha.seguroMedico,
            ...structured.seguro,
            declarado: true,
          });
        }

        if (currentStep.stepNumber === 8 && text !== 'Omitir') {
          const lower = text.toLowerCase();
          if (lower.includes('marcapasos') || lower.includes('bomba')) {
            const actual = ficha.dispositivosMedicos ?? [];
            updateFichaField('dispositivosMedicos', [...actual, { nombre: text }]);
          } else if (lower.includes('donante: sí') || lower === 'sí') {
            updateFichaField('donanteOrganos', 'si');
          } else if (lower.includes('donante: no') || lower === 'no') {
            updateFichaField('donanteOrganos', 'no');
          } else {
            updateFichaField('instruccionesRescatista', text.slice(0, 280));
          }
        }

        setIsTyping(false);

        if (structured.suggestsCriticalMedication && currentStep.stepNumber === 4) {
          setMessages((prev) => [
            ...prev,
            {
              id: `b-crit-${Date.now()}`,
              sender: 'bot',
              text: `Detectamos ${structured.suggestsCriticalMedication}, que suele ser crítico en emergencias. Lo marcamos como crítico; puedes ajustarlo en cualquier momento.`,
            },
          ]);
        }

        if (structured.asksReactionForMedicationAllergy) {
          setMessages((prev) => [
            ...prev,
            {
              id: `b-ask-${Date.now()}`,
              sender: 'bot',
              text: `${structured.reply} ¿Qué te pasa si tomas ${structured.asksReactionForMedicationAllergy}?`,
            },
          ]);
          return;
        }

        const hasMoreSubSteps = subStepIndex + 1 < currentStep.subSteps.length;
        if (hasMoreSubSteps && text !== 'No' && text !== 'Omitir') {
          const nextSub = currentStep.subSteps[subStepIndex + 1];
          setMessages((prev) => [
            ...prev,
            {
              id: `b-${Date.now() + 1}`,
              sender: 'bot',
              text: nextSub.botPrompt,
            },
          ]);
          setSubStepIndex((prev) => prev + 1);
          return;
        }

        if (returnTo) {
          navigate(returnTo);
          return;
        }

        const nextStep = PASOS_ASISTENTE[stepIndex + 1];
        if (nextStep && nextStep.stepNumber < 9) {
          setMessages((prev) => [
            ...prev,
            {
              id: `b-${Date.now() + 1}`,
              sender: 'bot',
              text: `${structured.reply} Continuemos con ${nextStep.title.toLowerCase()}.`,
            },
          ]);
          setTimeout(() => {
            setSearchParams({ paso: String(nextStep.stepNumber) });
          }, 260);
        } else {
          setReviewOpen(true);
        }
      } catch {
        setIsTyping(false);
        setIaError(
          'No pudimos conectar con el asistente en este momento. Puedes continuar usando el formulario clásico.'
        );
      }
    },
    [
      addAlergia,
      addCondicion,
      addContacto,
      addMedicamento,
      currentStep.stepNumber,
      currentStep.subSteps,
      createProfileDraft,
      ficha.contactosEmergencia.length,
      ficha.seguroMedico,
      isTyping,
      isNewProfile,
      navigate,
      perfilActivoId,
      returnTo,
      setSearchParams,
      stepIndex,
      subStepIndex,
      updateFichaField,
    ]
  );

  const handleChipSelect = (chip: QuickReplyChipOption) => {
    void handleAnswer(chip.value);
  };

  const { isListening, speechNotice, toggleDictation } = useSpeechDictation(
    useCallback((transcript: string) => {
      setInputValue(transcript);
    }, [])
  );

  const handleBack = () => {
    if (stepIndex > 0) {
      const prev = PASOS_ASISTENTE[stepIndex - 1];
      setSearchParams({ paso: String(prev.stepNumber) });
    } else {
      navigate('/comenzar');
    }
  };

  const handleConfirmAndGenerate = async () => {
    const saved = await confirmAndSaveFicha(perfilActivoId || undefined);
    if (saved) navigate(perfilActivoId ? `/qr/${encodeURIComponent(perfilActivoId)}` : '/mi-qr');
  };

  const alergiaPrincipal = displayFicha.alergias[0];
  const medPrincipal = displayFicha.medicamentos[0];
  const contactoPrincipal =
    displayFicha.contactosEmergencia[0] ?? displayFicha.contactoEmergencia;

  return (
    <div className="min-h-[100dvh] h-[100dvh] w-full bg-[#F9FAFB] flex flex-col overflow-hidden">
      <div className="mx-auto flex h-full w-full max-w-[1100px] flex-1 overflow-hidden lg:gap-6 lg:p-6">
        {/* Columna izquierda (60% en PC, 100% en móvil): Chat */}
        <div className="flex h-full w-full flex-col overflow-hidden bg-white lg:w-[60%] lg:rounded-[14px] lg:border lg:border-[#EAECF0] lg:shadow-xs">
          <AppHeader
            title={currentStep.title}
            subtitle={currentStep.subtitle}
            onBack={handleBack}
          />

          <ProgressBar
            currentStep={currentStep.stepNumber}
            totalSteps={currentStep.totalSteps}
            label={currentStep.title}
          />

          <div className="flex items-center justify-end border-b border-[#EAECF0] bg-white px-4 pb-2">
            <Link
              to="/formulario"
              className="text-[12px] font-semibold text-[#1570EF] underline underline-offset-2"
            >
              Llenar con formulario
            </Link>
          </div>

          <main
            ref={scrollRef}
            aria-live="polite"
            aria-label="Conversación con el asistente médico"
            className="flex-1 overflow-y-auto px-4 py-3"
          >
            <div className="mx-auto max-w-[640px] space-y-3">
              {searchParams.get('continuar') === '1' && (
                <InfoNote>
                  Continuar donde ibas: retomaste tu borrador guardado en el servidor.
                </InfoNote>
              )}
              {messages.map((msg) => (
                <ChatBubble key={msg.id} message={msg} />
              ))}

              {isTyping && (
                <div className="flex items-center gap-2 text-[13px] text-[#475467]">
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D92D20] text-[12px] font-bold text-white"
                  >
                    V
                  </span>
                  <span className="rounded-[16px] bg-[#F2F4F7] px-3.5 py-2">
                    escribiendo…
                  </span>
                </div>
              )}

              {iaError && (
                <div
                  role="alert"
                  className="rounded-[14px] border border-[#D92D20]/30 bg-[#FEF3F2] p-3.5 space-y-2.5"
                >
                  <p className="text-[13px] leading-[19px] text-[#101828]">
                    {iaError}
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => navigate('/formulario')}
                  >
                    Llenar con formulario
                  </Button>
                </div>
              )}

              {currentSubStep && !isTyping && (
                <div className="pt-1">
                  <QuickReplyChips
                    chips={currentSubStep.chips}
                    onSelect={handleChipSelect}
                  />
                </div>
              )}

              {currentStep.infoNote && (
                <InfoNote className="mt-2">{currentStep.infoNote}</InfoNote>
              )}
            </div>
          </main>

          <div aria-live="polite" className="sr-only">
            {isListening ? 'Escuchando dictado por voz' : ''}
          </div>

          <div className="shrink-0 border-t border-[#EAECF0] bg-white px-4 py-2.5">
            <div className="mx-auto flex max-w-[640px] flex-col gap-1.5">
              <Button
                variant="primary"
                disabled={!displayFicha.nombre.trim() || isSaving}
                onClick={() => setReviewOpen(true)}
                className="min-h-[48px]"
              >
                Generar QR
              </Button>
              {!displayFicha.nombre.trim() && <p className="text-center text-[12px] text-[#667085]">Escribe el nombre para continuar.</p>}
              {displayFicha.nombre.trim() && <p className="text-center text-[12px] text-[#667085]">Puedes completar los demás datos después.</p>}
            </div>
          </div>

          <ChatInputBar
            value={inputValue}
            onChange={setInputValue}
            onSend={() => void handleAnswer(inputValue)}
            onMicClick={toggleDictation}
            isListening={isListening}
            placeholder={currentSubStep?.placeholder}
            speechNotice={speechNotice}
          />
        </div>

        {/* Columna derecha (40% en PC): Tarjeta sticky "Tu ficha hasta ahora" */}
        <aside
          aria-label="Tu ficha hasta ahora"
          className="hidden lg:block lg:w-[40%] lg:overflow-y-auto"
        >
          <div className="sticky top-0 rounded-[14px] border border-[#EAECF0] bg-white p-5 shadow-xs">
            <h2 className="text-[16px] font-bold text-[#101828]">
              Tu ficha hasta ahora
            </h2>
            <p className="mt-0.5 text-[12px] text-[#475467]">
              Se actualiza en vivo con tus respuestas
            </p>
            <div className="mt-3 divide-y divide-[#EAECF0]">
              <SummaryRow
                label="Nombre"
                value={displayFicha.nombre || 'No declarado'}
                mutedValue={!displayFicha.nombre}
                onEdit={() => setSearchParams({ paso: '1' })}
              />
              <SummaryRow
                label="Tipo de sangre"
                value={displayFicha.tipoSangre || 'No declarado'}
                mutedValue={!displayFicha.tipoSangre}
                onEdit={() => setSearchParams({ paso: '2' })}
              />
              <SummaryRow
                label="Alergias"
                value={alergiaPrincipal ? alergiaPrincipal.nombre : 'No declarado'}
                mutedValue={!alergiaPrincipal}
                badge={
                  alergiaPrincipal?.grave ? (
                    <Badge variant="danger">
                      GRAVE · {alergiaPrincipal.reaccion ?? 'reacción severa'}
                    </Badge>
                  ) : undefined
                }
                onEdit={() => setSearchParams({ paso: '3' })}
              />
              <SummaryRow
                label="Medicamentos"
                value={
                  medPrincipal
                    ? `${medPrincipal.nombre} ${medPrincipal.dosis ?? ''}`.trim()
                    : 'No declarado'
                }
                mutedValue={!medPrincipal}
                onEdit={() => setSearchParams({ paso: '4' })}
              />
              <SummaryRow
                label="Condiciones"
                value={displayFicha.condiciones.join(', ') || 'No declarado'}
                mutedValue={displayFicha.condiciones.length === 0}
                onEdit={() => setSearchParams({ paso: '5' })}
              />
              <SummaryRow
                label="Contacto"
                value={
                  contactoPrincipal?.nombre
                    ? `${contactoPrincipal.nombre} · ${contactoPrincipal.telefono}`
                    : 'No declarado'
                }
                mutedValue={!contactoPrincipal?.nombre}
                onEdit={() => setSearchParams({ paso: '6' })}
              />
            </div>
          </div>
        </aside>
      </div>
      <Modal open={reviewOpen} title="Revisa tu ficha" onClose={() => setReviewOpen(false)}>
        <div className="max-h-[min(62dvh,560px)] space-y-3 overflow-y-auto">
          <p className="text-[13px] leading-5 text-[#475467]">Confirma estos datos para generar el QR. Los campos vacíos aparecerán como No declarado.</p>
          <section aria-label="Resumen para confirmar" className="divide-y divide-[#EAECF0] rounded-[12px] border border-[#EAECF0] px-3">
            <SummaryRow label="Nombre" value={displayFicha.nombre || 'No declarado'} mutedValue={!displayFicha.nombre} />
            <SummaryRow label="Tipo de sangre" value={displayFicha.tipoSangre || 'No declarado'} mutedValue={!displayFicha.tipoSangre} />
            <SummaryRow label="Alergias" value={displayFicha.alergias.map((item) => item.nombre).join(', ') || 'No declarado'} mutedValue={!displayFicha.alergias.length} />
            <SummaryRow label="Medicamentos" value={displayFicha.medicamentos.map((item) => `${item.nombre}${item.dosis ? ` · ${item.dosis}` : ''}`).join(', ') || 'No declarado'} mutedValue={!displayFicha.medicamentos.length} />
            <SummaryRow label="Condiciones" value={displayFicha.condiciones.join(', ') || 'No declarado'} mutedValue={!displayFicha.condiciones.length} />
            <SummaryRow label="Contacto" value={displayFicha.contactoEmergencia.nombre ? `${displayFicha.contactoEmergencia.nombre} · ${displayFicha.contactoEmergencia.telefono}` : 'No declarado'} mutedValue={!displayFicha.contactoEmergencia.nombre} />
            <SummaryRow label="Seguro médico" value={displayFicha.seguroMedico.declarado ? `${displayFicha.seguroMedico.aseguradora} · ${displayFicha.seguroMedico.poliza}` : 'No declarado'} mutedValue={!displayFicha.seguroMedico.declarado} />
          </section>
          {displayFicha.contactosEmergencia.length === 0 && <WarningNote>Puedes añadir un contacto después. La ficha y el QR no se bloquearán.</WarningNote>}
          <p className="text-[12px] text-[#475467]">Se enviará una invitación a: {displayFicha.contactosEmergencia.map((contacto) => contacto.nombre).filter(Boolean).join(', ') || 'nadie por ahora'}.</p>
          {saveError && <p role="alert" className="rounded-[10px] bg-[#FEF3F2] p-3 text-[13px] text-[#B42318]">{saveError}</p>}
          <Button variant="primary" loading={isSaving} disabled={!displayFicha.nombre.trim()} onClick={() => void handleConfirmAndGenerate()}>Confirmar y generar QR</Button>
          <Button variant="secondary" disabled={isSaving} onClick={() => setReviewOpen(false)}>Seguir editando</Button>
        </div>
      </Modal>
    </div>
  );
}
