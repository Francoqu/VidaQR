import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useFichaStore } from '../../store/useFichaStore';

const ANCHOR_LINKS = [
  { id: 'como-funciona', href: '#como-funciona', label: 'Cómo funciona' },
  { id: 'privacidad', href: '#privacidad', label: 'Privacidad' },
  { id: 'para-quien', href: '#para-quien', label: 'Para quién' },
  { id: 'preguntas', href: '#preguntas', label: 'Preguntas' },
] as const;

export function Navbar() {
  const prefersReducedMotion = useReducedMotion();
  const usuario = useFichaStore((s) => s.usuario);

  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [logoHovered, setLogoHovered] = useState(false);
  const [canHover, setCanHover] = useState(false);

  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastScrollY = useRef(0);

  // Magnetic motion values (desktop pointer only)
  const rawMagX = useMotionValue(0);
  const rawMagY = useMotionValue(0);
  const magX = useSpring(rawMagX, { stiffness: 260, damping: 24 });
  const magY = useSpring(rawMagY, { stiffness: 260, damping: 24 });

  // Cursor sheen coordinates inside pill
  const sheenX = useMotionValue(-200);
  const sheenY = useMotionValue(-200);
  const sheenOpacity = useMotionValue(0);
  const sheenBg = useMotionTemplate`radial-gradient(160px circle at ${sheenX}px ${sheenY}px, rgba(255,255,255,0.35), transparent 70%)`;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    setCanHover(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setCanHover(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Scroll compact (>40px) & hide on scroll down (>120px)
  useEffect(() => {
    const onScroll = () => {
      const currentY = window.scrollY;
      setScrolled(currentY > 40);

      if (currentY < 100) {
        setActiveSection(null);
      }

      if (!prefersReducedMotion && !menuOpen) {
        if (currentY > 120 && currentY > lastScrollY.current + 4) {
          setHiddenOnScroll(true);
        } else if (currentY < lastScrollY.current - 4 || currentY <= 120) {
          setHiddenOnScroll(false);
        }
      } else {
        setHiddenOnScroll(false);
      }
      lastScrollY.current = currentY;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [menuOpen, prefersReducedMotion]);

  // IntersectionObserver para enlace activo por sección
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = ANCHOR_LINKS.map((l) =>
      document.getElementById(l.id)
    ).filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 100) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.3, 0.6] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Esc, click fuera y bloqueo de scroll del body en móvil
  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (
        navContainerRef.current &&
        !navContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menuOpen]);

  const handlePillMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!canHover || prefersReducedMotion || !pillRef.current) return;
    const rect = pillRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    sheenX.set(relX);
    sheenY.set(relY);
    sheenOpacity.set(1);

    const normX = (relX / rect.width - 0.5) * 2;
    const normY = (relY / rect.height - 0.5) * 2;
    rawMagX.set(Math.max(-3, Math.min(3, normX * 3)));
    rawMagY.set(Math.max(-3, Math.min(3, normY * 3)));
  };

  const handlePillMouseLeave = () => {
    rawMagX.set(0);
    rawMagY.set(0);
    sheenOpacity.set(0);
    setHoveredId(null);
  };

  const handleLogoClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMenuOpen(false);
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const indicatorTarget = hoveredId ?? activeSection;
  const enableMouseEffects = canHover && !prefersReducedMotion;

  return (
    <motion.header
      initial={prefersReducedMotion ? false : { opacity: 0, y: -16 }}
      animate={{
        opacity: 1,
        y: hiddenOnScroll && !prefersReducedMotion ? -96 : 0,
      }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className="fixed top-4 left-0 right-0 z-40 px-4"
    >
      <nav
        ref={navContainerRef}
        aria-label="Principal"
        className="mx-auto max-w-[780px]"
      >
        <motion.div
          ref={pillRef}
          onMouseMove={handlePillMouseMove}
          onMouseLeave={handlePillMouseLeave}
          style={{
            x: enableMouseEffects ? magX : 0,
            y: enableMouseEffects ? magY : 0,
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            background: scrolled
              ? 'rgba(255, 255, 255, 0.72)'
              : 'rgba(255, 255, 255, 0.55)',
            border: '1px solid rgba(255, 255, 255, 0.75)',
            boxShadow: scrolled
              ? '0 12px 34px rgba(16, 24, 40, 0.14)'
              : '0 8px 28px rgba(16, 24, 40, 0.08)',
            padding: scrolled ? '8px 18px' : '11px 22px',
            transition:
              'padding 250ms ease, background-color 250ms ease, box-shadow 250ms ease',
          }}
          className="relative flex items-center justify-between overflow-hidden rounded-full text-[#1f1f1f]"
        >
          {/* Brillo de vidrio que sigue al cursor */}
          {enableMouseEffects && (
            <motion.div
              aria-hidden="true"
              style={{
                background: sheenBg,
                opacity: sheenOpacity,
              }}
              className="pointer-events-none absolute inset-0 rounded-full"
            />
          )}

          {/* Logo VidaQR con cuadrito rojo y cruz rotatoria */}
          <a
            href="#top"
            onClick={handleLogoClick}
            onMouseEnter={() => setLogoHovered(true)}
            onMouseLeave={() => setLogoHovered(false)}
            className="relative z-10 inline-flex min-h-[36px] items-center gap-2 rounded-full pr-2 text-[16px] font-bold tracking-tight text-[#1f1f1f]"
          >
            <motion.span
              aria-hidden="true"
              animate={
                !prefersReducedMotion && logoHovered
                  ? { scale: [1, 1.08, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.35 }}
              className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-[8px] bg-[#D92D20] text-white"
            >
              <motion.span
                animate={
                  !prefersReducedMotion && logoHovered
                    ? { rotate: 90 }
                    : { rotate: 0 }
                }
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                className="inline-flex"
              >
                <Plus size={14} strokeWidth={3} />
              </motion.span>
            </motion.span>
            <span>VidaQR</span>
          </a>

          {/* Enlaces escritorio (>= 768px) */}
          <div className="relative z-10 hidden md:flex items-center gap-1 text-[14px] font-medium">
            {ANCHOR_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              const isPillTarget = indicatorTarget === item.id;

              return (
                <motion.a
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'true' : undefined}
                  onMouseEnter={() => setHoveredId(item.id)}
                  onFocus={() => setHoveredId(item.id)}
                  onBlur={() => setHoveredId(null)}
                  whileHover={
                    prefersReducedMotion ? undefined : { y: -1, scale: 1.03 }
                  }
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: 0.97 }
                  }
                  transition={{ duration: 0.2 }}
                  style={{
                    color:
                      isActive || hoveredId === item.id
                        ? '#1f1f1f'
                        : 'rgba(40, 40, 40, 0.72)',
                  }}
                  className="relative inline-flex items-center justify-center rounded-full px-3 py-1.5 transition-colors duration-200"
                >
                  {isPillTarget && (
                    <motion.span
                      layoutId="navbar-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 30,
                      }}
                      style={{
                        background: 'rgba(255, 255, 255, 0.75)',
                        boxShadow: '0 2px 8px rgba(16, 24, 40, 0.06)',
                      }}
                      className="absolute inset-0 -z-10 rounded-full"
                    />
                  )}
                  <span>{item.label}</span>
                  {/* Subrayado fino rojo desde el centro cuando está activo */}
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{ scaleX: isActive ? 1 : 0 }}
                    transition={{ duration: 0.2 }}
                    style={{ originX: 0.5 }}
                    className="absolute bottom-0.5 left-3 right-3 h-[2px] rounded-full bg-[#D92D20]"
                  />
                </motion.a>
              );
            })}

            {/* Botón destacado Ingresar / Mi panel */}
            <motion.div
              whileHover={prefersReducedMotion ? undefined : { y: -1 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="ml-1"
            >
              <Link
                to={usuario ? '/inicio' : '/ingresar'}
                onMouseEnter={() => setHoveredId(null)}
                className="inline-flex items-center justify-center rounded-full bg-[#FEF3F2] px-3.5 py-1.5 text-[14px] font-semibold text-[#D92D20] transition-all duration-200 hover:bg-[#D92D20] hover:text-white hover:shadow-[0_4px_14px_rgba(217,45,32,0.28)]"
              >
                {usuario ? 'Mi panel' : 'Ingresar'}
              </Link>
            </motion.div>
          </div>

          {/* Botón hamburguesa móvil (< 768px) */}
          <button
            ref={menuBtnRef}
            type="button"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="relative z-10 md:hidden inline-flex h-[44px] w-[44px] -mr-2 items-center justify-center rounded-full text-[#1f1f1f] transition-colors duration-150 hover:bg-black/5"
          >
            <span className="relative flex h-4 w-5 flex-col items-center justify-between">
              <motion.span
                animate={
                  menuOpen
                    ? { rotate: 45, y: 7 }
                    : { rotate: 0, y: 0 }
                }
                transition={{ duration: 0.2 }}
                className="block h-[2px] w-5 rounded-full bg-[#1f1f1f]"
              />
              <motion.span
                animate={menuOpen ? { opacity: 0 } : { opacity: 1 }}
                transition={{ duration: 0.15 }}
                className="block h-[2px] w-5 rounded-full bg-[#1f1f1f]"
              />
              <motion.span
                animate={
                  menuOpen
                    ? { rotate: -45, y: -7 }
                    : { rotate: 0, y: 0 }
                }
                transition={{ duration: 0.2 }}
                className="block h-[2px] w-5 rounded-full bg-[#1f1f1f]"
              />
            </span>
          </button>
        </motion.div>

        {/* Panel desplegable móvil */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0, height: 0 }
              }
              animate={{ opacity: 1, height: 'auto' }}
              exit={
                prefersReducedMotion
                  ? undefined
                  : { opacity: 0, height: 0 }
              }
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              style={{
                backdropFilter: 'blur(18px)',
                WebkitBackdropFilter: 'blur(18px)',
                background: 'rgba(255, 255, 255, 0.92)',
                border: '1px solid rgba(255, 255, 255, 0.85)',
                boxShadow: '0 16px 40px rgba(16, 24, 40, 0.14)',
              }}
              className="mt-2 overflow-hidden rounded-[20px] md:hidden"
            >
              <ul className="flex flex-col gap-1 p-4">
                {ANCHOR_LINKS.map((item, idx) => (
                  <motion.li
                    key={item.href}
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, y: -6 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.2,
                      delay: prefersReducedMotion ? 0 : idx * 0.05,
                    }}
                  >
                    <a
                      href={item.href}
                      aria-current={activeSection === item.id ? 'true' : undefined}
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-[44px] items-center rounded-[12px] px-3 text-[15px] font-medium text-[#1f1f1f] transition-colors hover:bg-black/5"
                    >
                      {item.label}
                    </a>
                  </motion.li>
                ))}
                <motion.li
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: -6 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.2,
                    delay: prefersReducedMotion ? 0 : ANCHOR_LINKS.length * 0.05,
                  }}
                >
                  <Link
                    to={usuario ? '/inicio' : '/ingresar'}
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#FEF3F2] px-3 text-[15px] font-semibold text-[#D92D20] transition-colors hover:bg-[#D92D20] hover:text-white"
                  >
                    {usuario ? 'Mi panel' : 'Ingresar'}
                  </Link>
                </motion.li>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </motion.header>
  );
}
