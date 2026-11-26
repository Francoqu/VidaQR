import { useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { InfoNote } from '../components/InfoNote';
import { AppLayout } from '../layouts/AppLayout';
import { PRIVACY_NOTICE_VERSION } from '../store/useFichaStore';

export function PrivacidadAvisoPage() {
  const navigate = useNavigate();

  return (
    <AppLayout
      header={
        <AppHeader
          title="Aviso de privacidad"
          subtitle={`VidaQR · Versión ${PRIVACY_NOTICE_VERSION}`}
          onBack={() => navigate('/comenzar')}
        />
      }
      footer={
        <div className="safe-bottom shrink-0 border-t border-[#EAECF0] bg-white px-4 pt-3 pb-4">
          <Button variant="primary" onClick={() => navigate('/comenzar')}>
            Volver a bienvenida
          </Button>
        </div>
      }
    >
      <InfoNote>
        Tratamiento de datos personales conforme a la Ley Orgánica de
        Protección de Datos Personales (LOPDP) de la República del Ecuador.
      </InfoNote>

      <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-4 text-[14px] leading-[21px] text-[#475467]">
        <div>
          <h2 className="text-[15px] font-semibold text-[#101828]">
            1. Qué datos guardamos
          </h2>
          <p className="mt-1">
            Guardamos únicamente los datos que tú declaras para tu ficha de
            emergencia: nombre completo, tipo de sangre, alergias (y su
            gravedad), medicamentos habituales, condiciones médicas, contacto de
            emergencia y, de forma opcional, tu seguro médico.
          </p>
        </div>

        <div>
          <h2 className="text-[15px] font-semibold text-[#101828]">
            2. Dictado por voz y procesamiento con IA
          </h2>
          <p className="mt-1">
            Cuando usas el asistente con dictado o texto libre, tu respuesta se
            procesa mediante un servicio de inteligencia artificial únicamente
            para estructurar los campos de tu ficha médica. El dictado no se
            almacena ni se registra en logs, el proveedor está configurado para
            no entrenar modelos con tus datos, y existe un límite de 60
            consultas por hora por usuario.
          </p>
        </div>

        <div>
          <h2 className="text-[15px] font-semibold text-[#101828]">
            3. Consulta opcional de cédula ecuatoriana
          </h2>
          <p className="mt-1">
            Si decides usar la autocompletación opcional con tu cédula,
            consultamos al proveedor externo autorizado (DatoEC) desde nuestro
            servidor previa verificación de tu fecha de nacimiento y tu
            consentimiento explícito. Únicamente conservamos (cifrados con
            AES-256-GCM) tu cédula, nombre, fecha de nacimiento, edad, género,
            nacionalidad y, solo si lo autorizas expresamente, tu foto. Todo lo
            demás (antecedentes judiciales, multas, RUC, pensiones, títulos o
            cónyuge) se descarta en memoria y jamás se guarda ni se registra.
            Puedes desvincular y borrar estos datos en cualquier momento desde
            Ajustes → Privacidad y datos o desde Revisión.
          </p>
        </div>

        <div>
          <h2 className="text-[15px] font-semibold text-[#101828]">
            3. Tus derechos (LOPDP Ecuador)
          </h2>
          <p className="mt-1">
            De acuerdo con la LOPDP de Ecuador, tienes derecho de acceso,
            rectificación o modificación, actualización, oposición y eliminación
            definitiva de tus datos en cualquier momento desde Ajustes o
            Contactos y privacidad. También puedes desactivar y regenerar tu QR
            de inmediato.
          </p>
        </div>
      </section>
    </AppLayout>
  );
}
