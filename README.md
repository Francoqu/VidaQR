# VidaQR

Ficha médica de emergencia en código QR para vehículos, cascos, billeteras y celulares (Ecuador).

## Flujo y rutas actuales

El modelo es una persona, una ficha y un QR. El QR se confirma desde una hoja de revisión dentro de `/asistente`; `/revision` es una ruta de compatibilidad que redirige a `/mi-qr`. La privacidad se configura después, desde la ficha o Ajustes. Casco, Cartera, Auto, Moto y Fondo son formatos de descarga del mismo QR. Para integración, las rutas desplegadas se documentan en [`docs/contrato-api.md`](docs/contrato-api.md); usa las rutas en español implementadas, por ejemplo `/api/v1/auth/ingresar` y `/api/v1/ia/resumen`.

Mapa de rutas completo: [`docs/mapa-rutas.md`](docs/mapa-rutas.md). Contrato de API: [`docs/contrato-api.md`](docs/contrato-api.md).

---
### Landing Page
![Landing Page de VidaQR](assets/landing.png)

### Inicio de sesión
![Inicio de sesión de VidaQR](assets/login.png)



### Cosas que faltan 
    Todo lo de el agente para la informacin de qr 
    Login con google(Al final eso )
    Encuestas todo eso, aun no esta 
    Lo de la cedula es opcional voy a usar un api pero eso configuro luego 
    Al final ya limpio todo el proyeto y borro la basura 





### Instalación del Backend

```bash
# 1. Entrar a la carpeta del backend
cd backend

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno (si no existe .env)
cp .env.example .env

# 4. Ejecutar migraciones y datos semilla en PostgreSQL
npm run db:migrate
npm run db:seed

```

### Instalación del Frontend

```bash
# 1. Entrar a la carpeta del frontend
cd frontend

# 2. Instalar todas las dependencias del proyecto
npm install

# 3. Instalar Chromium para pruebas E2E con Playwright (solo la primera vez)
npx playwright install chromium
```

---

## Cómo ejecutar 

.\run.ps1


## Cuenta demo y códigos de prueba

| Uso | Valor |
| --- | --- |
| **Correo demo (`/ingresar`)** | `maria@demo.com` |
| **Contraseña demo (`/ingresar`)** | `Demo1234` |
| **Código de verificación de correo (`/verificar-correo`)** | `123456` |
| **Código de acceso en ficha pública (`/e/:id`)** | `4829` o `VQ7K4M9P` |
| **Código caducado / revocado (pruebas en `/e/:id`)** | `EXP123` / `REV123` |





## Tecnologías utilizadas

### Frontend (`frontend/`)
- **Core**: React 18 + TypeScript + Vite
- **Estilos y animaciones**: Tailwind CSS + Framer Motion + Fuente `Inter` (400, 500, 600, 700)
- **Navegación y estado**: React Router v6 + Zustand
- **Iconografía**: `lucide-react`
- **QR y exportación**: `qrcode.react` (nivel `H`) + `jspdf` (adhesivos imprimibles)
- **Pruebas y calidad**: Vitest + Testing Library + `axe-core` (WCAG 2.2 AA) + Playwright + `oxlint`

### Backend (`backend/`)
- **Core**: Node.js + Express + TypeScript (`tsx`)
- **Base de datos**: PostgreSQL (`pg`)
- **Seguridad y validación**: `helmet`, `cors`, `express-rate-limit`, `argon2`, `jsonwebtoken`, `cookie-parser`, 
