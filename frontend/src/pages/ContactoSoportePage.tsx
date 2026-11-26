import { Mail, MessageSquare } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { InfoNote } from '../components/InfoNote';
import { SuccessNote } from '../components/SuccessNote';
import { TextField } from '../components/TextField';
import { AppLayout } from '../layouts/AppLayout';

export function ContactoSoportePage() {
  const navigate = useNavigate();
  const [correo, setCorreo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!correo.trim() || !mensaje.trim()) return;
    setSent(true);
    setMensaje('');
  };

  return (
    <AppLayout
      desktopTitle="Contacto y soporte"
      header={
        <AppHeader
          title="Contacto y soporte"
          subtitle="Atención en Ecuador y derechos LOPDP"
          onBack={() => navigate(-1)}
        />
      }
    >
      <InfoNote>
        Canal oficial de soporte técnico, reporte de incidentes de seguridad y
        solicitudes LOPDP: <strong>soporte@vida.qr</strong>.
      </InfoNote>

      {sent ? (
        <SuccessNote>
          Recibimos tu mensaje. Nuestro equipo te responderá al correo
          proporcionado en menos de 24 horas hábiles.
        </SuccessNote>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3.5"
        >
          <TextField
            label="Tu correo electrónico"
            type="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="tu@correo.ec"
            required
          />

          <div>
            <label
              htmlFor="soporte-msg"
              className="mb-1.5 block text-[13px] font-semibold text-[#101828]"
            >
              ¿En qué podemos ayudarte?
            </label>
            <textarea
              id="soporte-msg"
              rows={4}
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder="Describe tu consulta o incidente..."
              required
              className="w-full rounded-[12px] border border-[#98A2B3] bg-white p-3 text-[14px] text-[#101828] focus:border-[#1570EF] focus:outline-none"
            />
          </div>

          <Button type="submit" variant="primary" fullWidth={false}>
            <MessageSquare size={16} />
            Enviar mensaje
          </Button>
        </form>
      )}

      <div className="flex items-center gap-2 text-[13px] text-[#475467]">
        <Mail size={15} aria-hidden="true" />
        <span>soporte@vida.qr · Quito, Ecuador</span>
      </div>
    </AppLayout>
  );
}
