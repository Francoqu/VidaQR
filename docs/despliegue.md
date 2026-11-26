# Guía de Despliegue a Producción — VidaQR

## 1. Arquitectura recomendada
- **Base de datos:** Supabase (PostgreSQL gestionado con RLS activado).
- **Backend:** Render, Railway o Fly.io usando `backend/Dockerfile`.
- **Frontend:** Vercel o Netlify (build estático `npm run build` en `frontend`, directorio `dist`, fallback SPA a `index.html`).

## 2. Variables de entorno de producción

### Backend
- `NODE_ENV=production`
- `PORT=4000`
- `DATABASE_URL=<connection-string-supabase-ssl>`
- `JWT_SECRET=<aleatorio-64-chars>`
- `REFRESH_SECRET=<aleatorio-64-chars>`
- `FIELD_ENCRYPTION_KEY=<64-hex-chars-32-bytes>`
- `IP_HASH_SALT=<aleatorio-32-chars>`
- `FRONTEND_URL=https://app.vida.qr`
- `PUBLIC_BASE_URL=https://vida.qr`
- `RESEND_API_KEY=<api-key-resend>`
- `EMAIL_FROM=VidaQR <no-responder@vida.qr>`
- `GEMINI_API_KEY=<api-key-gemini>`
- `GEMINI_MODEL=gemini-2.5-flash`
- `TELEGRAM_BOT_TOKEN=<token-botfather>`
- `TELEGRAM_WEBHOOK_SECRET=<secreto-aleatorio>`

### Frontend
- `VITE_API_URL=https://api.vida.qr/api/v1`
- `VITE_USE_MOCKS=false`

## 3. HTTPS, Dominios y Health Check
- Configurar TLS/HTTPS obligatorio en proxy/CDN.
- `PUBLIC_BASE_URL` debe apuntar al dominio corto oficial (`https://vida.qr`) para que los códigos QR impresos sean permanentes.
- Health check del orquestador: `GET /health` → `200 OK {"status":"ok","service":"vidaqr-backend"}`.

## 4. Copias de seguridad (Backups)
- Habilitar **Point-in-Time Recovery (PITR)** o backups diarios automáticos en Supabase.
- Respaldar `FIELD_ENCRYPTION_KEY` en un gestor de secretos (Vault / KMS); sin esta clave no es posible descifrar las fichas almacenadas.
