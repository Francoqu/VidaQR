import { z } from 'zod';

export const alergiaSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  reaccion: z.string().trim().max(200).optional(),
  gravedad: z.enum(['leve', 'moderada', 'grave']).default('moderada'),
  grave: z.boolean().default(false),
});

export const medicamentoSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  dosis: z.string().trim().max(80).optional(),
  frecuencia: z.string().trim().max(120).optional(),
  critico: z.boolean().optional().default(false),
});

export const dispositivoMedicoSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  tipo: z.string().trim().max(80).optional(),
  ubicacion: z.string().trim().max(120).optional(),
  notas: z.string().trim().max(200).optional(),
});

export const seguroSchema = z.object({
  aseguradora: z.string().trim().max(120).optional().default('No declarado'),
  poliza: z.string().trim().max(80).optional().default('No declarado'),
  declarado: z.boolean().default(false),
});

export const saveFichaSchema = z.object({
  nombre: z.string().trim().max(120).optional(),
  documentoExtranjero: z.string().trim().max(60).optional(),
  tipoSangre: z.string().trim().max(20).optional(),
  alergias: z.array(alergiaSchema).max(30).default([]),
  medicamentos: z.array(medicamentoSchema).max(30).default([]),
  condiciones: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  seguroMedico: seguroSchema.default({
    aseguradora: 'No declarado',
    poliza: 'No declarado',
    declarado: false,
  }),
  dispositivosMedicos: z.array(dispositivoMedicoSchema).max(20).default([]),
  donanteOrganos: z.enum(['si', 'no', 'no_declarado']).default('no_declarado'),
  instruccionesRescatista: z
    .string()
    .trim()
    .max(280, 'Las instrucciones para el rescatista no pueden superar los 280 caracteres.')
    .optional(),
  idiomaPreferido: z.enum(['es-EC', 'en']).default('es-EC'),
  proximaRevisionEnMeses: z
    .union([z.literal(3), z.literal(6), z.literal(12)])
    .default(6),
});

export const saveBorradorSchema = z.object({
  paso: z.number().int().min(1).max(8),
  datos: z.record(z.unknown()),
});
