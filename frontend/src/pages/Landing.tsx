import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  Plus,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Toggle } from '../components/Toggle';
import { Hero } from '../components/landing/Hero';
import { Navbar } from '../components/landing/Navbar';
import { useFichaStore } from '../store/useFichaStore';

const STEPS = [
  {
    Icon: Plus,
    title: 'Cuéntale al asistente',
    desc: 'Habla o escribe tus alergias, sangre, medicamentos y contacto.',
  },
  {
    Icon: Check,
    title: 'Revisa y confirma',
    desc: 'Elige qué datos se ven al instante y cuáles requieren código.',
  },
  {
    Icon: AlertCircle,
    title: 'Imprime tu QR',
    desc: 'Descarga tu adhesivo para auto, moto, casco, billetera o celular.',
  },
  {
    Icon: Check,
    title: 'Quien te auxilie escanea y ve lo crítico',
    desc: 'Sin instalar apps ni crear cuentas, y tu familia recibe aviso.',
  },
] as const;

const AUDIENCE = [
  {
    title: 'Conductores',
    desc: 'Adhesivo visible en el parabrisas o guantera para asistencia vial rápida.',
  },
  {
    title: 'Motociclistas',
    desc: 'QR compacto para el casco o tanque de la moto ante cualquier caída.',
  },
  {
    title: 'Ciclistas y deportistas',
    desc: 'Lleva tus alergias y contacto de emergencia incluso sin llevar documentos.',
  },
  {
    title: 'Personas con alergias o enfermedades crónicas',
    desc: 'Destaca alergias graves como penicilina o condiciones como diabetes.',
  },
  {
    title: 'Adultos mayores y sus familias',
    desc: 'Tranquilidad para la familia con avisos de escaneo y llamada directa.',
  },
] as const;

const FAQS = [
  {
    q: '¿Quien escanea necesita instalar algo?',
    a: 'No. Cualquier celular con cámara abre la ficha médica directamente en el navegador, sin descargar aplicaciones ni iniciar sesión.',
  },
  {
    q: '¿Qué pasa si pierdo el adhesivo?',
    a: 'Puedes desactivar y regenerar tu código QR en segundos desde Mi QR. El código anterior deja de funcionar de inmediato.',
  },
  {
    q: '¿Quién ve mis datos?',
    a: 'Tú decides campo por campo qué es visible en emergencias y qué queda protegido con código de acceso para tus contactos.',
  },
  {
    q: '¿Los datos están verificados por médicos?',
    a: 'No: los declara el usuario. La ficha pública indica explícitamente que son datos declarados por el titular.',
  },
  {
    q: '¿Cuánto cuesta?',
    a: 'Por definir.',
  },
] as const;

export function Landing() {
  const prefersReducedMotion = useReducedMotion();
  const usuario = useFichaStore((s) => s.usuario);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoBlood, setDemoBlood] = useState(true);
  const [demoAllergy, setDemoAllergy] = useState(true);
  const [demoInsurance, setDemoInsurance] = useState(false);

  const revealProps = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.2 },
          transition: {
            duration: 0.45,
            delay,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#101828]">
      {/* Contenedor del Hero */}
      <div>
        <Navbar />
        <Hero />
      </div>

      {/* 1. #como-funciona */}
      <section id="como-funciona" className="bg-white py-16 px-5">
        <div className="mx-auto max-w-[1100px]">
          <motion.div {...revealProps(0)}>
            <h2 className="text-center text-[28px] leading-[34px] font-bold text-[#101828]">
              Cómo funciona VidaQR
            </h2>
            <p className="mx-auto mt-2 max-w-[560px] text-center text-[16px] leading-[24px] text-[#475467]">
              Configura tu ficha médica de emergencia en minutos.
            </p>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ Icon, title, desc }, idx) => (
              <motion.div
                key={title}
                {...revealProps(idx * 0.07)}
                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                transition={{ duration: 0.2 }}
                className="rounded-[14px] border border-[#EAECF0] bg-[#F9FAFB] p-5 transition-shadow duration-200 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FEF3F2] text-[#D92D20]"
                  >
                    <Icon size={20} strokeWidth={2.4} />
                  </span>
                  <span className="text-[12px] font-bold tracking-wider text-[#D92D20]">
                    0{idx + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-[16px] font-bold text-[#101828]">
                  {title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[20px] text-[#475467]">
                  {desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. #privacidad */}
      <section id="privacidad" className="bg-[#F9FAFB] py-16 px-5">
        <motion.div
          {...revealProps(0)}
          className="mx-auto grid max-w-[1100px] grid-cols-1 items-center gap-8 lg:grid-cols-2"
        >
          <div>
            <h2 className="text-[28px] leading-[34px] font-bold text-[#101828]">
              Tu privacidad bajo tu control
            </h2>
            <ul className="mt-5 space-y-3 text-[15px] leading-[22px] text-[#475467]">
              <li>• El QR no contiene tus datos, solo un identificador aleatorio.</li>
              <li>• Tú eliges qué ve cualquiera en una emergencia.</li>
              <li>• El resto de datos quedan protegidos solo con código.</li>
              <li>• Recibes un aviso en tu historial en cada escaneo.</li>
              <li>• Puedes desactivar o regenerar tu QR cuando quieras.</li>
            </ul>
          </div>

          <div className="rounded-[14px] border border-[#EAECF0] bg-white divide-y divide-[#EAECF0] shadow-xs">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-[15px] font-semibold text-[#101828]">
                  Tipo de sangre
                </p>
                <p className="text-[13px] text-[#475467]">O+</p>
              </div>
              <Toggle
                checked={demoBlood}
                onChange={setDemoBlood}
                ariaLabel="Ejemplo tipo de sangre"
              />
            </div>
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-[15px] font-semibold text-[#101828]">
                  Alergias graves
                </p>
                <p className="text-[13px] text-[#475467]">Penicilina (GRAVE)</p>
              </div>
              <Toggle
                checked={demoAllergy}
                onChange={setDemoAllergy}
                ariaLabel="Ejemplo alergias graves"
              />
            </div>
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-[15px] font-semibold text-[#101828]">
                  Seguro médico
                </p>
                <p className="text-[13px] text-[#B54708]">Solo con código</p>
              </div>
              <Toggle
                checked={demoInsurance}
                onChange={setDemoInsurance}
                ariaLabel="Ejemplo seguro médico"
              />
            </div>
          </div>
        </motion.div>
      </section>

      {/* 3. #para-quien */}
      <section id="para-quien" className="bg-white py-16 px-5">
        <div className="mx-auto max-w-[1100px]">
          <motion.h2
            {...revealProps(0)}
            className="text-center text-[28px] leading-[34px] font-bold text-[#101828]"
          >
            ¿Para quién es VidaQR?
          </motion.h2>
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {AUDIENCE.map((card, idx) => (
              <motion.div
                key={card.title}
                {...revealProps(idx * 0.06)}
                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                transition={{ duration: 0.2 }}
                className="rounded-[14px] border border-[#EAECF0] bg-[#F9FAFB] p-5 transition-shadow duration-200 hover:shadow-md"
              >
                <h3 className="text-[16px] font-bold text-[#101828]">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[20px] text-[#475467]">
                  {card.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. #preguntas */}
      <section id="preguntas" className="bg-[#F9FAFB] py-16 px-5">
        <motion.div {...revealProps(0)} className="mx-auto max-w-[760px]">
          <h2 className="text-center text-[28px] leading-[34px] font-bold text-[#101828]">
            Preguntas frecuentes
          </h2>
          <div className="mt-8 rounded-[14px] border border-[#EAECF0] bg-white divide-y divide-[#EAECF0]">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#F9FAFB]"
                  >
                    <span className="text-[15px] font-semibold text-[#101828]">
                      {faq.q}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-[#475467] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={
                          prefersReducedMotion
                            ? false
                            : { height: 0, opacity: 0 }
                        }
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { height: 0, opacity: 0 }
                        }
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 pb-4 text-[14px] leading-[21px] text-[#475467]">
                          {faq.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* 5. CTA final */}
      <section className="bg-white py-16 px-5 text-center">
        <motion.div
          {...revealProps(0)}
          className="mx-auto max-w-[720px] rounded-[20px] border border-[#EAECF0] bg-[#FEF3F2]/70 px-6 py-12"
        >
          <h2 className="text-[28px] leading-[34px] font-bold text-[#101828]">
            Crea tu ficha en 5 minutos
          </h2>
          <div className="mt-6 flex justify-center">
            <motion.div
              whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.02 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            >
              <Link
                to={usuario ? '/inicio' : '/comenzar'}
                className="group inline-flex h-[49px] items-center justify-center gap-2 rounded-[14px] bg-[#D92D20] px-7 text-[16px] font-semibold text-white shadow-md transition-all duration-200 hover:bg-[#B42318] hover:shadow-lg"
              >
                <span>{usuario ? 'Ir a mi panel' : 'Crear mi ficha'}</span>
                <ArrowRight
                  size={17}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </section>

      {/* 6. Footer */}
      <footer className="border-t border-[#EAECF0] bg-[#F9FAFB] px-5 py-8 text-center text-[13px] text-[#475467]">
        <div className="mx-auto max-w-[1100px] space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-4 font-medium">
            <span>© VidaQR</span>
            <Link
              to="/privacidad-aviso"
              className="text-[#1570EF] hover:underline"
            >
              Aviso de privacidad
            </Link>
            {!usuario && (
              <Link to="/ingresar" className="text-[#1570EF] hover:underline">
                Ingresar
              </Link>
            )}
          </div>
          <p>
            VidaQR no reemplaza la atención médica ni verifica los datos que
            declara cada persona.
          </p>
        </div>
      </footer>
    </div>
  );
}
