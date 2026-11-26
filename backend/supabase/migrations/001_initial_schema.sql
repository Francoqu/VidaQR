-- Migración inicial VidaQR
-- PostgreSQL / Supabase con RLS activado y SIN políticas para anon/authenticated
-- Acceso exclusivo mediante credencial de servidor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Usuarios
CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  correo TEXT NOT NULL,
  password_hash TEXT,
  google_sub TEXT,
  verificado BOOLEAN NOT NULL DEFAULT FALSE,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  two_factor_channel TEXT NOT NULL DEFAULT 'email' CHECK (two_factor_channel IN ('email')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS usuarios_correo_lower_uk ON usuarios (LOWER(correo));
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_google_sub_uk ON usuarios (google_sub) WHERE google_sub IS NOT NULL;

-- 2. Perfiles (hasta 5 por usuario: titular y dependientes)
CREATE TABLE IF NOT EXISTS perfiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  es_principal BOOLEAN NOT NULL DEFAULT FALSE,
  parentesco_titular TEXT NOT NULL DEFAULT 'Titular',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS perfiles_usuario_id_idx ON perfiles (usuario_id);

-- 3. Sesiones (refresh rotativo por familia + dispositivo)
CREATE TABLE IF NOT EXISTS sesiones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  familia_id UUID NOT NULL,
  refresh_token_hash TEXT NOT NULL,
  dispositivo TEXT NOT NULL DEFAULT 'Desconocido',
  ip_hash TEXT NOT NULL,
  ultimo_uso_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_en TIMESTAMPTZ NOT NULL,
  revocada BOOLEAN NOT NULL DEFAULT FALSE,
  revocada_motivo TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS sesiones_refresh_hash_uk ON sesiones (refresh_token_hash);
CREATE INDEX IF NOT EXISTS sesiones_usuario_id_idx ON sesiones (usuario_id);
CREATE INDEX IF NOT EXISTS sesiones_familia_id_idx ON sesiones (familia_id);

-- 4. Códigos de verificación (hash, 10 min, máximo de intentos)
CREATE TABLE IF NOT EXISTS codigos_verificacion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('registro', 'recuperacion', '2fa_login', '2fa_setup')),
  codigo_hash TEXT NOT NULL,
  intentos INTEGER NOT NULL DEFAULT 0,
  max_intentos INTEGER NOT NULL DEFAULT 5,
  expira_en TIMESTAMPTZ NOT NULL,
  usado_en TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS codigos_verif_usuario_tipo_idx ON codigos_verificacion (usuario_id, tipo, creado_en DESC);

-- 5. Consentimientos informados (LOPDP Ecuador)
CREATE TABLE IF NOT EXISTS consentimientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  version_aviso TEXT NOT NULL,
  aceptado BOOLEAN NOT NULL DEFAULT TRUE,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS consentimientos_usuario_idx ON consentimientos (usuario_id);

-- 6. Fichas médicas (por perfil, campos sensibles cifrados AES-256-GCM)
CREATE TABLE IF NOT EXISTS fichas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  perfil_id UUID NOT NULL UNIQUE REFERENCES perfiles(id) ON DELETE CASCADE,
  tipo_sangre_cifrado TEXT,
  alergias_cifrado TEXT,
  medicamentos_cifrado TEXT,
  condiciones_cifrado TEXT,
  dispositivos_medicos_cifrado TEXT,
  donante_organos TEXT NOT NULL DEFAULT 'no_especificado' CHECK (donante_organos IN ('si', 'no', 'no_especificado')),
  instrucciones_rescatista_cifrado TEXT,
  seguro_aseguradora_cifrado TEXT,
  seguro_poliza_cifrado TEXT,
  seguro_declarado BOOLEAN NOT NULL DEFAULT FALSE,
  proxima_revision_meses INTEGER NOT NULL DEFAULT 6 CHECK (proxima_revision_meses IN (3, 6, 12)),
  actualizada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Contactos de emergencia
CREATE TABLE IF NOT EXISTS contactos_emergencia (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ficha_id UUID NOT NULL REFERENCES fichas(id) ON DELETE CASCADE,
  orden_prioridad INTEGER NOT NULL DEFAULT 1 CHECK (orden_prioridad BETWEEN 1 AND 3),
  nombre TEXT NOT NULL,
  parentesco TEXT NOT NULL,
  telefono_cifrado TEXT NOT NULL,
  canal_tipo TEXT NOT NULL DEFAULT 'telegram' CHECK (canal_tipo IN ('telegram', 'correo')),
  canal_destino_cifrado TEXT,
  telegram_chat_id_cifrado TEXT,
  canal_estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (canal_estado IN ('pendiente', 'vinculado')),
  consentimiento_estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (consentimiento_estado IN ('pendiente', 'aceptado', 'rechazado')),
  consentimiento_fecha TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contactos_ficha_idx ON contactos_emergencia (ficha_id, orden_prioridad);

-- 8. Configuración de privacidad por ficha
CREATE TABLE IF NOT EXISTS config_privacidad (
  ficha_id UUID PRIMARY KEY REFERENCES fichas(id) ON DELETE CASCADE,
  tipo_sangre_visible BOOLEAN NOT NULL DEFAULT TRUE,
  alergias_visible BOOLEAN NOT NULL DEFAULT TRUE,
  medicamentos_visible BOOLEAN NOT NULL DEFAULT TRUE,
  condiciones_visible BOOLEAN NOT NULL DEFAULT TRUE,
  contacto_emergencia_visible BOOLEAN NOT NULL DEFAULT TRUE,
  seguro_medico_visible BOOLEAN NOT NULL DEFAULT FALSE,
  seguro_solo_con_codigo BOOLEAN NOT NULL DEFAULT TRUE,
  dispositivos_medicos_visible BOOLEAN NOT NULL DEFAULT TRUE,
  donante_organos_visible BOOLEAN NOT NULL DEFAULT FALSE,
  instrucciones_rescatista_visible BOOLEAN NOT NULL DEFAULT TRUE,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Códigos QR (varios por perfil, con etiqueta y tipo)
CREATE TABLE IF NOT EXISTS qr_codigos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  perfil_id UUID NOT NULL REFERENCES perfiles(id) ON DELETE CASCADE,
  codigo_corto TEXT NOT NULL UNIQUE,
  etiqueta TEXT NOT NULL DEFAULT 'Principal',
  tipo TEXT NOT NULL DEFAULT 'general' CHECK (tipo IN ('general', 'parabrisas', 'casco', 'billetera', 'celular')),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  generado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  desactivado_en TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS qr_codigos_perfil_idx ON qr_codigos (perfil_id);

-- 10. Códigos de acceso adicionales (por contacto o seguro)
CREATE TABLE IF NOT EXISTS codigos_acceso (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ficha_id UUID NOT NULL REFERENCES fichas(id) ON DELETE CASCADE,
  contacto_id UUID REFERENCES contactos_emergencia(id) ON DELETE CASCADE,
  codigo_hash TEXT NOT NULL UNIQUE,
  codigo_mascarado TEXT NOT NULL,
  caducidad TEXT NOT NULL CHECK (caducidad IN ('7d', '30d', 'sin_caducidad')),
  expira_en TIMESTAMPTZ,
  ultimo_uso_en TIMESTAMPTZ,
  revocado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS codigos_acceso_ficha_idx ON codigos_acceso (ficha_id);

-- 11. Historial de accesos y escaneos
CREATE TABLE IF NOT EXISTS accesos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_id UUID NOT NULL REFERENCES qr_codigos(id) ON DELETE CASCADE,
  tipo_evento TEXT NOT NULL DEFAULT 'escaneo' CHECK (tipo_evento IN ('escaneo', 'qr_desactivado', 'qr_regenerado', 'codigo_verificado')),
  es_simulacro BOOLEAN NOT NULL DEFAULT FALSE,
  ubicacion_aproximada TEXT,
  dispositivo TEXT NOT NULL DEFAULT 'Desconocido',
  ip_hash TEXT,
  ocurrido_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS accesos_qr_ocurrido_idx ON accesos (qr_id, ocurrido_en DESC);

-- 12. Cola de notificaciones (email / Telegram)
CREATE TABLE IF NOT EXISTS notificaciones_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  acceso_id UUID REFERENCES accesos(id) ON DELETE SET NULL,
  canal TEXT NOT NULL CHECK (canal IN ('email', 'telegram', 'in_app')),
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'enviado', 'fallido', 'leido')),
  titulo TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  procesado_en TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS notificaciones_usuario_idx ON notificaciones_outbox (usuario_id, leida, creado_en DESC);

-- 13. Ajustes de usuario
CREATE TABLE IF NOT EXISTS ajustes_usuario (
  usuario_id UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  notificar_escaneo BOOLEAN NOT NULL DEFAULT TRUE,
  recordatorio_revision_meses INTEGER NOT NULL DEFAULT 6 CHECK (recordatorio_revision_meses IN (3, 6, 12)),
  idioma TEXT NOT NULL DEFAULT 'es-EC' CHECK (idioma IN ('es-EC', 'en')),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 14. Bloqueos / rate-limit persistente
CREATE TABLE IF NOT EXISTS bloqueos (
  clave TEXT PRIMARY KEY,
  intentos INTEGER NOT NULL DEFAULT 0,
  bloqueado_hasta TIMESTAMPTZ,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 15. Métricas de piloto
CREATE TABLE IF NOT EXISTS metricas_piloto (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  cohorte TEXT NOT NULL DEFAULT 'piloto-1',
  escenario TEXT NOT NULL,
  duracion_ms INTEGER NOT NULL CHECK (duracion_ms >= 0),
  completada BOOLEAN NOT NULL DEFAULT TRUE,
  errores_usuario INTEGER NOT NULL DEFAULT 0,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. Encuestas SUS (System Usability Scale)
CREATE TABLE IF NOT EXISTS encuestas_sus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metrica_piloto_id UUID REFERENCES metricas_piloto(id) ON DELETE SET NULL,
  usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  respuestas JSONB NOT NULL,
  puntaje_sus NUMERIC(5,2) NOT NULL CHECK (puntaje_sus >= 0 AND puntaje_sus <= 100),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 17. Tareas de usabilidad (cronómetro por subtarea)
CREATE TABLE IF NOT EXISTS tareas_usabilidad (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metrica_piloto_id UUID REFERENCES metricas_piloto(id) ON DELETE CASCADE,
  nombre_tarea TEXT NOT NULL,
  tiempo_ms INTEGER NOT NULL CHECK (tiempo_ms >= 0),
  exito BOOLEAN NOT NULL DEFAULT TRUE,
  observaciones TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SEGURIDAD: Activar Row Level Security (RLS) en TODAS las tablas
-- Sin políticas para anon/authenticated -> acceso exclusivo de servidor.
-- ============================================================================
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE sesiones ENABLE ROW LEVEL SECURITY;
ALTER TABLE codigos_verificacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE consentimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE fichas ENABLE ROW LEVEL SECURITY;
ALTER TABLE contactos_emergencia ENABLE ROW LEVEL SECURITY;
ALTER TABLE config_privacidad ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_codigos ENABLE ROW LEVEL SECURITY;
ALTER TABLE codigos_acceso ENABLE ROW LEVEL SECURITY;
ALTER TABLE accesos ENABLE ROW LEVEL SECURITY;
ALTER TABLE notificaciones_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE ajustes_usuario ENABLE ROW LEVEL SECURITY;
ALTER TABLE bloqueos ENABLE ROW LEVEL SECURITY;
ALTER TABLE metricas_piloto ENABLE ROW LEVEL SECURITY;
ALTER TABLE encuestas_sus ENABLE ROW LEVEL SECURITY;
ALTER TABLE tareas_usabilidad ENABLE ROW LEVEL SECURITY;
