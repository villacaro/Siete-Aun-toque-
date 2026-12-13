# Proyecto de Factibilidad Técnico-Financiera — Red de Kioscos & App Móvil `*siete`
**Evaluación Integral a 24 Meses (Mercado · Técnica · Legal · Operativa · Financiera)**  
**Análisis de Recuperación de Inversión (Payback Real vs. Estabilizado), VAN y TIR · Venezuela 2026**

---

## 1. Dictamen Ejecutivo de Factibilidad

**VEREDICTO: PROYECTO ALTAMENTE FACTIBLE** en sus 5 dimensiones (Mercado, Técnica, Legal, Operativa y Financiera), incluso bajo tasas de descuento exigentes para Venezuela (**18% y 24% anual en USD**) y contemplando el costo completo de ingeniería, App Móvil, nube, permisos y rampa gradual de despliegue.

### ¿En cuánto tiempo se recupera la inversión? (Respuesta Directa)

| Ruta de Despliegue (Fase 1 · 20 Estaciones) | Pico de Capital Requerido | Payback a Velocidad Crucero | **Payback Real desde Día 1 *(con obra y rampa)*** | Caja Neta Acumulada al Mes 24 | VAN (18% anual) | TIR Anualizada |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Ruta A · Inversión Propia (Base)** | **\$114,439** *(presup. \$135K)* | **8,3 meses** | **14,5 meses** *(8,5 m post-Tramo 2)* | **+\$153,535** | **+\$106,037** | **137,2%** |
| **Ruta A · Escenario Optimista (+30%)** | **\$108,781** | **5,6 meses** | **11,9 meses** *(5,9 m post-Tramo 2)* | **+\$293,836** | **+\$219,565** | **294,5%** |
| **Ruta A · Escenario Conservador (-30%)** | **\$120,872** | **16,2 meses** | **22,4 meses** *(recupera 100% en Año 2)* | **+\$13,235** | -\$7,490 *(10,5% TIR)* | **10,5%** |
| **Ruta B · Con Exclusividad Marca Juego** *(\$60K upfront)* | **\$57,360** *(mitad capital)* | **~6,1 meses** | **12,4 meses** *(6,4 m post-Tramo 2)* | **+\$141,088** | **+\$106,593** | **>300%** |

> **Lectura clave para accionistas:**
> - **Con operación propia (`EL ARREJUNTAO`):** la inversión se recupera por completo en **~14,5 meses calendario desde el Día 1** (incluyendo los 2 primeros meses sin ventas mientras se fabrican e instalan los 5 kioscos piloto y el despliegue del lote de 15 kioscos en el Mes 6). Una vez las 20 estaciones están activas, el ritmo de recuperación equivale a **8,3 meses** y el proyecto produce **\$195,000 USD/año en EBITDA** (con equipo de desarrollo y nube ya pagados).
> - **Con Alianza de Exclusividad de Marca de Juego (Ruta B):** el pico de capital propio cae a **\$57,360 USD** y el capital se recupera en **~12,4 meses desde Día 1** (solo 6,4 meses después de la expansión del Mes 6), generando **+\$141,088 USD** libres al Mes 24 con riesgo mínimo.

---

## 2. Evaluación de las 5 Dimensiones de Factibilidad

### 2.1 Factibilidad de Mercado — **ALTA (Aprobada)**
- **Demanda cautiva verificada:** Más de **1,600 estaciones de servicio** activas en Venezuela; una red de 20 estaciones de tráfico medio-alto concentra **~660,000 visitas vehiculares/mes** con tiempos de espera de 6 a 12 minutos.
- **Necesidad real en pista:** Fricción diaria en pagos móviles manuales y validación de capturas; demanda masiva comprobada en Venezuela de lotería de animalitos/triples (`EL ARREJUNTAO`) y recargas telefónicas/TV.
- **Barrera de entrada:** Quien firma contratos de comodato con las estaciones líderes captura el punto físico más transitado y adquiere usuarios digitales a costo casi cero (CAC < \$1 frente a \$15–\$25 en pauta digital).

### 2.2 Factibilidad Técnica — **ALTA (Riesgo Mínimo)**
- **Software ya desarrollado (valoración \$85,000 USD):** App Móvil PWA `*siete` aprobada, Kiosco POS táctil gemelo del móvil, Backend Orquestador (TypeScript, PostgreSQL, Redis, `Idempotency-Key`, HMAC, Circuit Breaker), Hardware Bridge (`:9100`) y conexión en vivo con `elarrejuntao.com`.
- **Hardware comercial estándar adaptado a Venezuela:** Mini-PC fanless, pantalla ≥500 nits, impresora térmica 80mm, escáner 2D, PIN Pad PCI, **UPS 1000VA** (30–40 min autonomía) y **Router 4G LTE Dual-SIM** (failover Movistar + Digitel).

### 2.3 Factibilidad Legal y Regulatoria — **ALTA (Ruta Clara)**
- **Lotería / Entretenimiento:** Licencias vigentes **CONALOT / RUNLOT 2026** (`CNL-JL-2026-0000066` y `CNL-0PJ-2026-000025`) con Lotería de Cojedes.
- **Estaciones PDV:** Comodato con concesionarios cumpliendo norma **PDVSA SI-S-04** (instalación en zona no clasificada ≥6 m de surtidores, puesta a tierra y brekera independiente).
- **Fiscal / Bancaria / Calidad:** Facturación Digital autorizada SENIAT (Providencia SNAT/2024/000102), adquirencia C2P/Biopago/PIN Pad vía bancos locales, políticas KYC/LC-FT, **SENCAMER** y routers homologados CONATEL.

### 2.4 Factibilidad Operativa — **ALTA (Escalable en 48h/Estación)**
- **Cero efectivo físico en el tótem:** Elimina riesgo de hurto de efectivo, transporte de valores y descuadres de caja.
- **Monitoreo remoto NOC:** Telemetría Heartbeat cada 30s, alerta temprana de papel 80mm, control remoto de tasa BCV y módulos, y stock de repuestos críticos del 10%.
- **Punto de equilibrio bajo:** Apenas **8 estaciones activas** cubren el 100% del OPEX central (incluyendo 2 desarrolladores, nube HA, soporte, administración y marketing).

### 2.5 Factibilidad Financiera — **ALTA (VAN Positivo + TIR >137%)**
- **Inversión CAPEX pura Fase 1 (20 E/S):** **\$102,600 USD** *(Mes 1 Tramo Piloto: \$39,000 [5 kioscos + repuestos + software prod. + permisos + mkt] + Mes 6 Tramo Expansión: \$63,600 [15 kioscos + APIs escala + permisos + mkt])*.
- **Capital de Trabajo absorbido en rampa:** ~\$12K–\$32K (presupuesto total de seguridad **\$135,000 USD**).

---

## 3. Flujo de Caja Proyectado Mes a Mes (Mes 1 al Mes 24 — Ruta A Base · 20 E/S)

*Supuestos realistas: Meses 1–2 obra/certificación (0 kioscos), Mes 3 Soft Launch (2 kioscos al 50%), Mes 4–5 Piloto (5 kioscos al 75%–90%), Mes 6 desembolso Tramo 2 (`-\$63,600`), Meses 7–9 despliegue progresivo (10 → 15 → 20 kioscos), Mes 10–24 operación estabilizada (`\$16,250/mes` EBITDA neto post-OPEX software y operaciones).*

| Mes | E/S Activas | Contribución Kioscos | OPEX Central *(incl. Devs/Nube)* | CAPEX Desembolso | Flujo Neto del Mes | **Flujo Acumulado (USD)** | Hito |
| :-: | :-: | ---: | ---: | ---: | ---: | ---: | :--- |
| **M1** | 0 | \$0 | -\$5,120 | -\$39,000 | -\$44,120 | **-\$44,120** | Arranque Piloto + Software Prod. |
| **M2** | 0 | \$0 | -\$5,120 | \$0 | -\$5,120 | **-\$49,240** | Integraciones Bancarias + Obra |
| **M3** | 2 | \$1,325 | -\$5,120 | \$0 | -\$3,795 | **-\$53,035** | Soft Launch E/S #1 y #2 |
| **M4** | 5 | \$4,969 | -\$5,120 | \$0 | -\$151 | **-\$53,186** | 5 E/S en pista (75% rampa) |
| **M5** | 5 | \$5,962 | -\$5,120 | \$0 | +\$842 | **-\$52,344** | **Flujo mensual positivo (Gate 3)** |
| **M6** | 5 | \$6,625 | -\$5,120 | -\$63,600 | -\$62,095 | **-\$114,439** | **Pico de capital** (Compra 15 E/S) |
| **M7** | 10 | \$10,600 | -\$8,200 | \$0 | +\$2,400 | **-\$112,039** | 10 E/S activas (supera breakeven) |
| **M8** | 15 | \$16,894 | -\$9,200 | \$0 | +\$7,694 | **-\$104,345** | 15 E/S activas |
| **M9** | 20 | \$24,380 | -\$10,250 | \$0 | +\$14,130 | **-\$90,215** | 20 E/S instaladas (92% rampa) |
| **M10** | 20 | \$26,500 | -\$10,250 | \$0 | +\$16,250 | **-\$73,965** | Velocidad crucero (100%) |
| **M11** | 20 | \$26,500 | -\$10,250 | \$0 | +\$16,250 | **-\$57,715** | Flujo libre sostenido |
| **M12** | 20 | \$26,500 | -\$10,250 | \$0 | +\$16,250 | **-\$41,465** | Cierre Año 1 |
| **M13** | 20 | \$26,500 | -\$10,250 | \$0 | +\$16,250 | **-\$25,215** | 78% capital recuperado |
| **M14** | 20 | \$26,500 | -\$10,250 | \$0 | +\$16,250 | **-\$8,965** | 92% capital recuperado |
| **M15** | 20 | \$26,500 | -\$10,250 | \$0 | +\$16,250 | **+\$7,285** | **★ PAYBACK 100% (Mes 14,55)** |
| **M18** | 20 | \$26,500 | -\$10,250 | \$0 | +\$16,250 | **+\$56,035** | Utilidad neta distribuible |
| **M24** | 20 | \$26,500 | -\$10,250 | \$0 | +\$16,250 | **+\$153,535** | **+134% ganancia neta sobre pico** |

---

## 4. Comparativa de Flujo con Alianza de Exclusividad (Ruta B — Marca de Juego aporta \$60K Upfront)

Cuando una marca/plataforma de juego firma el **Modelo 1 Híbrido** (\$60,000 upfront + \$250/u fijo + 22% NGR):
- **Mes 1:** En lugar de salir -\$44,120 de caja, el proyecto inicia con **+\$15,880 positivos** en caja!
- **Mes 6 (Compra 15 kioscos):** El pico máximo de capital propio requerido es solo **-\$57,360 USD** (la mitad que en Ruta A).
- **Mes 12,4 (inicio del Mes 13):** El flujo acumulado cruza **\$0** → **100% del capital propio recuperado en ~12,4 meses desde Día 1** (6,4 meses tras instalar la Fase 1).
- **Mes 24:** Genera **+\$141,088 USD** de caja acumulada libre y **VAN (18%) de +\$106,593 USD**, sin haber cedido acciones de `*siete` ni asumir riesgo de pago de premios.

---

## 5. Conclusión y Recomendación Financiera

1. **¿Es factible el proyecto?** **Sí, con holgura:** VAN positivo de **+\$106,037 USD** al 18% (y **+\$94,062** incluso exigiendo un 24% de tasa de descuento), **TIR anual de 137,2%**, activos tangibles (kioscos) + software ya construido (**\$85,000**) y licencias RUNLOT 2026 vigentes.
2. **¿Cuándo se recupera la inversión?**
   - **En calendario real desde el Día 1:** **12,4 meses** (con Exclusividad de Marca de Juego) o **14,5 meses** (con inversión 100% propia, y **11,9 meses** en escenario optimista).
   - **Una vez instaladas las 20 estaciones (velocidad crucero):** cada lote se paga solo en **~8,3 meses** (y en **~5,7 meses** al escalar a 50 estaciones).
3. **Estrategia Óptima de Financiamiento:** Combinar el **Piloto de 5 Estaciones** con el cierre de un **Patrocinador Exclusivo en `03 Entretenimiento`** (o capital de socios bajo la Cap Table Pre-Money \$280K), reduciendo el riesgo de capital y acelerando el Payback a menos de 1 año efectivo de operación.
