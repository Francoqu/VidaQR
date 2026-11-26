import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFichaStore } from '../../store/useFichaStore';
import { CloudBackdrop } from './CloudBackdrop';

const SURFACES = ['Auto', 'Moto', 'Casco', 'Billetera', 'Celular'] as const;

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

function isSlowConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  const conn = nav.connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return (
    conn.effectiveType === '2g' ||
    conn.effectiveType === 'slow-2g' ||
    conn.effectiveType === '3g'
  );
}

export function Hero() {
  const prefersReducedMotion = useReducedMotion();
  const usuario = useFichaStore((s) => s.usuario);

  const [slowNetwork] = useState(() => isSlowConnection());
  const [videoError, setVideoError] = useState(false);

  const shouldShowPosterOnly = Boolean(prefersReducedMotion) || slowNetwork;

  const fadeProps = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.55,
            delay,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

  return (
    <section
      id="top"
      style={{
        background: 'linear-gradient(180deg, #FFFFFF 0%, #FEF3F2 100%)',
      }}
      className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden px-5 text-[#1f1f1f]"
    >
      {/* Fondo infinito de nubes (póster base + video en bucle continuo) */}
      {!videoError && (
        <CloudBackdrop
          posterOnly={shouldShowPosterOnly}
          responsivePosition
          onError={() => setVideoError(true)}
        />
      )}

      {/* Overlay claro suave encima del video (z-index 10) para legibilidad ≥4.5:1 con texto #1f1f1f */}
      {!videoError && (
        <div
          aria-hidden="true"
          style={{
            zIndex: 10,
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.24) 48%, rgba(255,255,255,0.56) 100%)',
          }}
          className="pointer-events-none absolute inset-0"
        />
      )}

      {/* Contenido central (z-index 20) */}
      <div className="relative z-20 mx-auto flex w-full max-w-[1100px] flex-1 flex-col items-center justify-center pt-[16vh] pb-12 text-center md:pt-[20vh]">
        <motion.h1
          {...fadeProps(0)}
          style={{
            fontSize: 'clamp(2.25rem, 5.2vw, 4.25rem)',
            lineHeight: 1.08,
            letterSpacing: '-0.025em',
            maxWidth: '820px',
          }}
          className="font-bold text-[#1f1f1f]"
        >
          Tu ficha médica de emergencia, a un escaneo de distancia
        </motion.h1>

        <motion.p
          {...fadeProps(0.08)}
          style={{ maxWidth: '520px' }}
          className="mt-5 text-[16px] leading-[24px] text-[#344054] md:text-[17px] md:leading-[26px]"
        >
          Crea tu ficha conversando, obtén un QR para tu auto, moto, casco,
          billetera o celular, y que quien te auxilie vea lo crítico en segundos
          y avise a tu familia.
        </motion.p>

        <motion.div
          {...fadeProps(0.16)}
          className="mt-8 flex w-full max-w-[320px] flex-col items-stretch justify-center gap-3 md:w-auto md:max-w-none md:flex-row md:items-center"
        >
          <motion.div
            whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.02 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          >
            <Link
              to={usuario ? '/inicio' : '/comenzar'}
              className="group inline-flex h-[49px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#1f1f1f] px-6 text-[15px] font-semibold text-white shadow-lg transition-all duration-200 hover:bg-[#101828] hover:shadow-xl md:w-auto"
            >
              <span>{usuario ? 'Ir a mi panel' : 'Crear mi ficha'}</span>
              <ArrowRight
                size={16}
                aria-hidden="true"
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </motion.div>

          <motion.div
            whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.02 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          >
            <a
              href="#como-funciona"
              className="inline-flex h-[49px] w-full items-center justify-center rounded-[14px] border border-[#1f1f1f]/20 bg-white/95 px-6 text-[15px] font-semibold text-[#1f1f1f] shadow-lg backdrop-blur-sm transition-all duration-200 hover:bg-white hover:shadow-xl md:w-auto"
            >
              Cómo funciona
            </a>
          </motion.div>
        </motion.div>
      </div>

      {/* Franja inferior (z-index 20) */}
      <motion.div
        {...fadeProps(0.24)}
        className="relative z-20 mx-auto w-full max-w-[1100px] py-6 text-center"
      >
        <p className="text-[12px] font-medium uppercase tracking-widest text-[#475467]">
          Funciona en
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 text-[14px] font-semibold text-[#1f1f1f] md:gap-4 md:text-[15px]">
          {SURFACES.map((item) => (
            <motion.span
              key={item}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              transition={{ duration: 0.15 }}
              className="cursor-default rounded-full border border-[#1f1f1f]/10 bg-white/65 px-4 py-1.5 shadow-2xs backdrop-blur-sm transition-colors duration-150 hover:border-[#D92D20]/40 hover:text-[#D92D20]"
            >
              {item}
            </motion.span>
          ))}
        </div>
      </motion.div>
    </section>
  );
}
