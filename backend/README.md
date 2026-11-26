# VidaQR Backend

API REST `/api/v1` en Express + TypeScript estricto + Zod + PostgreSQL/Supabase.

## Scripts
- `npm run dev`: servidor en desarrollo con recarga automática (`PORT=4000`).
- `npm run build`: compilación TypeScript estricta a `dist/`.
- `npm start`: servidor en producción (`node dist/server.js`).
- `npm run db:migrate`: ejecuta migraciones SQL en `supabase/migrations/`.
- `npm run db:seed`: inserta usuario demo (`maria@demo.com`) con ficha ficticia y 2 QR.
- `npm test`: suite Vitest + Supertest.
- `npx tsx scripts/eval-ia.ts`: evalúa exactitud de extracción con 30 dictados.
- `npx tsx scripts/set-telegram-webhook.ts`: registra el webhook del bot en Telegram.

## Seguridad
- Cifrado `AES-256-GCM` por campo con IV único (`src/utils/crypto.ts`).
- Contraseñas con `argon2id`, JWT de 15 min + refresh rotativo en cookie `httpOnly`.
- RLS activado en todas las tablas sin políticas para `anon`/`authenticated`.
- `helmet` (CSP, HSTS, `Referrer-Policy: no-referrer`), `Permissions-Policy`, body máx. `100kb` y rate limiting RF-20.
