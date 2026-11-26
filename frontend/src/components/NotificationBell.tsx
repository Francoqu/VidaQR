import { Bell, Check, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getNotificaciones,
  marcarNotificacionLeida,
  marcarTodasNotificacionesLeidas,
  type BandejaNotificaciones,
  type Notificacion,
} from '../services/notificacionesService';

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Ahora';
  return date.toLocaleString('es-EC', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationBell() {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState<BandejaNotificaciones | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const next = await getNotificaciones();
      setFeed(next);
      setError(null);
    } catch {
      setError('No pudimos cargar tus notificaciones.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(true);
    const intervalId = window.setInterval(() => void load(), 60_000);
    const refreshOnFocus = () => void load();
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const handleRead = async (item: Notificacion) => {
    setUpdatingId(item.id);
    try {
      if (!item.leida) await marcarNotificacionLeida(item.id);
      setFeed((current) =>
        current
          ? {
              ...current,
              unreadCount: Math.max(0, current.unreadCount - (item.leida ? 0 : 1)),
              items: current.items.map((notice) =>
                notice.id === item.id
                  ? { ...notice, leida: true, estado: 'leido' }
                  : notice
              ),
            }
          : current
      );
      setError(null);
      setOpen(false);
      if (item.accesoId) navigate('/historial');
    } catch {
      setError('No pudimos actualizar esta notificación. Intenta otra vez.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleReadAll = async () => {
    if (!feed?.unreadCount) return;
    setUpdatingId('all');
    try {
      await marcarTodasNotificacionesLeidas();
      setFeed((current) =>
        current
          ? {
              ...current,
              unreadCount: 0,
              items: current.items.map((item) => ({
                ...item,
                leida: true,
                estado: 'leido',
              })),
            }
          : current
      );
      setError(null);
    } catch {
      setError('No pudimos marcar todo como leído. Intenta otra vez.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={
          feed?.unreadCount
            ? `Notificaciones, ${feed.unreadCount} sin leer`
            : 'Notificaciones'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          const nextOpen = !open;
          setOpen(nextOpen);
          if (nextOpen) void load(true);
        }}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-[12px] text-[#475467] transition-colors hover:bg-[#F2F4F7] focus-visible:outline-[#1570EF]"
      >
        <Bell size={19} aria-hidden="true" />
        {!!feed?.unreadCount && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] leading-none font-bold text-white ring-2 ring-white">
            {feed.unreadCount > 99 ? '99+' : feed.unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Notificaciones"
          className="absolute right-0 top-12 z-50 w-[calc(100vw-1.5rem)] max-w-[390px] overflow-hidden rounded-[18px] border border-[#EAECF0] bg-white shadow-[0_18px_48px_rgba(16,24,40,0.18)]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#EAECF0] px-4 py-3.5">
            <div>
              <h2 className="text-[15px] font-bold text-[#101828]">Notificaciones</h2>
              <p className="mt-0.5 text-[12px] text-[#667085]">
                {feed?.unreadCount ?? 0} sin leer
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Actualizar notificaciones"
                onClick={() => void load(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#475467] hover:bg-[#F2F4F7]"
              >
                <RefreshCw size={16} aria-hidden="true" />
              </button>
              {!!feed?.unreadCount && (
                <button
                  type="button"
                  onClick={() => void handleReadAll()}
                  disabled={updatingId === 'all'}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2 text-[12px] font-semibold text-[#175CD3] hover:bg-[#EFF8FF] disabled:opacity-50"
                >
                  <CheckCheck size={15} aria-hidden="true" />
                  Leer todas
                </button>
              )}
            </div>
          </div>

          {feed?.revisarAhora && (
            <div className="border-b border-[#FEDF89] bg-[#FFFAEB] px-4 py-2.5 text-[12px] font-medium text-[#93370D]">
              Revisa y actualiza tu ficha médica.
            </div>
          )}
          {feed?.sinContactoVinculado && (
            <div className="border-b border-[#FEDF89] bg-[#FFFAEB] px-4 py-2.5 text-[12px] font-medium text-[#93370D]">
              Vincula un contacto para recibir avisos de emergencia.
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#B42318]">
              <span>{error}</span>
              <button type="button" onClick={() => void load(true)} className="font-semibold underline">
                Reintentar
              </button>
            </div>
          )}

          {loading && !feed ? (
            <div role="status" className="space-y-3 px-4 py-5">
              <span className="sr-only">Cargando notificaciones</span>
              <div className="h-4 animate-pulse rounded bg-[#F2F4F7]" />
              <div className="h-4 w-4/5 animate-pulse rounded bg-[#F2F4F7]" />
              <div className="h-4 w-3/5 animate-pulse rounded bg-[#F2F4F7]" />
            </div>
          ) : feed?.items.length ? (
            <ul className="max-h-[min(60vh,480px)] overflow-y-auto divide-y divide-[#F2F4F7]">
              {feed.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void handleRead(item)}
                    disabled={updatingId === item.id || updatingId === 'all'}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#F9FAFB] disabled:opacity-60 ${item.leida ? '' : 'bg-[#F8FAFF]'}`}
                  >
                    <span className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${item.leida ? 'bg-[#F2F4F7] text-[#667085]' : 'bg-[#EFF8FF] text-[#175CD3]'}`}>
                      {item.leida ? <Check size={15} aria-hidden="true" /> : <Bell size={15} aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-[13px] leading-[18px] font-semibold text-[#101828]">{item.titulo}</span>
                        {!item.leida && <span aria-label="Sin leer" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#1570EF]" />}
                      </span>
                      <span className="mt-1 block text-[12px] leading-[17px] text-[#475467]">{item.mensaje}</span>
                      <span className="mt-1.5 flex items-center gap-1 text-[11px] text-[#667085]">
                        {formatDate(item.creadoEn)}
                        {item.accesoId && <ExternalLink size={11} aria-hidden="true" />}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : !error ? (
            <p className="px-4 py-9 text-center text-[13px] text-[#667085]">
              Aún no tienes notificaciones.
            </p>
          ) : null}

          <div className="border-t border-[#EAECF0] bg-[#FCFCFD] p-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/historial');
              }}
              className="flex min-h-10 w-full items-center justify-center rounded-[10px] text-[13px] font-semibold text-[#475467] hover:bg-[#F2F4F7]"
            >
              Ver historial de escaneos
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
