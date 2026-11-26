-- Migración 008: Snapshot de ficha publicada, estado de cuenta y consentimientos granulares versionados

-- 1. Separación estricta entre borrador y versión publicada en fichas
ALTER TABLE fichas
  ADD COLUMN IF NOT EXISTS publicada_cifrada TEXT,
  ADD COLUMN IF NOT EXISTS tiene_cambios_sin_publicar BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Consentimientos separados y versionados en consentimientos_usuario
ALTER TABLE consentimientos_usuario
  ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'aviso_general',
  ADD COLUMN IF NOT EXISTS revocado_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS perfil_id UUID REFERENCES perfiles(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS consentimientos_usuario_tipo_idx
  ON consentimientos_usuario (usuario_id, tipo, aceptado_en DESC);
