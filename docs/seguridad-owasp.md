# Seguridad y Checklist OWASP Top 10 — VidaQR

## 1. Checklist OWASP Top 10 aplicado

| Categoría OWASP | Control aplicado en VidaQR | Evidencia |
|---|---|---|
| **A01 Broken Access Control** | Verificación de propiedad (`assertPerfilOwnership`, `assertQrOwnership`) en todos los endpoints autenticados; RLS habilitado sin políticas para `anon`/`authenticated`; filtrado de campos ocultos en el servidor. | `perfiles.service.ts`, `qr.service.ts`, `publico.service.ts`, `001_initial_schema.sql` |
| **A02 Cryptographic Failures** | Cifrado `AES-256-GCM` con IV único de 12 bytes por campo sensible; contraseñas con `argon2id`; códigos OTP/acceso y tokens de sesión hasheados con `SHA-256` / `HMAC`; cookies `httpOnly`, `SameSite=Lax`, `Secure` en producción. | `crypto.ts`, `auth.service.ts`, `fichas.service.ts` |
| **A03 Injection** | Consultas parametrizadas (`$1, $2...`) en `pg`; validación estricta con Zod en todas las entradas; neutralización de fórmulas CSV; defensa contra *prompt injection* con delimitadores `<texto_usuario>`. | `validate.ts`, `accesos.service.ts`, `ia.service.ts` |
| **A04 Insecure Design** | Nada se publica sin `POST /ficha/confirmar`; valores de privacidad seguros por defecto; bloqueo de 15 min tras 5 códigos fallidos; modo simulacro aislado sin avisos. | `privacidad.service.ts`, `publico.service.ts` |
| **A05 Security Misconfiguration** | `helmet` con `CSP`, `HSTS`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (`geolocation=(self)` solo en `/api/v1/publico`); CORS restringido a `FRONTEND_URL`; body máximo `100kb`. | `app.ts`, `env.ts` |
| **A06 Vulnerable Components** | Auditoría con `npm audit --omit=dev`; actualización de `jspdf` a `^4.2.1` eliminando vulnerabilidad crítica en `dompurify`. | `frontend/package.json` |
| **A07 Identification & Authentication** | JWT 15 min + refresh rotativo con detección de reutilización (revoca familia); OTP de 6 dígitos (10 min, 5 intentos); 2FA opcional por correo; `recuperar` con respuesta uniforme; rate limit `5/min` en login. | `auth.service.ts`, `rateLimit.ts` |
| **A08 Software & Data Integrity** | Migraciones SQL versionadas en `_migrations`; verificación de `x-telegram-bot-api-secret-token` en webhook; integridad de `AES-256-GCM` mediante auth tag. | `migrate.ts`, `telegram.routes.ts` |
| **A09 Security Logging & Monitoring** | Cero PII/PHI y cero tokens/códigos en logs; detección de ráfagas y enumeración de tokens con bloqueo escalonado en `bloqueos` y alerta al dueño. | `errorHandler.ts`, `rateLimit.ts`, `accesos.service.ts` |
| **A10 Server-Side Request Forgery** | El backend solo realiza peticiones salientes a URLs fijas de proveedores configurados (`generativelanguage.googleapis.com`, `api.telegram.org`, `api.resend.com`), nunca a URLs provistas por el usuario. | `ia.service.ts`, `outboxWorker.ts`, `email.ts` |

## 2. Escaneo OWASP ZAP Baseline (local)
Ejecuta el backend en `http://localhost:4000` y corre:
```powershell
./backend/scripts/zap-baseline.ps1
```
El reporte HTML quedará en `backend/zap-report.html`.
