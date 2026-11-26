import {
  AlertTriangle, Check, Clipboard, CreditCard, Download, ExternalLink,
  HardHat, HeartPulse, LockKeyhole, Nfc, RefreshCw, Smartphone,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Checkbox } from '../components/Checkbox';
import { InfoNote } from '../components/InfoNote';
import { Modal } from '../components/Modal';
import { Skeleton } from '../components/Skeleton';
import { SummaryRow } from '../components/SummaryRow';
import { Toast } from '../components/Toast';
import { WarningNote } from '../components/WarningNote';
import { QR_USE_FORMATS, getMinimumWarning, type QrUseId } from '../config/qrFormats';
import type { StickerTemplateId } from '../config/stickerTemplates';
import { AppLayout } from '../layouts/AppLayout';
import { getFicha } from '../services/fichaService';
import { apiRequest, USE_MOCKS } from '../services/httpClient';
import { deactivateQr, listQrs, regenerateQr } from '../services/qrService';
import { useFichaStore } from '../store/useFichaStore';
import type { FichaMedica, QrInfo } from '../types/ficha';
import { createNfcUrl, getNfcRecommendation, getNfcUrlLength } from '../utils/nfc';

interface PerfilResumen {
  id: string;
  nombre: string;
  parentescoTitular?: string;
  porcentajeCompletado?: number;
  porcentaje_completado?: number;
  faltantes?: Array<{ campo?: string; etiqueta?: string; paso?: number; step?: number }>;
  cambiosSinPublicar?: boolean;
  cambios_sin_publicar?: boolean;
  estadoQr?: 'activo' | 'inactivo' | 'sin_qr';
}

function formatSizeLabel(widthCm: number, heightCm: number) {
  return `${widthCm.toFixed(1).replace('.', ',')} × ${heightCm.toFixed(1).replace('.', ',')} cm`;
}

function useIcon(id: QrUseId) {
  if (id === 'casco' || id === 'moto') return <HardHat size={18} aria-hidden="true" />;
  if (id === 'cartera') return <CreditCard size={18} aria-hidden="true" />;
  if (id === 'fondo') return <Smartphone size={18} aria-hidden="true" />;
  if (id === 'auto') return <ExternalLink size={18} aria-hidden="true" />;
  return <QrCodeIcon />;
}

function QrCodeIcon() { return <HeartPulse size={18} aria-hidden="true" />; }

export function QrPerfilPage() {
  const { perfilId = '' } = useParams();
  const navigate = useNavigate();
  const store = useFichaStore();
  const [ficha, setFicha] = useState<FichaMedica | null>(null);
  const [qr, setQr] = useState<QrInfo | null>(null);
  const [perfil, setPerfil] = useState<PerfilResumen | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [useId, setUseId] = useState<QrUseId>('casco');
  const [includeNfc, setIncludeNfc] = useState(false);
  const [includeCritical, setIncludeCritical] = useState(false);
  const [customWidth, setCustomWidth] = useState(4);
  const [customHeight, setCustomHeight] = useState(4);
  const [wallpaperSize, setWallpaperSize] = useState<'1080x1920' | '1170x2532' | '1290x2796'>('1080x1920');
  const [modal, setModal] = useState<'regenerate' | 'deactivate' | 'publish' | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    const load = async () => {
      try {
        if (USE_MOCKS) {
          const profile = store.perfiles.find((item) => item.id === perfilId);
          if (!profile && store.perfilActivoId !== perfilId) {
            throw new Error('No encontramos esta persona en tu cuenta.');
          }
          const currentFicha = profile?.ficha ?? store.ficha;
          const currentQr = profile?.qrs?.find((item) => item.activo) ?? profile?.qrs?.[0]
            ?? store.qrs.find((item) => item.activo) ?? store.qrInfo;
          if (!live) return;
          const hasContact = Boolean(currentFicha.contactosEmergencia[0]?.nombre ?? currentFicha.contactoEmergencia.nombre);
          setPerfil({ id: perfilId, nombre: profile?.nombre ?? currentFicha.nombre, porcentajeCompletado: profile?.esPrincipal ? 72 : 10, faltantes: [...(!hasContact ? [{ etiqueta: 'Contacto de emergencia', paso: 6 }] : []), { etiqueta: 'Seguro médico', paso: 7 }, { etiqueta: 'Otros datos', paso: 8 }], cambiosSinPublicar: store.tieneCambiosSinPublicar, estadoQr: currentQr.activo ? 'activo' : 'inactivo' });
          setFicha(currentFicha);
          setQr(currentQr);
          return;
        }
        const [profileList, fetchedFicha, fetchedQrs] = await Promise.all([
          apiRequest<{ perfiles: PerfilResumen[] }>('/perfiles'),
          getFicha({ perfilId }),
          listQrs({ perfilId }),
        ]);
        if (!live) return;
        const currentProfile = profileList.perfiles.find((item) => item.id === perfilId);
        if (!currentProfile) throw new Error('No encontramos esta persona en tu cuenta.');
        setPerfil(currentProfile);
        setFicha(fetchedFicha as FichaMedica);
        setQr(fetchedQrs[0] ?? null);
      } catch (cause) {
        if (live) setError(cause instanceof Error ? cause.message : 'No pudimos cargar la ficha.');
      } finally {
        if (live) setLoading(false);
      }
    };
    void load();
    return () => { live = false; };
  }, [perfilId]);

  const completion = perfil?.porcentajeCompletado ?? perfil?.porcentaje_completado ?? 0;
  const unsaved = perfil?.cambiosSinPublicar ?? perfil?.cambios_sin_publicar ?? Boolean((ficha as FichaMedica & { tieneCambiosSinPublicar?: boolean })?.tieneCambiosSinPublicar);
  const selectedUse = QR_USE_FORMATS.find((item) => item.id === useId)!;
  const dimensions = useMemo(() => {
    if (useId === 'personalizado') return { widthCm: customWidth, heightCm: customHeight };
    if (selectedUse.minimumMm) return { widthCm: selectedUse.minimumMm.width / 10, heightCm: selectedUse.minimumMm.height / 10 };
    return { widthCm: 5.4, heightCm: 9.6 };
  }, [customHeight, customWidth, selectedUse, useId]);
  const minimumWarning = getMinimumWarning(useId, dimensions.widthCm, dimensions.heightCm);
  const shortUrl = qr?.shortUrl ?? '';
  const fullUrl = qr?.fullUrl ?? '';
  const nfcUrl = useMemo(() => fullUrl ? createNfcUrl(fullUrl) : '', [fullUrl]);
  const nfcLength = nfcUrl ? getNfcUrlLength(nfcUrl) : { bytes: 0, fits: false };
  const recommendation = getNfcRecommendation(useId === 'fondo' ? 'celular' : useId === 'personalizado' ? 'otro' : useId === 'cartera' ? 'billetera' : useId);
  const bloodAllergy = includeCritical;
  const graveAllergy = ficha?.alergias?.find((item) => item.grave)?.nombre;
  const active = Boolean(qr?.activo && (perfil?.estadoQr !== 'inactivo'));

  const handleCopy = async () => {
    if (!nfcUrl) return;
    try {
      await navigator.clipboard.writeText(nfcUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { setFeedback('No se pudo copiar. Selecciona y copia el enlace manualmente.'); }
  };

  const handleDownloadPdf = async () => {
    if (!qr || !ficha) return;
    const templateId: StickerTemplateId = useId === 'personalizado' ? 'casco' : selectedUse.templateId!;
    try {
      const { downloadStickerPdf } = await import('../utils/qrExport');
      await downloadStickerPdf('vidaqr-profile-svg', {
        shortUrl: qr.shortUrl, fullUrl: qr.fullUrl, nfcUrl, nombre: ficha.nombre,
        tipoSangre: ficha.tipoSangre, alergiaGrave: graveAllergy,
        includeCriticalData: bloodAllergy, includeBlood: bloodAllergy, includeAllergy: bloodAllergy,
        templateId, includeNfc,
        ...(useId === 'personalizado' ? { customSizeMm: { width: customWidth * 10, height: customHeight * 10 } } : {}),
      });
      setFeedback('PDF descargado con el tamaño seleccionado.');
    } catch { setFeedback('No se pudo generar el PDF. Intenta de nuevo.'); }
  };

  const handleDownloadWallpaper = async () => {
    if (!qr || !ficha) return;
    try {
      const [width, height] = wallpaperSize.split('x').map(Number);
      const { generateLockscreenImage } = await import('../utils/qrExport');
      const { dataUrl } = await generateLockscreenImage('vidaqr-profile-svg', { shortUrl: qr.shortUrl, nombre: ficha.nombre, ...(bloodAllergy && ficha.tipoSangre ? { tipoSangre: ficha.tipoSangre } : {}), ...(bloodAllergy && graveAllergy ? { alergiaGrave: graveAllergy } : {}), width, height });
      const anchor = document.createElement('a'); anchor.href = dataUrl; anchor.download = `VidaQR-${width}x${height}.png`; anchor.click();
      setFeedback('Imagen descargada.');
    } catch { setFeedback('No se pudo generar la imagen. Intenta de nuevo.'); }
  };

  const performQrAction = async (action: 'regenerate' | 'deactivate') => {
    if (!qr) return;
    setBusy(true);
    try {
      if (action === 'regenerate') {
        setQr(await regenerateQr(qr));
        setPerfil((current) => current ? { ...current, estadoQr: 'activo' } : current);
      } else {
        await deactivateQr(qr.id);
        setQr({ ...qr, activo: false, desactivadoEn: 'Hoy' });
        setPerfil((current) => current ? { ...current, estadoQr: 'inactivo' } : current);
      }
      setModal(null);
      setFeedback(action === 'regenerate' ? 'QR regenerado. Reemplaza los adhesivos anteriores.' : 'QR desactivado.');
    } catch { setFeedback('No se pudo completar la acción. Intenta de nuevo.'); }
    finally { setBusy(false); }
  };

  const publishChanges = async () => {
    if (!ficha) return;
    setBusy(true);
    try {
      const { confirmFichaAtomic } = await import('../services/fichaService');
      const savedFicha = await confirmFichaAtomic(ficha, { perfilId });
      useFichaStore.setState((current) => ({
        ficha: savedFicha as FichaMedica,
        fichaConfirmada: true,
        tieneCambiosSinPublicar: false,
        perfiles: current.perfiles.map((item) => item.id === perfilId
          ? { ...item, nombre: savedFicha.nombre, ficha: savedFicha as FichaMedica }
          : item),
      }));
      setFicha(savedFicha as FichaMedica);
      setPerfil((current) => current ? { ...current, cambiosSinPublicar: false, cambios_sin_publicar: false } : current);
      setModal(null);
      setFeedback('Cambios publicados.');
    } catch { setFeedback('No se pudieron publicar los cambios.'); }
    finally { setBusy(false); }
  };

  if (loading) return <AppLayout showBottomNav desktopTitle="Tu código QR"><AppHeader title="Tu código QR" /><div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]"><Skeleton className="h-[420px]" /><Skeleton className="h-[420px]" /></div></AppLayout>;
  if (error || !ficha) return <AppLayout showBottomNav desktopTitle="Tu código QR"><AppHeader title="Tu código QR" /><section className="mx-auto max-w-[680px] rounded-[16px] border border-[#EAECF0] bg-white p-6"><WarningNote>{error || 'No encontramos la ficha de esta persona.'}</WarningNote><div className="mt-4 flex flex-wrap gap-2"><Button variant="secondary" onClick={() => navigate('/inicio')}>Volver al inicio</Button><Button onClick={() => window.location.reload()}>Reintentar</Button></div></section></AppLayout>;

  return (
    <AppLayout showBottomNav desktopTitle="Tu código QR">
      <AppHeader title={`QR de ${ficha.nombre}`} subtitle="Un mismo QR para todas tus etiquetas y formatos" />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <section aria-label="Diseño y descarga del QR" className="min-w-0 space-y-4">
          <div className="rounded-[16px] border border-[#EAECF0] bg-white p-4 shadow-xs sm:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="text-[18px] font-bold text-[#101828]">Vista previa</h2><p className="mt-1 text-[13px] text-[#475467]">Elige dónde lo usarás. Tu QR sigue siendo el mismo.</p></div>
              {!active && <Badge variant="warning">QR desactivado</Badge>}
            </div>
            {!active && <WarningNote className="mb-4">Este QR no abre la ficha hasta que lo regeneres.</WarningNote>}
            <div className="mx-auto max-w-[620px] rounded-[16px] border border-dashed border-[#D0D5DD] bg-[#F9FAFB] p-3 sm:p-5">
              <div className="mx-auto max-w-[420px]" style={{ width: useId === 'fondo' ? 'min(100%, 280px)' : '100%' }}>
                <div className="overflow-hidden rounded-[14px] border border-[#EAECF0] bg-white shadow-xs">
                  <div className="flex items-center justify-between gap-2 bg-[#D92D20] px-3 py-2 text-white"><span className="text-[11px] font-bold tracking-wide">EMERGENCIA MÉDICA – ESCANEE AQUÍ</span>{includeNfc && <Nfc size={16} aria-label="Incluye NFC" />}</div>
                  <div className="p-3 text-center sm:p-4">
                    <p className="mb-1 truncate text-[14px] font-bold text-[#101828]">{ficha.nombre}</p>
                    {(bloodAllergy && (ficha.tipoSangre || graveAllergy)) && <p className="mb-2 text-[11px] font-semibold text-[#B42318]">{ficha.tipoSangre ? `Sangre ${ficha.tipoSangre}` : ''}{ficha.tipoSangre && graveAllergy ? ' · ' : ''}{graveAllergy ? `Alergia grave: ${graveAllergy}` : ''}</p>}
                    <div className={`mx-auto w-fit rounded-[10px] border border-[#EAECF0] bg-white p-2 ${!active ? 'opacity-60' : ''}`}><QRCodeSVG id="vidaqr-profile-svg" data-correction-level="H" aria-label="Código QR de emergencia" value={qr?.fullUrl || `https://${qr?.shortUrl || 'vidaqr.ec'}`} level="H" size={useId === 'fondo' ? 220 : useId === 'cartera' ? 160 : 192} includeMargin bgColor="#FFFFFF" fgColor="#000000" /></div>
                    <p className="mt-2 text-[11px] font-semibold text-[#475467]">{fullUrl ? new URL(fullUrl).host : 'vidaqr.ec'}</p>
                    <p className="mt-0.5 break-all text-[11px] text-[#475467]">{shortUrl}</p>
                  </div>
                </div>
                <p className="mt-2 text-center text-[12px] text-[#475467]">Formato: {selectedUse.label}{useId === 'personalizado' ? ` · ${formatSizeLabel(customWidth, customHeight)}` : ''}</p>
              </div>
            </div>
            <fieldset className="mt-5">
              <legend className="mb-3 text-[14px] font-bold text-[#101828]">Formato de descarga</legend>
            <div role="radiogroup" aria-label="Uso del QR" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                {QR_USE_FORMATS.map((format, index) => <button key={format.id} type="button" role="radio" aria-checked={useId === format.id} tabIndex={useId === format.id ? 0 : -1} onClick={() => setUseId(format.id)} onKeyDown={(event) => { if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return; event.preventDefault(); const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1; const next = (index + direction + QR_USE_FORMATS.length) % QR_USE_FORMATS.length; setUseId(QR_USE_FORMATS[next]!.id); event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus(); }} className={`flex min-h-[92px] flex-col items-start gap-2 rounded-[12px] border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF] ${useId === format.id ? 'border-[#D92D20] bg-[#FEF3F2]' : 'border-[#EAECF0] bg-white hover:bg-[#F9FAFB]'}`}><span className="text-[#D92D20]">{useIcon(format.id)}</span><span className="text-[12px] font-bold text-[#101828]">{format.label}</span><span className="text-[11px] leading-4 text-[#475467]">{format.size}</span></button>)}
              </div>
            </fieldset>
            <div className="mt-3 flex items-start gap-2 text-[12px] text-[#475467]"><Check size={15} className="mt-0.5 shrink-0 text-[#039855]" /><p><strong className="text-[#344054]">Material sugerido:</strong> {selectedUse.material}</p></div>
            {useId === 'personalizado' && <div className="mt-4 grid grid-cols-2 gap-3"><label className="text-[13px] font-semibold text-[#344054]">Ancho (cm)<input aria-label="Ancho personalizado en cm" type="number" min="1" max="30" step="0.1" value={customWidth} onChange={(e) => setCustomWidth(Number(e.target.value))} className="mt-1 h-11 w-full rounded-[10px] border border-[#D0D5DD] px-3 text-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]" /></label><label className="text-[13px] font-semibold text-[#344054]">Alto (cm)<input aria-label="Alto personalizado en cm" type="number" min="1" max="30" step="0.1" value={customHeight} onChange={(e) => setCustomHeight(Number(e.target.value))} className="mt-1 h-11 w-full rounded-[10px] border border-[#D0D5DD] px-3 text-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]" /></label></div>}
            {minimumWarning && <WarningNote className="mt-3">{minimumWarning}</WarningNote>}
            <div className="mt-4 grid gap-1.5 sm:grid-cols-2"><Checkbox id="qr-include-nfc" checked={includeNfc} onChange={(e) => setIncludeNfc(e.target.checked)} label="Incluir ícono NFC en el diseño" /><Checkbox id="qr-include-health" checked={includeCritical} onChange={(e) => setIncludeCritical(e.target.checked)} label="Imprimir tipo de sangre y alergia grave" /></div>
            <WarningNote className="mt-2">Los datos de salud impresos quedan visibles aunque desactives el QR.</WarningNote>
            {useId === 'fondo' ? <div className="mt-4 flex flex-col gap-2 sm:flex-row"><label className="sr-only" htmlFor="wallpaper-size">Resolución del fondo</label><select id="wallpaper-size" value={wallpaperSize} onChange={(e) => setWallpaperSize(e.target.value as typeof wallpaperSize)} className="h-[49px] rounded-[12px] border border-[#D0D5DD] bg-white px-3 text-[14px] text-[#101828]"><option value="1080x1920">1080 × 1920 · estándar</option><option value="1170x2532">1170 × 2532 · iPhone</option><option value="1290x2796">1290 × 2796 · alta resolución</option></select><Button onClick={handleDownloadWallpaper}><Download size={17} />Descargar imagen</Button></div> : <Button className="mt-4" onClick={handleDownloadPdf} disabled={!qr || !active}><Download size={17} />Descargar PDF</Button>}
          </div>

          <section className="rounded-[16px] border border-[#EAECF0] bg-white p-4 sm:p-5" aria-labelledby="nfc-title">
            <div className="flex items-start gap-3"><span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF8FF] text-[#1570EF]"><Nfc size={19} /></span><div className="min-w-0 flex-1"><h2 id="nfc-title" className="text-[16px] font-bold text-[#101828]">Etiqueta NFC</h2><p className="mt-1 break-all text-[13px] text-[#475467]">{nfcUrl || 'El enlace se mostrará cuando haya un QR activo.'}</p></div><Button fullWidth={false} variant="secondary" disabled={!nfcUrl || !nfcLength.fits} onClick={handleCopy}><Clipboard size={15} />{copied ? 'Copiado' : 'Copiar enlace'}</Button></div>
            {nfcUrl && <div className="mt-3 flex flex-wrap gap-2"><Badge variant={nfcLength.fits ? 'danger' : 'warning'}>{nfcLength.bytes}/137 bytes</Badge>{!nfcLength.fits && <span role="alert" className="text-[12px] text-[#B42318]">El enlace supera el límite de esta etiqueta NFC.</span>}</div>}
            <InfoNote className="mt-3">Usa una app lectora/escritora NFC, crea un registro NDEF de tipo URL y guarda el enlace anterior. Después bloquea la etiqueta contra escritura para evitar cambios accidentales.</InfoNote>
            <p className="mt-3 text-[12px] leading-5 text-[#475467]"><strong className="text-[#344054]">Recomendación para {selectedUse.label.toLowerCase()}:</strong> {recommendation.label}</p>
            {useId === 'fondo' && <p className="mt-1 text-[12px] text-[#475467]">En celular no hace falta añadir una etiqueta NFC.</p>}
          </section>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-4">
          <section className="rounded-[16px] border border-[#EAECF0] bg-white p-5 shadow-xs" aria-labelledby="profile-title">
            <div className="flex items-start justify-between gap-3"><div><p className="text-[12px] font-semibold text-[#475467]">Tu ficha</p><h2 id="profile-title" className="mt-1 text-[20px] font-bold text-[#101828]">{perfil?.nombre ?? ficha.nombre}</h2></div><Badge variant={active ? 'danger' : 'warning'}>{active ? 'QR activo' : perfil?.estadoQr === 'sin_qr' || !qr ? 'QR sin generar' : 'QR desactivado'}</Badge></div>
            <div className="mt-5"><div className="mb-2 flex justify-between text-[13px] font-semibold text-[#344054]"><span>Tu ficha está al {completion} %</span><span>{completion}%</span></div><div role="progressbar" aria-label={`Tu ficha está al ${completion} %`} aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100} aria-live="polite" className="h-2 overflow-hidden rounded-full bg-[#EAECF0]"><div className="h-full rounded-full bg-[#D92D20] transition-[width] duration-200" style={{ width: `${Math.max(0, Math.min(100, completion))}%` }} /></div></div>
            <div className="mt-4"><h3 className="text-[13px] font-bold text-[#344054]">Puedes completar</h3>{(perfil?.faltantes?.length ?? 0) > 0 ? <ul className="mt-2 space-y-2">{perfil!.faltantes!.map((item, index) => { const step = item.paso ?? item.step ?? 1; return <li key={`${item.campo ?? item.etiqueta}-${index}`} className="flex items-center justify-between gap-2 text-[13px] text-[#475467]"><span>{item.etiqueta ?? item.campo ?? 'Dato pendiente'}</span><Link to={`/asistente?perfil=${encodeURIComponent(perfilId)}&paso=${step}`} className="inline-flex min-h-[44px] items-center rounded-[8px] px-2 font-semibold text-[#1570EF] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]">Completar</Link></li>; })}</ul> : <p className="mt-2 text-[13px] text-[#475467]">No hay datos pendientes.</p>}</div>
            {unsaved && <div className="mt-4 space-y-2 rounded-[12px] border border-[#FEDF89] bg-[#FFFAEB] p-3"><p className="flex items-center gap-2 text-[13px] font-semibold text-[#B54708]"><AlertTriangle size={16} />Tienes cambios sin publicar</p><Button onClick={() => setModal('publish')}>Publicar cambios</Button></div>}
          </section>
          <section className="space-y-2 rounded-[16px] border border-[#EAECF0] bg-white p-4" aria-label="Acciones del QR">
            <Button variant="secondary" onClick={() => navigate(`/e/${encodeURIComponent(qr?.token ?? perfilId)}?simulacro=1`)}><Smartphone size={17} />Probar mi QR</Button>
            <Button variant="secondary" onClick={() => navigate(`/e/${encodeURIComponent(qr?.token ?? perfilId)}`)}><ExternalLink size={17} />Ver como rescatista</Button>
            <Button variant="secondary" onClick={() => setModal('regenerate')} disabled={!qr}><RefreshCw size={17} />Regenerar QR</Button>
            {active && <Button variant="danger-link" onClick={() => setModal('deactivate')}><LockKeyhole size={17} />Desactivar QR</Button>}
          </section>
          <p className="px-1 text-[12px] leading-5 text-[#667085]">Una persona tiene un QR. Casco, cartera, auto y fondo son solo formatos de descarga.</p>
        </aside>
      </div>

      <Modal open={modal === 'regenerate'} title="¿Regenerar el QR?" onClose={() => setModal(null)}><p className="text-[14px] leading-5 text-[#475467]">El código anterior dejará de funcionar. Tendrás que reemplazar todos los adhesivos y tarjetas que ya imprimiste.</p><div className="mt-4 flex flex-col gap-2"><Button loading={busy} onClick={() => void performQrAction('regenerate')}>Regenerar y reemplazar</Button><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button></div></Modal>
      <Modal open={modal === 'deactivate'} title="¿Desactivar este QR?" onClose={() => setModal(null)}><WarningNote>La ficha dejará de abrirse al escanear este código. Los datos impresos seguirán visibles en el adhesivo.</WarningNote><div className="mt-4 flex flex-col gap-2"><Button loading={busy} onClick={() => void performQrAction('deactivate')}>Desactivar QR</Button><Button variant="secondary" onClick={() => setModal(null)}>Conservar activo</Button></div></Modal>
      <Modal open={modal === 'publish'} title="Revisa los cambios de tu ficha" onClose={() => setModal(null)}><p className="text-[14px] leading-5 text-[#475467]">Confirma la información de {ficha.nombre} antes de publicarla.</p><div className="mt-3 max-h-[min(62vh,560px)] overflow-y-auto rounded-[12px] border border-[#EAECF0] bg-white px-3"><SummaryRow label="Nombre" value={ficha.nombre || 'No declarado'} mutedValue={!ficha.nombre} /><SummaryRow label="Tipo de sangre" value={ficha.tipoSangre || 'No declarado'} mutedValue={!ficha.tipoSangre || ficha.tipoSangre === 'No declarado'} /><SummaryRow label="Alergias" value={ficha.alergias.map((item) => `${item.nombre}${item.grave ? ' (grave)' : ''}`).join(', ') || 'No declarado'} mutedValue={!ficha.alergias.length} /><SummaryRow label="Medicamentos" value={ficha.medicamentos.map((item) => `${item.nombre}${item.dosis ? ` · ${item.dosis}` : ''}`).join(', ') || 'No declarado'} mutedValue={!ficha.medicamentos.length} /><SummaryRow label="Condiciones" value={ficha.condiciones.join(', ') || 'No declarado'} mutedValue={!ficha.condiciones.length} /><SummaryRow label="Contacto de emergencia" value={ficha.contactosEmergencia[0]?.nombre ? `${ficha.contactosEmergencia[0].nombre} · ${ficha.contactosEmergencia[0].telefono}` : 'No declarado'} mutedValue={!ficha.contactosEmergencia[0]?.nombre} /><SummaryRow label="Seguro médico" value={ficha.seguroMedico.declarado ? ficha.seguroMedico.aseguradora : 'No declarado'} mutedValue={!ficha.seguroMedico.declarado} /><SummaryRow label="Otros datos" value={[...(ficha.dispositivosMedicos ?? []).map((item) => item.nombre), ficha.donanteOrganos && ficha.donanteOrganos !== 'no_declarado' ? `Donante: ${ficha.donanteOrganos}` : '', ficha.instruccionesRescatista ?? ''].filter(Boolean).join(', ') || 'No declarado'} mutedValue={!ficha.dispositivosMedicos?.length && ficha.donanteOrganos === 'no_declarado' && !ficha.instruccionesRescatista} /></div><div className="mt-4 flex flex-col gap-2"><Button loading={busy} onClick={() => void publishChanges()}>Confirmar y publicar</Button><Button variant="secondary" onClick={() => { setModal(null); navigate(`/asistente?perfil=${encodeURIComponent(perfilId)}`); }}>Revisar ficha</Button></div></Modal>
      {feedback && <Toast message={feedback} onClose={() => setFeedback(null)} />}
    </AppLayout>
  );
}
