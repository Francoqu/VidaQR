# CORS y Cookies — Desarrollo y Producción (VidaQR)

## 1. Desarrollo local (`5173 ↔ 4000`)
- **Frontend:** `http://localhost:5173` (`VITE_API_URL=http://localhost:4000/api/v1`)
- **Backend:** `http://localhost:4000` (`FRONTEND_URL=http://localhost:5173`, `PUBLIC_BASE_URL=http://localhost:4000`)
- **CORS:** `cors({ origin: env.FRONTEND_URL, credentials: true })`. Nunca usar `*` cuando `credentials: true`.
- **Cookies de sesión (`vidaqr_access` 15 min y `vidaqr_refresh` 30 días):**
  - `httpOnly: true` (inaccesible desde JS para mitigar XSS)
  - `sameSite: 'lax'` (funciona entre `localhost:5173` y `localhost:4000` porque comparten sitio `localhost`)
  - `secure: false` en desarrollo (`NODE_ENV !== 'production'`, HTTP local)

## 2. Producción (HTTPS)
- **Dominios recomendados (mismo sitio):**
  - Frontend: `https://app.vida.qr`
  - Backend API: `https://api.vida.qr`
  - `FRONTEND_URL=https://app.vida.qr`
  - `PUBLIC_BASE_URL=https://vida.qr` (o `https://app.vida.qr`)
- **Cookies en producción (`NODE_ENV=production`):**
  - `httpOnly: true`
  - `secure: true` (obligatorio sobre HTTPS)
  - `sameSite: 'lax'` si `app.vida.qr` y `api.vida.qr` comparten dominio raíz `vida.qr`. Si se despliega en dominios distintos (ej. Vercel + Render), configurar `sameSite: 'none'` con `secure: true`.
- **Proxy inverso:** `app.set('trust proxy', 1)` habilitado en Express para detectar HTTPS y `req.ip` reales detrás de Nginx/Cloudflare/Render.
