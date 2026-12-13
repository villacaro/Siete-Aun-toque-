# Hoja de Ruta Maestra — Implementación y Escalamiento `*siete`
**Red de Kioscos POS Multiservicio & App Móvil para Estaciones de Servicio PDV/PDVSA · Venezuela**  
**Horizonte:** Plan Operativo Detallado 90 Días (Piloto 5 E/S) + Plan de Escalamiento a 12 Meses (20 → 50 Estaciones)

---

## 1. Visión General de Fases (12 Meses)

| Fase | Periodo | Objetivo Principal | Meta de Estaciones | Desembolso / Capital | Hito de Cierre (Gate) |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **Fase 0 · Estructuración** | **Mes 1** *(Sem 1–4)* | Cierre de socios/marca exclusiva, blindaje legal, contratos E/S y solicitud bancaria | 0 → 5 firmadas | Tramo 1 (**\$55K**) o Upfront Exclusividad (**\$60K**) | **Gate 1:** 5 E/S firmadas + fondos acreditados |
| **Fase 1 · Construcción y Piloto** | **Meses 2–3** *(Sem 5–12)* | Software a producción, App Stores, fabricación e instalación de 5 kioscos | **5 E/S activas** | Ejecución Tramo 1 | **Gate 2:** 5 kioscos cobrando en vivo + SLA ≥98% |
| **Fase 2 · Validación KPIs** | **Meses 4–5** | Medición real en pista, conversión QR a App, ajuste UX y conciliación automática | 5 E/S estabilizadas | Autosustentable (EBITDA positivo) | **Gate 3:** ≥100 tx/día/u y ≥25% conversión QR |
| **Fase 3 · Expansión Regional** | **Meses 6–9** | Despliegue en Caracas, Carabobo, Aragua y Anzoátegui + red publicitaria DOOH | **20 E/S activas** | Tramo 2 (**+\$80K** → \$135K acum.) | **Gate 4:** EBITDA ≥\$15K/m + >45K usuarios App |
| **Fase 4 · Escala Nacional** | **Meses 10–12** | Consolidación en 8 estados + nuevas verticales (RCV Express, peajes, microcréditos) | **50 E/S activas** | Reinversión flujo + Tramo Escala | EBITDA ~\$46.8K/m (\$561K/año) + >150K usuarios |

---

## 2. Plan Detallado de los Primeros 90 Días (Semana a Semana — Piloto 5 E/S)

### Mes 1 (Semanas 1 a 4) — Cierre Legal, Financiero, Bancario y Estaciones
- **Semana 1 · Constitución, Cap Table y Acuerdos Base:**
  - Formalizar pacto de accionistas reconociendo el **Precio del Software & App (\$85,000)** + **Licencias RUNLOT/Marca (\$195,000)** = Pre-Money \$280,000 (o firma del **Acuerdo de Exclusividad `03 Entretenimiento`** con Marca de Juego).
  - Actualizar objeto social en SAREN/RIF y activar proceso de **Facturación Digital autorizada SENIAT** (Providencia SNAT/2024/000102).
  - Gestionar adenda de canal Kiosco/App con **CONALOT / Lotería de Cojedes** (`RUNLOT CNL-JL-2026-0000066` y `CNL-0PJ-2026-000025`).
- **Semana 2 · Trámite Bancario & Selección de 5 Estaciones Piloto:**
  - Radicar carpetas de afiliación recaudador **Pago Móvil C2P**, **Biopago BDV** y comodato de **PIN Pads PCI-PTS** ante bancos adquirentes (BDV, Banesco, Mercantil o Bancamiga).
  - Inspeccionar 8–10 estaciones de alto tráfico (Gran Caracas / Valencia) y seleccionar las **5 E/S Piloto** (≥1,000 vehículos/día, 24h, área segura ≥6 m de surtidores según norma PDVSA SI-S-04).
- **Semana 3 · Firma de Comodatos & Orden de Compra de Hardware:**
  - Firma de contratos de comodato + revenue share con los 5 concesionarios E/S.
  - Orden de fabricación de **5 gabinetes industriales `*siete`** y compra de componentes (pantallas 24"–27", Mini-PCs, impresoras 80mm, escáneres 2D, routers 4G Dual-SIM homologados CONATEL, UPS 1000VA + 10% repuestos).
  - Inicio de gestión municipal (conformidad de uso / Bomberos) y validación **SENCAMER**.
- **Semana 4 · Arranque de Ingeniería a Producción (Gate 1):**
  - Aprovisionar entorno **Cloud HA** (PostgreSQL gestionado, Redis, SSL, WAF, monitoreo Sentry/NOC y backups diarios).
  - Recibir credenciales sandbox bancarias (C2P/PIN Pad) y credenciales API de agregador de recargas (Movistar, Digitel, SimpleTV, Inter).

### Mes 2 (Semanas 5 a 8) — Ingeniería Productiva, App Stores y Ensamblaje
- **Semana 5 · Integración Productiva de Pagos & Operadoras:**
  - Conectar adaptadores reales en `apps/backend-api`: **Pago Móvil C2P**, webhooks HMAC, **Biopago BDV**, conciliación diaria por estación y APIs de recargas con Circuit Breaker.
  - Conectar emisión de tickets reales de **`EL ARREJUNTAO`** (o API SSO/Cash-In de la Marca Exclusiva de Juego) y sincronización de tasa BCV automática.
- **Semana 6 · Hardware Bridge & Pruebas de Laboratorio:**
  - Ensamblar el **Kiosco #0 (Unidad Maestra)** en laboratorio: instalar `apps/hardware-bridge` (`localhost:9100`), calibrar impresora térmica 80mm (corte y QR), escáner 2D bajo luz fuerte y comunicación EMV/NFC del PIN Pad.
  - Ejecutar pruebas de fallo simulado (corte eléctrico con UPS + desconexión SIM 1 → failover automático a SIM 2).
- **Semana 7 · Empaquetado App Móvil & Seguridad FinTech:**
  - Compilar y enviar la **App Móvil `*siete`** a **Google Play Store** y **Apple App Store** (con Google OAuth 2.0 real, KYC cédula/teléfono y notificaciones Push).
  - Ejecutar **Pentesting / Auditoría de Seguridad** (pruebas de `Idempotency-Key`, doble cobro, inyección y expiración de sesión en 15s).
- **Semana 8 · Obra Eléctrica en las 5 E/S y Ensamblaje Final:**
  - Adecuación eléctrica certificada en las 5 estaciones (brekera dedicada, puesta a tierra, anclaje de piso y verificación de señal 4G Movistar/Digitel).
  - Ensamblaje, branding vinil `*siete` y pruebas de quemado (burn-in 48h continuas) de los 5 kioscos.

### Mes 3 (Semanas 9 a 12) — Despliegue en Campo y Lanzamiento en Vivo
- **Semana 9 · Instalación Física en Estaciones #1 y #2 (Soft Launch):**
  - Instalación, anclaje, validación con el bombero en pista y primeras transacciones reales controladas con clientes.
- **Semana 10 · Capacitación y Ajuste Rápido + Estaciones #3, #4 y #5:**
  - Capacitación de 30 min a encargados de turno y bomberos (validación del QR del ticket 80mm y cambio de rollo de papel).
  - Instalación de los kioscos #3, #4 y #5; activación de monitoreo NOC Heartbeat 24/7.
- **Semana 11 · Activación Comercial en Pista (Captura QR):**
  - Despliegue de promotores `*siete` en horas pico (7–11 AM y 4–7 PM) asistiendo el primer escaneo QR con bono de bienvenida para `EL ARREJUNTAO` / recarga.
  - Colocación de habladores QR en islas de surtidores (`"Paga sin colas — A un toque"`).
- **Semana 12 · Cierre Piloto Operativo & Auditoría Financiera (Gate 2):**
  - Primer cierre contable automatizado por estación (Combustible vs. Lotería vs. Recargas), validación de liquidaciones bancarias y reporte ejecutivo a accionistas.

---

## 3. Plan de Escalamiento (Meses 4 a 12)

### Fase 2 · Validación de KPIs (Meses 4–5 — 5 Estaciones)
- **Meta operativa (Gate 3 para desbloquear Fase 1 de 20 E/S):**
  - Volumen promedio **≥ 100 transacciones/día por kiosco** (~3,000 tx/mes/u).
  - Conversión **≥ 25%** de usuarios del kiosco a **App Móvil `*siete` vinculada por QR**.
  - Contribución neta validada **≥ \$1,000 USD/kiosco/mes** y disponibilidad **SLA ≥ 98,5%**.
- **Acciones:** Optimización de UX basada en telemetría real, preventa de contratos con las siguientes 15 estaciones (Gran Caracas, Valencia, Maracay, Puerto La Cruz/Lechería) y negociación de descuento por volumen en hardware.

### Fase 3 · Expansión Regional — Fase 1 (Meses 6–9 — 20 Estaciones)
- **Mes 6:** Desembolso Tramo 2 (**+\$80,000** hasta completar \$135,000), orden de fabricación de 15 kioscos adicionales e incorporación del 2.º desarrollador/DevOps + 2.º técnico de campo.
- **Meses 7–8:** Instalación escalonada a razón de **4 a 5 estaciones por semana** hasta completar **20 E/S activas** en 4 estados (Distrito Capital/Miranda, Carabobo, Aragua y Anzoátegui).
- **Mes 9 (Gate 4):** Activación formal de la **Red Publicitaria DOOH** (venta de pautas en pantalla reposo a marcas de lubricantes, cauchos, baterías y seguros). Meta: **EBITDA ≥ \$15,000–\$16,250/mes** y **>45,000 usuarios activos en App `*siete`**.

### Fase 4 · Escala Nacional y Nuevas Verticales (Meses 10–12 — 50 Estaciones)
- **Mes 10:** Expansión a Zulia, Lara, Nueva Esparta y Bolívar (+30 kioscos con descuento por volumen -8% → \$2,834/u), financiada parcialmente con el propio flujo de caja generado por las primeras 20 estaciones.
- **Mes 11:** Lanzamiento de nuevas verticales de alto valor en la App y Kiosco sin aumentar CAPEX: **Seguros RCV Express en 1 minuto**, pago de peajes/estacionamientos y **cuotas Cashea** integradas.
- **Mes 12:** Consolidación de **50 E/S operativas**, **EBITDA estabilizado ~\$46,800/mes (\$561,600/año)** y base **>150,000 usuarios registrados** en la Billetera `*siete`.

---

## 4. Checklist Estándar de Activación por Estación (48 Horas por E/S)

| Paso | Actividad | Responsable | Duración |
| :-: | :--- | :--- | :---: |
| **1** | Inspección de sitio (≥6 m de surtidores, sombra/visibilidad, prueba señal Movistar + Digitel) | Ops / Técnico | 2 horas |
| **2** | Firma de contrato de comodato + registro de cuenta bancaria exclusiva de la E/S en Backoffice | Comercial / Finanzas | Día 1 |
| **3** | Instalación de brekera dedicada, puesta a tierra y anclaje mecánico de base | Eléctrico certificado | 4 horas |
| **4** | Montaje del tótem `*siete`, conexión UPS 1000VA, Dual-SIM 4G y PIN Pad PCI | Técnico de Campo | 3 horas |
| **5** | Pruebas end-to-end (pago Bs. 1 prueba, ticket 80mm QR, escaneo App Móvil, Heartbeat NOC) | Técnico + NOC | 1 hora |
| **6** | Capacitación práctica a bomberos/encargados + instalación de señalética QR en islas | Comercial / Promotor | 1 hora |
| **7** | Activación comercial en vivo con promotor `*siete` durante los primeros 3 días pico | Marketing en Pista | 72 horas |

---
*Hoja de Ruta Operativa `*siete` (AsteriscoSiete) — Alineada con la Propuesta de Negocio, Presupuesto \$55K/\$135K/\$265K y Pitch Deck Inversionistas.*
