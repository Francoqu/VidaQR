-- Migración 004: Tipos de acceso ampliados, sospechoso, token de simulacro

ALTER TABLE accesos DROP CONSTRAINT IF EXISTS accesos_tipo_evento_check;
ALTER TABLE accesos
  ADD CONSTRAINT accesos_tipo_evento_check
  CHECK (tipo_evento IN (
    'escaneo',
    'codigo_usado',
    'codigo_fallido',
    'simulacro',
    'qr_desactivado',
    'qr_regenerado',
    'codigo_verificado'
  ));

ALTER TABLE accesos
  ADD COLUMN IF NOT EXISTS sospechoso BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE qr_codigos
  ADD COLUMN IF NOT EXISTS simulacro_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS simulacro_expira_en TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS qr_codigos_simulacro_hash_uk
  ON qr_codigos (simulacro_token_hash)
  WHERE simulacro_token_hash IS NOT NULL;
