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

> **Estado de este documento:** las rutas de abajo se están conciliando con la
> implementación en `backend/src`. Las secciones marcadas **Implementado** se
> contrastaron con los routers actuales; **Pendiente/no implementado** describe
> diseño futuro y no debe usarse como contrato de integración.

### Rutas canónicas

El prefijo desplegado es `/api/v1`. La API usa los nombres en español que consume
el cliente actual. `backend/openapi.yaml` es un documento de diseño más amplio y
puede incluir rutas aún no implementadas; para integrar, prevalecen los routers
montados en `backend/src/app.ts` y sus esquemas Zod.

| Operación | Ruta implementada | Estado |
|---|---|---|
| Registrar cuenta | `POST /auth/registro` | Implementado |
| Iniciar sesión | `POST /auth/ingresar` | Implementado |
| Verificar correo | `POST /auth/verificar-correo` | Implementado |
| Reenviar código | `POST /auth/reenviar-codigo` | Implementado |
| Recuperar contraseña | `POST /auth/recuperar` | Implementado |
| Restablecer contraseña | `POST /auth/restablecer` | Implementado |
| Renovar sesión | `POST /auth/refrescar` | Implementado |
| Cerrar sesión | `POST /auth/salir` | Implementado |
| Cambiar contraseña | `POST /auth/cambiar-contrasena` | Implementado |
| Configurar/verificar/desactivar 2FA | `POST /auth/2fa/activar`, `/auth/2fa/verificar`, `/auth/2fa/desactivar` | Implementado |
| Validar 2FA al iniciar sesión | `POST /auth/2fa/verificar-login` | Implementado |
| Consultar usuario actual | `GET /usuarios/yo` | Implementado |
| Listar/revocar sesiones | `GET /sesiones`, `DELETE /sesiones/:id` | Implementado |
| Estructurar texto con IA | `POST /ia/estructurar` | Implementado |
| Generar resumen priorizado | `POST /ia/resumen` | Implementado |

El cliente actualmente no implementa Google OAuth: `loginWithGoogle()` devuelve
un usuario demo y no envía un `idToken`. No existe `POST /auth/google` en el
router. Tampoco existe `GET /auth/me`; se consulta `GET /usuarios/yo`.

Para mantener uniformidad, los endpoints IA usan estos contratos:

- `POST /ia/estructurar` recibe `{ texto, paso, modo?, contexto? }` y responde
  directamente con el objeto estructurado (`reply` y campos opcionales).
- `POST /ia/resumen` recibe los campos médicos relevantes y responde
  `{ "resumen": ResumenPriorizadoItem[] }`.

No se usa `/ia/resumen-priorizado` en el backend actual.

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
| `POST` | `/api/v1/auth/registro` | No | Implementado. Recibe `nombre`, `correo`, `password` y `consentimiento: { aceptado: true, version }`; responde `{ usuario }` con HTTP 201. |
| `POST` | `/api/v1/auth/ingresar` | No | Implementado. Recibe `correo` y `password`; establece cookies HttpOnly y responde `{ requires2fa: false, usuario }`, o devuelve challenge si aplica. |
| `POST` | `/api/v1/auth/google` | No | No implementado. El botón frontend está simulado; no enviar credenciales a esta ruta. |
| `POST` | `/api/v1/auth/verificar-correo` | No | Implementado. Recibe `correo`, `codigo`; responde `{ verified: true }`. |
| `POST` | `/api/v1/auth/reenviar-codigo` | No | Implementado. Recibe `correo`; responde `{ sent: true }`. |
| `POST` | `/api/v1/auth/recuperar` | No | Implementado. Recibe `correo`; responde un mensaje genérico para evitar revelar si existe la cuenta. |
| `POST` | `/api/v1/auth/restablecer` | No | Implementado. Recibe `correo`, `codigo`, `nuevaPassword`; responde `{ updated: true }`. |
| `POST` | `/api/v1/auth/refrescar` | Cookie | Implementado. Rota la sesión y responde `{ refreshed: true }`. |
| `POST` | `/api/v1/auth/salir` | Sí | Implementado. Revoca la sesión actual y responde `{ ok: true }`. |
| `GET` | `/api/v1/auth/me` | Sí | No implementado. Usa `GET /api/v1/usuarios/yo`, cuya respuesta es el objeto de usuario directamente. |

### 1.1 Sesiones activas y 2FA opcional *(Nuevo)*

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/sesiones` | Sí | Implementado. Lista sesiones activas con `id`, dispositivo, fechas y `esActual`. |
| `DELETE` | `/api/v1/sesiones/:id` | Sí | Implementado. Revoca una sesión propia. |
| `DELETE` | `/api/v1/auth/sesiones` | Sí | No implementado en esta ruta. `POST /api/v1/auth/salir-de-todo` cierra todas las sesiones. |
| `POST` | `/api/v1/auth/2fa/activar` | Sí | Genera secreto TOTP (`otpauthUrl`, `qrDataUrl`) pendiente de confirmación. |
| `POST` | `/api/v1/auth/2fa/verificar` | Sí | Ruta implementada para confirmar el código de configuración. |
| `POST` | `/api/v1/auth/2fa/desactivar` | Sí | Desactiva 2FA previa validación de contraseña o código TOTP. |
| `POST` | `/api/v1/auth/2fa/verificar-login` | No | Completa el login cuando `requires2fa: true` usando `challengeToken` + `codigo`. |

**Ejemplo `POST /api/v1/auth/registro`:**
- **Cuerpo:** `{ "nombre": "María Fernanda Torres", "correo": "maria@demo.com", "password": "...", "consentimiento": { "aceptado": true, "version": "v1.0-EC-2026" } }`
- **Respuesta `201`:** `{ "usuario": { "id": "uuid", "nombre": "María Fernanda Torres", "correo": "maria@demo.com", "verificado": false } }`
- **Errores:** `400` validación, `409` `EMAIL_EXISTS`.

---

## 2. Cuenta, Ajustes y Derechos LOPDP

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/ajustes` | Sí | Obtiene `notificarEscaneo`, `recordatorioRevisionMeses` (`3 \| 6 \| 12`), `idioma` (`es-EC`). |
| `PATCH` | `/api/v1/ajustes` | Sí | Actualiza parcialmente las preferencias del usuario. |
| `GET` | `/api/v1/cuenta/exportar` | Sí | No implementado. Para exportación individual existe `GET /api/v1/ficha/exportar` (y la variante bajo perfil). |
| `DELETE` | `/api/v1/cuenta` | Sí | No implementado en esta ruta. La eliminación real es `DELETE /api/v1/usuarios/yo`, requiere `{ password }` y responde HTTP 204. |

---

## 3. Fichas Médicas y Perfiles de Familia

El modelo de producto es **una persona = un perfil = una ficha = un QR canónico**. Los formatos Casco, Cartera, Auto, Moto y Fondo de pantalla solo cambian la exportación; no crean códigos adicionales. Las rutas `/api/v1/ficha` siguen disponibles para compatibilidad y operan sobre la persona principal. El flujo nuevo usa rutas bajo `/api/v1/perfiles/:perfilId`.

`GET /api/v1/perfiles` lista únicamente las personas de la cuenta autenticada. Cada registro incluye `id`, `nombre`, `parentescoTitular`, `esPrincipal`, `porcentajeCompletado`, `faltantes[]` (`campo`, `etiqueta`, `paso`), `estadoQr` (`activo | inactivo | sin_qr`), `ultimaActualizacion`, `cambiosSinPublicar` y `tieneContactoVinculado`. El porcentaje y los pendientes se calculan en backend; la interfaz no recalcula la completitud. El endpoint verifica el perfil contra la cuenta antes de consultar ficha, QR y contactos.

`DELETE /api/v1/perfiles/:perfilId` elimina una persona familiar de la cuenta autenticada. La persona principal no se puede eliminar por separado. `POST /api/v1/perfiles` crea una persona, hasta un máximo de cinco por cuenta.

`POST /api/v1/perfiles/:perfilId/ficha/confirmar` publica la ficha de ese perfil y asegura un QR canónico. Devuelve la ficha confirmada. Los cambios de borrador no se muestran en la ficha pública hasta confirmar.

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/ficha` | Sí | Obtiene la ficha principal del usuario autenticado. |
| `PUT` | `/api/v1/ficha` | Sí | Crea o actualiza la ficha principal del usuario autenticado. |
| `GET` | `/api/v1/fichas` | Sí | No implementado actualmente. El modelo activo lista personas mediante `GET /api/v1/perfiles`. |
| `POST` | `/api/v1/fichas` | Sí | No implementado actualmente. Crear persona se hace con `POST /api/v1/perfiles`. |
| `GET` | `/api/v1/fichas/:fichaId` | Sí | No implementado. Las fichas se consultan por `GET /api/v1/perfiles/:perfilId/ficha`. |
| `PUT` | `/api/v1/fichas/:fichaId` | Sí | No implementado. Guardado por `PUT /api/v1/perfiles/:perfilId/ficha`. |
| `DELETE` | `/api/v1/fichas/:fichaId` | Sí | No implementado. Eliminar persona se hace por `DELETE /api/v1/perfiles/:perfilId`. |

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
| `GET` | `/api/v1/perfiles/:perfilId/privacidad` | Sí | Implementado; devuelve visibilidad del perfil. |
| `PUT` | `/api/v1/perfiles/:perfilId/privacidad` | Sí | Implementado; actualiza visibilidad del perfil. |

Llaves soportadas en `ConfigPrivacidad`:
- Actuales: `tipoSangre`, `alergias`, `medicamentos`, `condiciones`, `contactoEmergencia`, `seguroMedico` (`visible`, `soloConCodigo?`).
- Nuevas: `dispositivosMedicos`, `donanteOrganos`, `instruccionesRescatista`.

---

## 5. Contactos de Emergencia, Prioridad, Confirmación y Códigos de Acceso

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/perfiles/:perfilId/contactos` | Sí | Implementado; lista contactos ordenados por prioridad. |
| `POST` | `/api/v1/perfiles/:perfilId/contactos` | Sí | Implementado; agrega contacto (máximo 3). |
| `PATCH` | `/api/v1/perfiles/:perfilId/contactos/:contactoId` | Sí | Implementado; edita parcialmente los datos del contacto. |
| `DELETE` | `/api/v1/perfiles/:perfilId/contactos/:contactoId` | Sí | Implementado; elimina el contacto y revoca sus códigos asociados. |
| `PUT` | `/api/v1/perfiles/:perfilId/contactos/orden` | Sí | Implementado; recibe `orderedIds`. |
| `POST` | `/api/v1/fichas/:fichaId/contactos/:contactoId/invitar` | Sí | No implementado en esta ruta. Las invitaciones se procesan desde el flujo de confirmación de ficha. |
| `POST` | `/api/v1/perfiles/:perfilId/contactos/:contactoId/telegram-codigo` | Sí | Implementado; genera el código temporal de vinculación con Telegram. |
| `POST` | `/api/v1/perfiles/:perfilId/codigos` | Sí | Implementado. Recibe `contactoId` y `caducidad` (`7d`, `30d`, `sin_caducidad`); devuelve el código una sola vez. |
| `DELETE` | `/api/v1/perfiles/:perfilId/codigos/:codigoId` | Sí | Implementado; revoca un código de acceso. |
| `GET` | `/api/v1/contacto/confirmar/:token` | No | Implementado. Devuelve la información para que el contacto decida. |
| `POST` | `/api/v1/contacto/confirmar/:token` | No | Implementado. Recibe `{ accion: 'aceptar' \| 'rechazar' }`. |

---

## 6. QR canónico por persona y formatos de descarga

La interfaz ofrece un solo QR por perfil. Los formatos de impresión y pantalla se generan localmente a partir del mismo enlace. Las rutas de colección que siguen en la API se conservan por compatibilidad y administración heredada; el flujo VidaQR no presenta una lista de QR ni crea un QR por ubicación.

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/perfiles/:perfilId/qr` | Sí | Implementado; lista QR del perfil como `{ qrs }`. |
| `POST` | `/api/v1/perfiles/:perfilId/qr` | Sí | Implementado; recibe `tipo`, `etiqueta` (o `placa`) y opciones de adhesivo. |
| `PATCH` | `/api/v1/perfiles/:perfilId/qr/:id` | Sí | Implementado; actualiza metadatos del QR. |
| `POST` | `/api/v1/perfiles/:perfilId/qr/:id/regenerar` | Sí | Implementado; regenera un QR existente. |

---

## 7. Ficha Pública de Emergencia (Sin sesión)

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/publico/e/:token` | No | Implementado. Devuelve ficha filtrada. Query `?m=n` (NFC), `?m=l` (enlace), `?m=q` (QR; predeterminado) y `?lang=es\|en`. |
| `POST` | `/api/v1/publico/e/:token/codigo` | No | Implementado. Valida código; bloqueo respondido como `429 CODE_LOCKED` con `Retry-After`. |
| `POST` | `/api/v1/publico/e/:token/ubicacion` | No | Implementado; recibe latitud y longitud, responde HTTP 201. |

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
| `POST` | `/api/v1/ia/resumen` | Sí | Recibe campos de la ficha y responde `{ resumen: ResumenPriorizadoItem[] }`. El cálculo actual es determinista y no llama a un modelo. |

---

## 10. Modo Simulacro *(Nuevo)*

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/fichas/:fichaId/simulacro` | Sí | No implementado en los routers actuales. |

---

## 11. Módulo de Piloto (Métricas, Cronómetro y SUS) *(Nuevo)*

`POST /api/v1/piloto/tareas` recibe además `medioAcceso` (`qr | nfc | enlace`), `familiaTelefono`, `superficie`, `funda`, `navegador` y `nfcCompatible`. El CSV incluye estos campos. Las lecturas Web NFC dependen de navegador compatible y contexto seguro HTTPS; superficie y funda se declaran por el investigador.

`GET /api/v1/piloto/chatbot-banco` ejecuta el corpus local configurado y devuelve resultados agregados sin persistir transcripciones.

Las etiquetas NFC escriben una URL NDEF que termina en `?m=n`. El enlace se valida contra 137 bytes antes de copiar. Para actualizar la ficha por chat, `modo=actualizacion` nunca persiste por sí solo: el usuario revisa y confirma el cambio en el borrador antes de publicar.

La copia offline es opcional y requiere consentimiento y frase de desbloqueo. El navegador conserva únicamente el contenido aprobado cifrado con AES-GCM; la frase no se conserva y la copia se borra al cerrar sesión.

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/piloto/sesiones` | Sí | Pendiente/no implementado en el router actual. |
| `PATCH` | `/api/v1/piloto/sesiones/:sesionId` | Sí | Pendiente/no implementado en el router actual. |
| `POST` | `/api/v1/piloto/sus` | Sí | Implementado. Guarda `{ respuestas: number[10] }` y responde resultado calculado. |
| `GET` | `/api/v1/piloto/metricas` | Sí | Implementado; devuelve métricas agregadas. |
| `POST` | `/api/v1/piloto/tareas` | Sí | Implementado; guarda escenario, tarea, tiempo, éxito y metadatos opcionales del acceso NFC/QR. |
| `GET` | `/api/v1/piloto/chatbot-banco` | Sí | Implementado; devuelve resultados agregados del corpus local. |
| `GET` | `/api/v1/piloto/exportar-csv` | Sí | Implementado; responde `text/csv`. |
