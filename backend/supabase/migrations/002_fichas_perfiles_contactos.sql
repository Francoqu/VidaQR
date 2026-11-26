-- Migración 002: Perfiles activos, campos ampliados de ficha, borrador, confirmación de contactos y privacidad segura

-- 1. Perfil activo en usuarios
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS perfil_activo_id UUID REFERENCES perfiles(id) ON DELETE SET NULL;

-- 2. Campos cifrados, borrador, confirmación, idioma y donante en fichas
ALTER TABLE fichas
  ADD COLUMN IF NOT EXISTS nombre_cifrado TEXT,
  ADD COLUMN IF NOT EXISTS idioma_preferido TEXT NOT NULL DEFAULT 'es-EC' CHECK (idioma_preferido IN ('es-EC', 'en')),
  ADD COLUMN IF NOT EXISTS borrador_cifrado TEXT,
  ADD COLUMN IF NOT EXISTS borrador_paso INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS confirmada BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS resumen_priorizado_cifrado TEXT,
  ADD COLUMN IF NOT EXISTS confirmada_en TIMESTAMPTZ;

ALTER TABLE fichas DROP CONSTRAINT IF EXISTS fichas_donante_organos_check;
UPDATE fichas SET donante_organos = 'no_declarado' WHERE donante_organos = 'no_especificado';
ALTER TABLE fichas ALTER COLUMN donante_organos SET DEFAULT 'no_declarado';
ALTER TABLE fichas
  ADD CONSTRAINT fichas_donante_organos_check
  CHECK (donante_organos IN ('si', 'no', 'no_declarado'));

-- 3. Tokens de confirmación y vinculación Telegram en contactos_emergencia
ALTER TABLE contactos_emergencia
  ADD COLUMN IF NOT EXISTS confirmacion_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS confirmacion_expira_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS telegram_link_code_hash TEXT,
  ADD COLUMN IF NOT EXISTS telegram_link_expira_en TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS contactos_confirm_token_uk
  ON contactos_emergencia (confirmacion_token_hash)
  WHERE confirmacion_token_hash IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS contactos_tg_code_uk
  ON contactos_emergencia (telegram_link_code_hash)
  WHERE telegram_link_code_hash IS NOT NULL;

-- 4. Valores por defecto SEGUROS en config_privacidad
-- Visibles por defecto: tipo_sangre, alergias (graves), condiciones, contacto_emergencia.
-- Resto: FALSE (solo con código).
ALTER TABLE config_privacidad
  ALTER COLUMN medicamentos_visible SET DEFAULT FALSE,
  ALTER COLUMN dispositivos_medicos_visible SET DEFAULT FALSE,
  ALTER COLUMN donante_organos_visible SET DEFAULT FALSE,
  ALTER COLUMN instrucciones_rescatista_visible SET DEFAULT FALSE;
