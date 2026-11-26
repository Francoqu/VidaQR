import { Link, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { InfoNote } from '../components/InfoNote';
import { AppLayout } from '../layouts/AppLayout';

export function TerminosPage() {
  const navigate = useNavigate();

  return (
    <AppLayout
      desktopTitle="Términos y condiciones"
      header={
        <AppHeader
          title="Términos y condiciones"
          subtitle="VidaQR · República del Ecuador"
          onBack={() => navigate(-1)}
        />
      }
    >
      <InfoNote>
        VidaQR es una herramienta informativa de apoyo en emergencias; no
        sustituye la valoración ni el diagnóstico de personal médico.
      </InfoNote>

      <section className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-4 text-[14px] leading-[21px] text-[#475467]">
        <div>
          <h2 className="text-[15px] font-semibold text-[#101828]">
            1. Naturaleza de los datos declarados
          </h2>
          <p className="mt-1">
            Toda la información registrada en VidaQR es declarada directamente
            por el titular o su representante familiar. El titular es responsable
            de mantener sus datos actualizados y verificar su exactitud.
          </p>
        </div>

        <div>
          <h2 className="text-[15px] font-semibold text-[#101828]">
            2. Uso del código QR en emergencias
          </h2>
          <p className="mt-1">
            Al confirmar tu ficha, autorizas que los campos marcados como
            visibles se muestren sin iniciar sesión a cualquier persona o
            paramédico que escanee tu código QR.
          </p>
        </div>

        <div>
          <h2 className="text-[15px] font-semibold text-[#101828]">
            3. Privacidad y eliminación
          </h2>
          <p className="mt-1">
            El tratamiento de datos se rige por la Ley Orgánica de Protección de
            Datos Personales (LOPDP) de Ecuador. Consulta nuestro{' '}
            <Link
              to="/privacidad-aviso"
              className="font-semibold text-[#1570EF] underline"
            >
              Aviso de privacidad
            </Link>
            .
          </p>
        </div>
      </section>

      <Button variant="secondary" fullWidth={false} onClick={() => navigate(-1)}>
        Volver
      </Button>
    </AppLayout>
  );
}
