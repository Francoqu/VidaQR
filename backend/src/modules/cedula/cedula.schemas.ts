import { z } from 'zod';
import { validarCedulaEcuatoriana } from '../../utils/cedula.js';
import { parseFechaNacimientoDdMmAaaa } from './mapeo.js';

export const consultarCedulaSchema = z.object({
  cedula: z
    .string()
    .trim()
    .refine((val) => validarCedulaEcuatoriana(val), {
      message: 'La cédula ecuatoriana ingresada no es válida.',
    }),
  fecha_nacimiento: z
    .string()
    .trim()
    .refine(
      (val) => {
        try {
          parseFechaNacimientoDdMmAaaa(val);
          return true;
        } catch {
          return false;
        }
      },
      { message: 'La fecha de nacimiento debe tener formato dd/mm/aaaa válido.' }
    ),
  perfil_id: z.string().uuid('El identificador de perfil es inválido.'),
  incluir_foto: z.boolean().optional().default(false),
});

export const confirmarCedulaSchema = z.object({
  token_verificacion: z
    .string()
    .trim()
    .min(16, 'El token de verificación es inválido.'),
  conservar_nombre_actual: z.boolean().optional(),
  autorizar_foto: z.boolean().optional().default(false),
});

export const desvincularCedulaSchema = z.object({
  perfil_id: z.string().uuid('El identificador de perfil es inválido.').optional(),
});

export type ConsultarCedulaInput = z.infer<typeof consultarCedulaSchema>;
export type ConfirmarCedulaInput = z.infer<typeof confirmarCedulaSchema>;
