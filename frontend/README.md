# VidaQR — Frontend

Ficha médica de emergencia en código QR para vehículos, cascos, billeteras y celulares (Ecuador).

## Stack
- Vite + React 18 + TypeScript
- Tailwind CSS con design tokens propios y fuente `Inter` (400, 500, 600, 700, `display=swap`)
- React Router v6 con code-splitting (`React.lazy`)
- Zustand para estado global y borrador persistente
- `qrcode.react` (nivel de corrección `H`) + `jspdf` (carga diferida)
- Vitest + Testing Library + `axe-core` + Playwright

## Cómo ejecutarlo

```bash
npm install
npm run dev
```

Pruebas y build:

```bash
npm run test       # Pruebas unitarias + axe-core WCAG
npm run test:e2e   # Pruebas E2E Playwright (360/390/430/1280)
npm run lint       # oxlint
npm run build      # tsc -b && vite build
```

## Estructura de carpetas

```text
src/
├── components/   # Componentes UI reutilizables WCAG 2.2 AA
├── config/       # pasosAsistente.ts, stickerTemplates.ts
├── hooks/        # useSpeechDictation.ts (Web Speech API es-EC/es-ES)
├── layouts/      # AppLayout.tsx, PublicLayout.tsx
├── mocks/        # fichaMock.ts, assistantSteps.ts
├── pages/        # Pantallas y rutas (/e/:id, /asistente, /mi-qr, etc.)
├── services/     # Capa asíncrona simulada (300–800 ms) lista para backend
├── store/        # useFichaStore.ts (Zustand + borrador seguro)
├── styles/       # index.css (100dvh, safe-area, prefers-reduced-motion)
├── test/         # Setup y pruebas Vitest + axe-core
├── types/        # Tipos TypeScript del dominio
└── utils/        # qrExport.ts (PDF con marcas de corte / PNG), sanitize.ts
```

## Mapa Pantalla ↔ Ruta ↔ Requisito

| Pantalla | Ruta | Requisito |
| --- | --- | --- |
| Landing pública (Monsoon) | `/` | Pública (si hay sesión: "Ir a mi panel" → `/inicio`) |
| Bienvenida y consentimiento explícito | `/comenzar` | RF-01, RF-02 |
| Aviso de privacidad (LOPDP Ecuador) | `/privacidad-aviso` | RF-02 |
| Registro de usuario | `/registro` | RF-03 |
| Verificación de correo (6 dígitos) | `/verificar-correo` | RF-04 |
| Ingreso de sesión | `/ingresar` | RF-05 |
| Recuperación de contraseña | `/recuperar` | RF-06 |
| Asistente conversacional (8 pasos + revisión modal y voz) | `/asistente` | RF-07, RF-08, RF-09 |
| Formulario médico clásico (sin IA) | `/formulario` | RF-10 |
| QR canónico por persona y formatos de descarga | `/qr/:perfilId` | RF-14, RF-15 |
| Personas registradas (un QR por persona) | `/mi-qr` | RF-06, RF-13 |
| Configuración posterior de privacidad por campo | `/privacidad` | RF-11 |
| Contactos de emergencia y códigos de acceso | `/contactos` | RF-12, RF-13 |
| Revisión y confirmación priorizada | Modal dentro de `/asistente` y `/qr/:perfilId` | RF-08 |
| Ficha pública de emergencia (ligera, sin login) | `/e/:id` | RF-18, RF-19 |
| Inicio, Historial de accesos y Ajustes | `/inicio`, `/historial`, `/ajustes` | RF-20 |
| Catálogo de componentes (solo dev) | `/_componentes` | QA interno |

## Resultados de Accesibilidad (axe-core), Rendimiento y Bundles

- **axe-core (Vitest)**: 0 violaciones críticas en `BienvenidaPage`, `PrivacidadPage` y `PublicFichaPage` (`/e/:id`).
- **Auditoría de contraste**: el color `#98A2B3` sobre `#FFFFFF` tiene un ratio de `2.58:1` (< `4.5:1`); se reportó la lista de usos de texto para confirmar su reemplazo por `#667085` (`5.0:1`).
- **Bundle resultante (`/e/:id`)**:
  - `index.js`: `176.66 kB` (`57.65 kB` gzip)
  - `index.css`: `21.12 kB` (`4.90 kB` gzip)
  - `jsx-runtime.js`: `26.25 kB` (`9.57 kB` gzip)
  - `qrExport.js` (`jsPDF` + `html2canvas`): `345.36 kB` (`113.56 kB` gzip) — **carga diferida**, nunca descargado en `/e/:id`.
- **Lighthouse móvil**: pendiente de ejecución en entorno con Chrome DevTools / Lighthouse CLI habilitado (objetivos: Performance ≥ 90, Accessibility ≥ 95).

## Seguridad en el Frontend y Cabeceras Recomendadas

- Sin códigos de acceso ni credenciales en `localStorage` (se omiten al guardar el borrador).
- El QR codifica únicamente la URL corta (`https://vida.qr/<id>`), sin datos médicos.
- Sanitización de entradas de texto (`sanitizeText`) y bloqueo temporal de 60 s tras 5 intentos fallidos de código en `/e/:id`.
- **Cabeceras HTTP recomendadas para producción**:
  - `Content-Security-Policy: default-src 'self'; font-src 'self' https://fonts.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:;`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: microphone=(self), geolocation=(self)`

## Endpoints esperados por `src/services/`

| Servicio / Función | Método y Ruta | Cuerpo (Request) | Respuesta (Response) |
| --- | --- | --- | --- |
| `authService.register` | `POST /api/v1/auth/register` | `{ nombre, correo, password }` | `{ id, nombre, correo, verificado: false }` |
| `authService.verifyEmailCode` | `POST /api/v1/auth/verify-email` | `{ correo, code }` | `{ verified: boolean }` |
| `authService.login` | `POST /api/v1/auth/login` | `{ correo, password }` | `{ id, nombre, correo, verificado }` |
| `authService.sendRecoveryEmail` | `POST /api/v1/auth/recover` | `{ correo }` | `{ sent: boolean }` |
| `authService.resetPassword` | `POST /api/v1/auth/reset-password` | `{ correo, newPassword }` | `{ updated: boolean }` |
| `fichaService.getFicha` | `GET /api/v1/ficha` | — | `Ficha` |
| `fichaService.saveFicha` | `PUT /api/v1/ficha` | `Ficha` | `Ficha` |
| `fichaService.getPrivacidad` | `GET /api/v1/privacidad` | — | `ConfigPrivacidad` |
| `fichaService.updatePrivacidad` | `PUT /api/v1/privacidad` | `ConfigPrivacidad` | `ConfigPrivacidad` |
| `fichaService.getPublicFicha` | `GET /api/v1/public/ficha/:id` | — | `{ status, ficha?, privacidad? }` |
| `fichaService.verifySeguroCode` | `POST /api/v1/public/ficha/:id/verify-code` | `{ code }` | `{ status, aseguradora?, poliza? }` |
| `qrService.generateQr` | `POST /api/v1/qr/generate` | `{ fichaId }` | `QrCodigo` |
| `qrService.regenerateQr` | `POST /api/v1/qr/regenerate` | — | `QrCodigo` |
| `qrService.deactivateQr` | `POST /api/v1/qr/:id/deactivate` | — | `{ activo: false }` |
| `accesosService.getHistorialAccesos` | `GET /api/v1/historial` | — | `RegistroAcceso[]` |
| `accesosService.registrar` | `POST /api/v1/public/ficha/:id/scan` | `{ ubicacionAproximada? }` | `RegistroAcceso` |
| `iaService.estructurar` | `POST /api/v1/ai/estructurar` | `{ texto, paso }` | `StructuredExtraction` |
| `iaService.generarResumenPriorizado` | `POST /api/v1/ai/resumen` | `{ ficha }` | `ResumenPriorizadoItem[]` |
| `ajustesService.updateAjustes` | `PUT /api/v1/ajustes` | `Partial<AjustesUsuario>` | `AjustesUsuario` |
