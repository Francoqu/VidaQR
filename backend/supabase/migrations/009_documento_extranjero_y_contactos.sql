-- Migración 009: Documento de identidad para extranjeros (cifrado) y estado de invitación de contactos

ALTER TABLE perfiles
  ADD COLUMN IF NOT EXISTS documento_extranjero_cifrado TEXT;

ALTER TABLE contactos_emergencia
  ADD COLUMN IF NOT EXISTS invitacion_enviada BOOLEAN NOT NULL DEFAULT FALSE;
