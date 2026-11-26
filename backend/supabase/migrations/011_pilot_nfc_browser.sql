ALTER TABLE tareas_usabilidad
  ADD COLUMN IF NOT EXISTS medio_acceso TEXT NOT NULL DEFAULT 'qr',
  ADD COLUMN IF NOT EXISTS familia_telefono TEXT,
  ADD COLUMN IF NOT EXISTS superficie TEXT,
  ADD COLUMN IF NOT EXISTS funda TEXT,
  ADD COLUMN IF NOT EXISTS navegador TEXT,
  ADD COLUMN IF NOT EXISTS nfc_compatible BOOLEAN;

ALTER TABLE tareas_usabilidad
  DROP CONSTRAINT IF EXISTS tareas_usabilidad_medio_acceso_check;
ALTER TABLE tareas_usabilidad
  ADD CONSTRAINT tareas_usabilidad_medio_acceso_check
  CHECK (medio_acceso IN ('qr', 'nfc', 'enlace'));

ALTER TABLE tareas_usabilidad
  DROP CONSTRAINT IF EXISTS tareas_usabilidad_superficie_check;
ALTER TABLE tareas_usabilidad
  ADD CONSTRAINT tareas_usabilidad_superficie_check
  CHECK (superficie IS NULL OR superficie IN ('metal', 'vidrio', 'plástico', 'otro'));

ALTER TABLE tareas_usabilidad
  DROP CONSTRAINT IF EXISTS tareas_usabilidad_funda_check;
ALTER TABLE tareas_usabilidad
  ADD CONSTRAINT tareas_usabilidad_funda_check
  CHECK (funda IS NULL OR funda IN ('sin funda', 'estándar', 'gruesa', 'metálica'));
