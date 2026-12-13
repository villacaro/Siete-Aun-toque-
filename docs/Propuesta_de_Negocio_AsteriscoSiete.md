# Propuesta de Negocio Integral — Red de Kioscos Multiservicio & App Móvil `*siete`
**Operadora Tecnológica para Estaciones de Servicio PDV/PDVSA · Venezuela**  
**Producto Ancla de Entretenimiento:** `EL ARREJUNTAO` (Lotería de Cojedes · `RUNLOT: CNL-JL-2026-0000066` / `CNL-0PJ-2026-000025`)  
**Versión Ejecutiva para Inversionistas — Incluye Evaluación Integral de Software, App y Plataforma Tecnológica**

---

## 1. Resumen Ejecutivo

**`*siete` (AsteriscoSiete)** es una plataforma FinTech y de autoservicio físico-digital diseñada para las **Estaciones de Servicio (E/S) en Venezuela**. Combina **Kioscos Táctiles Punto de Venta (POS)** en estaciones de alto tráfico con una **App Móvil (`*siete`)** casada en tiempo real mediante códigos **QR dinámicos**.

En una sola parada de carga de combustible (6 a 12 minutos por vehículo), el conductor resuelve sin colas:
1. **Pago de Combustible PDV/PDVSA en Bolívares (`Bs.`) o divisas:** Pago Móvil C2P, Transferencia Bancaria, Tarjeta/NFC (PIN Pad PCI), Biopago BDV, Zelle, Binance/USDT, Cashea y Billetera `*siete`.
2. **Entretenimiento de Alto Margen (`EL ARREJUNTAO`):** 77 Animalitos (`40 x 1`), Triple A/B (`600 x 1`), Triple + Signo (`6.000 x 1`), El Arrimao (`6.000 x 1`) y El Pegadito (`60.000 x 1`), con 5 sorteos diarios (`10:00 AM` a `11:00 PM`) y resultados oficiales en vivo.
3. **Recargas y Servicios Digitales:** Movistar, Digitel, Movilnet, SimpleTV, Inter, Fibex, Corpoelec, Hidrocapital y CANTV.
4. **Vinculación QR y Retención 24/7:** El usuario escanea el QR del kiosco una sola vez; su App Móvil queda vinculada para seguir recargando y jugando desde su casa u oficina, multiplicando el **Valor de Vida del Cliente (LTV)** con un costo de adquisición (CAC) cercano a cero.

> **Tesis de Inversión (Todo Incluido — Hardware + Software + App + Ingeniería):** Con el ecosistema tecnológico ya desarrollado (valor de reemplazo **\$85,000 USD** aportado por los fundadores), una inversión de **\$135,000 USD (Fase 1 — 20 Estaciones)** cubre hardware, paso a producción del software/App, permisos, marketing y capital de trabajo, proyectando un **EBITDA de \$195,000/año**, **Payback de ~8,3 meses** y **ROI anual del 144%**.

---

## 2. Evaluación Integral del Sistema, la App y el Software

A diferencia de proyectos en etapa conceptual, `*siete` ya cuenta con una **plataforma tecnológica integral diseñada y operativa en entorno de demostración en vivo**. Esta sección evalúa tanto el **valor del activo de software ya construido** como la **inversión de paso a producción** y el **costo recurrente de ingeniería y mantenimiento**.

### 2.1 Auditoría y Valoración del Activo Tecnológico Existente (Propiedad Intelectual)

| Módulo del Ecosistema | Alcance Técnico Evaluado | Estado Actual | Valor de Reemplazo (USD) |
| :--- | :--- | :---: | ---: |
| **1. App Móvil `*siete` (PWA / Móvil)** | Diseño editorial aprobado, 4 menús aislados, flujo Farmatodo (copiar datos + subir captura), 8 métodos de pago, Google OAuth + KYC, sincronización QR en vivo | **Aprobado / Operativo** | \$22,000 |
| **2. Interfaz Kiosco POS Táctil** | Pantalla táctil de autoservicio gemela del móvil, comanda multi-ítem en `Bs.`, teclado numérico editable, auto-limpieza en 15s, emisión de ticket 80mm con QR | **Operativo en Vivo** | \$16,000 |
| **3. Backend Orquestador FinTech** | Monorepo TypeScript (Express + Prisma/PostgreSQL 15+ tablas + Redis), `Idempotency-Key`, webhooks HMAC, Circuit Breaker, adaptadores de pago y tasa BCV WebSocket | **Arquitectura Lista** | \$24,000 |
| **4. Hardware Bridge Local (`:9100`)** | Controlador local desacoplado para impresora térmica ESC/POS 80mm, escáner QR 2D, PIN Pad EMV/NFC PCI y telemetría Heartbeat al NOC | **Construido (Drivers)** | \$11,000 |
| **5. Backoffice + Integración `EL ARREJUNTAO`** | Consola de control remoto de módulos/operadoras, conciliación de tickets, 77 animalitos + 12 signos optimizados y resultados oficiales en vivo (`elarrejuntao.com`) | **Operativo en Vivo** | \$12,000 |
| **VALOR TOTAL DEL SOFTWARE & IP APORTADO** | **Propiedad Intelectual aportada por fundadores (Base Valoración Pre-Money)** | **~75% MVP Listo** | **\$85,000 USD** |

### 2.2 Inversión de Software para Paso a Producción (CAPEX Tecnológico)

| Rubro de Ingeniería y Salida a Producción | Piloto (5 E/S) | Fase 1 (20 E/S) | Escala (50 E/S) |
| :--- | ---: | ---: | ---: |
| **Integración Productiva Bancaria (API Pago Móvil C2P, Biopago BDV, PIN Pad PCI)** | \$5,500 | \$7,500 | \$9,000 |
| **Integración Productiva Operadoras (Recargas/TV) + Facturación Digital SENIAT** | \$2,000 | \$4,000 | \$5,500 |
| **Empaquetado & Publicación App Stores (Google Play + Apple App Store + Google OAuth/Push)** | \$2,500 | \$3,500 | \$4,500 |
| **Despliegue Cloud Alta Disponibilidad (PostgreSQL HA, Redis, WAF, SSL, CI/CD, Backups)** | \$2,000 | \$2,500 | \$4,500 |
| **Auditoría de Seguridad FinTech, Pentesting, Pruebas de Carga y QA Integral** | \$2,000 | \$2,500 | \$4,500 |
| **TOTAL CAPEX DE SOFTWARE & APP A PRODUCCIÓN (USD)** | **\$14,000** | **\$20,000** | **\$28,000** |

### 2.3 OPEX Mensual de Tecnología, App y Mantenimiento de Software

| Rubro Tecnológico Recurrente (Mensual) | Piloto (5 E/S) | Fase 1 (20 E/S) | Escala (50 E/S) |
| :--- | ---: | ---: | ---: |
| **Equipo de Ingeniería & Mantenimiento Evolutivo** (1 Dev Piloto → 2 Devs/DevOps Fase 1 → 3–4 Escala) | \$1,600 | \$3,200 | \$5,800 |
| **Infraestructura Cloud HA** (Servidores, PostgreSQL gestionado, Redis, CDN, Backups) | \$280 | \$550 | \$1,100 |
| **Servicios SaaS, Monitoreo y Mensajería** (SMS OTP, Push, Sentry/Logs, Dominios, Apple/Google Fees) | \$140 | \$300 | \$550 |
| **SUBTOTAL OPEX TECNOLOGÍA & SOFTWARE / MES** | **\$2,020 / mes** | **\$4,050 / mes** | **\$7,450 / mes** |

---

## 3. Modelo de Negocio y Motores de Ingreso

| Motor de Ingreso | Mecánica Comercial | Margen / Comisión Estimada | Ingreso Neto / Kiosco / Mes |
| :--- | :--- | :--- | ---: |
| **1. Combustible PDV (Pasarela / Autoservicio)** | Fee tecnológico sobre \$28,000 GMV/mes por estación (o SaaS mensual) | **0,80%** por transacción | **\$224** |
| **2. Entretenimiento (`EL ARREJUNTAO`)** | Venta en kiosco + recurrencia 24/7 en App vinculada por QR (\$3,800/mes) | **26,0% margen neto** tras premios y canon Lotería de Cojedes | **\$988** |
| **3. Recargas / TV / Servicios** | Movistar, Digitel, Movilnet, SimpleTV, Inter, Corpoelec (\$4,200/mes) | **4,2%** comisión neta | **\$176** |
| **4. Publicidad Digital DOOH** | 2 pautas locales en pantalla de reposo del kiosco 24"–27" | **85%** margen | **\$190** |
| **INGRESO NETO TOTAL POR KIOSCO** | **\$36,000 GMV mensual por estación** | | **\$1,578 / mes** |
| **(-) OPEX Directo del Kiosco** | 4G Dual-SIM (\$28) + papel 80mm (\$18) + mant./seguro (\$35) + canon E/S (\$100) | | **-\$181 / mes** |
| **(-) Revenue Share Variable E/S** | ~6% sobre utilidad no-combustible para el concesionario | | **-\$72 / mes** |
| **MARGEN DE CONTRIBUCIÓN POR KIOSCO** | **84% sobre ingreso neto** | | **\$1,325 / mes** |

### Acuerdo Comercial con el Concesionario de la Estación de Servicio
- **Modelo Comodato Cero CAPEX:** `*siete` instala, mantiene y asegura el kiosco sin costo de equipo en apenas 0,6 m².
- **Beneficio para la Estación:** Liquidación directa del combustible a su cuenta, eliminación de colas en pista e ingreso pasivo estimado de **\$172/mes por estación** (\$100 fijo + 6% rev-share).

---

## 4. Estructura Consolidada de Gastos (Hardware + Software + Operación)

### 4.1 CAPEX Unitario por Kiosco Industrial Llave en Mano (USD)

| Componente | Especificación Técnica | Costo (USD) |
| :--- | :--- | ---: |
| **Gabinete / Tótem Industrial `*siete`** | Acero electrostático, cerradura de seguridad, ventilación forzada, anclaje | \$680 |
| **Pantalla Táctil Capacitiva 24"–27"** | Alto brillo (≥500 nits) semi-exterior, vidrio templado 10 puntos | \$540 |
| **Mini-PC Industrial (Fanless)** | Intel N100/i3, 8 GB RAM, 256 GB SSD, watchdog de reinicio automático | \$290 |
| **PIN Pad PCI-PTS (EMV / NFC)** | Terminal chip/contactless vía adquirencia bancaria | \$280 |
| **Impresora Térmica 80mm Kiosco** | Corte automático, sensor de papel, rollo jumbo, ESC/POS | \$240 |
| **UPS Online 1000VA + Protector** | Autonomía 30–40 min ante cortes eléctricos en la estación | \$195 |
| **Router Industrial 4G LTE Dual-SIM** | Failover automático Movistar + Digitel con antena externa | \$145 |
| **Escáner QR 2D Empotrado** | Lectura rápida de pantallas móviles bajo luz solar | \$110 |
| **Instalación, Obra Eléctrica y Vinil** | Puesta a tierra, brekera independiente, anclaje y branding | \$320 |
| **Logística, Nacionalización y 10%** | Flete, importación y contingencia menor | \$280 |
| **TOTAL CAPEX POR KIOSCO INSTALADO** | | **\$3,080 USD** |

### 4.2 Presupuesto Total de Inversión por Escala (Incluyendo Software & App)

| Rubro de Inversión (CAPEX + Cap. Trabajo) | Piloto (5 E/S) | Fase 1 (20 E/S) | Escala (50 E/S) |
| :--- | ---: | ---: | ---: |
| **Hardware e Instalación de Kioscos** (\$3,080 c/u; -8% vol. en 50u) | \$15,400 | \$61,600 | \$141,680 |
| **Stock de Repuestos Críticos (10%)** | \$1,600 | \$5,500 | \$12,000 |
| **Software, App Stores, Cloud HA e Integraciones Productivas** | **\$14,000** | **\$20,000** | **\$28,000** |
| **Permisología, Legal, Contratos E/S y SENCAMER** | \$4,500 | \$6,500 | \$9,500 |
| **Marketing de Lanzamiento en Pista (Promotores, POP, Bonos QR)** | \$3,500 | \$9,000 | \$18,000 |
| **Capital de Trabajo (3 meses OPEX Central + Liquidez Operativa)** | \$16,000 | \$32,400 | \$55,820 |
| **INVERSIÓN TOTAL REQUERIDA (USD)** | **\$55,000** | **\$135,000** | **\$265,000** |

### 4.3 OPEX Central Mensual Consolidado (Incluyendo Equipo de Software & Cloud)

| Concepto Mensual | Piloto (5 E/S) | Fase 1 (20 E/S) | Escala (50 E/S) |
| :--- | ---: | ---: | ---: |
| **Equipo de Ingeniería Software / App / DevOps** | **\$1,600** | **\$3,200** | **\$5,800** |
| **Cloud HA, PostgreSQL, Redis, SMS OTP, SaaS y Stores** | **\$420** | **\$850** | **\$1,650** |
| **Soporte Técnico de Campo + NOC** | \$1,000 | \$2,000 | \$4,000 |
| **Gestión Comercial, Conciliación y Tesorería** | \$1,100 | \$2,200 | \$4,400 |
| **Contabilidad, Fiscal, Cumplimiento LC/FT y Legal** | \$550 | \$900 | \$1,400 |
| **Marketing Digital & Activaciones en Pista** | \$450 | \$1,100 | \$2,200 |
| **TOTAL OPEX CENTRAL MENSUAL** | **\$5,120 / mes** | **\$10,250 / mes** | **\$19,450 / mes** |

---

## 5. Proyección Financiera, EBITDA y Sensibilidad (Con Software Incluido)

| Indicador Clave (Escenario Base) | Piloto (5 E/S) | Fase 1 (20 E/S) | Escala (50 E/S) |
| :--- | ---: | ---: | ---: |
| **Inversión Total Requerida (Hardware + Software + Cap. Trabajo)** | **\$55,000** | **\$135,000** | **\$265,000** |
| **Contribución Mensual de Kioscos (\$1,325 / kiosco)** | \$6,625 | \$26,500 | \$66,250 |
| **(-) OPEX Central Mensual (incluye equipo Software & Cloud)** | -\$5,120 | -\$10,250 | -\$19,450 |
| **EBITDA MENSUAL ESTABILIZADO** | **\$1,505 / mes** | **\$16,250 / mes** | **\$46,800 / mes** |
| **EBITDA ANUALIZADO (12 MESES)** | **\$18,060 / año** | **\$195,000 / año** | **\$561,600 / año** |
| **Margen EBITDA sobre Ingreso Neto** | 19,1% | **51,5%** | **59,3%** |
| **Payback sobre Inversión Total** | Piloto autosustentable | **~8,3 meses** | **~5,7 meses** |
| **ROI Anual (EBITDA / Inversión Total)** | 33% *(valida KPIs)* | **144%** | **212%** |

### Sensibilidad — Fase 1 (20 Estaciones · Inversión Total \$135,000)

| Escenario | Contribución / Kiosco | EBITDA Mensual | EBITDA Anual | Payback |
| :--- | ---: | ---: | ---: | ---: |
| **Conservador (-30% volumen)** | \$928 / mes | \$8,310 / mes | \$99,720 | **16,2 meses** |
| **Base (Proyección Central)** | \$1,325 / mes | **\$16,250 / mes** | **\$195,000** | **8,3 meses** |
| **Optimista (+30% volumen + App LTV)** | \$1,722 / mes | \$24,190 / mes | \$290,280 | **5,6 meses** |

> **Punto de Equilibrio Operativo (Breakeven):** Con apenas **8 estaciones operativas**, la red cubre el 100% del OPEX central incluyendo el equipo completo de ingeniería de software, la nube y el soporte de campo.

---

## 6. Permisología y Marco Regulatorio en Venezuela

| # | Ente / Organismo | Requisito / Permiso | Estado / Plazo |
| :-: | :--- | :--- | :---: |
| **1** | **CONALOT / Lotería de Cojedes** | Licencias **`RUNLOT: CNL-JL-2026-0000066`** y **`CNL-0PJ-2026-000025`** para **`EL ARREJUNTAO`** + adenda de canal Kiosco/App y entero de impuesto a juegos. | **Vigente 2026** (2–3 sem adenda) |
| **2** | **PDVSA / Concesionarios E/S** | Comodato directo con cada estación. Ubicación en **área no clasificada** (≥6 m de surtidores, norma PDVSA SI-S-04, brekera independiente y puesta a tierra). | 2–4 semanas |
| **3** | **SAREN & SENIAT** | Compañía Anónima con objeto FinTech/tecnológico/comercial, RIF vigente e integración de **Facturación Digital autorizada** (Providencia SNAT/2024/000102). | 2–4 semanas |
| **4** | **SUDEBAN / Banca / PCI-DSS** | Afiliación recaudador Pago Móvil C2P, Biopago BDV y comodato PIN Pad PCI-PTS (BDV, Banesco, Mercantil, Bancamiga) + políticas KYC / LC-FT por cédula. | 3–6 semanas |
| **5** | **SENCAMER & CONATEL** | Certificado de conformidad **SENCAMER** vigente y routers 4G LTE ya homologados comercialmente ante **CONATEL**. | 1–3 semanas |
| **6** | **Alcaldía & Bomberos** | Conformidad de uso municipal en E/S, visto bueno de Bomberos (riesgo eléctrico) y permiso de publicidad digital DOOH. | 2–4 semanas |

---

## 7. Hoja de Ruta (12 Meses) y Oferta para Inversionistas

- **Meses 1–2 (Piloto 5 E/S — \$55,000):** Paso a producción del software/APIs bancarias, firma de 5 estaciones en Gran Caracas/Valencia, instalación de 5 kioscos y operación real en pista.
- **Meses 3–5 (Validación de KPIs):** Meta ≥100 tx/día por kiosco, conversión ≥25% a App QR y conciliación automática diaria para activar Tramo 2.
- **Meses 6–12 (Fase 1: 20 E/S → Escala: 50 E/S):** Expansión regional (Caracas, Carabobo, Aragua, Anzoátegui), red DOOH y >150.000 usuarios activos en App `*siete`.

### Estructura Accionaria y Capitalización (Cap Table) — Precio del Software como Inversión
Para garantizar equidad entre socios fundadores y nuevos accionistas de capital, el **Sistema, la App y el Software tienen precio explícito (`$85,000 USD`)** y se capitalizan junto con las licencias RUNLOT 2026 y la marca como **Aporte en Especie (Valoración Pre-Money: `$280,000 USD`)**:

| Accionista / Aporte | Concepto Capitalizado | Piloto (5 E/S) | % Piloto | Fase 1 (20 E/S) | % Fase 1 |
| :--- | :--- | ---: | :---: | ---: | :---: |
| **Fundadores — Precio del Sistema, App y Software** | App Móvil `*siete`, Kiosco POS, Backend, Hardware Bridge, Backoffice + EL ARREJUNTAO | **\$85,000** | 25,4% | **\$85,000** | 20,5% |
| **Fundadores — Licencias, Contratos y Marca** | RUNLOT 2026 (`CNL-JL-2026-0000066` / `CNL-0PJ-2026-000025`), Lotería de Cojedes, SENCAMER y marca | **\$195,000** | 58,2% | **\$195,000** | 47,0% |
| **Subtotal Aporte Fundadores (Pre-Money)** | **Activos Tecnológicos + Regulatorios** | **\$280,000** | **83,6%** | **\$280,000** | **67,5%** |
| **Accionistas Inversionistas (Efectivo)** | Hardware + Software a Producción + Permisos + Marketing + Capital de Trabajo | **\$55,000** | **16,4%** | **\$135,000** | **32,5%** |
| **CAPITALIZACIÓN TOTAL (POST-MONEY)** | | **\$335,000** | **100%** | **\$415,000** | **100%** |

- **Opción A — Equity Directo (Tabla Superior):** El inversionista adquiere **16,4%** en Tramo Piloto (\$55K) o **32,5%** en Fase 1 (\$135K), con asiento en junta y estados financieros auditables mensuales.
- **Opción B — Revenue Share Preferente por Lote:** El inversionista financia hardware + puesta en marcha y recibe el **70% de la utilidad neta del lote hasta recuperar 100% de su capital**, pasando luego a reparto **50/50** (o conversión a equity con 20% de descuento).
- **Opción C — Compra o Licenciamiento Separado del Software:** Si la sociedad se constituye 100% en efectivo, la compañía paga a los titulares tecnológicos el **Precio del Software y App (\$85,000 USD)** (o licencia SaaS corporativa de **\$2,500/mes + \$35/kiosco**).
