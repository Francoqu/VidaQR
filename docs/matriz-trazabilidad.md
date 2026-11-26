# Matriz de Trazabilidad (RF-01…RF-20) — VidaQR

| RF | Descripción | Endpoint(s) | Prueba(s) | Pantalla(s) |
|---|---|---|---|---|
| **RF-01** | Consentimiento informado versionado | `POST /auth/registro` | `auth.test.ts`, `vidaqr.test.tsx` | `/comenzar`, `/privacidad-aviso` |
| **RF-02** | Registro, verificación 6 dígitos y login `argon2id` | `POST /auth/registro`, `/verificar-correo`, `/ingresar` | `auth.test.ts` | `/registro`, `/verificar-correo`, `/ingresar` |
| **RF-03** | Refresh rotativo con detección de reutilización | `POST /auth/refrescar`, `/salir`, `/salir-de-todo` | `auth.test.ts` | Global (`httpClient.ts`) |
| **RF-04** | Recuperación con respuesta uniforme y cambio de clave | `POST /auth/recuperar`, `/restablecer`, `/cambiar-contrasena` | `auth.test.ts` | `/recuperar`, `/ajustes` |
| **RF-05** | Sesiones activas y 2FA opcional por correo | `GET/DELETE /sesiones`, `POST /auth/2fa/*` | `auth.test.ts` | `/ajustes` |
| **RF-06** | Perfiles de familia (máx. 5) y protección IDOR | `GET/POST /perfiles`, `PATCH/DELETE /perfiles/:id`, `/activar` | `fichas.test.ts`, `mejoras.test.tsx` | Cabecera `AppLayout` |
| **RF-07** | Ficha médica cifrada `AES-256-GCM` y borrador | `GET/PUT /ficha`, `PUT /ficha/borrador` | `fichas.test.ts`, `crypto.test.ts` | `/asistente`, `/formulario` |
| **RF-08** | Confirmación explícita y resumen priorizado | `POST /ficha/confirmar`, `POST /ia/resumen` | `fichas.test.ts`, `ia.test.ts`, `flujo_completo.spec.ts` | Hoja de revisión en `/asistente`, publicación desde `/qr/:perfilId` |
| **RF-09** | Exportación JSON, PDF legible y borrado en cascada | `GET /ficha/exportar`, `/exportar-pdf`, `DELETE /usuarios/yo` | `fichas.test.ts` | `/ajustes` |
| **RF-10** | Privacidad por campo con valores seguros por defecto | `GET/PUT /privacidad` | `fichas.test.ts`, `vidaqr.test.tsx` | `/privacidad` |
| **RF-11** | Contactos (máx. 3), prioridad y confirmación de terceros | `CRUD /contactos`, `PUT /orden`, `POST /contacto/confirmar/:token` | `fichas.test.ts`, `mejoras.test.tsx` | `/contactos` |
| **RF-12** | Códigos de acceso (8 chars, hash, caducidad, revocación) | `GET/POST/DELETE /codigos` | `fichas.test.ts`, `vidaqr.test.tsx` | `/contactos`, `/e/:id` |
| **RF-13** | Un QR canónico por persona; formatos de impresión y descarga | `GET/POST/PATCH/DELETE /qr` (compatibilidad interna), `/desactivar`, `/regenerar` | `qr.test.ts`, `tokenSecurity.test.ts`, `flujo_completo.spec.ts` | `/qr/:perfilId`; `/mi-qr` lista personas |
| **RF-14** | Ficha pública sin login, filtrada en servidor y bilingüe | `GET /publico/e/:token?lang=es\|en` | `publico.test.ts`, `mejoras.test.tsx`, `vidaqr.spec.ts` | `/e/:id` |
| **RF-15** | Ubicación aproximada y desbloqueo por código en tiempo constante | `POST /publico/e/:token/ubicacion`, `/codigo` | `publico.test.ts` | `/e/:id` |
| **RF-16** | Modo simulacro (registra sin alertar a contactos) | `POST /qr/:id/simulacro`, `GET /publico/e/:token?simulacro=` | `publico.test.ts`, `notificaciones.test.ts` | `/inicio`, `/mi-qr`, `/e/:id` |
| **RF-17** | Historial de accesos, ráfagas, sospechosos y CSV | `GET /accesos`, `GET/PATCH /accesos/:id`, `/exportar-csv` | `publico.test.ts` | `/historial` |
| **RF-18** | Outbox, worker ≤30s, anti-spam, Telegram y recordatorios | `POST /telegram/webhook`, `GET/POST /notificaciones`, `GET/PATCH /ajustes` | `notificaciones.test.ts` | `/ajustes`, `/historial`, `/inicio` |
| **RF-19** | Asistente IA (Zod, no diagnóstico, fallback, 60/h) | `POST /ia/estructurar`, `/ia/resumen` | `ia.test.ts`, `eval-ia.ts` (100%) | `/asistente` |
| **RF-20** | Rate limit, detección de anomalías, cabeceras y piloto SUS | `rateLimit.ts`, `app.ts`, `/piloto/*` | `publico.test.ts`, `piloto.test.ts`, `publico.js` (k6) | `/piloto`, todas |
