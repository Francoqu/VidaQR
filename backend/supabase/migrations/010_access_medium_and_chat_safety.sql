-- Medio por el que se abrió una ficha pública, sin alterar registros previos.
ALTER TABLE accesos
  ADD COLUMN IF NOT EXISTS medio TEXT NOT NULL DEFAULT 'qr';

ALTER TABLE accesos
  DROP CONSTRAINT IF EXISTS accesos_medio_check;

ALTER TABLE accesos
  ADD CONSTRAINT accesos_medio_check
  CHECK (medio IN ('qr', 'nfc', 'enlace'));

-- Conteo de salidas bloqueadas del asistente. Nunca contiene transcripción.
CREATE TABLE IF NOT EXISTS eventos_seguridad_chatbot (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_evento TEXT NOT NULL CHECK (tipo_evento IN ('respuesta_bloqueada')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE eventos_seguridad_chatbot ENABLE ROW LEVEL SECURITY;
