import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .max(128, 'La contraseña es demasiado larga.');

const correoSchema = z
  .string()
  .trim()
  .email('Ingresa un correo electrónico válido.')
  .transform((v) => v.toLowerCase());

const codigo6Schema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'El código debe tener exactamente 6 dígitos.');

export const registroSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(3, 'El nombre debe tener al menos 3 caracteres.')
    .max(120, 'El nombre es demasiado largo.'),
  correo: correoSchema,
  password: passwordSchema,
  consentimiento: z.object({
    aceptado: z.literal(true, {
      errorMap: () => ({
        message: 'Debes aceptar el aviso de privacidad para continuar.',
      }),
    }),
    version: z.string().trim().min(1, 'La versión del aviso es obligatoria.'),
  }),
});

export const verificarCorreoSchema = z.object({
  correo: correoSchema,
  codigo: codigo6Schema,
});

export const reenviarCodigoSchema = z.object({
  correo: correoSchema,
});

export const ingresarSchema = z.object({
  correo: correoSchema,
  password: z.string().min(1, 'Ingresa tu contraseña.'),
});

export const verificar2faLoginSchema = z.object({
  challengeToken: z.string().min(1, 'El token de desafío es obligatorio.'),
  codigo: codigo6Schema,
});

export const verificar2faSetupSchema = z.object({
  codigo: codigo6Schema,
});

export const desactivar2faSchema = z.object({
  password: z.string().min(1, 'Ingresa tu contraseña actual para confirmar.'),
});

export const recuperarSchema = z.object({
  correo: correoSchema,
});

export const restablecerSchema = z.object({
  correo: correoSchema,
  codigo: codigo6Schema,
  nuevaPassword: passwordSchema,
});

export const cambiarContrasenaSchema = z.object({
  passwordActual: z.string().min(1, 'Ingresa tu contraseña actual.'),
  nuevaPassword: passwordSchema,
});
