import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { accesosRouter } from './modules/accesos/accesos.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { cedulaRouter } from './modules/cedula/cedula.routes.js';
import { codigosRouter } from './modules/codigos/codigos.routes.js';
import {
  contactosPublicRouter,
  contactosRouter,
} from './modules/contactos/contactos.routes.js';
import { fichasRouter } from './modules/fichas/fichas.routes.js';
import { iaRouter } from './modules/ia/ia.routes.js';
import {
  ajustesRouter,
  notificacionesRouter,
} from './modules/notificaciones/notificaciones.routes.js';
import { perfilesRouter } from './modules/perfiles/perfiles.routes.js';
import { pilotoRouter } from './modules/piloto/piloto.routes.js';
import { privacidadRouter } from './modules/privacidad/privacidad.routes.js';
import { publicoRouter } from './modules/publico/publico.routes.js';
import { qrRouter } from './modules/qr/qr.routes.js';
import { sesionesRouter } from './modules/sesiones/sesiones.routes.js';
import { telegramRouter } from './modules/telegram/telegram.routes.js';
import { usuariosRouter } from './modules/usuarios/usuarios.routes.js';
import { notFound } from './utils/errors.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", env.FRONTEND_URL],
          frameAncestors: ["'none'"],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      referrerPolicy: { policy: 'no-referrer' },
    })
  );
  app.use((req, res, next) => {
    const isPublic = req.path.startsWith('/api/v1/publico');
    res.setHeader(
      'Permissions-Policy',
      isPublic
        ? 'geolocation=(self), camera=(), microphone=()'
        : 'geolocation=(), camera=(), microphone=()'
    );
    next();
  });
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'vidaqr-backend' });
  });

  const apiV1 = express.Router();
  apiV1.use('/auth', authRouter);
  apiV1.use('/usuarios', usuariosRouter);
  apiV1.use('/sesiones', sesionesRouter);
  apiV1.use('/perfiles', perfilesRouter);
  apiV1.use('/perfiles/:perfilId/ficha', fichasRouter);
  apiV1.use('/perfiles/:perfilId/privacidad', privacidadRouter);
  apiV1.use('/perfiles/:perfilId/contactos', contactosRouter);
  apiV1.use('/perfiles/:perfilId/codigos', codigosRouter);
  apiV1.use('/perfiles/:perfilId/qr', qrRouter);
  apiV1.use('/ficha', fichasRouter);
  apiV1.use('/privacidad', privacidadRouter);
  apiV1.use('/contactos', contactosRouter);
  apiV1.use('/codigos', codigosRouter);
  apiV1.use('/qr', qrRouter);
  apiV1.use('/accesos', accesosRouter);
  apiV1.use('/notificaciones', notificacionesRouter);
  apiV1.use('/ajustes', ajustesRouter);
  apiV1.use('/ia', iaRouter);
  apiV1.use('/cedula', cedulaRouter);
  apiV1.use('/piloto', pilotoRouter);
  apiV1.use('/telegram', telegramRouter);
  apiV1.use('/publico', publicoRouter);
  apiV1.use('/contacto', contactosPublicRouter);
  apiV1.use('/perfiles', perfilesRouter);
  apiV1.use('/perfiles/:perfilId/ficha', fichasRouter);
  apiV1.use('/perfiles/:perfilId/privacidad', privacidadRouter);
  apiV1.use('/perfiles/:perfilId/contactos', contactosRouter);
  apiV1.use('/perfiles/:perfilId/codigos', codigosRouter);
  apiV1.use('/ficha', fichasRouter);
  apiV1.use('/privacidad', privacidadRouter);
  apiV1.use('/contactos', contactosRouter);
  apiV1.use('/codigos', codigosRouter);
  apiV1.use('/contacto', contactosPublicRouter);

  app.use('/api/v1', apiV1);

  app.use((_req, _res, next) => {
    next(notFound('La ruta solicitada no existe.'));
  });

  app.use(errorHandler);
  return app;
}
