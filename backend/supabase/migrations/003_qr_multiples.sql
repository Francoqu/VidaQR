-- Migración 003: Múltiples QR por perfil (máx. 8), tipos ampliados, contador de escaneos y opciones de adhesivo

ALTER TABLE qr_codigos DROP CONSTRAINT IF EXISTS qr_codigos_tipo_check;
ALTER TABLE qr_codigos
  ADD CONSTRAINT qr_codigos_tipo_check
  CHECK (tipo IN ('auto', 'moto', 'casco', 'billetera', 'celular', 'otro', 'general'));

ALTER TABLE qr_codigos
  ADD COLUMN IF NOT EXISTS escaneos_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mostrar_sangre_en_adhesivo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS mostrar_alergia_en_adhesivo BOOLEAN NOT NULL DEFAULT FALSE;
