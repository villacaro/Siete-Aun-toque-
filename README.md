# Sistema Integral de Kioscos de Autoservicio Multiservicio — AsteriscoSiete *7

Monorepo Full-Stack FinTech para estaciones de servicio en Venezuela con sincronización en tiempo real vía QR dinámico y WebSockets (`Socket.io`), soporte multimoneda (**USD Ref. BCV / VES**), idempotencia estricta sobre redes 4G LTE, degradación selectiva (Circuit Breaker) y puente de hardware local PCI/ESC-POS.

## Aplicaciones del Monorepo

- **`packages/shared-types`**: Contratos compartidos TypeScript (DTOs, eventos Socket.io, enums de pagos, módulos y telemetría).
- **`apps/backend-api`**: Core API Orquestador (Express + TypeScript + Socket.io + Prisma PostgreSQL + Redis TTL 120s + Patrón Adaptador multipago/servicios/entretenimiento/combustible + HMAC Webhooks + Idempotency-Key).
- **`apps/kiosk-ui`**: Interfaz táctil vertical `1080x1920 px` de alto contraste (Next.js + Tailwind CSS), 4 módulos en Hub Multiservicio, flujo <= 3 pasos, botón persistente de vinculación QR y auto-reset por inactividad a los 15 segundos.
- **`apps/hardware-bridge`**: Servicio local (`127.0.0.1:9100`) para impresora térmica 80 mm (ESC/POS + QR nativo), lector QR 2D omnidireccional y PIN Pad bancario homologado (PCI-compliant).
- **`apps/admin-panel`**: Backoffice centralizado web para monitoreo en vivo (heartbeat, papel, PIN Pad), tasa BCV, activación remota de módulos por estación, Circuit Breaker y conciliación financiera.

## Inicio Rápido

1. Copiar `.env.example` a `.env` y levantar infraestructura base:
   ```bash
   docker compose up -d
   ```
2. Instalar dependencias y generar cliente Prisma:
   ```bash
   npm install
   npm run prisma:generate
   npm run prisma:migrate
   ```
3. Ejecutar servicios en paralelo (en terminales separadas):
   ```bash
   npm run dev:backend   # http://localhost:4000
   npm run dev:bridge    # http://127.0.0.1:9100
   npm run dev:kiosk     # http://localhost:3000 (Modo Kiosco Vertical)
   npm run dev:admin     # http://localhost:3001 (Panel Administrativo)
   ```

## Demo Interactiva, Red Nacional (24 Estados), Videos y Propuesta Comercial

- **Lanzador local 1 clic:** `INICIAR_ASTERISCO_SIETE.bat` (levanta `demo/server.ps1` en `http://localhost:3077/`).
- **Kiosco POS Responsive + Backoffice Nacional (`demo/kiosco-demo.html`):** Combustible PDVSA (`Gasolina 91` / `Súper Premium 97` / `Gasoil`), `EL ARREJUNTAO`, Recargas/TV, vinculación QR y Centro de Control de Semáforos en vivo.
- **App Móvil `*siete` (`demo/app-movil/index.html`):** Mapa interactivo de los **24 Estados de Venezuela** (`Estado → Ciudad/Pueblo → Parroquia`), carga en vivo de **+1.200 estaciones**, tráfico de Google Maps y Semáforo de colas sincronizado con el Kiosco.
- **Videos Oficiales (`docs/Video_Explicativo_AsteriscoSiete.html`):** Video Explicativo `16:9` y Video `9:16` WhatsApp/Reels narrados con voz oficial.
- **Suite Ejecutiva e Inversionistas (`docs/`):** Presentación Interactiva, Propuesta de Negocio, Proyecto de Factibilidad (ROI), Autofinanciamiento por Exclusividades, Hoja de Ruta y Folletos Comerciales PDF.
