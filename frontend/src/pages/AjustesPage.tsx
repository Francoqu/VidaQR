import {
  Bell,
  ChevronRight,
  Eye,
  FileDown,
  Laptop,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { CedulaVerificationCard } from '../components/CedulaVerificationCard';
import { OfflineCopyControls } from '../components/OfflineCopyControls';
import { Select } from '../components/Select';
import { TextField } from '../components/TextField';
import { Toast } from '../components/Toast';
import { Toggle } from '../components/Toggle';
import { AppLayout } from '../layouts/AppLayout';
import {
  getAjustes,
  probarAvisoNotificacion,
  updateAjustes,
} from '../services/ajustesService';
import {
  activar2fa,
  cambiarContrasena,
  cerrarOtrasSesionesRemotas,
  desactivar2fa,
  listarSesiones,
  revocarSesion,
  verificarSetup2fa,
} from '../services/authService';
import { desvincularCedula } from '../services/cedulaService';
import {
  getConsentimientos,
  revocarConsentimiento,
  type ConsentimientoItem,
} from '../services/estadoService';
import { useFichaStore } from '../store/useFichaStore';
import type { AjustesUsuario, ModoAntispam } from '../types/ficha';

type SettingsSection =
  | 'cuenta'
  | 'sesiones'
  | 'notificaciones'
  | 'accesibilidad'
  | 'privacidad'
  | 'asistente';

export function AjustesPage() {
  const navigate = useNavigate();
  const {
    ficha,
    qrInfo,
    usuario,
    sesionesActivas,
    cerrarSesionActiva,
    cerrarOtrasSesiones,
    setTwoFactorEnabled,
    textoGrande,
    altoContraste,
    setTextoGrande,
    setAltoContraste,
  } = useFichaStore();

  const [section, setSection] = useState<SettingsSection>('cuenta');
  const [ajustes, setAjustes] = useState<AjustesUsuario>({
    notificarEscaneo: true,
    recordatorioRevisionMeses: 6,
    idioma: 'es-EC',
    modoAntispam: 'agrupar',
  });
  const [savingAjustes, setSavingAjustes] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);
  const [twoFaStep, setTwoFaStep] = useState<'idle' | 'verify'>('idle');
  const [twoFaCode, setTwoFaCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [disableTwoFaPassword, setDisableTwoFaPassword] = useState('');
  const [showDisableTwoFaForm, setShowDisableTwoFaForm] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [consentimientos, setConsentimientos] = useState<ConsentimientoItem[]>([]);

  useEffect(() => {
    let active = true;
    getAjustes()
      .then((data) => {
        if (active) setAjustes(data);
      })
      .catch(() => {
        if (active) setToast('No se pudieron cargar las preferencias guardadas.');
      });
    getConsentimientos()
      .then((items) => {
        if (active) setConsentimientos(items);
      })
      .catch(() => {
        if (active) setToast('No se pudieron cargar tus consentimientos.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    listarSesiones()
      .then((sessions) => {
        if (!active) return;
        useFichaStore.setState({ sesionesActivas: sessions });
      })
      .catch(() => {
        if (active) setToast('No se pudieron cargar las sesiones del servidor.');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUpdateAjustes = async (patch: Partial<AjustesUsuario>) => {
    const previous = ajustes;
    const next = { ...ajustes, ...patch };
    setAjustes(next);
    setSavingAjustes(true);
    try {
      await updateAjustes(patch);
      setToast('Preferencias guardadas.');
    } catch {
      setAjustes(previous);
      setToast('No se pudieron guardar los ajustes.');
    } finally {
      setSavingAjustes(false);
    }
  };

  const handleProbarAviso = async () => {
    setTestingAlert(true);
    try {
      const res = await probarAvisoNotificacion();
      setToast(res.mensaje);
    } catch {
      setToast('No se pudo enviar el aviso de prueba.');
    } finally {
      setTestingAlert(false);
    }
  };

  const handleExportFichaPdf = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(180, 35, 24);
      doc.text('VidaQR — Ficha Médica de Emergencia', 20, 24);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(16, 24, 40);
      doc.text(`Titular: ${ficha.nombre}`, 20, 36);
      doc.text(`Tipo de sangre: ${ficha.tipoSangre || 'No declarado'}`, 20, 44);
      doc.text(
        `Alergias: ${ficha.alergias.map((a) => `${a.nombre}${a.grave ? ' (GRAVE)' : ''}`).join(', ') || 'No declarado'}`,
        20,
        52,
        { maxWidth: 170 }
      );
      doc.text(
        `Condiciones: ${ficha.condiciones.join(', ') || 'No declarado'}`,
        20,
        62,
        { maxWidth: 170 }
      );
      doc.text(
        `Medicamentos: ${ficha.medicamentos.map((m) => `${m.nombre} ${m.dosis ?? ''}`.trim()).join(', ') || 'No declarado'}`,
        20,
        72,
        { maxWidth: 170 }
      );
      doc.text(`QR activo: ${qrInfo.shortUrl}`, 20, 84);
      doc.save(`VidaQR-ficha-${ficha.nombre.replace(/\s+/g, '-')}.pdf`);
      setToast('Ficha médica exportada en PDF.');
    } catch {
      setToast('No se pudo exportar la ficha en PDF.');
    }
  };

  const handleActivateTwoFa = async () => {
    setSessionBusy(true);
    try {
      await activar2fa();
      setTwoFaStep('verify');
      setToast('Enviamos un código de verificación a tu correo.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo enviar el código.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleVerifyTwoFa = async () => {
    setSessionBusy(true);
    try {
      const result = await verificarSetup2fa(twoFaCode);
      setTwoFactorEnabled(result.twoFactorEnabled);
      setTwoFaStep('idle');
      setTwoFaCode('');
      setToast('2FA por correo activado.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'El código no es válido.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleDisableTwoFa = async () => {
    setSessionBusy(true);
    try {
      const result = await desactivar2fa(disableTwoFaPassword);
      setTwoFactorEnabled(result.twoFactorEnabled);
      setDisableTwoFaPassword('');
      setShowDisableTwoFaForm(false);
      setToast('2FA desactivado.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo desactivar 2FA.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleRevokeSession = async (id: string) => {
    setSessionBusy(true);
    try {
      await revocarSesion(id);
      cerrarSesionActiva(id);
      setToast('Sesión cerrada.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo cerrar la sesión.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setSessionBusy(true);
    try {
      await cerrarOtrasSesionesRemotas();
      cerrarOtrasSesiones();
      setToast('Se cerraron las demás sesiones. Esta sesión sigue activa.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudieron cerrar las otras sesiones.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmNewPassword) {
      setToast('La nueva contraseña y su confirmación no coinciden.');
      return;
    }
    try {
      await cambiarContrasena({ passwordActual: currentPassword, nuevaPassword: newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setToast('Contraseña actualizada correctamente.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo cambiar la contraseña.');
    }
  };

  const twoFaEnabled = Boolean(usuario?.twoFactorEnabled);

  const sesionesAnd2faControls = (
    <div className="space-y-4" aria-busy={savingAjustes}>
      <div className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={17} className="text-[#1570EF]" />
            <h3 className="text-[15px] font-bold text-[#101828]">
              Verificación en dos pasos (2FA por correo)
            </h3>
          </div>
          <Badge variant={twoFaEnabled ? 'warning' : 'danger'}>
            {twoFaEnabled ? 'Activo' : 'Opcional'}
          </Badge>
        </div>
        <p className="text-[13px] text-[#475467]">
          Al ingresar desde un nuevo dispositivo, te pediremos un código de 6
          dígitos enviado a tu correo.
        </p>

        {!twoFaEnabled && twoFaStep === 'idle' && (
          <Button
            variant="secondary"
            fullWidth={false}
            loading={sessionBusy}
            onClick={() => void handleActivateTwoFa()}
          >
            Activar 2FA por correo
          </Button>
        )}

        {!twoFaEnabled && twoFaStep === 'verify' && (
          <div className="space-y-2.5">
            <TextField
              label="Código de 6 dígitos"
              value={twoFaCode}
              onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
            />
            <div className="flex gap-2">
              <Button
                variant="primary"
                fullWidth={false}
                loading={sessionBusy}
                disabled={twoFaCode.length !== 6}
                onClick={() => void handleVerifyTwoFa()}
              >
                Confirmar código
              </Button>
              <Button
                variant="secondary"
                fullWidth={false}
                onClick={() => setTwoFaStep('idle')}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}

        {twoFaEnabled && (
          showDisableTwoFaForm ? (
            <div className="space-y-2">
              <TextField label="Contraseña actual" type="password" autoComplete="current-password" value={disableTwoFaPassword} onChange={(event) => setDisableTwoFaPassword(event.target.value)} />
              <div className="flex gap-2">
                <Button variant="danger-link" fullWidth={false} loading={sessionBusy} disabled={!disableTwoFaPassword} onClick={() => void handleDisableTwoFa()}>Confirmar desactivación</Button>
                <Button variant="secondary" fullWidth={false} disabled={sessionBusy} onClick={() => setShowDisableTwoFaForm(false)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <Button variant="danger-link" fullWidth={false} onClick={() => setShowDisableTwoFaForm(true)}>Desactivar 2FA</Button>
          )
        )}
      </div>

      <div className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[15px] font-bold text-[#101828]">
            <Laptop size={17} className="text-[#475467]" />
            Sesiones activas ({sesionesActivas.length})
          </h3>
          {sesionesActivas.length > 1 && (
            <Button
              variant="danger-link"
              fullWidth={false}
              disabled={sessionBusy}
              onClick={() => void handleRevokeOtherSessions()}
            >
              Cerrar otras sesiones
            </Button>
          )}
        </div>

        <ul className="divide-y divide-[#EAECF0]">
          {sesionesActivas.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between gap-2 py-2.5 text-[13px]"
            >
              <div>
                <p className="font-semibold text-[#101828]">
                  {s.dispositivo}{' '}
                  {s.esActual && (
                    <span className="ml-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[11px] text-[#067647]">
                      Actual
                    </span>
                  )}
                </p>
                <p className="text-[12px] text-[#475467]">
                  Último uso: {s.ultimoUsoEn}
                </p>
              </div>
              {!s.esActual && (
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => void handleRevokeSession(s.id)}
                  className="text-[12px] font-semibold text-[#D92D20] underline"
                >
                  Cerrar
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

  const accessibilityControls = (
    <div className="rounded-[14px] border border-[#EAECF0] bg-white divide-y divide-[#EAECF0]">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[14px] font-semibold text-[#101828]">
            Texto grande
          </p>
          <p className="text-[12px] text-[#475467]">
            Aumenta el tamaño de lectura en la app y en tu vista previa pública.
          </p>
        </div>
        <Toggle
          checked={textoGrande}
          onChange={setTextoGrande}
          ariaLabel="Activar texto grande"
        />
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[14px] font-semibold text-[#101828]">
            Alto contraste
          </p>
          <p className="text-[12px] text-[#475467]">
            Refuerza bordes y contraste en pantalla y ficha de emergencia.
          </p>
        </div>
        <Toggle
          checked={altoContraste}
          onChange={setAltoContraste}
          ariaLabel="Activar alto contraste"
        />
      </div>
    </div>
  );

  const notificationControls = (
    <div className="space-y-4">
      <div className="rounded-[14px] border border-[#EAECF0] bg-white divide-y divide-[#EAECF0]">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-[14px] font-semibold text-[#101828]">
              Avisar cuando escaneen mi QR
            </p>
            <p className="text-[12px] text-[#475467]">
              Envía alerta a tus contactos vinculados o a tu correo de respaldo.
            </p>
          </div>
          <Toggle
            checked={ajustes.notificarEscaneo}
            onChange={(checked) =>
              void handleUpdateAjustes({ notificarEscaneo: checked })
            }
            ariaLabel="Avisar cuando escaneen mi QR"
          />
        </div>

        <div className="px-4 py-3 space-y-3">
          <Select
            label="Protección anti-spam ante ráfagas"
            value={ajustes.modoAntispam ?? 'agrupar'}
            options={[
              {
                value: 'agrupar',
                label: 'Agrupar ráfagas (ej. "12 escaneos en 5 min")',
              },
              {
                value: 'limitar',
                label: 'Limitar a 1 aviso cada 5 minutos',
              },
              {
                value: 'silenciar',
                label: 'Silenciar avisos externos (solo historial)',
              },
            ]}
            onChange={(e) =>
              void handleUpdateAjustes({
                modoAntispam: e.target.value as ModoAntispam,
              })
            }
          />

          <Select
            label="Recordatorio para revisar tu ficha"
            value={String(ajustes.recordatorioRevisionMeses)}
            options={[
              { value: '3', label: 'Cada 3 meses' },
              { value: '6', label: 'Cada 6 meses' },
              { value: '12', label: 'Cada 12 meses' },
            ]}
            onChange={(e) =>
              void handleUpdateAjustes({
                recordatorioRevisionMeses: Number(e.target.value) as 3 | 6 | 12,
              })
            }
          />
        </div>
      </div>

      <div className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Bell size={16} className="text-[#1570EF]" />
          <h3 className="text-[15px] font-bold text-[#101828]">
            Vincular Telegram paso a paso
          </h3>
        </div>
        <p className="text-[13px] leading-[20px] text-[#475467]">
          Vincula Telegram desde el perfil del contacto para generar un código real y temporal.
        </p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <Button
            variant="secondary"
            fullWidth={false}
            onClick={() => navigate('/contactos')}
          >
            Vincular contacto en Telegram
          </Button>
          <Button
            variant="primary"
            fullWidth={false}
            loading={testingAlert}
            onClick={handleProbarAviso}
          >
            <Send size={15} />
            Probar aviso
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <AppLayout
      desktopTitle="Ajustes"
      header={
        <AppHeader
          title="Ajustes"
          subtitle="Cuenta, seguridad y accesibilidad"
          showBack={false}
        />
      }
      showBottomNav
    >
      {toast && (
        <Toast
          message={toast}
          variant={/no se pudo|no se pudieron|no pudimos|incorrect|no es válido|no coinciden/i.test(toast) ? 'error' : 'success'}
          onClose={() => setToast(null)}
        />
      )}

      {/* Vista móvil (<1024px) */}
      <div className="space-y-3.5 lg:hidden">
        <OfflineCopyControls />
        <div className="rounded-[14px] border border-[#EAECF0] bg-white px-4 py-3.5">
          <p className="text-[12px] text-[#475467]">Titular de la ficha</p>
          <p className="mt-0.5 text-[16px] font-semibold text-[#101828]">
            {ficha.nombre}
          </p>
          <p className="mt-0.5 text-[12px] text-[#475467]">
            {ficha.actualizadaEn}
          </p>
        </div>

        <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3">
          <h3 className="text-[15px] font-bold text-[#101828]">Cambiar contraseña</h3>
          <TextField label="Contraseña actual" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          <TextField label="Nueva contraseña" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          <TextField label="Confirmar nueva contraseña" type="password" autoComplete="new-password" value={confirmNewPassword} onChange={(event) => setConfirmNewPassword(event.target.value)} />
          <Button variant="primary" disabled={!currentPassword || newPassword.length < 10 || !confirmNewPassword} onClick={() => void handleChangePassword()}>Guardar contraseña</Button>
        </section>

        {notificationControls}
        {sesionesAnd2faControls}
        {accessibilityControls}

        <div className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-[#101828]">
              Cédula vinculada
            </h3>
            <Badge variant={ficha.cedulaVerificada ? 'warning' : 'danger'}>
              {ficha.cedulaVerificada ? 'Vinculada' : 'Opcional'}
            </Badge>
          </div>
          {ficha.cedulaVerificada ? (
            <>
              <p className="text-[13px] text-[#475467]">
                Cédula {ficha.cedulaEnmascarada} · Verificada el{' '}
                {ficha.cedulaVerificadaEn ?? 'hoy'}.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  fullWidth={false}
                  className="min-h-[44px]"
                  onClick={() => navigate('/formulario')}
                >
                  Actualizar datos
                </Button>
                <Button
                  variant="danger-link"
                  fullWidth={false}
                  className="min-h-[44px]"
                  onClick={async () => {
                    try {
                      await desvincularCedula();
                      useFichaStore.getState().clearCedulaData();
                      setToast('Cédula desvinculada y datos derivados eliminados.');
                    } catch (error) {
                      setToast(error instanceof Error ? error.message : 'No se pudo desvincular la cédula.');
                    }
                  }}
                >
                  Desvincular y borrar
                </Button>
              </div>
            </>
          ) : (
            <CedulaVerificationCard
              compact
              onComplete={() => setToast('Cédula vinculada correctamente.')}
            />
          )}
        </div>

        <Button variant="secondary" onClick={() => void handleExportFichaPdf()}>
          <FileDown size={16} />
          Exportar ficha en PDF
        </Button>

        <section
          aria-label="Consentimientos y permisos"
          className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3"
        >
          <h3 className="text-[15px] font-bold text-[#101828]">
            Consentimientos y permisos
          </h3>
          <div className="space-y-2.5">
            {consentimientos.map((c) => (
              <div
                key={c.tipo}
                className="rounded-[12px] border border-[#EAECF0] bg-[#F9FAFB] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#101828]">
                    {c.titulo}
                  </p>
                  <Badge variant={c.aceptado ? 'warning' : 'danger'}>
                    {c.aceptado ? `Activo ${c.version ?? ''}` : 'Retirado'}
                  </Badge>
                </div>
                <p className="text-[12px] text-[#475467]">{c.descripcion}</p>
                <p className="text-[12px] text-[#B42318]">
                  Consecuencia al retirar: {c.consecuenciaRetiro}
                </p>
                {c.aceptado && (
                  <Button
                    variant="danger-link"
                    fullWidth={false}
                    className="min-h-[44px]"
                    onClick={async () => {
                      const updated = await revocarConsentimiento(c.tipo);
                      setConsentimientos(updated);
                      setToast(`Consentimiento "${c.titulo}" retirado.`);
                    }}
                  >
                    Retirar consentimiento
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section
          aria-label="Ayuda y páginas legales"
          className="rounded-[14px] border border-[#EAECF0] bg-white divide-y divide-[#EAECF0]"
        >
          <button
            type="button"
            onClick={() => navigate('/contactos')}
            className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left hover:bg-[#F9FAFB]"
          >
            <span className="text-[15px] font-semibold text-[#101828]">
              Contactos y privacidad
            </span>
            <ChevronRight size={18} className="text-[#98A2B3]" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/ayuda')}
            className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left hover:bg-[#F9FAFB]"
          >
            <span className="text-[15px] font-semibold text-[#101828]">
              Centro de ayuda
            </span>
            <ChevronRight size={18} className="text-[#98A2B3]" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/terminos')}
            className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left hover:bg-[#F9FAFB]"
          >
            <span className="text-[15px] font-semibold text-[#101828]">
              Términos y condiciones
            </span>
            <ChevronRight size={18} className="text-[#98A2B3]" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/contacto')}
            className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left hover:bg-[#F9FAFB]"
          >
            <span className="text-[15px] font-semibold text-[#101828]">
              Soporte y contacto
            </span>
            <ChevronRight size={18} className="text-[#98A2B3]" />
          </button>
        </section>

      </div>

      {/* Vista PC (>=1024px): menú lateral de secciones + contenido a la derecha */}
      <div className="hidden lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        <nav
          aria-label="Secciones de ajustes"
          className="lg:col-span-4 rounded-[14px] border border-[#EAECF0] bg-white p-2 space-y-1"
        >
          {[
            { id: 'cuenta' as const, label: 'Titular y exportación' },
            { id: 'sesiones' as const, label: 'Sesiones activas y 2FA' },
            { id: 'notificaciones' as const, label: 'Notificaciones y Telegram' },
            { id: 'accesibilidad' as const, label: 'Accesibilidad visual' },
            { id: 'privacidad' as const, label: 'Contactos y privacidad' },
            { id: 'asistente' as const, label: 'Asistente y ayuda' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-3.5 text-left text-[14px] transition-colors ${section === item.id
                ? 'bg-[#FEF3F2] font-semibold text-[#D92D20]'
                : 'font-medium text-[#475467] hover:bg-[#F9FAFB]'
                }`}
            >
              <span>{item.label}</span>
              <ChevronRight size={16} />
            </button>
          ))}
        </nav>

        <div className="lg:col-span-8 rounded-[14px] border border-[#EAECF0] bg-white p-6 space-y-4">
          {section === 'cuenta' && (
            <>
              <OfflineCopyControls />
              <div>
                <h3 className="text-[16px] font-bold text-[#101828]">
                  Titular de la ficha
                </h3>
                <p className="mt-1 text-[14px] text-[#475467]">
                  {ficha.nombre} · {usuario?.correo ?? 'Sesión activa'}
                </p>
                <p className="mt-0.5 text-[12px] text-[#475467]">
                  {ficha.actualizadaEn}
                </p>
              </div>
              <div className="pt-2 flex flex-wrap gap-3">
                <Button
                  variant="primary"
                  fullWidth={false}
                  onClick={() => void handleExportFichaPdf()}
                >
                  <FileDown size={16} />
                  Exportar ficha en PDF
                </Button>
                <Button variant="secondary" fullWidth={false} onClick={() => setShowPasswordForm((open) => !open)}>
                  Cambiar contraseña
                </Button>
              </div>
              {showPasswordForm && (
                <div className="rounded-[14px] border border-[#EAECF0] bg-[#F9FAFB] p-4 space-y-3">
                  <TextField label="Contraseña actual" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
                  <TextField label="Nueva contraseña" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
                  <TextField label="Confirmar nueva contraseña" type="password" autoComplete="new-password" value={confirmNewPassword} onChange={(event) => setConfirmNewPassword(event.target.value)} />
                  <Button variant="primary" fullWidth={false} disabled={!currentPassword || newPassword.length < 10 || !confirmNewPassword} onClick={() => void handleChangePassword()}>Guardar contraseña</Button>
                </div>
              )}
              <div className="pt-3 border-t border-[#EAECF0] flex flex-wrap gap-4 text-[13px]">
                <Link to="/ayuda" className="font-semibold text-[#1570EF] underline">
                  Centro de ayuda
                </Link>
                <Link to="/terminos" className="font-semibold text-[#1570EF] underline">
                  Términos de uso
                </Link>
                <Link to="/privacidad-aviso" className="font-semibold text-[#1570EF] underline">
                  Aviso de privacidad
                </Link>
                <Link to="/contacto" className="font-semibold text-[#1570EF] underline">
                  Soporte
                </Link>
              </div>
            </>
          )}

          {section === 'sesiones' && sesionesAnd2faControls}
          {section === 'notificaciones' && notificationControls}

          {section === 'accesibilidad' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Eye size={17} className="text-[#1570EF]" />
                <h3 className="text-[16px] font-bold text-[#101828]">
                  Accesibilidad visual
                </h3>
              </div>
              {accessibilityControls}
            </div>
          )}

          {section === 'privacidad' && (
            <>
              <h3 className="text-[16px] font-bold text-[#101828]">
                Contactos y privacidad
              </h3>
              <p className="text-[14px] text-[#475467]">
                Administra tus hasta 3 contactos de emergencia, códigos de
                acceso y campos visibles al escanear.
              </p>
              <div className="flex gap-3">
                <Button
                  variant="primary"
                  fullWidth={false}
                  onClick={() => navigate('/contactos')}
                >
                  Abrir contactos y códigos
                </Button>
                <Button
                  variant="secondary"
                  fullWidth={false}
                  onClick={() => navigate('/privacidad')}
                >
                  Configurar campos visibles
                </Button>
              </div>

              <section aria-label="Consentimientos y permisos" className="space-y-2.5">
                <h4 className="text-[15px] font-bold text-[#101828]">Consentimientos y permisos</h4>
                {consentimientos.map((c) => (
                  <div key={c.tipo} className="rounded-[12px] border border-[#EAECF0] bg-[#F9FAFB] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-[#101828]">{c.titulo}</p>
                      <Badge variant={c.aceptado ? 'warning' : 'danger'}>{c.aceptado ? `Activo ${c.version ?? ''}` : 'Retirado'}</Badge>
                    </div>
                    <p className="text-[12px] text-[#475467]">{c.descripcion}</p>
                    <p className="text-[12px] text-[#B42318]">Consecuencia al retirar: {c.consecuenciaRetiro}</p>
                    {c.aceptado && <Button variant="danger-link" fullWidth={false} className="min-h-[44px]" onClick={async () => {
                      try {
                        const updated = await revocarConsentimiento(c.tipo);
                        setConsentimientos(updated);
                        setToast(`Consentimiento "${c.titulo}" retirado.`);
                      } catch (error) {
                        setToast(error instanceof Error ? error.message : 'No se pudo retirar el consentimiento.');
                      }
                    }}>Retirar consentimiento</Button>}
                  </div>
                ))}
              </section>

              <div className="mt-4 rounded-[14px] border border-[#EAECF0] bg-[#F9FAFB] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[15px] font-bold text-[#101828]">
                    Cédula vinculada
                  </h4>
                  <Badge variant={ficha.cedulaVerificada ? 'warning' : 'danger'}>
                    {ficha.cedulaVerificada ? 'Vinculada' : 'Opcional'}
                  </Badge>
                </div>
                {ficha.cedulaVerificada ? (
                  <>
                    <p className="text-[13px] text-[#475467]">
                      Cédula {ficha.cedulaEnmascarada} · Verificada el{' '}
                      {ficha.cedulaVerificadaEn ?? 'hoy'}.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        fullWidth={false}
                        className="min-h-[44px]"
                        onClick={() => navigate('/formulario')}
                      >
                        Actualizar datos
                      </Button>
                      <Button
                        variant="danger-link"
                        fullWidth={false}
                        className="min-h-[44px]"
                        onClick={async () => {
                          try {
                            await desvincularCedula();
                            useFichaStore.getState().clearCedulaData();
                            setToast('Cédula desvinculada y datos derivados eliminados.');
                          } catch (error) {
                            setToast(error instanceof Error ? error.message : 'No se pudo desvincular la cédula.');
                          }
                        }}
                      >
                        Desvincular y borrar
                      </Button>
                    </div>
                  </>
                ) : (
                  <CedulaVerificationCard
                    compact
                    onComplete={() => setToast('Cédula vinculada correctamente.')}
                  />
                )}
              </div>
            </>
          )}

          {section === 'asistente' && (
            <>
              <h3 className="text-[16px] font-bold text-[#101828]">
                Actualizar ficha médica
              </h3>
              <p className="text-[14px] text-[#475467]">
                Puedes actualizar tus datos conversando con el asistente o con
                el formulario clásico.
              </p>
              <div className="flex gap-3">
                <Button
                  variant="primary"
                  fullWidth={false}
                  onClick={() => navigate('/asistente?modo=actualizacion')}
                >
                  Ir al asistente
                </Button>
                <Button
                  variant="secondary"
                  fullWidth={false}
                  onClick={() => navigate('/formulario')}
                >
                  Abrir formulario clásico
                </Button>
                <Button
                  variant="secondary"
                  fullWidth={false}
                  onClick={() => navigate('/ayuda')}
                >
                  Centro de ayuda
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
