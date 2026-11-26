import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_META: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'VidaQR — Ficha médica de emergencia con QR',
    description:
      'Lleva tu tipo de sangre, alergias graves y contactos de emergencia en un código QR accesible al instante.',
  },
  '/ingresar': {
    title: 'Ingresar — VidaQR',
    description: 'Accede a tu cuenta y administra tus fichas médicas y códigos QR.',
  },
  '/comenzar': {
    title: 'Comenzar — VidaQR',
    description: 'Crea tu ficha médica de emergencia en pocos minutos.',
  },
  '/registro': {
    title: 'Crear cuenta — VidaQR',
    description: 'Regístrate para proteger y gestionar tu ficha médica VidaQR.',
  },
  '/inicio': {
    title: 'Inicio — VidaQR',
    description: 'Panel principal, guía de inicio y estado de tu ficha médica.',
  },
  '/mi-qr': {
    title: 'Mis códigos QR — VidaQR',
    description: 'Gestiona tus códigos QR, descarga adhesivos PDF e imagen de bloqueo.',
  },
  '/historial': {
    title: 'Historial de accesos — VidaQR',
    description: 'Revisa los escaneos recientes y el estado de entrega de avisos.',
  },
  '/ajustes': {
    title: 'Ajustes — VidaQR',
    description: 'Configura notificaciones, sesiones activas, 2FA y accesibilidad.',
  },
  '/contactos': {
    title: 'Contactos y privacidad — VidaQR',
    description: 'Administra contactos de emergencia y códigos de acceso adicionales.',
  },
  '/ayuda': {
    title: 'Centro de ayuda — VidaQR',
    description: 'Preguntas frecuentes, guía de adhesivos y soporte VidaQR.',
  },
  '/terminos': {
    title: 'Términos y condiciones — VidaQR',
    description: 'Condiciones de uso del servicio VidaQR en Ecuador.',
  },
  '/privacidad-aviso': {
    title: 'Aviso de privacidad — VidaQR',
    description: 'Tratamiento de datos personales conforme a la LOPDP Ecuador.',
  },
  '/contacto': {
    title: 'Soporte y contacto — VidaQR',
    description: 'Canal de soporte técnico y ejercicio de derechos LOPDP.',
  },
  '/piloto': {
    title: 'Módulo de piloto — VidaQR',
    description: 'Panel de medición de usabilidad, SUS y métricas del piloto.',
  },
};

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function RouteMetadata() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = pathname.startsWith('/e/')
      ? {
          title: 'Emergencia Médica — VidaQR',
          description: 'Ficha médica de emergencia para atención rápida.',
        }
      : ROUTE_META[pathname] ?? {
          title: 'VidaQR — Ficha médica de emergencia',
          description: 'Información médica vital en un código QR.',
        };

    document.title = meta.title;
    setMetaTag('meta[name="description"]', 'name', 'description', meta.description);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', meta.title);
    setMetaTag(
      'meta[property="og:description"]',
      'property',
      'og:description',
      meta.description
    );
  }, [pathname]);

  return null;
}
