import {
  CheckCircle2, CircleDashed, Ellipsis, FileHeart, Plus, QrCode, XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { Skeleton } from '../components/Skeleton';
import { Toast } from '../components/Toast';
import { WarningNote } from '../components/WarningNote';
import { AppLayout } from '../layouts/AppLayout';
import { eliminarPerfilCuenta, getPerfilesCuenta, type PerfilCuenta } from '../services/perfilesService';
import { USE_MOCKS } from '../services/httpClient';
import { useFichaStore } from '../store/useFichaStore';

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function QrState({ state }: { state: PerfilCuenta['estadoQr'] }) {
  if (state === 'activo') return <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#067647]"><CheckCircle2 size={17} aria-hidden="true" />Activo</span>;
  if (state === 'inactivo') return <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#B42318]"><XCircle size={17} aria-hidden="true" />Desactivado</span>;
  return <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#667085]"><CircleDashed size={17} aria-hidden="true" />Sin generar</span>;
}

export function MiQrPage() {
  const navigate = useNavigate();
  const removePerfilLocal = useFichaStore((state) => state.removePerfilLocal);
  const [perfiles, setPerfiles] = useState<PerfilCuenta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [selectedDelete, setSelectedDelete] = useState<PerfilCuenta | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const atLimit = perfiles.length >= 5;
  const canCreate = !loading && !error && !atLimit;

  const refreshProfiles = async () => {
    setLoading(true);
    setError('');
    try {
      setPerfiles(await getPerfilesCuenta());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos cargar las personas de tu cuenta.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refreshProfiles(); }, []);

  const confirmDelete = async () => {
    if (!selectedDelete) return;
    setDeleting(true);
    try {
      await eliminarPerfilCuenta(selectedDelete.id);
      if (USE_MOCKS) removePerfilLocal(selectedDelete.id);
      setPerfiles((current) => current.filter((profile) => profile.id !== selectedDelete.id));
      setSelectedDelete(null);
      setToast(`${selectedDelete.nombre} fue eliminado de tu cuenta.`);
    } catch (cause) {
      setToast(cause instanceof Error ? cause.message : 'No se pudo eliminar a esta persona.');
    } finally {
      setDeleting(false);
    }
  };

  const createProfile = () => navigate('/asistente?nuevo=1&paso=1');

  return (
    <AppLayout showBottomNav desktopTitle="Personas y QR">
      <AppHeader title="Personas y QR" subtitle="Una ficha y un QR para cada persona" />
      <div className="space-y-5">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-[13px] text-[#475467]">Aquí están las personas que registraste tú.</p><h2 className="mt-1 text-[22px] font-bold text-[#101828]">Personas registradas <span className="text-[#667085]">{loading ? '' : `(${perfiles.length}/5)`}</span></h2></div>
          <div className="flex flex-col gap-1"><Button onClick={createProfile} disabled={!canCreate}><Plus size={18} />Nuevo QR</Button>{atLimit && <p className="max-w-[260px] text-[12px] text-[#B54708]">Ya registraste las 5 personas permitidas por cuenta.</p>}</div>
        </section>

        {error && <div className="space-y-3"><WarningNote>{error}</WarningNote><Button variant="secondary" fullWidth={false} onClick={() => void refreshProfiles()}>Intentar de nuevo</Button></div>}

        {loading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-[250px]" />)}</div> : !error && perfiles.length === 0 ? (
          <section className="rounded-[16px] border border-[#EAECF0] bg-white px-6 py-10 text-center"><span aria-hidden="true" className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF3F2] text-[#D92D20]"><FileHeart size={25} /></span><h3 className="mt-4 text-[17px] font-bold text-[#101828]">Aún no tienes fichas registradas</h3><p className="mx-auto mt-1 max-w-[390px] text-[13px] leading-5 text-[#475467]">Crea una ficha por persona. Después podrás descargar su QR en el formato que necesites.</p><div className="mt-5"><Button className="mx-auto" fullWidth={false} onClick={createProfile}><Plus size={18} />Crear mi primera ficha</Button></div></section>
        ) : !error ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {perfiles.map((profile) => {
              const firstMissing = profile.faltantes[0];
              const role = profile.esPrincipal ? 'Tú' : profile.parentescoTitular || 'Familiar';
              return <article key={profile.id} className="relative flex min-h-[258px] flex-col rounded-[16px] border border-[#EAECF0] bg-white p-5 shadow-xs">
                <div className="flex items-start gap-3 pr-9"><div aria-hidden="true" className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-full bg-[#FEF3F2] text-[15px] font-bold text-[#B42318]">{initials(profile.nombre)}</div><div className="min-w-0 flex-1"><p className="truncate text-[17px] font-bold text-[#101828]">{profile.nombre}</p><p className="mt-0.5 text-[13px] text-[#475467]">{role}</p></div></div>
                <div className="mt-5"><div className="mb-1.5 flex items-center justify-between gap-3"><span className="text-[13px] font-semibold text-[#344054]">{profile.porcentajeCompletado} % completo</span><span className="text-[12px] text-[#667085]">Ficha médica</span></div><div role="progressbar" aria-label={`${profile.nombre}: ${profile.porcentajeCompletado} % completo`} aria-valuenow={profile.porcentajeCompletado} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-[#EAECF0]"><div className="h-full rounded-full bg-[#D92D20] transition-[width] duration-200" style={{ width: `${Math.max(0, Math.min(100, profile.porcentajeCompletado))}%` }} /></div></div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><QrState state={profile.estadoQr} />{profile.cambiosSinPublicar && <Badge variant="warning">Cambios sin publicar</Badge>}</div>
                <div className="mt-auto flex flex-wrap gap-2 pt-5"><Button className="flex-1" onClick={() => navigate(`/qr/${encodeURIComponent(profile.id)}`)}><QrCode size={17} />Ver QR</Button><Button variant="secondary" className="flex-1" onClick={() => navigate(firstMissing ? `/asistente?perfil=${encodeURIComponent(profile.id)}&paso=${firstMissing.paso}` : `/asistente?perfil=${encodeURIComponent(profile.id)}`)}>Completar</Button></div>
                <div className="absolute right-4 top-4"><button type="button" aria-label={`Más opciones para ${profile.nombre}`} aria-expanded={menuOpen === profile.id} onClick={() => setMenuOpen(menuOpen === profile.id ? null : profile.id)} className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#475467] hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"><Ellipsis size={20} /></button>{menuOpen === profile.id && <div role="menu" className="absolute right-0 z-20 mt-1 w-48 rounded-[12px] border border-[#EAECF0] bg-white p-1.5 shadow-lg"><Link role="menuitem" to={`/asistente?perfil=${encodeURIComponent(profile.id)}`} onClick={() => setMenuOpen(null)} className="flex min-h-[42px] items-center rounded-[8px] px-3 text-[13px] font-medium text-[#344054] hover:bg-[#F9FAFB]">Editar ficha</Link><button type="button" role="menuitem" onClick={() => { setSelectedDelete(profile); setMenuOpen(null); }} className="flex min-h-[42px] w-full items-center rounded-[8px] px-3 text-left text-[13px] font-semibold text-[#B42318] hover:bg-[#FEF3F2]">Eliminar persona</button></div>}</div>
              </article>;
            })}
            {canCreate && <button type="button" onClick={createProfile} className="flex min-h-[258px] flex-col items-center justify-center gap-3 rounded-[16px] border-2 border-dashed border-[#D0D5DD] bg-[#F9FAFB] px-5 text-center text-[#475467] transition-colors hover:border-[#D92D20] hover:bg-[#FEF3F2]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"><span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#D92D20]"><Plus size={22} /></span><span className="text-[15px] font-bold text-[#101828]">Registrar otra persona</span><span className="max-w-[230px] text-[13px]">Cada persona tiene su ficha y su propio QR.</span></button>}
          </div>
        ) : null}
      </div>

      <Modal open={Boolean(selectedDelete)} title="¿Eliminar esta persona?" onClose={() => setSelectedDelete(null)}>
        {selectedDelete?.esPrincipal ? <WarningNote>La persona principal de la cuenta no se puede eliminar desde aquí.</WarningNote> : <p className="text-[14px] leading-5 text-[#475467]">Se eliminará la ficha de <strong className="text-[#101828]">{selectedDelete?.nombre}</strong> y su QR dejará de funcionar. Esta acción no se puede deshacer.</p>}
        <div className="mt-4 flex flex-col gap-2"><Button variant="danger-link" loading={deleting} disabled={selectedDelete?.esPrincipal} onClick={() => void confirmDelete()}>Eliminar persona</Button><Button variant="secondary" disabled={deleting} onClick={() => setSelectedDelete(null)}>Conservar perfil</Button></div>
      </Modal>
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </AppLayout>
  );
}
