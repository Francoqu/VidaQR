import {
  ArrowDown,
  ArrowUp,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  Share2,
  ShieldBan,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { InfoNote } from '../components/InfoNote';
import { Modal } from '../components/Modal';
import { Select } from '../components/Select';
import { TextField } from '../components/TextField';
import { Toast } from '../components/Toast';
import { AppLayout } from '../layouts/AppLayout';
import { useFichaStore } from '../store/useFichaStore';
import type { CaducidadCodigo, ContactoEmergencia } from '../types/ficha';

const CADUCIDAD_LABELS: Record<CaducidadCodigo, string> = {
  '7d': '7 días',
  '30d': '30 días',
  sin_caducidad: 'Sin caducidad',
};

export function ContactosPage() {
  const navigate = useNavigate();
  const {
    ficha,
    addContacto,
    updateContacto,
    removeContacto,
    reorderContacto,
    generateContactoCode,
    revokeContactoCode,
    simulateContactoAceptacion,
  } = useFichaStore();

  const contactos = ficha.contactosEmergencia;

  const [toast, setToast] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const [nombre, setNombre] = useState('');
  const [parentesco, setParentesco] = useState('');
  const [telefono, setTelefono] = useState('');
  const [canalTipo, setCanalTipo] = useState<'telegram' | 'correo'>('telegram');
  const [canalValor, setCanalValor] = useState('');

  const [caducidadMap, setCaducidadMap] = useState<
    Record<number, CaducidadCodigo>
  >({});

  const openNewModal = () => {
    setEditingIndex(null);
    setNombre('');
    setParentesco('');
    setTelefono('');
    setCanalTipo('telegram');
    setCanalValor('');
    setModalOpen(true);
  };

  const openEditModal = (idx: number, c: ContactoEmergencia) => {
    setEditingIndex(idx);
    setNombre(c.nombre);
    setParentesco(c.parentesco);
    setTelefono(c.telefono);
    setCanalTipo(c.canalTipo ?? 'telegram');
    setCanalValor(c.telegramOCorreo ?? '');
    setModalOpen(true);
  };

  const handleSaveContacto = (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !telefono.trim()) return;

    const payload: ContactoEmergencia = {
      nombre: nombre.trim(),
      parentesco: parentesco.trim() || 'familiar',
      telefono: telefono.trim(),
      canalTipo,
      telegramOCorreo: canalValor.trim() || undefined,
    };

    if (editingIndex !== null) {
      updateContacto(editingIndex, payload);
      setToast('Contacto actualizado.');
    } else {
      addContacto(payload);
      setToast('Contacto agregado. Se enviará aviso de registro.');
    }
    setModalOpen(false);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setToast(`Código ${code} copiado al portapapeles.`);
    } catch {
      setToast(`Código: ${code}`);
    }
  };

  const handleShareCode = async (contactName: string, code: string) => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Código de acceso VidaQR',
          text: `Hola ${contactName}, te comparto mi código de acceso VidaQR para ver datos adicionales en emergencia: ${code}`,
        });
        setToast('Código compartido.');
        return;
      } catch {
        // Usuario canceló o falló share; usar copiar como alternativa
      }
    }
    await handleCopyCode(code);
  };

  return (
    <AppLayout
      header={
        <AppHeader
          title="Contactos y privacidad"
          subtitle="Hasta 3 contactos y códigos de acceso"
          onBack={() => navigate('/ajustes')}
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
        Cuando agregas un contacto, VidaQR le enviará un aviso explicando que
        fue registrado como tu contacto de emergencia (consentimiento de
        terceros).
      </InfoNote>

      <div className="flex items-center justify-between gap-2">
        <Button
          variant="secondary"
          fullWidth={false}
          onClick={() => navigate('/privacidad')}
        >
          ¿Qué ve quien escanea?
        </Button>

        {contactos.length < 3 && (
          <Button variant="primary" fullWidth={false} onClick={openNewModal}>
            <Plus size={16} />
            Agregar ({contactos.length}/3)
          </Button>
        )}
      </div>

      {contactos.length === 0 ? (
        <EmptyState
          title="Sin contactos de emergencia"
          description="Agrega al menos una persona para que reciba avisos y pueda llamarse desde tu ficha."
          action={
            <Button variant="primary" onClick={openNewModal}>
              Agregar primer contacto
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {contactos.map((c, idx) => {
            const caducidad =
              caducidadMap[idx] ?? c.codigoAcceso?.caducidad ?? '30d';
            const hasActiveCode =
              Boolean(c.codigoAcceso) && !c.codigoAcceso?.revocado;

            return (
              <article
                key={c.id ?? `${c.nombre}-${idx}`}
                className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[16px] font-bold text-[#101828]">
                        {idx + 1}. {c.nombre}
                      </h2>
                      <span className="text-[12px] text-[#475467]">
                        ({c.parentesco})
                      </span>
                    </div>
                    <p className="mt-0.5 text-[13px] text-[#475467]">
                      {c.telefono}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Subir a ${c.nombre}`}
                      disabled={idx === 0}
                      onClick={() => {
                        reorderContacto(idx, idx - 1);
                        setToast('Orden actualizado.');
                      }}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-full text-[#475467] hover:bg-[#F2F4F7] disabled:opacity-30"
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Bajar a ${c.nombre}`}
                      disabled={idx === contactos.length - 1}
                      onClick={() => {
                        reorderContacto(idx, idx + 1);
                        setToast('Orden actualizado.');
                      }}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-full text-[#475467] hover:bg-[#F2F4F7] disabled:opacity-30"
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Editar a ${c.nombre}`}
                      onClick={() => openEditModal(idx, c)}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-full text-[#1570EF] hover:bg-[#EFF8FF]"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Quitar a ${c.nombre}`}
                      onClick={() => {
                        removeContacto(idx);
                        setToast('Contacto eliminado.');
                      }}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-full text-[#D92D20] hover:bg-[#FEF3F2]"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {/* Canal de aviso y consentimiento */}
                <div className="rounded-[12px] bg-[#F9FAFB] p-3 space-y-2 border border-[#EAECF0]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="text-[#475467]">
                      Canal ({c.canalTipo === 'correo' ? 'Correo' : 'Telegram'}
                      ):{' '}
                      <strong className="text-[#101828]">
                        {c.telegramOCorreo || 'Sin configurar'}
                      </strong>
                    </span>
                    <Badge
                      variant={
                        c.canalEstado === 'vinculado' ? 'warning' : 'danger'
                      }
                    >
                      {c.canalEstado === 'vinculado' ? 'Vinculado' : 'Pendiente'}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="text-[#475467]">
                      Consentimiento de contacto:{' '}
                      <strong className="text-[#101828]">
                        {c.consentimientoEstado === 'aceptado'
                          ? 'Aceptado'
                          : 'Pendiente de respuesta'}
                      </strong>
                    </span>
                    {c.consentimientoEstado !== 'aceptado' && (
                      <button
                        type="button"
                        onClick={() => {
                          simulateContactoAceptacion(idx);
                          setToast(`Aviso simulado aceptado por ${c.nombre}.`);
                        }}
                        className="text-[12px] font-semibold text-[#1570EF] underline"
                      >
                        Simular aceptación
                      </button>
                    )}
                  </div>
                </div>

                {/* Código de acceso a datos adicionales */}
                <div className="rounded-[12px] border border-[#EAECF0] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#101828]">
                      <KeyRound size={15} className="text-[#B54708]" />
                      Código de acceso adicional
                    </span>
                    {c.codigoAcceso?.revocado && (
                      <Badge variant="danger">Revocado</Badge>
                    )}
                  </div>

                  {hasActiveCode && c.codigoAcceso ? (
                    <>
                      <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[#FFFAEB] px-3 py-2">
                        <div>
                          <p className="font-mono text-[16px] font-bold tracking-wider text-[#B54708]">
                            {c.codigoAcceso.codigo}
                          </p>
                          <p className="text-[11px] text-[#B54708]">
                            Caducidad:{' '}
                            {CADUCIDAD_LABELS[c.codigoAcceso.caducidad]} ·
                            Último uso:{' '}
                            {c.codigoAcceso.ultimoUso ?? 'Nunca usado'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Copiar código"
                            onClick={() =>
                              void handleCopyCode(c.codigoAcceso!.codigo)
                            }
                            className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white text-[#101828] border border-[#EAECF0]"
                          >
                            <Copy size={15} />
                          </button>
                          <button
                            type="button"
                            aria-label="Compartir código"
                            onClick={() =>
                              void handleShareCode(
                                c.nombre,
                                c.codigoAcceso!.codigo
                              )
                            }
                            className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white text-[#1570EF] border border-[#EAECF0]"
                          >
                            <Share2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <Button
                          variant="danger-link"
                          fullWidth={false}
                          onClick={() => {
                            revokeContactoCode(idx);
                            setToast(`Código de ${c.nombre} revocado.`);
                          }}
                        >
                          <ShieldBan size={14} />
                          Revocar código
                        </Button>
                        <Button
                          variant="link"
                          fullWidth={false}
                          onClick={() => {
                            generateContactoCode(idx, caducidad);
                            setToast(`Nuevo código generado para ${c.nombre}.`);
                          }}
                        >
                          Regenerar
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <Select
                        label="Caducidad del código"
                        value={caducidad}
                        options={[
                          { value: '7d', label: '7 días' },
                          { value: '30d', label: '30 días' },
                          { value: 'sin_caducidad', label: 'Sin caducidad' },
                        ]}
                        onChange={(e) =>
                          setCaducidadMap((prev) => ({
                            ...prev,
                            [idx]: e.target.value as CaducidadCodigo,
                          }))
                        }
                      />
                      <Button
                        variant="secondary"
                        onClick={() => {
                          generateContactoCode(idx, caducidad);
                          setToast(`Código generado para ${c.nombre}.`);
                        }}
                      >
                        Generar código
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={
          editingIndex !== null
            ? 'Editar contacto'
            : 'Nuevo contacto de emergencia'
        }
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveContacto} className="space-y-3">
          <TextField
            label="Nombre completo"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Carlos Torres"
            required
          />
          <TextField
            label="Parentesco"
            value={parentesco}
            onChange={(e) => setParentesco(e.target.value)}
            placeholder="Esposo, madre, hermano..."
          />
          <TextField
            label="Teléfono celular"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="+593 99 123 4567"
            required
          />
          <Select
            label="Canal de aviso por escaneo"
            value={canalTipo}
            options={[
              { value: 'telegram', label: 'Telegram' },
              { value: 'correo', label: 'Correo electrónico' },
            ]}
            onChange={(e) =>
              setCanalTipo(e.target.value as 'telegram' | 'correo')
            }
          />
          <TextField
            label={
              canalTipo === 'telegram' ? 'Usuario de Telegram' : 'Correo para avisos'
            }
            value={canalValor}
            onChange={(e) => setCanalValor(e.target.value)}
            placeholder={
              canalTipo === 'telegram' ? '@carlostorres' : 'carlos@ejemplo.ec'
            }
          />
          <div className="pt-2 space-y-2">
            <Button type="submit" variant="primary">
              Guardar contacto
            </Button>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
