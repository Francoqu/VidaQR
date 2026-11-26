import { ChevronDown, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { CedulaVerificationCard } from '../components/CedulaVerificationCard';
import { InfoNote } from '../components/InfoNote';
import { Select } from '../components/Select';
import { TextField } from '../components/TextField';
import { AppLayout } from '../layouts/AppLayout';
import { useFichaStore } from '../store/useFichaStore';
import type { GravedadAlergia } from '../types/ficha';

const BLOOD_OPTIONS = [
  { value: 'O+', label: 'O+' },
  { value: 'O-', label: 'O-' },
  { value: 'A+', label: 'A+' },
  { value: 'A-', label: 'A-' },
  { value: 'B+', label: 'B+' },
  { value: 'B-', label: 'B-' },
  { value: 'AB+', label: 'AB+' },
  { value: 'AB-', label: 'AB-' },
  { value: 'No sé', label: 'No sé' },
];

function CollapsibleSection({
  title,
  count,
  defaultOpen = false,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-[14px] border border-[#EAECF0] bg-white overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left hover:bg-[#F9FAFB]"
      >
        <span className="text-[15px] font-semibold text-[#101828]">
          {title}
          {count !== undefined ? ` (${count})` : ''}
        </span>
        <ChevronDown
          size={18}
          className={`text-[#475467] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && (
        <div className="border-t border-[#EAECF0] px-4 py-3.5 space-y-3">
          {children}
        </div>
      )}
    </section>
  );
}

export function FormularioPage() {
  const navigate = useNavigate();
  const {
    ficha,
    updateFichaField,
    addAlergia,
    removeAlergia,
    addMedicamento,
    removeMedicamento,
    addCondicion,
    removeCondicion,
    addContacto,
    removeContacto,
  } = useFichaStore();

  const [newAlergia, setNewAlergia] = useState('');
  const [newReaccion, setNewReaccion] = useState('');
  const [newGravedad, setNewGravedad] = useState<GravedadAlergia>('grave');

  const [newMedNombre, setNewMedNombre] = useState('');
  const [newMedDosis, setNewMedDosis] = useState('');
  const [newMedCritico, setNewMedCritico] = useState(false);

  const [newCondicion, setNewCondicion] = useState('');

  const [cNombre, setCNombre] = useState('');
  const [cParentesco, setCParentesco] = useState('');
  const [cTelefono, setCTelefono] = useState('');
  const [cTelegram, setCTelegram] = useState('');

  const handleAddAlergia = () => {
    if (!newAlergia.trim()) return;
    addAlergia({
      nombre: newAlergia.trim(),
      reaccion: newReaccion.trim() || undefined,
      gravedad: newGravedad,
      grave: newGravedad === 'grave',
    });
    setNewAlergia('');
    setNewReaccion('');
  };

  const handleAddMed = () => {
    if (!newMedNombre.trim()) return;
    addMedicamento({
      nombre: newMedNombre.trim(),
      dosis: newMedDosis.trim() || undefined,
      frecuencia: 'todos los días',
      critico: newMedCritico,
    });
    setNewMedNombre('');
    setNewMedDosis('');
    setNewMedCritico(false);
  };

  const handleAddCondicion = () => {
    if (!newCondicion.trim()) return;
    addCondicion(newCondicion.trim());
    setNewCondicion('');
  };

  const handleAddContacto = () => {
    if (!cNombre.trim() || !cTelefono.trim()) return;
    addContacto({
      nombre: cNombre.trim(),
      parentesco: cParentesco.trim() || 'familiar',
      telefono: cTelefono.trim(),
      telegramOCorreo: cTelegram.trim() || undefined,
    });
    setCNombre('');
    setCParentesco('');
    setCTelefono('');
    setCTelegram('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigate('/asistente?paso=8');
  };

  return (
    <AppLayout
      desktopTitle="Formulario médico"
      header={
        <AppHeader
          title="Formulario médico"
          subtitle="Edición directa sin conexión ni IA"
          onBack={() => navigate('/asistente')}
        />
      }
      footer={
        <div className="safe-bottom shrink-0 border-t border-[#EAECF0] bg-white px-4 pt-3 pb-4 lg:border-t-0">
          <Button type="submit" form="classic-ficha-form" variant="primary">
            Revisar y generar QR
          </Button>
        </div>
      }
    >
      <InfoNote>
        Tus cambios se guardan automáticamente en tu borrador local.
      </InfoNote>

      <Button
        variant="secondary"
        fullWidth={false}
        onClick={() => navigate('/asistente?modo=actualizacion')}
      >
        <Sparkles size={16} />
        Actualizar con el asistente
      </Button>

      <div className="lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        <form
          id="classic-ficha-form"
          onSubmit={handleSubmit}
          className="space-y-3 lg:col-span-8 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0"
        >
        <CollapsibleSection title="1. Datos básicos" defaultOpen>
          <TextField
            label="Nombre completo"
            value={ficha.nombre}
            onChange={(e) => updateFichaField('nombre', e.target.value)}
          />
          <Select
            label="Tipo de sangre"
            value={ficha.tipoSangre}
            options={BLOOD_OPTIONS}
            onChange={(e) => updateFichaField('tipoSangre', e.target.value)}
          />
        </CollapsibleSection>

        <CollapsibleSection title="Identificación (opcional)">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] text-[#475467]">
              {ficha.cedulaEnmascarada
                ? `Cédula: ${ficha.cedulaEnmascarada}`
                : 'Sin cédula vinculada'}
            </span>
            {ficha.cedulaVerificada && (
              <Badge variant="warning">Verificada con cédula</Badge>
            )}
          </div>

          {!ficha.cedulaVerificada ? (
            <CedulaVerificationCard
              compact
              onComplete={() => {}}
            />
          ) : (
            <div className="space-y-2.5">
              <TextField
                label="Fecha de nacimiento"
                value={ficha.fechaNacimiento ?? ''}
                onChange={(e) => updateFichaField('fechaNacimiento', e.target.value)}
              />
              <TextField
                label="Edad"
                inputMode="numeric"
                value={ficha.edad !== undefined ? String(ficha.edad) : ''}
                onChange={(e) => {
                  const num = Number(e.target.value.replace(/\D/g, ''));
                  updateFichaField('edad', Number.isNaN(num) ? undefined : num);
                }}
              />
              <TextField
                label="Género"
                value={ficha.genero ?? ''}
                onChange={(e) => updateFichaField('genero', e.target.value)}
              />
              <TextField
                label="Nacionalidad"
                value={ficha.nacionalidad ?? ''}
                onChange={(e) => updateFichaField('nacionalidad', e.target.value)}
              />
            </div>
          )}

          <TextField
            label="Documento de identidad (pasaporte u otro)"
            placeholder="Opcional para extranjeros"
            maxLength={60}
            value={ficha.documentoExtranjero ?? ''}
            onChange={(e) => updateFichaField('documentoExtranjero', e.target.value)}
          />
        </CollapsibleSection>

        <CollapsibleSection title="2. Alergias" count={ficha.alergias.length} defaultOpen>
          {ficha.alergias.map((al, idx) => (
            <div
              key={`${al.nombre}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-[12px] border border-[#EAECF0] bg-[#F9FAFB] px-3 py-2"
            >
              <div>
                <p className="text-[14px] font-semibold text-[#101828]">
                  {al.nombre}
                </p>
                {al.grave && (
                  <Badge variant="danger">
                    GRAVE · {al.reaccion ?? 'reacción severa'}
                  </Badge>
                )}
              </div>
              <button
                type="button"
                aria-label={`Quitar alergia ${al.nombre}`}
                onClick={() => removeAlergia(idx)}
                className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#D92D20] hover:bg-[#FEF3F2]"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          <div className="space-y-2 pt-1">
            <TextField
              label="Nueva alergia"
              placeholder="Ej. Penicilina"
              value={newAlergia}
              onChange={(e) => setNewAlergia(e.target.value)}
            />
            <TextField
              label="Reacción"
              placeholder="Ej. Dificultad para respirar"
              value={newReaccion}
              onChange={(e) => setNewReaccion(e.target.value)}
            />
            <Select
              label="Gravedad"
              value={newGravedad}
              options={[
                { value: 'grave', label: 'Grave' },
                { value: 'moderada', label: 'Moderada' },
                { value: 'leve', label: 'Leve' },
              ]}
              onChange={(e) => setNewGravedad(e.target.value as GravedadAlergia)}
            />
            <Button variant="secondary" onClick={handleAddAlergia}>
              <Plus size={16} /> Agregar alergia
            </Button>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="3. Medicamentos" count={ficha.medicamentos.length}>
          {ficha.medicamentos.map((med, idx) => (
            <div
              key={`${med.nombre}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-[12px] border border-[#EAECF0] bg-[#F9FAFB] px-3 py-2"
            >
              <p className="text-[14px] font-semibold text-[#101828]">
                {med.nombre} {med.dosis ?? ''}
              </p>
              <button
                type="button"
                aria-label={`Quitar medicamento ${med.nombre}`}
                onClick={() => removeMedicamento(idx)}
                className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#D92D20] hover:bg-[#FEF3F2]"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <TextField
            label="Medicamento"
            placeholder="Ej. Metformina"
            value={newMedNombre}
            onChange={(e) => setNewMedNombre(e.target.value)}
          />
          <TextField
            label="Dosis"
            placeholder="Ej. 850 mg"
            value={newMedDosis}
            onChange={(e) => setNewMedDosis(e.target.value)}
          />
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[13px] text-[#101828]">
            <input
              type="checkbox"
              checked={newMedCritico}
              onChange={(e) => setNewMedCritico(e.target.checked)}
              className="h-5 w-5 rounded border-[#98A2B3] accent-[#D92D20]"
            />
            <span>Medicamento crítico en emergencias</span>
          </label>
          <Button variant="secondary" onClick={handleAddMed}>
            <Plus size={16} /> Agregar medicamento
          </Button>
        </CollapsibleSection>

        <CollapsibleSection title="4. Condiciones médicas" count={ficha.condiciones.length}>
          {ficha.condiciones.map((cond, idx) => (
            <div
              key={`${cond}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-[12px] border border-[#EAECF0] bg-[#F9FAFB] px-3 py-2"
            >
              <p className="text-[14px] font-semibold text-[#101828]">{cond}</p>
              <button
                type="button"
                aria-label={`Quitar condición ${cond}`}
                onClick={() => removeCondicion(idx)}
                className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#D92D20] hover:bg-[#FEF3F2]"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <TextField
            label="Nueva condición"
            placeholder="Ej. Diabetes tipo 2"
            value={newCondicion}
            onChange={(e) => setNewCondicion(e.target.value)}
          />
          <Button variant="secondary" onClick={handleAddCondicion}>
            <Plus size={16} /> Agregar condición
          </Button>
        </CollapsibleSection>

        <CollapsibleSection
          title="5. Contactos de emergencia"
          count={ficha.contactosEmergencia.length}
        >
          {ficha.contactosEmergencia.map((c, idx) => (
            <div
              key={`${c.nombre}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-[12px] border border-[#EAECF0] bg-[#F9FAFB] px-3 py-2"
            >
              <div>
                <p className="text-[14px] font-semibold text-[#101828]">
                  {c.nombre} ({c.parentesco})
                </p>
                <p className="text-[12px] text-[#475467]">
                  {c.telefono}
                  {c.telegramOCorreo ? ` · ${c.telegramOCorreo}` : ''}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Quitar contacto ${c.nombre}`}
                onClick={() => removeContacto(idx)}
                className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#D92D20] hover:bg-[#FEF3F2]"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {ficha.contactosEmergencia.length < 3 ? (
            <div className="space-y-2 pt-1">
              <TextField
                label="Nombre"
                placeholder="Carlos Torres"
                value={cNombre}
                onChange={(e) => setCNombre(e.target.value)}
              />
              <TextField
                label="Parentesco"
                placeholder="Esposo"
                value={cParentesco}
                onChange={(e) => setCParentesco(e.target.value)}
              />
              <TextField
                label="Teléfono"
                placeholder="+593 99 123 4567"
                value={cTelefono}
                onChange={(e) => setCTelefono(e.target.value)}
              />
              <TextField
                label="Telegram o correo para avisos"
                placeholder="@carlostorres"
                value={cTelegram}
                onChange={(e) => setCTelegram(e.target.value)}
              />
              <Button variant="secondary" onClick={handleAddContacto}>
                <Plus size={16} /> Agregar contacto (máx. 3)
              </Button>
            </div>
          ) : (
            <p className="text-[12px] text-[#475467]">
              Alcanzaste el máximo de 3 contactos de emergencia.
            </p>
          )}
        </CollapsibleSection>

        <CollapsibleSection title="6. Seguro médico (opcional)">
          <TextField
            label="Aseguradora"
            placeholder="Ej. Salud S.A."
            value={ficha.seguroMedico.declarado ? ficha.seguroMedico.aseguradora : ''}
            onChange={(e) =>
              updateFichaField('seguroMedico', {
                ...ficha.seguroMedico,
                aseguradora: e.target.value,
                declarado: Boolean(e.target.value.trim()),
              })
            }
          />
          <TextField
            label="Número de póliza"
            placeholder="Ej. 000123"
            value={ficha.seguroMedico.declarado ? ficha.seguroMedico.poliza : ''}
            onChange={(e) =>
              updateFichaField('seguroMedico', {
                ...ficha.seguroMedico,
                poliza: e.target.value,
                declarado: Boolean(
                  e.target.value.trim() || ficha.seguroMedico.aseguradora
                ),
              })
            }
          />
        </CollapsibleSection>

        <CollapsibleSection title="7. Otros datos importantes (opcional)">
          <TextField
            label="Dispositivos médicos"
            placeholder="Ej. Marcapasos, bomba de insulina"
            value={(ficha.dispositivosMedicos ?? []).map((d) => d.nombre).join(', ')}
            onChange={(e) => {
              const items = e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .map((nombre) => ({ nombre }));
              updateFichaField('dispositivosMedicos', items);
            }}
          />
          <Select
            label="Donante de órganos"
            value={ficha.donanteOrganos ?? 'no_declarado'}
            options={[
              { value: 'no_declarado', label: 'No declarado' },
              { value: 'si', label: 'Sí' },
              { value: 'no', label: 'No' },
            ]}
            onChange={(e) =>
              updateFichaField(
                'donanteOrganos',
                e.target.value as 'si' | 'no' | 'no_declarado'
              )
            }
          />
          <TextField
            label="Instrucciones para el rescatista (máx. 280 caracteres)"
            maxLength={280}
            placeholder="Ej. No administrar antiinflamatorios..."
            value={ficha.instruccionesRescatista ?? ''}
            onChange={(e) =>
              updateFichaField('instruccionesRescatista', e.target.value.slice(0, 280))
            }
          />
        </CollapsibleSection>
      </form>

      <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-4 rounded-[14px] border border-[#EAECF0] bg-white p-5 space-y-2.5">
        <h2 className="text-[16px] font-bold text-[#101828]">Resumen actual</h2>
        <p className="text-[13px] text-[#475467]">
          <strong>Nombre:</strong> {ficha.nombre || 'No declarado'}
        </p>
        <p className="text-[13px] text-[#475467]">
          <strong>Sangre:</strong> {ficha.tipoSangre || 'No declarado'}
        </p>
        <p className="text-[13px] text-[#475467]">
          <strong>Alergias:</strong> {ficha.alergias.length}
        </p>
        <p className="text-[13px] text-[#475467]">
          <strong>Medicamentos:</strong> {ficha.medicamentos.length}
        </p>
        <p className="text-[13px] text-[#475467]">
          <strong>Contactos:</strong> {ficha.contactosEmergencia.length}/3
        </p>
      </aside>
      </div>
    </AppLayout>
  );
}
