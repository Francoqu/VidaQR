import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatorio'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  REFRESH_SECRET: z.string().min(32, 'REFRESH_SECRET debe tener al menos 32 caracteres'),
  FIELD_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'FIELD_ENCRYPTION_KEY debe ser de 64 caracteres hexadecimales (32 bytes)'),
  IP_HASH_SALT: z.string().min(16, 'IP_HASH_SALT debe tener al menos 16 caracteres'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
  TELEGRAM_BOT_TOKEN: z.string().optional().default(''),
  TELEGRAM_WEBHOOK_SECRET: z.string().optional().default(''),
  EMAIL_FROM: z.string().min(1, 'EMAIL_FROM es obligatorio').default('VidaQR <no-responder@vida.qr>'),
  RESEND_API_KEY: z.string().optional().default(''),
  FRONTEND_URL: z.string().url('FRONTEND_URL debe ser una URL válida').default('http://localhost:5173'),
  PUBLIC_BASE_URL: z.string().url('PUBLIC_BASE_URL debe ser una URL válida').default('http://localhost:3001'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CEDULA_API_URL: z.string().optional().default('https://datoec.com/api/admin/private/cedula'),
  CEDULA_API_KEY: z.string().optional().default(''),
  CEDULA_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  CEDULA_HASH_KEY: z.string().optional().default(''),
  CEDULA_API_MODE: z.enum(['live', 'mock']).default('live'),
});

export type EnvConfig = z.infer<typeof envSchema>;

let cachedEnv: EnvConfig | null = null;

export function getEnv(): EnvConfig {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Configuración de entorno inválida: ${issues}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export const env = getEnv();
