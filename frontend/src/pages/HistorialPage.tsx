import { MapPin, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InfoNote } from '../components/InfoNote';
import { Skeleton } from '../components/Skeleton';
import { AppLayout } from '../layouts/AppLayout';
import { getHistorialAccesos } from '../services/fichaService';
import { useFichaStore } from '../store/useFichaStore';
import type { AccesoHistorial, EstadoEntregaAviso } from '../types/ficha';

const ENTREGA_LABELS: Record<
  EstadoEntregaAviso,
  { label: string; classes: string }
> = {
  en_cola: { label: 'En cola', classes: 'bg-[#FFFAEB] text-[#B54708]' },
  enviado: { label: 'Enviado', classes: 'bg-[#EFF8FF] text-[#1570EF]' },
  entregado: { label: 'Entregado', classes: 'bg-[#ECFDF3] text-[#067647]' },
  fallido: { label: 'Fallido', classes: 'bg-[#FEF3F2] text-[#D92D20]' },
};

const MEDIO_LABELS = { qr: 'QR', nfc: 'NFC', enlace: 'Enlace' } as const;

export function HistorialPage() {
  const storeHistorial = useFichaStore((s) => s.historial);
  const [accesos, setAccesos] = useState<AccesoHistorial[]>(storeHistorial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AccesoHistorial | null>(null);

  useEffect(() => {
    let active = true;
    getHistorialAccesos()
      .then((data) => {
        if (!active) return;
        const customEntries = storeHistorial.filter((s) =>
          s.id.startsWith('deact-')
        );
        setAccesos([...customEntries, ...data]);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('No pudimos cargar el historial de escaneos.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [storeHistorial]);

  return (
    <AppLayout
      desktopTitle="Historial de accesos"
      header={
        <AppHeader
          title="Historial de accesos"
          subtitle="Escaneos recientes de tu QR"
          showBack={false}
        />
      }
      showBottomNav
    >
      <InfoNote>
        Aquí ves cuándo se abrió tu ficha y si llegaron desde QR, NFC o un enlace.
      </InfoNote>

      {loading && (
        <div role="status" className="space-y-2.5">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      )}

      {!loading && error && <ErrorState message={error} />}

      {!loading && !error && accesos.length === 0 && (
        <EmptyState
          title="Sin escaneos registrados"
          description="Cuando alguien escanee tu código VidaQR aparecerá aquí."
        />
      )}

      {!loading && !error && accesos.length > 0 && (
        <>
          {/* Lista en móvil (<768px) */}
          <ul className="rounded-[14px] border border-[#EAECF0] bg-white divide-y divide-[#EAECF0] md:hidden">
            {accesos.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  className="flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB]"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FEF3F2] text-[#D92D20]"
                  >
                    <MapPin size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-[#101828]">
                        {item.fecha} · {item.hora}
                      </span>
                      <span className="text-[11px] text-[#667085]">
                        {item.dispositivo}
                      </span>
                    </div>
                    <span className="mt-1 inline-flex rounded-full bg-[#EFF8FF] px-2 py-0.5 text-[11px] font-semibold text-[#175CD3]">
                      {MEDIO_LABELS[item.medio ?? 'qr']}
                    </span>
                    <p className="mt-0.5 text-[13px] leading-[19px] text-[#475467]">
                      {item.ubicacionAproximada}
                    </p>
                    {item.estadoEntrega && (
                      <span
                        className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${ENTREGA_LABELS[item.estadoEntrega].classes}`}
                      >
                        Aviso: {ENTREGA_LABELS[item.estadoEntrega].label}
                      </span>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {/* Tabla accesible en tablet/PC (>=768px) */}
          <div className="hidden md:block overflow-x-auto rounded-[14px] border border-[#EAECF0] bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EAECF0] bg-[#F9FAFB] text-[12px] font-semibold uppercase tracking-wide text-[#475467]">
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Hora</th>
                  <th className="px-4 py-3">Medio</th>
                  <th className="px-4 py-3">Dispositivo</th>
                  <th className="px-4 py-3">Ubicación</th>
                  <th className="px-4 py-3">Estado del aviso</th>
                  <th className="px-4 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0] text-[14px]">
                {accesos.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3 font-medium text-[#101828]">
                      {item.fecha}
                    </td>
                    <td className="px-4 py-3 text-[#475467]">{item.hora}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-[#EFF8FF] px-2 py-0.5 text-[12px] font-semibold text-[#175CD3]">
                        {MEDIO_LABELS[item.medio ?? 'qr']}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#475467]">{item.dispositivo}</td>
                    <td className="px-4 py-3 text-[#101828]">
                      {item.ubicacionAproximada}
                    </td>
                    <td className="px-4 py-3">
                      {item.estadoEntrega ? (
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${ENTREGA_LABELS[item.estadoEntrega].classes}`}
                        >
                          {ENTREGA_LABELS[item.estadoEntrega].label}
                        </span>
                      ) : (
                        <span className="text-[12px] text-[#667085]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="font-semibold text-[#1570EF] hover:underline"
                      >
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Bottom sheet en móvil / panel lateral derecho 420px en PC */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#101828]/40 lg:items-stretch lg:justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="w-full max-w-[430px] rounded-t-[20px] bg-white p-5 lg:h-full lg:w-[420px] lg:max-w-[420px] lg:rounded-none lg:border-l lg:border-[#EAECF0] lg:p-6">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EAECF0]">
              <h2
                id="scan-detail-title"
                className="text-[18px] font-bold text-[#101828]"
              >
                Detalle del evento
              </h2>
              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() => setSelected(null)}
                className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full text-[#475467] hover:bg-[#F2F4F7]"
              >
                <X size={20} />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-[14px]">
              <div>
                <p className="text-[12px] text-[#475467]">Fecha y hora</p>
                <p className="font-semibold text-[#101828]">
                  {selected.fecha} · {selected.hora}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[#475467]">Dispositivo / tipo</p>
                <p className="font-semibold text-[#101828]">
                  {selected.dispositivo}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[#475467]">
                  Ubicación aproximada
                </p>
                <p className="font-semibold text-[#101828]">
                  {selected.ubicacionAproximada}
                </p>
              </div>
            </div>
            <div className="mt-6">
              <Button
                variant="secondary"
                forceFullWidthDesktop
                onClick={() => setSelected(null)}
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
