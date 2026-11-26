# Privacidad Técnica y Tratamiento de Datos (LOPDP Ecuador) — VidaQR

## Chat de actualización y eventos de seguridad

- La transcripción del asistente vive únicamente en memoria de la interfaz durante la sesión y se elimina al confirmar o cancelar.
- El backend procesa el mensaje sin insertarlo en tablas ni incluirlo en logs. Al bloquear una respuesta solo registra `tipo_evento=respuesta_bloqueada` en `eventos_seguridad_chatbot`; no registra el mensaje ni la respuesta.
- Los cambios propuestos se guardan como campos estructurados únicamente después de que el usuario confirma. La publicación de la ficha sigue siendo una acción separada.

## Copia del titular sin conexión

- Es opcional y requiere consentimiento explícito. Se almacena solo en IndexedDB del dispositivo, cifrada con AES-GCM y clave derivada con PBKDF2 de una frase que no se guarda.
- El contenido se limita a enlaces QR activos y campos críticos de emergencia. La copia se elimina al cerrar sesión; la frase nunca se persiste.

## Trazabilidad del medio

- `accesos.medio` conserva únicamente `qr`, `nfc` o `enlace`, para distinguir el origen de una consulta.
- Las tareas del piloto pueden guardar medio, familia de teléfono, superficie, tipo de funda, navegador y compatibilidad NFC. No se captura el contenido de fichas para estas mediciones.

## 1. Qué datos se guardan y dónde
| Categoría | Datos | Dónde se guarda | Protección |
|---|---|---|---|
| **Cuenta y sesión** | Nombre, correo, hash `argon2id`, sesiones rotativas, IP hasheada con sal | PostgreSQL / Supabase (`usuarios`, `sesiones`, `consentimientos`) | `argon2id`, `HMAC-SHA256` para IP, RLS sin políticas públicas |
| **Ficha médica** | Tipo de sangre, alergias, medicamentos, condiciones, dispositivos, seguro, instrucciones | PostgreSQL / Supabase (`fichas`) | Cifrado `AES-256-GCM` por campo con IV único de 12 bytes |
| **Contactos** | Nombre, parentesco, teléfono, canal (Telegram/correo) | PostgreSQL / Supabase (`contactos_emergencia`) | Teléfono, destino y `chat_id` cifrados con `AES-256-GCM` |
| **Códigos y QR** | Token QR aleatorio (≥128 bits), códigos adicionales | PostgreSQL / Supabase (`qr_codigos`, `codigos_acceso`) | Códigos de acceso guardados solo como hash `SHA-256` |
| **Respaldo offline** | Caché local de la última ficha pública vista y app shell | Navegador (Service Worker + `localStorage` sin códigos secretos) | Nunca persiste códigos de acceso ni contraseñas |
| **Consulta opcional de cédula** | `nombre_completo`, `fecha_nacimiento`, `edad`, `genero`, `nacionalidad`, `cedula` (cifrada + índice ciego HMAC), `vehiculos_registrados` (TTL 24 h) y `foto_base64` (solo opt-in con `incluir_foto=true` y `autorizar_foto=true`) | PostgreSQL (`perfiles`, `cedula_vehiculos_sugeridos`, `cedula_auditoria`) | `AES-256-GCM` en cédula, fecha de nacimiento, foto y placas; `HMAC-SHA256` para índice ciego; `cedula_visible` y `foto_visible` apagados por defecto (enmascarada `172••••957` en pública salvo código de acceso) |

### Minimización de consulta de cédula
- La consulta es opcional, valida la cédula localmente con algoritmo módulo 10 antes de llamar al proveedor y verifica titularidad comparando `fecha_nacimiento` (`dd/mm/aaaa`). Si no coincide, responde con un error genérico sin revelar datos.
- En memoria (`backend/src/modules/cedula/mapeo.ts`) se extraen **únicamente**: `nombre_completo`, `fecha_nacimiento`, `edad` (calculada), `genero`, `nacionalidad`, `vehiculos_registrados` y (solo si `incluir_foto=true`) `foto_base64`.
- **TODO lo demás se descarta en el servidor**: no se guarda, no se loguea, no se cachea y no se envía al frontend (`condicion_cedula`, `lugar_nacimiento`, `estado_civil`, `conyuge`, `firma_base64`, `ruc`, `razon_social`, `estado_ruc`, `actividad_economica`, `puntos_licencia`, `multas_ant_count`, `empresas`, `pensiones_alimenticias_supa`, `causas_judiciales_count`, `impedimento_laboral`, `titulos_registrados`, `modulos`).
- Al desvincular (`DELETE /api/v1/cedula`) o al eliminar el perfil o la cuenta, se borran la cédula, la foto y todos los datos derivados.

## 2. Retención y eliminación
- Los datos permanecen activos mientras el titular mantenga su cuenta.
- El borrado de cuenta (`DELETE /api/v1/usuarios/yo` con contraseña) ejecuta `ON DELETE CASCADE` eliminando perfiles, fichas, contactos, QR, códigos, accesos, notificaciones y sesiones.

## 3. Proveedores externos
- **Base de datos:** Supabase (PostgreSQL).
- **IA (Asistente):** Google Gemini API (nivel sin entrenamiento con prompts; el dictado **no** se almacena ni se registra en logs).
- **Correo transaccional:** Resend (verificación, recuperación, 2FA, avisos de escaneo y recordatorios).
- **Mensajería:** Telegram Bot API (solo si el contacto vincula su chat con `/start <código>`).
- **Consulta de identidad:** proveedor externo de consulta de cédula (pendiente de configurar). Para la consulta se comunica la cédula ingresada por el usuario. La ficha conserva únicamente el nombre completo y la edad calculada si el usuario confirma su importación; la fecha de nacimiento y los demás campos recibidos se descartan localmente en el backend.
