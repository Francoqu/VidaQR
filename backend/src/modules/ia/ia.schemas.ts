import { z } from 'zod';

export const estructurarRequestSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(1, 'Ingresa o dicta una respuesta.')
    .max(500, 'El mensaje no puede superar los 500 caracteres.'),
  paso: z.number().int().min(1).max(8),
  modo: z.enum(['captura', 'actualizacion']).default('captura'),
  contexto: z
    .object({
      alergiasActuales: z.array(z.string()).optional(),
      medicamentosActuales: z.array(z.string()).optional(),
    })
    .optional(),
});

export const structuredExtractionSchema = z.object({
  reply: z.string().min(1),
  requiereConfirmacion: z.boolean().optional(),
  propuestaActualizacion: z.object({
    accion: z.enum(['agregar', 'quitar', 'cambiar']),
    entidad: z.enum(['alergia', 'medicamento', 'contacto']),
    nombre: z.string().min(1).max(120),
    antes: z.string().max(240).optional(),
    despues: z.string().max(240).optional(),
    reaccion: z.string().max(240).optional(),
    dosis: z.string().max(80).optional(),
    frecuencia: z.string().max(80).optional(),
    parentesco: z.string().max(60).optional(),
    telefono: z.string().max(40).optional(),
  }).optional(),
  preguntaAclaracion: z.string().min(1).max(200).optional(),
  nombre: z.string().optional(),
  tipoSangre: z.string().optional(),
  alergias: z
    .array(
      z.object({
        nombre: z.string(),
        reaccion: z.string().optional(),
        gravedad: z.enum(['leve', 'moderada', 'grave']),
        grave: z.boolean(),
      })
    )
    .optional(),
  medicamentos: z
    .array(
      z.object({
        nombre: z.string(),
        dosis: z.string().optional(),
        frecuencia: z.string().optional(),
      })
    )
    .optional(),
  condiciones: z.array(z.string()).optional(),
  contacto: z
    .object({
      nombre: z.string(),
      parentesco: z.string(),
      telefono: z.string(),
      telegramOCorreo: z.string().optional(),
    })
    .optional(),
  seguro: z
    .object({
      aseguradora: z.string().optional(),
      poliza: z.string().optional(),
      declarado: z.boolean().optional(),
    })
    .optional(),
  asksReactionForMedicationAllergy: z.string().optional(),
});

export type StructuredExtraction = z.infer<typeof structuredExtractionSchema>;

export const resumenRequestSchema = z.object({
  tipoSangre: z.string().optional().default('No declarado'),
  alergias: z
    .array(
      z.object({
        nombre: z.string(),
        reaccion: z.string().optional(),
        gravedad: z.enum(['leve', 'moderada', 'grave']).default('moderada'),
        grave: z.boolean().default(false),
      })
    )
    .default([]),
  condiciones: z.array(z.string()).default([]),
  medicamentos: z
    .array(
      z.object({
        nombre: z.string(),
        dosis: z.string().optional(),
        frecuencia: z.string().optional(),
      })
    )
    .default([]),
  contactoEmergencia: z
    .object({
      nombre: z.string(),
      parentesco: z.string().optional().default('familiar'),
      telefono: z.string(),
    })
    .optional(),
});

export interface ResumenPriorizadoItem {
  categoria:
    | 'alergias_graves'
    | 'sangre'
    | 'condiciones'
    | 'medicamentos'
    | 'contacto';
  etiqueta: string;
  valor: string;
  critico: boolean;
}
