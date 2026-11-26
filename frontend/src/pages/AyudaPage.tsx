import { HelpCircle, LifeBuoy, ShieldAlert, Sticker } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { InfoNote } from '../components/InfoNote';
import { AppLayout } from '../layouts/AppLayout';

const FAQS = [
  {
    q: '¿Necesita internet o una app quien escanea mi QR?',
    a: 'No. Cualquier cámara de teléfono abre el enlace directo en el navegador sin pedir contraseña ni descargar aplicaciones.',
  },
  {
    q: '¿Qué hago si pierdo mi casco, billetera o celular con el QR?',
    a: 'Entra a "Mis códigos QR", elige el QR perdido y toca "Desactivar y regenerar QR". Ese código dejará de mostrar tu ficha de inmediato y tus otros QR seguirán activos.',
  },
  {
    q: '¿Mis datos de seguro médico quedan públicos?',
    a: 'Por defecto están ocultos y protegidos con un código adicional que solo entregas a tus contactos de confianza.',
  },
];

export function AyudaPage() {
  const navigate = useNavigate();

  return (
    <AppLayout
      desktopTitle="Centro de ayuda"
      header={
        <AppHeader
          title="Centro de ayuda"
          subtitle="Preguntas frecuentes y soporte"
          onBack={() => navigate(-1)}
        />
      }
    >
      <InfoNote>
        ¿Necesitas asistencia directa? Escríbenos desde{' '}
        <Link to="/contacto" className="font-semibold text-[#1570EF] underline">
          Contacto y soporte
        </Link>
        .
      </InfoNote>

      <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101828]">
          <Sticker size={18} className="text-[#D92D20]" />
          Cómo pegar tu adhesivo VidaQR
        </h2>
        <ul className="list-disc pl-5 text-[14px] leading-[21px] text-[#475467] space-y-1.5">
          <li>
            <strong>Parabrisas de auto:</strong> esquina inferior del lado del
            conductor, limpia y seca.
          </li>
          <li>
            <strong>Casco de moto o bici:</strong> zona lateral o trasera plana,
            evitando curvaturas pronunciadas.
          </li>
          <li>
            <strong>Billetera:</strong> imprime la tarjeta tamaño crédito (frente
            QR y reverso) y colócala en un bolsillo transparente.
          </li>
          <li>
            <strong>Celular:</strong> parte trasera o imagen en pantalla de
            bloqueo.
          </li>
        </ul>
      </section>

      <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101828]">
          <ShieldAlert size={18} className="text-[#B54708]" />
          Qué hacer si pierdes un código QR
        </h2>
        <p className="text-[14px] leading-[21px] text-[#475467]">
          Desactiva únicamente el QR extraviado desde{' '}
          <Link to="/mi-qr" className="font-semibold text-[#1570EF] underline">
            Mis códigos QR
          </Link>
          . Los demás códigos (por ejemplo, el de tu auto o billetera) seguirán
          funcionando normalmente.
        </p>
      </section>

      <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101828]">
          <HelpCircle size={18} className="text-[#1570EF]" />
          Preguntas frecuentes
        </h2>
        <div className="divide-y divide-[#EAECF0]">
          {FAQS.map((item) => (
            <div key={item.q} className="py-3 first:pt-0 last:pb-0">
              <p className="text-[14px] font-semibold text-[#101828]">
                {item.q}
              </p>
              <p className="mt-1 text-[13px] leading-[19px] text-[#475467]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Button
          variant="primary"
          fullWidth={false}
          onClick={() => navigate('/contacto')}
        >
          <LifeBuoy size={16} />
          Contactar soporte
        </Button>
        <Button
          variant="secondary"
          fullWidth={false}
          onClick={() => navigate('/terminos')}
        >
          Términos de uso
        </Button>
      </div>
    </AppLayout>
  );
}
