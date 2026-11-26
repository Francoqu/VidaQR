import { Activity, AlertTriangle, ArrowRight, Clock3, FileHeart, Plus, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { InfoNote } from '../components/InfoNote';
import { Skeleton } from '../components/Skeleton';
import { Toast } from '../components/Toast';
import { AppLayout } from '../layouts/AppLayout';
import { getHistorialAccesos } from '../services/accesosService';
import { getPerfilesCuenta, type PerfilCuenta } from '../services/perfilesService';
import { useFichaStore } from '../store/useFichaStore';
import type { AccesoHistorial } from '../types/ficha';

export function InicioPage() {
  const navigate = useNavigate();
  const nombre = useFichaStore((state) => state.ficha.nombre);
  const [perfiles, setPerfiles] = useState<PerfilCuenta[]>([]);
  const [actividad, setActividad] = useState<AccesoHistorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([getPerfilesCuenta(), getHistorialAccesos()])
      .then(([profileList, history]) => {
        if (!mounted) return;
        setPerfiles(profileList);
        setActividad(history);
      })
      .catch(() => {
        if (mounted) setToast('No se pudo actualizar el resumen de tu cuenta.');
      })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const average = useMemo(() => perfiles.length ? Math.round(perfiles.reduce((total, profile) => total + profile.porcentajeCompletado, 0) / perfiles.length) : 0, [perfiles]);
  const lastScan = actividad[0];
  const withoutContact = perfiles.filter((profile) => !profile.tieneContactoVinculado);
  const incomplete = perfiles.filter((profile) => profile.porcentajeCompletado < 50);

  const alerts = [
    ...withoutContact.map((profile) => ({
      id: `contact-${profile.id}`,
      title: `${profile.nombre}: falta un contacto vinculado`,
      detail: 'Vincula un contacto para que pueda recibir avisos de emergencia.',
      to: `/asistente?perfil=${encodeURIComponent(profile.id)}&paso=6`,
    })),
    ...incomplete.map((profile) => ({
      id: `complete-${profile.id}`,
      title: `${profile.nombre}: ficha por debajo del 50 %`,
      detail: `Tu ficha está al ${profile.porcentajeCompletado} %. Agrega los datos principales para que sea más útil.`,
      to: `/asistente?perfil=${encodeURIComponent(profile.id)}&paso=${profile.faltantes[0]?.paso ?? 1}`,
    })),
  ];

  return (
    <AppLayout showBottomNav desktopTitle="Inicio">
      <AppHeader title={`Hola, ${nombre.split(' ')[0] || 'bienvenido'}`} subtitle="Este es el estado de las fichas que registraste." showBack={false} />
      <div className="space-y-5">
        <section aria-label="Resumen de personas" className="grid gap-3 sm:grid-cols-3">
          <article className="rounded-[14px] border border-[#EAECF0] bg-white p-4"><div className="flex items-center gap-2 text-[13px] font-semibold text-[#475467]"><Users size={17} className="text-[#D92D20]" />Personas registradas</div>{loading ? <Skeleton className="mt-3 h-8 w-16" /> : <p className="mt-2 text-[28px] font-bold text-[#101828]">{perfiles.length}<span className="ml-1 text-[14px] font-medium text-[#667085]">/ 5</span></p>}</article>
          <article className="rounded-[14px] border border-[#EAECF0] bg-white p-4"><div className="flex items-center gap-2 text-[13px] font-semibold text-[#475467]"><FileHeart size={17} className="text-[#D92D20]" />Completitud promedio</div>{loading ? <Skeleton className="mt-3 h-8 w-20" /> : <p className="mt-2 text-[28px] font-bold text-[#101828]">{average}<span className="text-[17px]"> %</span></p>}</article>
          <article className="rounded-[14px] border border-[#EAECF0] bg-white p-4"><div className="flex items-center gap-2 text-[13px] font-semibold text-[#475467]"><Clock3 size={17} className="text-[#D92D20]" />Último escaneo</div>{loading ? <Skeleton className="mt-3 h-8 w-28" /> : <p className="mt-2 text-[17px] font-bold text-[#101828]">{lastScan ? `${lastScan.fecha} · ${lastScan.hora}` : 'Sin escaneos todavía'}</p>}</article>
        </section>

        {alerts.length > 0 && <section aria-label="Alertas de fichas" className="space-y-2">{alerts.map((alert) => <article key={alert.id} className="flex flex-col gap-3 rounded-[14px] border border-[#FEDF89] bg-[#FFFAEB] p-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-2.5"><AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#B54708]" /><div><h2 className="text-[14px] font-bold text-[#7A2E0E]">{alert.title}</h2><p className="mt-0.5 text-[13px] leading-5 text-[#93370D]">{alert.detail}</p></div></div><button type="button" onClick={() => navigate(alert.to)} className="inline-flex min-h-[44px] shrink-0 items-center gap-1 self-start rounded-[9px] px-2 text-[13px] font-semibold text-[#B54708] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]">Resolver <ArrowRight size={15} /></button></article>)}</section>}

        <section aria-label="Accesos directos" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <button type="button" onClick={() => navigate('/mi-qr')} className="flex min-h-[116px] items-center gap-4 rounded-[14px] border border-[#EAECF0] bg-white p-5 text-left transition-colors hover:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"><span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FEF3F2] text-[#D92D20]"><Users size={21} /></span><span><strong className="block text-[15px] text-[#101828]">Ver personas y QR</strong><span className="mt-1 block text-[13px] text-[#475467]">Abre, completa o administra sus fichas.</span></span></button>
          <button type="button" onClick={() => navigate('/asistente')} className="flex min-h-[116px] items-center gap-4 rounded-[14px] border border-[#EAECF0] bg-white p-5 text-left transition-colors hover:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"><span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FEF3F2] text-[#D92D20]"><Plus size={21} /></span><span><strong className="block text-[15px] text-[#101828]">Registrar otra persona</strong><span className="mt-1 block text-[13px] text-[#475467]">Crea una ficha y un QR nuevos.</span></span></button>
          <button type="button" onClick={() => navigate('/historial')} className="flex min-h-[116px] items-center gap-4 rounded-[14px] border border-[#EAECF0] bg-white p-5 text-left transition-colors hover:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"><span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EFF8FF] text-[#1570EF]"><Activity size={21} /></span><span><strong className="block text-[15px] text-[#101828]">Historial de accesos</strong><span className="mt-1 block text-[13px] text-[#475467]">Consulta escaneos y avisos recientes.</span></span></button>
        </section>

        <section aria-labelledby="activity-title" className="rounded-[14px] border border-[#EAECF0] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3"><div><h2 id="activity-title" className="text-[16px] font-bold text-[#101828]">Actividad reciente</h2><p className="mt-1 text-[13px] text-[#475467]">Últimos accesos a tus fichas.</p></div><button type="button" onClick={() => navigate('/historial')} className="min-h-[44px] rounded-[8px] px-2 text-[13px] font-semibold text-[#1570EF] underline underline-offset-2">Ver historial</button></div>
          {loading ? <div className="mt-4 space-y-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></div> : actividad.length ? <ul className="mt-3 divide-y divide-[#EAECF0]">{actividad.slice(0, 4).map((item) => <li key={item.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-2.5"><span aria-hidden="true" className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7] text-[#475467]"><Activity size={16} /></span><div><p className="text-[13px] font-semibold text-[#101828]">{item.ubicacionAproximada}</p><p className="mt-0.5 text-[12px] text-[#667085]">{item.dispositivo}{item.medio ? ` · ${item.medio.toUpperCase()}` : ''}</p></div></div><time className="pl-10 text-[12px] text-[#667085] sm:pl-0">{item.fecha} · {item.hora}</time></li>)}</ul> : <InfoNote className="mt-4">Todavía no se registran escaneos. Cuando alguien abra un QR, su acceso aparecerá aquí.</InfoNote>}
        </section>
      </div>
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </AppLayout>
  );
}
