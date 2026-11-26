-- Migración 006: Rol investigador para módulo de piloto y preferencias de accesibilidad

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS rol TEXT NOT NULL DEFAULT 'usuario'
    CHECK (rol IN ('usuario', 'investigador'));

ALTER TABLE ajustes_usuario
  ADD COLUMN IF NOT EXISTS texto_grande BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS alto_contraste BOOLEAN NOT NULL DEFAULT FALSE;
