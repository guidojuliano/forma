# forma — Seguimiento & Progreso

App PWA mobile-first para seguimiento de progreso físico en el gimnasio y descenso de peso mediante **peso, medidas corporales, fotos privadas y análisis con IA**.

## Características principales

- **Experiencia app nativa mobile-first**: animaciones fluidas con `motion`, navegación inferior con botón central de registro rápido, bottom sheets y gráficos táctiles deslizables.
- **Control integral**: registro de peso, porcentaje de grasa, energía, notas, 6 medidas corporales (cintura, pecho, cadera, brazo, muslo, cuello) y fotos de frente, perfil y espalda con compresión automática.
- **Comparador Antes vs. Después**: deslizador táctil por ángulo con variación de peso y medidas.
- **Análisis inteligente y Coach personal**:
  - Detección de tendencias y posibles estancamientos combinando peso + medidas.
  - Observaciones visuales sobre fotos de progreso.
  - Chat con contexto real del historial de la cuenta e informes guardados.
- **Privacidad y cuentas**: autenticación por correo y contraseña (`scrypt` + JWT en cookies `HttpOnly`), registro controlado por código de invitación y fotos servidas exclusivamente a su dueño.

## Stack técnico

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Workbox PWA.
- **Backend**: Node.js 22, Express 5, TypeScript, Multer, `@google/genai` (con fallback automático entre modelos).
- **Base de datos**: PostgreSQL 16 (migraciones automáticas al arrancar).
- **Infraestructura**: Docker Compose + Nginx / Certbot HTTPS.

## Desarrollo local

```bash
pnpm install
cp .env.production.example .env
# Completá DATABASE_URL, JWT_SECRET, INVITE_CODE y AI_API_KEY
pnpm dev:server
pnpm dev
```

## Despliegue en VPS con Docker

1. Copiá `.env.production.example` como `.env` en tu servidor (`/opt/forma/.env`) y completá tus variables.
2. Levantá los contenedores:
   ```bash
   docker compose up -d --build
   ```
3. Configurá tu reverse proxy (Nginx + Certbot usando `deploy/nginx-forma.conf`, o `Caddyfile`) apuntando a `127.0.0.1:3100`.
4. Opcionalmente desde Windows podés usar el script automatizado:
   ```powershell
   .\deploy\deploy.ps1 -ServerIp TU_IP_VPS -Port 22
   ```
