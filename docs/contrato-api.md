# Contrato de API — VidaQR

**Versión:** `v1` (`/api/v1`)  
**Idioma por defecto:** Español de Ecuador (`es-EC`), con soporte bilingüe (`es` / `en`) en la ficha pública.  
**Formato:** JSON (`application/json; charset=utf-8`).  
**Seguridad y privacidad (LOPDP Ecuador):**
- Ningún dato personal o de salud (PII/PHI) debe viajar en URLs, códigos QR ni logs del servidor.
- Los códigos QR contienen únicamente una URL opaca (`https://vida.qr/e/{codigoCorto}`).
- Los campos médicos sensibles y números de póliza/teléfonos se cifran en reposo (AES-256-GCM).
- La autenticación usa JWT en cookie `HttpOnly; Secure; SameSite=Lax` (o `Authorization: Bearer <token>` para clientes móviles), con rotación de *refresh token*.

---

## Convenciones Generales

### Estructura estándar de error
Todas las respuestas `4xx` y `5xx` devuelven el siguiente objeto:

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Correo o contraseña incorrectos. Verifica tus datos.",
    "details": []
  }
}
```

### Códigos HTTP comunes
| Código | Significado |
|---|---|
| `200` | Operación exitosa |
| `201` | Recurso creado |
| `204` | Eliminación exitosa sin cuerpo |
| `400` | Validación fallida (Zod) |
| `401` | Sesión inválida, expirada o requerida |
| `403` | Sin permisos o 2FA requerido |
| `404` | Recurso no encontrado |
| `409` | Conflicto (ej. correo ya registrado, límite de 3 contactos) |
| `423` | Bloqueo temporal (ej. 5 intentos fallidos de código de seguro) |
| `429` | Límite de peticiones excedido (*rate limit*) |
| `500` | Error interno del servidor |

---

## 1. Autenticación, Sesiones y 2FA

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | No | Crea cuenta, registra consentimiento informado y envía OTP de 6 dígitos al correo. |
| `POST` | `/api/v1/auth/login` | No | Inicia sesión con correo y contraseña. Si 2FA está activo, devuelve `requires2fa: true` y `challengeToken`. |
| `POST` | `/api/v1/auth/google` | No | Inicia o registra sesión validando `idToken` de Google OAuth. |
| `POST` | `/api/v1/auth/verify-email` | No | Verifica el código de 6 dígitos enviado al correo. |
| `POST` | `/api/v1/auth/resend-verification` | No | Reenvía el código de verificación (con *cooldown* de 30 s). |
| `POST` | `/api/v1/auth/forgot-password` | No | Envía correo con token/enlace de recuperación de un solo uso. |
| `POST` | `/api/v1/auth/reset-password` | No | Restablece la contraseña validando `token` + `newPassword`. |
| `POST` | `/api/v1/auth/refresh` | Cookie | Renueva el *access token* usando el *refresh token*. |
| `POST` | `/api/v1/auth/logout` | Sí | Revoca la sesión actual. |
| `GET` | `/api/v1/auth/me` | Sí | Devuelve el usuario autenticado, estado de 2FA y su consentimiento. |

### 1.1 Sesiones activas y 2FA opcional *(Nuevo)*

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/auth/sesiones` | Sí | Lista las sesiones activas (dispositivo, IP aproximada, último uso, `esActual`). |
| `DELETE` | `/api/v1/auth/sesiones/:sessionId` | Sí | Cierra una sesión específica. |
| `DELETE` | `/api/v1/auth/sesiones` | Sí | Cierra todas las sesiones excepto la actual. |
| `POST` | `/api/v1/auth/2fa/activar` | Sí | Genera secreto TOTP (`otpauthUrl`, `qrDataUrl`) pendiente de confirmación. |
| `POST` | `/api/v1/auth/2fa/verificar-setup` | Sí | Confirma el código TOTP de 6 dígitos, activa 2FA y entrega códigos de respaldo. |
| `POST` | `/api/v1/auth/2fa/desactivar` | Sí | Desactiva 2FA previa validación de contraseña o código TOTP. |
| `POST` | `/api/v1/auth/2fa/validar-login` | No | Completa el login cuando `requires2fa: true` usando `challengeToken` + `code`. |

**Ejemplo `POST /api/v1/auth/register`:**
- **Cuerpo:** `{ "nombre": "María Fernanda Torres", "correo": "maria@demo.com", "password": "...", "consentimiento": { "accepted": true, "version": "v1.0-EC-2026" } }`
- **Respuesta `201`:** `{ "usuario": { "id": "uuid", "nombre": "María Fernanda Torres", "correo": "maria@demo.com", "verificado": false, "dosFactoresActivo": false } }`
- **Errores:** `400` validación, `409` `EMAIL_EXISTS`.

---

## 2. Cuenta, Ajustes y Derechos LOPDP

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/ajustes` | Sí | Obtiene `notificarEscaneo`, `recordatorioRevisionMeses` (`3 \| 6 \| 12`), `idioma` (`es-EC`). |
| `PATCH` | `/api/v1/ajustes` | Sí | Actualiza parcialmente las preferencias del usuario. |
| `GET` | `/api/v1/cuenta/exportar` | Sí | Exporta en JSON todos los datos del titular y sus fichas (derecho de portabilidad/acceso LOPDP). |
| `DELETE` | `/api/v1/cuenta` | Sí | Elimina definitivamente la cuenta, fichas, QR, contactos e historial (derecho de eliminación LOPDP). Requiere confirmación de contraseña. |

---

## 3. Fichas Médicas y Perfiles de Familia

El modelo de producto es **una persona = un perfil = una ficha = un QR canónico**. Los formatos Casco, Cartera, Auto, Moto y Fondo de pantalla solo cambian la exportación; no crean códigos adicionales. Las rutas `/api/v1/ficha` siguen disponibles para compatibilidad y operan sobre la persona principal. El flujo nuevo usa rutas bajo `/api/v1/perfiles/:perfilId`.

`GET /api/v1/perfiles` lista únicamente las personas de la cuenta autenticada. Cada registro incluye `id`, `nombre`, `parentescoTitular`, `esPrincipal`, `porcentajeCompletado`, `faltantes[]` (`campo`, `etiqueta`, `paso`), `estadoQr` (`activo | inactivo | sin_qr`), `ultimaActualizacion`, `cambiosSinPublicar` y `tieneContactoVinculado`. El porcentaje y los pendientes se calculan en backend; la interfaz no recalcula la completitud. El endpoint verifica el perfil contra la cuenta antes de consultar ficha, QR y contactos.

`DELETE /api/v1/perfiles/:perfilId` elimina una persona familiar de la cuenta autenticada. La persona principal no se puede eliminar por separado. `POST /api/v1/perfiles` crea una persona, hasta un máximo de cinco por cuenta.

`POST /api/v1/perfiles/:perfilId/ficha/confirmar` publica la ficha de ese perfil de forma atómica, guarda su resumen priorizado y garantiza el primer QR canónico. Las invitaciones de contactos pendientes se procesan únicamente después de completar esa confirmación. Los cambios de borrador no se muestran en la ficha pública hasta confirmar.

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/ficha` | Sí | Obtiene la ficha principal del usuario autenticado. |
| `PUT` | `/api/v1/ficha` | Sí | Crea o actualiza la ficha principal del usuario autenticado. |
| `GET` | `/api/v1/fichas` | Sí | *(Nuevo)* Lista todas las fichas administradas por la cuenta (titular y familiares). |
| `POST` | `/api/v1/fichas` | Sí | *(Nuevo)* Crea una nueva ficha familiar (`nombre`, `parentescoTitular`, `tipoSangre`, etc.). |
| `GET` | `/api/v1/fichas/:fichaId` | Sí | *(Nuevo)* Obtiene una ficha específica por ID. |
| `PUT` | `/api/v1/fichas/:fichaId` | Sí | *(Nuevo)* Actualiza una ficha específica (incluyendo nuevos campos). |
| `DELETE` | `/api/v1/fichas/:fichaId` | Sí | *(Nuevo)* Elimina una ficha familiar (no permite borrar la ficha principal sin eliminar cuenta). |

### Campos de la Ficha (actuales + nuevos)
- **Actuales:** `id`, `nombre`, `tipoSangre`, `alergias[]` (`nombre`, `reaccion?`, `gravedad`, `grave`), `medicamentos[]` (`nombre`, `dosis?`, `frecuencia?`), `condiciones[]`, `seguroMedico` (`aseguradora`, `poliza`, `declarado`), `actualizadaEn`, `proximaRevisionEnMeses`.
- **Nuevos:**
  - `esPrincipal`: `boolean`
  - `parentescoTitular`: `string` (ej. `"Titular"`, `"Hijo"`, `"Madre"`)
  - `dispositivosMedicos`: `Array<{ id?: string, nombre: string, tipo: string, ubicacion?: string, notas?: string }>`
  - `donanteOrganos`: `'si' | 'no' | 'no_especificado'`
  - `instruccionesRescatista`: `string` (máx. 500 caracteres)

### 3.1 Consulta opcional de cédula ecuatoriana y verificación de titularidad

La consulta se realiza desde el backend hacia el proveedor externo (`CEDULA_API_URL`, header `x-api-key` solo en servidor; modo `CEDULA_API_MODE=mock` en desarrollo). Requiere sesión, validación estructural y módulo 10 de cédula ecuatoriana, y verificación de titularidad comparando `fecha_nacimiento` (`dd/mm/aaaa`).

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/cedula/consultar` | Sí | Valida cédula y `fecha_nacimiento`, consulta al proveedor y devuelve vista previa (`nombre_completo`, `fecha_nacimiento`, `edad`, `genero`, `nacionalidad`, `vehiculos_registrados` y `foto_base64` solo si `incluir_foto=true`) más `token_verificacion` (10 min, un solo uso). |
| `POST` | `/api/v1/cedula/confirmar` | Sí | Consume el `token_verificacion`, cifra y guarda identidad verificada e índice ciego `HMAC(cedula)` para detectar duplicados entre cuentas sin revelar terceros. Respeta datos escritos a mano (`conservar_nombre_actual`). |
| `DELETE` | `/api/v1/cedula` | Sí | Desvincula y elimina cédula, foto, fecha de nacimiento, género, nacionalidad y vehículos sugeridos del perfil. |
| `GET` | `/api/v1/cedula/vehiculos-sugeridos` | Sí | Devuelve placas sugeridas cifradas (TTL 24 h) para crear QR por vehículo (`POST /api/v1/qr` acepta `placa` opcional). |
| `DELETE` | `/api/v1/cedula/vehiculos-sugeridos` | Sí | Descarta y elimina las placas sugeridas. |

**Rate limits y seguridad:** 5 consultas/hora por usuario, 20 consultas/día por IP, bloqueo temporal de 15 min tras 3 fallos de `fecha_nacimiento` (`423`), y auditoría en `cedula_auditoria` únicamente con `cedula_hash` (nunca en claro). La respuesta completa del proveedor jamás se guarda, loguea ni envía al frontend.

---

## 4. Privacidad por Campo

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/privacidad` | Sí | Obtiene configuración de visibilidad de la ficha principal. |
| `PUT` | `/api/v1/privacidad` | Sí | Actualiza visibilidad de la ficha principal. |
| `GET` | `/api/v1/fichas/:fichaId/privacidad` | Sí | *(Nuevo)* Obtiene visibilidad por ficha familiar. |
| `PUT` | `/api/v1/fichas/:fichaId/privacidad` | Sí | *(Nuevo)* Actualiza visibilidad por ficha familiar. |

Llaves soportadas en `ConfigPrivacidad`:
- Actuales: `tipoSangre`, `alergias`, `medicamentos`, `condiciones`, `contactoEmergencia`, `seguroMedico` (`visible`, `soloConCodigo?`).
- Nuevas: `dispositivosMedicos`, `donanteOrganos`, `instruccionesRescatista`.

---

## 5. Contactos de Emergencia, Prioridad, Confirmación y Códigos de Acceso

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/fichas/:fichaId/contactos` | Sí | Lista los hasta 3 contactos ordenados por `ordenPrioridad`. |
| `POST` | `/api/v1/fichas/:fichaId/contactos` | Sí | Agrega contacto (máximo 3 por ficha; devuelve `409` si excede). |
| `PUT` | `/api/v1/fichas/:fichaId/contactos/:contactoId` | Sí | Edita datos o canal de aviso (`telegram` \| `correo`). |
| `DELETE` | `/api/v1/fichas/:fichaId/contactos/:contactoId` | Sí | Elimina un contacto y revoca su código de acceso. |
| `PUT` | `/api/v1/fichas/:fichaId/contactos/orden` | Sí | *(Nuevo)* Actualiza el `ordenPrioridad` (`orderedIds: string[]`). |
| `POST` | `/api/v1/fichas/:fichaId/contactos/:contactoId/invitar` | Sí | *(Nuevo)* Envía o reenvía notificación de consentimiento al tercero (correo o bot de Telegram). |
| `POST` | `/api/v1/fichas/:fichaId/contactos/:contactoId/vincular-telegram` | Sí | *(Nuevo)* Genera *deep link* temporal (`https://t.me/VidaQRBot?start=...`) para vincular el chat de Telegram del contacto. |
| `POST` | `/api/v1/fichas/:fichaId/contactos/:contactoId/codigo` | Sí | Genera o regenera código de acceso (`caducidad`: `7d \| 30d \| sin_caducidad`). Devuelve el código en texto plano **una sola vez**. |
| `DELETE` | `/api/v1/fichas/:fichaId/contactos/:contactoId/codigo` | Sí | Revoca inmediatamente el código de acceso del contacto. |
| `POST` | `/api/v1/public/contactos/confirmar` | No | *(Nuevo)* Endpoint público con `token` firmado para que el contacto acepte o rechace su registro (`accion: 'aceptar' \| 'rechazar'`). |

---

## 6. QR canónico por persona y formatos de descarga

La interfaz ofrece un solo QR por perfil. Los formatos de impresión y pantalla se generan localmente a partir del mismo enlace. Las rutas de colección que siguen en la API se conservan por compatibilidad y administración heredada; el flujo VidaQR no presenta una lista de QR ni crea un QR por ubicación.

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/qr/generate` | Sí | Compatibilidad: obtiene o genera el QR principal de la ficha del titular. |
| `POST` | `/api/v1/qr/regenerate` | Sí | Compatibilidad: desactiva el QR principal actual y crea uno nuevo. |
| `POST` | `/api/v1/qr/:id/deactivate` | Sí | Compatibilidad: desactiva un QR por ID. |
| `GET` | `/api/v1/fichas/:fichaId/qrs` | Sí | *(Nuevo)* Lista todos los QR de una ficha (ej. Casco, Parabrisas, Billetera). |
| `POST` | `/api/v1/fichas/:fichaId/qrs` | Sí | *(Nuevo)* Crea un nuevo QR asociado a la ficha con `etiqueta` y `plantillaSticker?`. |
| `PATCH` | `/api/v1/qrs/:qrId` | Sí | *(Nuevo)* Cambia `etiqueta` o `activo` (`true \| false`). |
| `POST` | `/api/v1/qrs/:qrId/regenerar` | Sí | *(Nuevo)* Desactiva solo ese `qrId` y emite un nuevo código corto manteniendo la etiqueta. |

---

## 7. Ficha Pública de Emergencia (Sin sesión)

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/publico/e/:token` | No | Devuelve la ficha filtrada por privacidad. Query `?m=n` (NFC), `?m=l` (enlace), `?m=q` (QR; predeterminado), `?lang=es\|en` y `?simulacro=...`. El medio se registra en `accesos.medio`. |
| `POST` | `/api/v1/publico/e/:token/codigo` | No | Valida código de contacto (`VQ7K4M9P` / alfanumérico). Rate-limit estricto: máx. 5 intentos fallidos → bloqueo `423` por 15 min. |
| `POST` | `/api/v1/publico/e/:token/ubicacion` | No | Registra ubicación aproximada opcional asociada al escaneo. |

**Respuestas especiales de `GET /api/v1/public/ficha/:code`:**
- `200 OK`: `{ "status": "ok", "lang": "es", "esSimulacro": false, "ficha": { ...camposVisibles }, "privacidad": { ... } }`
- `410 Gone` (o `200` con `status: "deactivated"`): `{ "status": "deactivated" }`
- `404 Not Found`: `{ "status": "not_found" }`

---

## 8. Historial de Accesos y Campana de Notificaciones

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/accesos` | Sí | Lista paginada del historial de escaneos y eventos de desactivación (`?fichaId=&page=1&limit=20&incluirSimulacros=true`). |
| `GET` | `/api/v1/notificaciones` | Sí | *(Nuevo)* Lista avisos recientes para la campana (`unreadCount`, `items[]`). |
| `PATCH` | `/api/v1/notificaciones/:id/leer` | Sí | *(Nuevo)* Marca una notificación como leída. |
| `POST` | `/api/v1/notificaciones/leer-todas` | Sí | *(Nuevo)* Marca todas como leídas. |

---

## 9. Asistente de IA

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/ia/estructurar` | Sí | Recibe `{ "texto": "...", "paso": 3, "modo": "actualizacion", "contexto": {"medicamentosActuales": []} }` (máx. 500 chars). En actualización devuelve propuesta para mostrar Antes → Después; el cliente debe exigir confirmación. La transcripción no se persiste ni registra; solo los campos estructurados se guardan al confirmar. El filtro bloquea diagnósticos, tratamientos y dosis y audita el evento sin texto. |
| `POST` | `/api/v1/ia/resumen-priorizado` | Sí | Recibe `fichaId` (o borrador de ficha) y genera `ResumenPriorizadoItem[]`. |

---

## 10. Modo Simulacro *(Nuevo)*

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/fichas/:fichaId/simulacro` | Sí | Inicia una sesión corta de simulacro (devuelve `simulacroToken` válido por 15 min y URL de prueba `/e/:code?simulacro=1`). |

---

## 11. Módulo de Piloto (Métricas, Cronómetro y SUS) *(Nuevo)*

`POST /api/v1/piloto/tareas` recibe además `medioAcceso` (`qr | nfc | enlace`), `familiaTelefono`, `superficie`, `funda`, `navegador` y `nfcCompatible`. El CSV incluye estos campos. Las lecturas Web NFC dependen de navegador compatible y contexto seguro HTTPS; superficie y funda se declaran por el investigador.

`GET /api/v1/piloto/chatbot-banco` ejecuta el corpus local de 30 solicitudes de riesgo y 30 dictados, y devuelve conteos sin copiar transcripciones a logs o almacenamiento. Meta: 0 respuestas con consejo médico y exactitud de dictados ≥90%.

Las etiquetas NFC escriben una URL NDEF que termina en `?m=n`. El enlace se valida contra 137 bytes antes de copiar. Para actualizar la ficha por chat, `modo=actualizacion` nunca persiste por sí solo: el usuario revisa y confirma el cambio en el borrador antes de publicar.

La copia offline es opcional y requiere consentimiento y frase de desbloqueo. El navegador conserva únicamente el contenido aprobado cifrado con AES-GCM; la frase no se conserva y la copia se borra al cerrar sesión.

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/piloto/sesiones` | Sí | Inicia o registra una prueba de piloto (`escenario`: `'onboarding' \| 'escaneo_rescatista' \| 'actualizacion'`, `cohorte?`). |
| `PATCH` | `/api/v1/piloto/sesiones/:sesionId` | Sí | Registra hitos del cronómetro (`duracionMs`, `completada`, `erroresUsuario`). |
| `POST` | `/api/v1/piloto/sus` | Sí | Guarda respuestas del cuestionario SUS (`respuestas`: arreglo de 10 enteros `1..5`, `sesionPilotoId?`) y calcula `puntajeSus` (0–100). |
| `GET` | `/api/v1/piloto/metricas` | Sí | Devuelve métricas agregadas y anonimizadas del piloto (promedio SUS, mediana de tiempo de creación/escaneo, tasa de éxito). |
| `POST` | `/api/v1/piloto/tareas` | Sí | Registra tiempo, éxito, medio QR/NFC/enlace, familia de teléfono, superficie, funda, navegador y compatibilidad NFC. |
| `GET` | `/api/v1/piloto/chatbot-banco` | Sí | Ejecuta corpus local de seguridad y dictados; devuelve conteos y metas sin guardar transcripciones. |
| `GET` | `/api/v1/piloto/exportar-csv` | Sí | Exporta las mediciones y datos de compatibilidad del piloto. |
