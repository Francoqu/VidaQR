import { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { BottomNav } from '../components/BottomNav';
import { Button } from '../components/Button';
import { ChatBubble } from '../components/ChatBubble';
import { ChatInputBar } from '../components/ChatInputBar';
import { Checkbox } from '../components/Checkbox';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InfoNote } from '../components/InfoNote';
import { Logo } from '../components/Logo';
import { Modal } from '../components/Modal';
import { ProgressBar } from '../components/ProgressBar';
import { QrCard } from '../components/QrCard';
import { QuickReplyChips } from '../components/QuickReplyChips';
import { Select } from '../components/Select';
import { Skeleton } from '../components/Skeleton';
import { SuccessNote } from '../components/SuccessNote';
import { SummaryRow } from '../components/SummaryRow';
import { TextField } from '../components/TextField';
import { Toast } from '../components/Toast';
import { Toggle } from '../components/Toggle';
import { WarningNote } from '../components/WarningNote';
import { AppLayout } from '../layouts/AppLayout';

export function ComponentesCatalogPage() {
  const [toggleOn, setToggleOn] = useState(true);
  const [checked, setChecked] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [chatVal, setChatVal] = useState('');

  return (
    <AppLayout
      header={
        <AppHeader
          title="Catálogo de componentes"
          subtitle="Solo visible en desarrollo (/_componentes)"
        />
      }
      showBottomNav
    >
      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-[#101828]">Logo (72px y 28px)</h2>
        <div className="flex items-center gap-4">
          <Logo size={72} />
          <Logo size={28} />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-[#101828]">Buttons</h2>
        <Button variant="primary">Botón primario</Button>
        <Button variant="secondary">Botón secundario</Button>
        <Button variant="primary" loading>
          Cargando...
        </Button>
        <Button variant="primary" disabled>
          Deshabilitado
        </Button>
        <div className="flex gap-4">
          <Button variant="link" fullWidth={false}>
            Enlace azul
          </Button>
          <Button variant="danger-link" fullWidth={false}>
            Enlace rojo
          </Button>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-[#101828]">ProgressBar</h2>
        <div className="rounded-[14px] border border-[#EAECF0] overflow-hidden">
          <ProgressBar currentStep={3} totalSteps={8} label="Alergias" />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-[#101828]">
          ChatBubble & QuickReplyChips
        </h2>
        <ChatBubble
          message={{
            id: 'cat-b',
            sender: 'bot',
            text: '¿Qué reacción te provoca si la tomas?',
          }}
        />
        <ChatBubble
          message={{
            id: 'cat-u',
            sender: 'user',
            text: 'Dificultad para respirar',
          }}
        />
        <QuickReplyChips
          chips={[
            { id: '1', label: 'Sarpullido', value: 'Sarpullido' },
            {
              id: '2',
              label: 'Dificultad para respirar',
              variant: 'danger',
              value: 'Dificultad para respirar',
            },
            { id: '3', label: 'Omitir', value: 'Omitir' },
          ]}
          onSelect={() => { }}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-[#101828]">ChatInputBar</h2>
        <div className="rounded-[14px] border border-[#EAECF0] overflow-hidden">
          <ChatInputBar
            value={chatVal}
            onChange={setChatVal}
            onSend={() => setChatVal('')}
            onMicClick={() => { }}
          />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-[#101828]">
          Toggle, Badges & Notes
        </h2>
        <div className="flex items-center gap-3">
          <Toggle
            checked={toggleOn}
            onChange={setToggleOn}
            ariaLabel="Interruptor de prueba"
          />
          <Badge variant="danger">GRAVE · dificultad para respirar</Badge>
          <Badge variant="warning">Solo con código</Badge>
        </div>
        <InfoNote>Nota informativa azul (InfoNote).</InfoNote>
        <SuccessNote>Nota de éxito verde (SuccessNote).</SuccessNote>
        <WarningNote>Nota de advertencia ámbar (WarningNote).</WarningNote>
      </section>

      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-[#101828]">SummaryRow & QrCard</h2>
        <div className="rounded-[14px] border border-[#EAECF0] px-4">
          <SummaryRow
            label="Alergias"
            value="Penicilina"
            badge={<Badge variant="danger">GRAVE · dificultad para respirar</Badge>}
            onEdit={() => { }}
          />
          <SummaryRow
            label="Seguro médico"
            value="No declarado"
            mutedValue
            onEdit={() => { }}
          />
        </div>
        <QrCard
          shortUrl="vida.qr/k7Xp9mQ2w"
          qrElementId="catalog-qr"
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-[#101828]">
          Inputs, Modal, Toast, States & BottomNav
        </h2>
        <TextField label="Campo de texto" placeholder="Ej. O+" hint="Texto de ayuda" />
        <Select
          label="Selector"
          options={[
            { value: 'O+', label: 'O+' },
            { value: 'A+', label: 'A+' },
          ]}
        />
        <Checkbox
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          label="Casilla de verificación accesible"
        />
        <Button variant="secondary" onClick={() => setModalOpen(true)}>
          Abrir Modal accesible
        </Button>
        <Toast message="Cambios guardados correctamente" variant="success" />
        <Skeleton className="h-12 w-full" />
        <EmptyState
          title="Sin registros"
          description="Ejemplo de estado vacío reutilizable."
        />
        <ErrorState
          message="Ejemplo de estado de error con reintento."
          onRetry={() => { }}
        />
        <div className="rounded-[14px] border border-[#EAECF0] overflow-hidden">
          <BottomNav />
        </div>
      </section>

      <Modal
        open={modalOpen}
        title="Modal de confirmación"
        onClose={() => setModalOpen(false)}
      >
        <p className="text-[14px] text-[#475467]">
          Soporta cierre con Escape y trampa de foco accesible.
        </p>
        <div className="mt-4">
          <Button variant="primary" onClick={() => setModalOpen(false)}>
            Cerrar
          </Button>
        </div>
      </Modal>
    </AppLayout>
  );
}
