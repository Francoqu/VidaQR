-- Migración 007: Verificación opcional de cédula ecuatoriana, privacidad y sugerencias de vehículos

-- 1. Columnas en perfiles para identidad verificada (cifrada + índice ciego)
ALTER TABLE perfiles
  ADD COLUMN IF NOT EXISTS cedula_cifrada TEXT,
  ADD COLUMN IF NOT EXISTS cedula_hash TEXT,
  ADD COLUMN IF NOT EXISTS fecha_nacimiento_cifrada TEXT,
  ADD COLUMN IF NOT EXISTS genero TEXT,
  ADD COLUMN IF NOT EXISTS nacionalidad TEXT,
  ADD COLUMN IF NOT EXISTS foto_cifrada TEXT,
  ADD COLUMN IF NOT EXISTS cedula_verificada BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cedula_verificada_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cedula_proveedor TEXT,
  ADD COLUMN IF NOT EXISTS cedula_revision_duplicado BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS perfiles_cedula_hash_idx
  ON perfiles (cedula_hash)
  WHERE cedula_hash IS NOT NULL;

-- 2. Campos de privacidad opt-in en config_privacidad (apagados por defecto)
ALTER TABLE config_privacidad
  ADD COLUMN IF NOT EXISTS cedula_visible BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS foto_visible BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS edad_visible BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS fecha_nacimiento_visible BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Tokens temporales de verificación (10 min, un solo uso) ligados a usuario + perfil
CREATE TABLE IF NOT EXISTS cedula_verificacion_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  perfil_id UUID NOT NULL REFERENCES perfiles(id) ON DELETE CASCADE,
  payload_cifrado TEXT NOT NULL,
  incluir_foto BOOLEAN NOT NULL DEFAULT FALSE,
  usado BOOLEAN NOT NULL DEFAULT FALSE,
  expira_en TIMESTAMPTZ NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cedula_tokens_usuario_perfil_idx
  ON cedula_verificacion_tokens (usuario_id, perfil_id);

-- 4. Placas sugeridas tras verificación (cifradas, TTL 24 h)
CREATE TABLE IF NOT EXISTS cedula_vehiculos_sugeridos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  perfil_id UUID NOT NULL UNIQUE REFERENCES perfiles(id) ON DELETE CASCADE,
  placas_cifradas TEXT NOT NULL,
  expira_en TIMESTAMPTZ NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Auditoría de consultas y eventos de cédula (sin cédula en claro, solo hash)
CREATE TABLE IF NOT EXISTS cedula_auditoria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  perfil_id UUID REFERENCES perfiles(id) ON DELETE SET NULL,
  cedula_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  resultado TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cedula_auditoria_usuario_idx
  ON cedula_auditoria (usuario_id, creado_en DESC);
