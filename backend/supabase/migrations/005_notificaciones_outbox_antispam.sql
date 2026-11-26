-- Migración 005: Outbox con prioridad, reintentos, respaldo al dueño y anti-spam

ALTER TABLE notificaciones_outbox
  ADD COLUMN IF NOT EXISTS contacto_id UUID REFERENCES contactos_emergencia(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS prioridad INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS destinatario_cifrado TEXT,
  ADD COLUMN IF NOT EXISTS intentos INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_intentos INTEGER NOT NULL DEFAULT 4,
  ADD COLUMN IF NOT EXISTS proximo_intento_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS ultimo_error TEXT,
  ADD COLUMN IF NOT EXISTS es_respaldo_dueno BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE notificaciones_outbox DROP CONSTRAINT IF EXISTS notificaciones_outbox_estado_check;
UPDATE notificaciones_outbox SET estado = 'en_cola' WHERE estado = 'pendiente';
ALTER TABLE notificaciones_outbox
  ADD CONSTRAINT notificaciones_outbox_estado_check
  CHECK (estado IN ('en_cola', 'enviado', 'entregado', 'fallido', 'leido'));

CREATE INDEX IF NOT EXISTS notificaciones_outbox_worker_idx
  ON notificaciones_outbox (estado, proximo_intento_en, prioridad, creado_en);

ALTER TABLE ajustes_usuario
  ADD COLUMN IF NOT EXISTS modo_antispam TEXT NOT NULL DEFAULT 'agrupar'
    CHECK (modo_antispam IN ('agrupar', 'silenciar', 'limitar')),
  ADD COLUMN IF NOT EXISTS ultimo_recordatorio_en TIMESTAMPTZ;
