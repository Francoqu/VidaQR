import { AlertTriangle, Eye, Lock, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { InfoNote } from '../components/InfoNote';
import { ProgressBar } from '../components/ProgressBar';
import { Toast } from '../components/Toast';
import { Toggle } from '../components/Toggle';
import { AppLayout } from '../layouts/AppLayout';
import { useFichaStore } from '../store/useFichaStore';
import type { CampoPrivacidadKey } from '../types/ficha';

const ORDERED_FIELDS: CampoPrivacidadKey[] = [
  'tipoSangre',
  'alergias',
  'medicamentos',
  'condiciones',
  'contactoEmergencia',
  'seguroMedico',
  'cedula',
  'foto',
];

export function PrivacidadPage() {
  const navigate = useNavigate();
  const {
    ficha,
    perfilActivoId,
    privacidad,
    togglePrivacidadCampo,
    persistPrivacidad,
    isSaving,
    error,
  } = useFichaStore();
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const getDynamicSubtitle = (key: CampoPrivacidadKey): string => {
    switch (key) {
      case 'tipoSangre':
        return ficha.tipoSangre || 'No declarado';
      case 'alergias': {
        const a = ficha.alergias[0];
        if (!a) return 'Ninguna declarada';
        return a.grave ? `${a.nombre} (grave)` : a.nombre;
      }
      case 'medicamentos': {
        const m = ficha.medicamentos[0];
        if (!m) return 'Ninguno declarado';
        return `${m.nombre} ${m.dosis ?? ''}`.trim();
      }
      case 'condiciones':
        return ficha.condiciones.length > 0
          ? ficha.condiciones.join(', ')
          : 'Ninguna declarada';
      case 'contactoEmergencia': {
        const c = ficha.contactosEmergencia[0] ?? ficha.contactoEmergencia;
        return `${c.nombre || 'Sin contacto'} · El número del contacto se descubre al marcar`;
      }
      case 'seguroMedico':
        return ficha.seguroMedico.declarado
          ? `${ficha.seguroMedico.aseguradora} · Póliza ${ficha.seguroMedico.poliza}`
          : 'Salud S.A. · Póliza 000123';
      case 'cedula':
        return ficha.cedulaEnmascarada
          ? `Visible parcialmente: ${ficha.cedulaEnmascarada}`
          : 'Oculta en ficha pública';
      case 'foto':
        return ficha.fotoBase64
          ? 'Foto verificada (opt-in)'
          : 'Sin foto vinculada · apagado por defecto';
    }
  };

  const handleToggle = (key: CampoPrivacidadKey) => {
    togglePrivacidadCampo(key);
    setToastMsg('Preferencia de privacidad actualizada.');
  };

  const handleContinue = async () => {
    await persistPrivacidad();
    navigate(perfilActivoId ? `/qr/${encodeURIComponent(perfilActivoId)}` : '/mi-qr');
  };

  const contacto = ficha.contactosEmergencia[0] ?? ficha.contactoEmergencia;

  return (
    <AppLayout
      desktopTitle="¿Qué ve quien escanea?"
      header={
        <AppHeader
          title="¿Qué ve quien escanea?"
          subtitle="Elige qué datos se muestran en emergencias"
          onBack={() => navigate(perfilActivoId ? `/qr/${encodeURIComponent(perfilActivoId)}` : '/mi-qr')}
        />
      }
      footer={
        <footer className="safe-bottom shrink-0 border-t border-[#EAECF0] bg-white px-4 pt-3 pb-4 lg:hidden">
          <Button variant="primary" loading={isSaving} onClick={handleContinue}>
            Continuar
          </Button>
          <p className="mt-2.5 text-center text-[12px] leading-[15px] text-[#475467]">
            Puedes cambiarlo cuando quieras en{' '}
            <Link
              to="/contactos"
              className="font-semibold text-[#1570EF] underline underline-offset-2"
            >
              Contactos y privacidad
            </Link>
          </p>
        </footer>
      }
    >
      <div className="lg:hidden">
        <ProgressBar currentStep={8} totalSteps={8} label="Privacidad" />
      </div>

      <div className="lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start">
        {/* Columna izquierda: toggles */}
        <div className="space-y-3.5 lg:col-span-7">
          {toastMsg && (
            <Toast
              message={toastMsg}
              variant="success"
              onClose={() => setToastMsg(null)}
            />
          )}

          {error && (
            <div
              role="alert"
              className="rounded-[14px] bg-[#FEF3F2] px-3.5 py-3 text-[13px] text-[#D92D20]"
            >
              {error}
            </div>
          )}

          <div className="rounded-[14px] border border-[#EAECF0] bg-white divide-y divide-[#EAECF0]">
            {ORDERED_FIELDS.map((key) => {
              const item = privacidad[key];
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] leading-[18px] font-semibold text-[#101828]">
                        {item.titulo}
                      </span>
                      {(item.soloConCodigo || !item.visible) &&
                        key === 'seguroMedico' && (
                          <Badge variant="warning">Solo con código</Badge>
                        )}
                    </div>
                    <p className="mt-0.5 text-[13px] leading-[19px] text-[#475467]">
                      {getDynamicSubtitle(key)}
                    </p>
                  </div>

                  <Toggle
                    checked={item.visible}
                    onChange={() => handleToggle(key)}
                    ariaLabel={`Mostrar ${item.titulo} al escanear`}
                  />
                </div>
              );
            })}
          </div>

          <p className="text-[12px] font-medium text-[#475467]">
            Lo activado lo verá cualquier persona con un celular.
          </p>

          <div className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-2">
            <p className="text-[14px] font-semibold text-[#101828]">
              ¿Quieres dar un código a tus contactos?
            </p>
            <p className="text-[12px] text-[#475467]">
              Tus contactos pueden usar un código adicional para ver campos
              protegidos cuando escanean tu QR.
            </p>
            <Button
              variant="secondary"
              fullWidth={false}
              className="min-h-[44px]"
              onClick={() => navigate('/contactos')}
            >
              Configurar códigos en Contactos
            </Button>
          </div>

          <div className="lg:hidden">
            <Button
              variant="secondary"
              onClick={() => navigate(`/e/${ficha.id}?preview=1`)}
            >
              <Eye size={18} />
              Ver como lo vería un rescatista
            </Button>
          </div>

          <InfoNote>
            Recibirás un aviso en tu historial cada vez que alguien escanee tu
            código QR. Los campos con código requieren clave adicional.
          </InfoNote>

          <div className="hidden lg:flex lg:items-center lg:justify-between lg:pt-2">
            <p className="text-[12px] text-[#475467]">
              Puedes cambiarlo en{' '}
              <Link
                to="/contactos"
                className="font-semibold text-[#1570EF] underline"
              >
                Contactos y privacidad
              </Link>
            </p>
            <Button
              variant="primary"
              loading={isSaving}
              onClick={handleContinue}
            >
              Continuar
            </Button>
          </div>
        </div>

        {/* Columna derecha en PC: Vista previa en vivo dentro de marco 360px */}
        <aside
          aria-label="Vista previa en vivo de la ficha pública"
          className="hidden lg:block lg:col-span-5 lg:sticky lg:top-4"
        >
          <p className="mb-2 text-center text-[12px] font-semibold uppercase tracking-wider text-[#475467]">
            Vista previa en vivo (360px)
          </p>
          <div className="mx-auto w-[360px] overflow-hidden rounded-[28px] border-4 border-[#101828] bg-white shadow-lg">
            <div className="bg-[#B42318] px-4 py-3 text-white flex items-center gap-3">
              {privacidad.foto?.visible && ficha.fotoBase64 && (
                <img
                  src={ficha.fotoBase64}
                  alt={`Foto de ${ficha.nombre}`}
                  className="h-10 w-10 shrink-0 rounded-full border border-white/40 object-cover"
                />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider">
                  EMERGENCIA MÉDICA
                </p>
                <p className="truncate text-[18px] font-bold">{ficha.nombre}</p>
                {privacidad.cedula?.visible && (
                  <p className="text-[12px] text-white/90">
                    Cédula: {ficha.cedulaEnmascarada ?? '172••••957'}
                  </p>
                )}
              </div>
            </div>
            <div className="p-3.5 space-y-2.5 text-[13px]">
              {privacidad.alergias.visible && ficha.alergias[0] && (
                <div className="rounded-[12px] border border-[#B42318] bg-[#FEF3F2] p-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#912018]">
                    <AlertTriangle size={14} /> ALERGIA GRAVE
                  </div>
                  <p className="mt-0.5 text-[16px] font-bold text-[#101828]">
                    {ficha.alergias[0].nombre}
                  </p>
                </div>
              )}

              {privacidad.tipoSangre.visible && (
                <div className="flex items-center justify-between rounded-[12px] border border-[#EAECF0] px-3 py-2">
                  <span className="font-semibold text-[#101828]">
                    Tipo de sangre
                  </span>
                  <span className="text-[18px] font-bold text-[#912018]">
                    {ficha.tipoSangre}
                  </span>
                </div>
              )}

              {privacidad.condiciones.visible && ficha.condiciones.length > 0 && (
                <div className="rounded-[12px] border border-[#EAECF0] px-3 py-2">
                  <p className="text-[11px] text-[#475467]">Condiciones</p>
                  <p className="font-semibold text-[#101828]">
                    {ficha.condiciones.join(', ')}
                  </p>
                </div>
              )}

              {privacidad.medicamentos.visible &&
                ficha.medicamentos.length > 0 && (
                  <div className="rounded-[12px] border border-[#EAECF0] px-3 py-2">
                    <p className="text-[11px] text-[#475467]">Medicamentos</p>
                    <p className="font-semibold text-[#101828]">
                      {ficha.medicamentos[0].nombre}{' '}
                      {ficha.medicamentos[0].dosis ?? ''}
                    </p>
                  </div>
                )}

              {privacidad.contactoEmergencia.visible && contacto && (
                <div className="flex items-center justify-center gap-2 rounded-[12px] bg-[#D92D20] py-2.5 font-semibold text-white">
                  <Phone size={15} /> Llamar a {contacto.nombre}
                </div>
              )}

              {!privacidad.seguroMedico.visible && (
                <div className="flex items-center justify-between rounded-[12px] bg-[#F9FAFB] px-3 py-2 text-[12px] text-[#475467]">
                  <span className="flex items-center gap-1.5">
                    <Lock size={13} className="text-[#B54708]" /> Seguro médico
                  </span>
                  <Badge variant="warning">Solo con código</Badge>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </AppLayout>
  );
}
