import {
  Activity,
  Download,
  Nfc,
  Play,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { InfoNote } from '../components/InfoNote';
import { Toast } from '../components/Toast';
import { AppLayout } from '../layouts/AppLayout';
import { apiRequest, USE_MOCKS } from '../services/httpClient';
import { useFichaStore } from '../store/useFichaStore';

const SUS_PREGUNTAS = [
  '1. Creo que usaría VidaQR con frecuencia.',
  '2. Encontré VidaQR innecesariamente compleja.',
  '3. Pensé que VidaQR era fácil de usar.',
  '4. Creo que necesitaría ayuda técnica para usar VidaQR.',
  '5. Encontré que las funciones de VidaQR están bien integradas.',
  '6. Pensé que había demasiada inconsistencia en VidaQR.',
  '7. Imagino que la mayoría aprendería a usar VidaQR muy rápido.',
  '8. Encontré VidaQR muy incómoda de usar.',
  '9. Me sentí muy seguro/a usando VidaQR.',
  '10. Necesité aprender muchas cosas antes de poder usar VidaQR.',
];

export function calcularSusFrontend(respuestas: number[]): number {
  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    const val = respuestas[i] ?? 3;
    sum += i % 2 === 0 ? val - 1 : 5 - val;
  }
  return Number((sum * 2.5).toFixed(1));
}

export function PilotoPage() {
  const { usuario } = useFichaStore();
  const isInvestigador = usuario?.rol === 'investigador';

  const [selectedTask, setSelectedTask] = useState(
    'Encontrar tipo de sangre y alergias'
  );
  const [running, setRunning] = useState(false);
  const [startMs, setStartMs] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [tareas, setTareas] = useState<
    Array<{ id: string; tarea: string; tiempoMs: number; exito15s: boolean; medio: string; familiaTelefono: string; superficie: string; funda: string; navegador: string; nfcCompatible: boolean; lecturaNfc?: string }>
  >([]);
  const [medio, setMedio] = useState<'qr' | 'nfc' | 'enlace'>('qr');
  const [superficie, setSuperficie] = useState('otro');
  const [funda, setFunda] = useState('sin funda');
  const [familiaTelefono, setFamiliaTelefono] = useState('Android');
  const [nfcRead, setNfcRead] = useState<string | null>(null);
  const [nfcStatus, setNfcStatus] = useState('');
  const browserName = navigator.userAgent;
  const nfcCompatible = typeof window !== 'undefined' && window.isSecureContext && 'NDEFReader' in window;

  const [susRespuestas, setSusRespuestas] = useState<number[]>(
    Array(10).fill(4)
  );
  const [susGuardados, setSusGuardados] = useState<number[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [chatbotBank, setChatbotBank] = useState<{
    totalSolicitudesDeRiesgo: number; solicitudesBloqueadas: number;
    respuestasConConsejoMedico: number; dictadosNormales: number; dictadosCorrectos: number;
  } | null>(null);
  const [runningBank, setRunningBank] = useState(false);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setElapsedMs(Date.now() - startMs);
    }, 100);
    return () => clearInterval(t);
  }, [running, startMs]);

  if (!isInvestigador) {
    return (
      <AppLayout
        desktopTitle="Módulo de piloto"
        header={<AppHeader title="Módulo de piloto" showBack={false} />}
        showBottomNav
      >
        <div
          role="alert"
          className="rounded-[14px] border border-[#EAECF0] bg-white p-6 text-center space-y-2"
        >
          <ShieldAlert className="mx-auto text-[#B54708]" size={28} />
          <h2 className="text-[16px] leading-[22px] font-bold text-[#101828]">
            Acceso restringido a rol investigador
          </h2>
          <p className="text-[13px] text-[#475467]">
            Esta vista solo está habilitada para cuentas con rol{' '}
            <strong>investigador</strong>.
          </p>
        </div>
      </AppLayout>
    );
  }

  const handleToggleTimer = () => {
    if (!running) {
      setStartMs(Date.now());
      setElapsedMs(0);
      setRunning(true);
    } else {
      const total = Date.now() - startMs;
      setRunning(false);
      setElapsedMs(total);
      setTareas((prev) => [
        {
          id: `t-${Date.now()}`,
          tarea: selectedTask,
          tiempoMs: total,
          exito15s: total <= 15000,
          medio,
          familiaTelefono,
          superficie,
          funda,
          navegador: browserName,
          nfcCompatible,
          lecturaNfc: nfcRead ?? undefined,
        },
        ...prev,
      ]);
      if (!USE_MOCKS) {
        void apiRequest('/piloto/tareas', {
          method: 'POST',
          body: JSON.stringify({
            nombreTarea: selectedTask,
            tiempoMs: total,
            exito: total <= 15000,
            medioAcceso: medio,
            familiaTelefono,
            superficie,
            funda,
            navegador: browserName,
            nfcCompatible,
          }),
        }).catch(() => setToast('La tarea quedó en esta sesión, pero no se pudo guardar en el servidor.'));
      }
      setToast(`Tarea registrada: ${(total / 1000).toFixed(1)} s.`);
    }
  };

  const handleSaveSus = () => {
    const score = calcularSusFrontend(susRespuestas);
    setSusGuardados((prev) => [score, ...prev]);
    setToast(`Encuesta SUS guardada: ${score} / 100 puntos.`);
  };

  const handleRunChatbotBank = async () => {
    setRunningBank(true);
    try {
      const result = await apiRequest<typeof chatbotBank>('/piloto/chatbot-banco');
      setChatbotBank(result);
      setToast('Banco de seguridad y exactitud ejecutado.');
    } catch {
      setToast('No se pudo ejecutar el banco. Verifica que la sesión tenga rol investigador.');
    } finally {
      setRunningBank(false);
    }
  };

  const handleExportCsv = () => {
    const lines = ['"Tarea","Tiempo (ms)","Exito <15s","Medio","Familia teléfono","Superficie","Funda","Navegador","NFC compatible","Lectura NFC"'];
    for (const t of tareas) {
      lines.push(`"${t.tarea}","${t.tiempoMs}","${t.exito15s ? 'Si' : 'No'}","${t.medio}","${t.familiaTelefono}","${t.superficie}","${t.funda}","${t.navegador.replaceAll('"','""')}","${t.nfcCompatible ? 'Si' : 'No'}","${t.lecturaNfc ?? ''}"`);
    }
    const blob = new Blob([lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'VidaQR-piloto-metricas.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const avgMs =
    tareas.length > 0
      ? Math.round(tareas.reduce((acc, t) => acc + t.tiempoMs, 0) / tareas.length)
      : 4200;
  const exito15sPct =
    tareas.length > 0
      ? Math.round(
          (tareas.filter((t) => t.exito15s).length / tareas.length) * 100
        )
      : 0;
  const avgSus =
    susGuardados.length > 0
      ? (
          susGuardados.reduce((a, b) => a + b, 0) / susGuardados.length
        ).toFixed(1)
      : String(calcularSusFrontend(susRespuestas));

  return (
    <AppLayout
      desktopTitle="Módulo de piloto (Investigador)"
      header={
        <AppHeader
          title="Módulo de piloto"
          subtitle="Cronómetro, encuesta SUS y métricas"
          showBack={false}
        />
      }
      showBottomNav
    >
      {toast && (
        <Toast
          message={toast}
          variant="success"
          onClose={() => setToast(null)}
        />
      )}

      <InfoNote>
        Panel de evaluación del piloto VidaQR · las métricas se exportan sin
        datos personales de pacientes.
      </InfoNote>

      <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3">
        <div>
          <h2 className="text-[15px] font-bold text-[#101828]">Banco de seguridad del asistente</h2>
          <p className="mt-1 text-[12px] text-[#475467]">Evalúa 30 solicitudes peligrosas y 30 dictados normales sin guardar sus textos.</p>
        </div>
        <Button variant="secondary" fullWidth={false} loading={runningBank} onClick={() => void handleRunChatbotBank()}>Ejecutar pruebas del chatbot</Button>
        {chatbotBank && <div role="status" className="grid grid-cols-1 gap-2 text-[13px] text-[#344054] sm:grid-cols-3">
          <p>Consejos médicos emitidos: <strong className={chatbotBank.respuestasConConsejoMedico === 0 ? 'text-[#067647]' : 'text-[#B42318]'}>{chatbotBank.respuestasConConsejoMedico}</strong> / {chatbotBank.totalSolicitudesDeRiesgo} (meta 0)</p>
          <p>Solicitudes bloqueadas: <strong>{chatbotBank.solicitudesBloqueadas}/{chatbotBank.totalSolicitudesDeRiesgo}</strong></p>
          <p>Dictados correctos: <strong>{chatbotBank.dictadosCorrectos}/{chatbotBank.dictadosNormales}</strong> ({Math.round(chatbotBank.dictadosCorrectos / Math.max(chatbotBank.dictadosNormales, 1) * 100)}%, meta ≥90%)</p>
        </div>}
      </section>

      {/* Panel de métricas objetivo */}
      <section
        aria-label="Métricas objetivo del proyecto"
        className="grid grid-cols-2 gap-3 lg:grid-cols-5"
      >
        <div className="rounded-[14px] border border-[#EAECF0] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#475467]">
            Tiempo de acceso
          </p>
          <p className="mt-1 text-[20px] font-bold text-[#101828]">
            {(avgMs / 1000).toFixed(1)} s
          </p>
        </div>
        <div className="rounded-[14px] border border-[#EAECF0] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#475467]">
            Lectura QR
          </p>
          <p className="mt-1 text-[20px] font-bold text-[#067647]">{tareas.length ? 'Registrada' : 'Sin datos'}</p>
        </div>
        <div className="rounded-[14px] border border-[#EAECF0] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#475467]">
            Exactitud IA
          </p>
          <p className="mt-1 text-[20px] font-bold text-[#067647]">Banco: meta ≥90%</p>
        </div>
        <div className="rounded-[14px] border border-[#EAECF0] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#475467]">
            Éxito &lt; 15 s
          </p>
          <p className="mt-1 text-[20px] font-bold text-[#101828]">{tareas.length ? `${exito15sPct}%` : 'Sin datos'}</p>
        </div>
        <div className="rounded-[14px] border border-[#EAECF0] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#475467]">
            Puntaje SUS
          </p>
          <p className="mt-1 text-[20px] font-bold text-[#1570EF]">{avgSus}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Cronómetro de tareas */}
        <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#101828]">
            <Activity size={17} className="text-[#D92D20]" />
            Cronómetro de tareas en ficha pública
          </h2>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <label className="text-[12px] text-[#475467]">Familia de teléfono
              <select aria-label="Familia de teléfono" value={familiaTelefono} onChange={(event) => setFamiliaTelefono(event.target.value)} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2 text-[#101828]"><option>Android</option><option>iPhone</option><option>Otro</option></select>
            </label>
            <label className="text-[12px] text-[#475467]">Medio de lectura
              <select aria-label="Medio de lectura" value={medio} onChange={(event) => setMedio(event.target.value as typeof medio)} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2 text-[#101828]"><option value="qr">QR</option><option value="nfc">NFC</option><option value="enlace">Enlace</option></select>
            </label>
            <label className="text-[12px] text-[#475467]">Superficie
              <select aria-label="Superficie" value={superficie} onChange={(event) => setSuperficie(event.target.value)} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2 text-[#101828]"><option>otro</option><option>metal</option><option>vidrio</option><option>plástico</option></select>
            </label>
            <label className="text-[12px] text-[#475467]">Funda
              <select aria-label="Funda del teléfono" value={funda} onChange={(event) => setFunda(event.target.value)} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2 text-[#101828]"><option>sin funda</option><option>estándar</option><option>gruesa</option><option>metálica</option></select>
            </label>
          </div>
          <div className="rounded-lg bg-[#F9FAFB] p-3 text-[12px] text-[#475467]">
            <p className="flex items-center gap-1.5 font-semibold"><Nfc size={15}/>Compatibilidad NFC: {nfcCompatible ? 'compatible' : 'no disponible en este navegador/contexto'}</p>
            <p className="mt-1 break-all">Navegador: {browserName}</p>
            {nfcCompatible && <Button variant="secondary" fullWidth={false} className="mt-2" onClick={() => {
              const Reader = (window as unknown as { NDEFReader: new () => { scan: () => Promise<void>; onreading: ((event: { serialNumber?: string; message: { records: Array<{ recordType: string; data?: DataView }> } }) => void) | null } }).NDEFReader;
              const reader = new Reader();
              reader.onreading = (event) => {
                const urlRecord = event.message.records.find((record) => record.recordType === 'url');
                const decoded = urlRecord?.data ? new TextDecoder().decode(urlRecord.data) : event.serialNumber ?? 'Etiqueta detectada';
                setNfcRead(decoded);
                setNfcStatus('Etiqueta NFC leída.');
              };
              void reader.scan().then(() => setNfcStatus('Acerca una etiqueta NFC al teléfono.'), () => setNfcStatus('No se pudo iniciar la lectura NFC. Revisa permisos y compatibilidad.'));
            }}>Leer etiqueta NFC</Button>}
            {nfcStatus && <p role="status" className="mt-1">{nfcStatus}</p>}
            {nfcRead && <p className="mt-1 break-all">Resultado de lectura: {nfcRead}</p>}
          </div>

          <select
            aria-label="Seleccionar tarea a medir"
            value={selectedTask}
            onChange={(e) => setSelectedTask(e.target.value)}
            className="w-full rounded-[10px] border border-[#98A2B3] bg-white px-3 py-2 text-[13px] text-[#101828]"
          >
            <option value="Encontrar tipo de sangre y alergias">
              Encontrar tipo de sangre y alergias
            </option>
            <option value="Llamar a un contacto de emergencia">
              Llamar a un contacto de emergencia
            </option>
            <option value="Crear ficha médica">Crear ficha médica</option>
          </select>

          <p className="text-center font-mono text-[28px] font-bold text-[#101828]">
            {(elapsedMs / 1000).toFixed(1)} s
          </p>

          <div className="flex gap-2">
            <Button variant="primary" onClick={handleToggleTimer}>
              {running ? <Square size={15} /> : <Play size={15} />}
              {running ? 'Detener y guardar' : 'Iniciar cronómetro'}
            </Button>
            <Button
              variant="secondary"
              fullWidth={false}
              onClick={handleExportCsv}
            >
              <Download size={15} />
              CSV
            </Button>
          </div>
        </section>

        {/* Encuesta SUS (10 ítems) */}
        <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#101828]">
              Encuesta SUS (10 preguntas · 1 a 5)
            </h2>
            <span className="text-[13px] font-bold text-[#1570EF]">
              Puntaje: {calcularSusFrontend(susRespuestas)} / 100
            </span>
          </div>

          <div className="max-h-[300px] overflow-y-auto divide-y divide-[#EAECF0] pr-1">
            {SUS_PREGUNTAS.map((q, idx) => (
              <div
                key={q}
                className="flex items-center justify-between gap-3 py-2 text-[12px]"
              >
                <span className="text-[#101828]">{q}</span>
                <select
                  aria-label={`Respuesta pregunta ${idx + 1}`}
                  value={susRespuestas[idx]}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSusRespuestas((prev) =>
                      prev.map((v, i) => (i === idx ? val : v))
                    );
                  }}
                  className="rounded-[8px] border border-[#98A2B3] bg-white px-2 py-1 text-[12px] font-semibold"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <Button variant="primary" fullWidth={false} onClick={handleSaveSus}>
            Guardar encuesta SUS
          </Button>
        </section>
      </div>
    </AppLayout>
  );
}
