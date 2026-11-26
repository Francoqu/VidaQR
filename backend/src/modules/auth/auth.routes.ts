import { Router } from 'express';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { loginRateLimit } from '../../middlewares/rateLimit.js';
import { validateBody } from '../../middlewares/validate.js';
import * as controller from './auth.controller.js';
import {
  cambiarContrasenaSchema,
  desactivar2faSchema,
  ingresarSchema,
  recuperarSchema,
  reenviarCodigoSchema,
  registroSchema,
  restablecerSchema,
  verificar2faLoginSchema,
  verificar2faSetupSchema,
  verificarCorreoSchema,
} from './auth.schemas.js';

export const authRouter = Router();

authRouter.post('/registro', validateBody(registroSchema), controller.registro);
authRouter.post(
  '/verificar-correo',
  validateBody(verificarCorreoSchema),
  controller.verificarCorreo
);
authRouter.post(
  '/reenviar-codigo',
  validateBody(reenviarCodigoSchema),
  controller.reenviarCodigo
);
authRouter.post('/ingresar', loginRateLimit, validateBody(ingresarSchema), controller.ingresar);
authRouter.post(
  '/2fa/verificar-login',
  validateBody(verificar2faLoginSchema),
  controller.verificar2faLogin
);
authRouter.post('/refrescar', controller.refrescar);
authRouter.post('/salir', requireAuth, controller.salir);
authRouter.post('/salir-de-todo', requireAuth, controller.salirDeTodo);
authRouter.post('/recuperar', validateBody(recuperarSchema), controller.recuperar);
authRouter.post('/restablecer', validateBody(restablecerSchema), controller.restablecer);
authRouter.post(
  '/cambiar-contrasena',
  requireAuth,
  validateBody(cambiarContrasenaSchema),
  controller.cambiarContrasena
);

authRouter.post('/2fa/activar', requireAuth, controller.activar2fa);
authRouter.post(
  '/2fa/verificar',
  requireAuth,
  validateBody(verificar2faSetupSchema),
  controller.verificar2faSetup
);
authRouter.post(
  '/2fa/desactivar',
  requireAuth,
  validateBody(desactivar2faSchema),
  controller.desactivar2fa
);
