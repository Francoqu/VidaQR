import { Router } from 'express';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { validateBody } from '../../middlewares/validate.js';
import {
  confirmarCedulaController,
  consultarCedulaController,
  desvincularCedulaController,
  rechazarVehiculosSugeridosController,
  vehiculosSugeridosController,
} from './cedula.controller.js';
import {
  confirmarCedulaSchema,
  consultarCedulaSchema,
} from './cedula.schemas.js';

export const cedulaRouter = Router();

cedulaRouter.post(
  '/consultar',
  requireAuth,
  validateBody(consultarCedulaSchema),
  consultarCedulaController
);

cedulaRouter.post(
  '/confirmar',
  requireAuth,
  validateBody(confirmarCedulaSchema),
  confirmarCedulaController
);

cedulaRouter.delete('/', requireAuth, desvincularCedulaController);

cedulaRouter.get('/vehiculos-sugeridos', requireAuth, vehiculosSugeridosController);
cedulaRouter.delete('/vehiculos-sugeridos', requireAuth, rechazarVehiculosSugeridosController);
