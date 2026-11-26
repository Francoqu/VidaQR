import type { NextFunction, Request, Response } from 'express';
import { parseOptionalUuidParam } from '../../middlewares/validate.js';
import * as cedulaService from './cedula.service.js';

export async function consultarCedulaController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await cedulaService.consultarCedula({
      usuarioId: req.auth!.usuarioId,
      ip: req.ip ?? 'unknown',
      input: req.body,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function confirmarCedulaController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await cedulaService.confirmarCedula({
      usuarioId: req.auth!.usuarioId,
      ip: req.ip ?? 'unknown',
      input: req.body,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function desvincularCedulaController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const perfilIdInput = parseOptionalUuidParam(
      req.query.perfil_id ?? req.body?.perfil_id,
      'Identificador de perfil'
    );
    const result = await cedulaService.desvincularCedula({
      usuarioId: req.auth!.usuarioId,
      ip: req.ip ?? 'unknown',
      perfilIdInput,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function vehiculosSugeridosController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const perfilIdInput = parseOptionalUuidParam(
      req.query.perfil_id,
      'Identificador de perfil'
    );
    const result = await cedulaService.obtenerVehiculosSugeridos({
      usuarioId: req.auth!.usuarioId,
      perfilIdInput,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function rechazarVehiculosSugeridosController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const perfilIdInput = parseOptionalUuidParam(
      req.query.perfil_id,
      'Identificador de perfil'
    );
    await cedulaService.rechazarVehiculosSugeridos({
      usuarioId: req.auth!.usuarioId,
      perfilIdInput,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
