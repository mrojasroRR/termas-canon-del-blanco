# Centro de Dirección: backoffice de inteligencia empresarial

Versión 1.0 · 01-dic-2026 · Rama `claude/project-thread-bawr0n` (parte de `ds-01-design-system-web`, PR #1). Decisión de arquitectura: [ADR-C05](adr/C05-centro-de-direccion-estatico.md).

Abrir: `npm run serve` y luego `http://127.0.0.1:8080/admin/`. En Render, `/admin/` del sitio estático.

> **Todo lo que muestra el Centro de Dirección es de un hotel ficticio, "Lodge Andino Demo", con datos sintéticos.** No contiene datos de Cañón del Blanco ni de personas reales. Cada panel declara su procedencia con una etiqueta: **Funcional** (lógica operativa real), **Datos sintéticos**, **Simulado** (vendría de un sistema externo no conectado) e **Integración pendiente**.

## 1. Estado inicial del prototipo

| Ámbito | Estado al iniciar |
| --- | --- |
| Sitio público | Estático, Design System propio con modo oscuro para administración, buscador con tope de 10 noches, solicitudes por WhatsApp, precios en `web/config.js` |
| Backoffice | **No existía** |
| Base de reservas, clientes y pagos | No existía (H1 del documento maestro) |
| Indicadores, BI, marketing | No existían |
| Pruebas | Contraste 48/48 y e2e 34/34 OK |

## 2. Mejoras implementadas

| Módulo | Qué hace |
| --- | --- |
| **Filtros globales** | Período (9 opciones: últimos 30 días, mes, trimestre, año a la fecha, 12 meses, próximos 30/90 días, años 2025 y 2026, temporada alta), comparación (año anterior o período anterior), tipo de unidad, canal y segmento. Quedan en la URL: se comparten y se mantienen al cambiar de módulo |
| **Dashboard ejecutivo** | Resumen redactado por reglas, 10 indicadores con variación (ingresos, ocupación, ADR, RevPAR, GOP, llegadas, ticket, venta directa, cancelación, anticipación), cumplimiento de presupuesto, ingresos diarios o semanales vs comparación, ingresos mensuales real + proyección vs presupuesto y año anterior, ritmo de 90 días, mezcla por canal, tres prioridades |
| **Reservas y operación** | Llegadas, salidas, ocupadas, desayunos y personal de hoy; 14 días con limpiezas y personal sugerido y alertas; mapa de calor por tipo; listado con búsqueda, estado, paginación, ficha de reserva (precio por noche, extras, comisión) y exportación |
| **Clientes (CRM)** | Base única desde las reservas: historial, valor, recencia, segmentación RFM (Campeón, Leal, Nuevo, Potencial, En riesgo, Dormido, Por llegar), consentimiento, ficha con historial, filtros y exportación Excel/CSV registrada en bitácora |
| **Comercial y precios** | Calendario tarifario mensual por tipo con tarifa publicada, precio recomendado y ocupación pronosticada; aprobación de tarifa con bitácora; reglas de precio dinámico visibles; simulador de precio con elasticidad y horizonte; presupuesto vs proyección mensual; rentabilidad neta por canal |
| **Marketing Intelligence** | Estado de integración de GA4, Google Ads y Meta Ads; embudo web de 5 etapas con abandono; móvil vs escritorio; rendimiento por fuente (sesiones, reservas, conversión, ingresos, inversión, ROAS, costo por reserva); costo de adquisición web vs OTA; simulador de inversión |
| **Business Intelligence** | 12 reglas que generan hallazgos, alertas y recomendaciones con evidencia, acción, supuesto y efecto estimado en CLP; aprobación o descarte humano con bitácora; simulador de escenarios (ocupación, ADR, mezcla directa, extras) sobre ingresos y GOP; proyección de 6 meses vs presupuesto; exportación de hallazgos |
| **Estado del sistema** | Matriz honesta de lo funcional, sintético, simulado y pendiente; linaje de datos; definiciones de cada indicador |

Reglas de inteligencia (todas calculadas, ninguna cifra inventada): abandono del pago en móvil, dependencia de OTA, fechas de alta demanda con tarifa sin ajustar, fechas de baja demanda, demanda no atendida, cancelación por canal, venta de extras OTA vs directo, clientes a reactivar con consentimiento, brecha o exceso frente a presupuesto, pico operativo de la semana, ROAS por fuente, ventana de reserva.

Métodos: pronóstico por *pickup* clásico (reservado hoy + lo que el año anterior se reservó con la misma anticipación restante, mismo día de semana, +4 % de tendencia, tope de capacidad). Precio dinámico por bandas de ocupación pronosticada, factor entre 0,85 y 1,30, redondeo a $1.000. GOP = ingresos − comisiones − costos variables ($26.000 por noche ocupada y costo de extras) − fijos ($31 M al mes), supuestos sintéticos editables en `datos.js`.

## 3. Archivos

| Archivo | Cambio |
| --- | --- |
| `web/admin/index.html` | Nuevo. Estructura, navegación, filtros, diálogo |
| `web/admin/admin.css` | Nuevo. Estilos sobre los tokens del Design System; paleta de datos validada para daltonismo |
| `web/admin/tema.js` | Nuevo. Tema claro/oscuro sin parpadeo |
| `web/admin/datos.js` | Nuevo. Generador determinista del hotel ficticio |
| `web/admin/motor.js` | Nuevo. Indicadores, pronóstico, precios, CRM, operación, hallazgos, escenarios |
| `web/admin/export.js` | Nuevo. CSV y XLSX sin librerías, protección contra inyección de fórmulas |
| `web/admin/graficos.js` | Nuevo. Líneas, barras y barras horizontales en SVG con tooltip |
| `web/admin/app.js` | Nuevo. Vistas, rutas, eventos, bitácora |
| `test/bi.mjs` | Nuevo. 22 pruebas del motor |
| `test/e2e.mjs` | 32 pruebas nuevas del Centro de Dirección |
| `test/serve.mjs` | Sirve `index.html` de carpetas y PNG |
| `package.json` | `npm test` incluye `test/bi.mjs` |
| `render.yaml` | `X-Robots-Tag: noindex, nofollow` en `/admin/*` |
| `docs/03-centro-de-direccion.md`, `docs/adr/C05-…` | Este documento y la decisión |

El sitio público no se modificó.

## 4. Funcionalidades verificadas y pruebas ejecutadas

`npm test` (Node 22, Chrome sin cabeza, axe-core 4.10 WCAG 2.2 AA):

| Suite | Resultado | Qué cubre |
| --- | --- | --- |
| Contraste | 48/48 OK | Roles de color claro y oscuro |
| Motor BI (`test/bi.mjs`) | 22/22 OK | Datos deterministas; sin sobreventa; dinero en enteros CLP; solo personas ficticias; estados coherentes con la fecha de corte; **ingresos del motor = suma independiente de reservas**; suma por tipo, canal y segmento = total; embudo: pagos = reservas web; CRM = reservas cumplidas; presupuesto prorrateado; pronóstico entre reservado y capacidad; precio dentro de 0,85–1,30; simuladores; hallazgos sin NaN y ordenados; marketing marcado como simulado; CSV (BOM, `;`, comillas, anti-fórmulas); XLSX abierto por Python `zipfile` y `openpyxl`; rendimiento < 400 ms |
| E2E (`test/e2e.mjs`) | 66/66 OK | 34 del sitio + 32 del Centro de Dirección: los 7 módulos cargan sin errores ni violaciones de CSP y pasan axe; filtro global recalcula y coincide con el motor; filtro se mantiene entre módulos; exportación CSV con todas las filas filtradas; exportación XLSX válida y registrada; ficha de cliente accesible; calendario tarifario y aprobación con bitácora; simulador; aprobación de hallazgo persiste tras recargar; modo oscuro accesible; móvil sin desplazamiento horizontal |

Capturas de cada módulo en `test-results/` (artefacto `capturas` del CI).

## 5. Integraciones reales y pendientes

| Integración | Estado | Cómo se conecta | Costo |
| --- | --- | --- | --- |
| Exportación Excel/CSV | **Real** | Propia, en el navegador | $0 |
| WhatsApp (sitio público) | **Real** | Enlace `wa.me` | $0 |
| Google Analytics 4 | Pendiente · datos simulados | GA4 Data API con cuenta de servicio de solo lectura | API gratuita |
| Google Ads | Pendiente · datos simulados | Google Ads API (token de desarrollador + OAuth del cliente) | API gratuita |
| Meta Ads | Pendiente · datos simulados | Marketing API + Conversions API desde el motor, con datos hasheados | API gratuita |
| Transbank Webpay Plus | Pendiente · estado de pago simulado | SDK oficial y certificación | Comisión por transacción |
| PMS / channel manager | Pendiente | Contrato de disponibilidad y reservas del motor de referencia | Según proveedor |
| IA generativa para redactar | Opcional, no conectada | Solo agregados; el resumen actual se redacta con reglas | Centavos por informe |

## 6. Brechas técnicas

1. **Sin autenticación**: aceptable solo con datos ficticios. Antes de datos reales: login con TOTP y permisos por sección.
2. **Sin base de datos**: el generador reemplaza a la API. Falta el modelo `bookings`, `guests` (con consentimientos y supresión), `payments`, `rate_calendar`.
3. **Cálculo en el navegador**: suficiente para un hotel (≈ 6.000 reservas, < 50 ms por vista). Para cadenas, mover `motor.js` a la API con caché.
4. **Bitácora local**: decisiones en `localStorage`. En producción: `audit_log` de solo inserción.
5. **Pronóstico sin señales externas**: no considera eventos locales, clima ni tarifas de la competencia.
6. **Supuestos de costos** sintéticos: reemplazar por contabilidad real para que el GOP sea válido.
7. **Elasticidad fija** en el simulador (tres niveles): calibrar con historial real.

## 7. Avance verificable por módulo

| Módulo | Interfaz | Lógica | Datos | Producción |
| --- | --- | --- | --- | --- |
| Dashboard ejecutivo | 100 % | 100 % | Sintéticos | Falta API |
| Reservas y operación | 100 % | 90 % (sin edición de reservas) | Sintéticos | Falta modelo de reservas y saga |
| CRM | 100 % | 90 % (sin edición ni supresión) | Sintéticos | Falta modelo de clientes y consentimientos |
| Comercial y precios | 100 % | 100 % (aprobación queda en bitácora) | Sintéticos | Falta escribir `rate_calendar` |
| Marketing Intelligence | 100 % | 100 % | **Simulados** | Faltan 3 conectores |
| Business Intelligence | 100 % | 100 % | Sintéticos | Persistir decisiones |
| Exportación | 100 % | 100 % | — | Lista |

## 8. Preparación para la presentación comercial

- Fecha de corte fija (1 dic 2026): la demo muestra lo mismo cualquier día y en cualquier equipo.
- Funciona sin internet una vez cargada; abrir en pantalla de 1440 px o más, en modo claro para proyector.
- Decir siempre "hotel ficticio, datos sintéticos". La pantalla **Estado del sistema** responde las preguntas de "¿esto ya funciona?".
- Antes de presentar, en el navegador de la demo: borrar datos del sitio para empezar con la bitácora vacía.

## 9. Guion de demostración ejecutiva (12 minutos)

1. **Dashboard (2 min).** "Año a la fecha frente al año anterior": ingresos $957 M (+8,4 %), ocupación 63,4 % (+3,5 pp), ADR $129.916, margen GOP 32,8 %. Leer el resumen de la dirección: el sistema redacta solo, con cifras calculadas.
2. **Filtro global (1 min).** Cambiar a "Cabaña familiar" y luego ir a Reservas: el filtro viaja con el usuario. Volver a "Todos".
3. **Reservas y operación (1,5 min).** Hoy y los próximos 14 días: personal de limpieza sugerido y alertas de rotación. Abrir una reserva: precio noche a noche y comisión del canal.
4. **Clientes (1,5 min).** Segmentos RFM, filtro "En riesgo" + "Solo con consentimiento", exportar a Excel. Mencionar Ley 21.719 y la bitácora.
5. **Comercial (2,5 min).** Calendario de diciembre: fines de semana al 100 % con alza recomendada; días bajos con descuento. Abrir un día y aprobar. Simulador: +15 % de tarifa con sensibilidad media → efecto en ingresos y ocupación. Rentabilidad neta por canal.
6. **Marketing (1,5 min).** Aclarar: GA4 y pauta simulados, conexión gratuita pendiente. Embudo: el pago en móvil cierra 38 % vs 60 % en escritorio. Costo de una reserva web vs comisión OTA.
7. **Business Intelligence (2 min).** Hallazgos ordenados por prioridad con evidencia y efecto estimado (abandono móvil ≈ $39 M, tarifas sin ajustar ≈ $30 M, dependencia OTA ≈ $13 M). Aprobar uno: queda en bitácora. Simulador de escenarios: +3 pp ocupación, +4 % ADR, +8 pp directo, +10 % extras.
8. **Cierre (30 s).** Estado del sistema: qué es real hoy, qué falta y cuánto cuesta operar (≈ $0 en infraestructura para la demo).

## 10. Benchmarking

Referencia: información pública de cada producto (sitios, documentación y demos publicadas). No se usaron cuentas ni datos privados.

| Producto | Fortaleza de referencia | Qué se adoptó | Diferencial propio |
| --- | --- | --- | --- |
| Mews | Operación diaria muy clara (llegadas, salidas, housekeeping) | Panel de hoy y 14 días con personal sugerido | Operación y BI en la misma pantalla y misma fuente |
| Cloudbeds | Todo en uno para hoteles pequeños | Reservas + CRM + comercial en un solo producto | Sin licencia por habitación; propiedad intelectual propia |
| Lighthouse (ex OTA Insight) | Ritmo de reservas y tarifas de mercado | Ritmo de 90 días y pickup vs año anterior | Falta tarifas de competencia (pendiente) |
| Duetto | Precio dinámico por fecha y segmento | Calendario con precio recomendado y reglas visibles | Reglas transparentes y aprobación humana, no caja negra |
| HubSpot | CRM con segmentos y listas exportables | RFM, filtros, consentimiento, exportación | CRM nativo desde la reserva, sin integraciones |
| Stripe | Claridad de indicadores y diseño sobrio | Tarjetas KPI con variación y gráficos limpios | Escrito en español y CLP, accesible WCAG 2.2 AA |
| Mirai | Foco en venta directa vs OTA | Costo de adquisición web vs comisión OTA | Cuantifica el ahorro por punto de venta directa |
| Profitroom | Motor + upselling + marketing | Hallazgos de venta de extras y reactivación | Recomendaciones con efecto estimado en CLP |

## 11. Roadmap a producto comercializable

| Fase | Contenido | Costo de operación |
| --- | --- | --- |
| 1 · Datos reales (4–6 semanas) | Tablas `bookings`, `guests`, `payments`, `rate_calendar` en PostgreSQL (Neon gratuito); API que entregue el mismo contrato que `datos.js`; login con TOTP; `audit_log` | Render + Neon gratis o ≈ USD 7–25/mes |
| 2 · Cobro y confirmación (3–4 semanas) | Webpay Plus, saga de confirmación, correos de voucher | Comisión Transbank |
| 3 · Marketing conectado (2–3 semanas) | GA4 Data API, Google Ads API, Meta Marketing + Conversions API; tareas nocturnas | APIs gratuitas |
| 4 · Precio y pronóstico avanzados | Calibrar elasticidad con historial, eventos locales, tarifas de competencia | Proveedor de tarifas opcional |
| 5 · Multi-hotel | Varios establecimientos por organización (RLS), comparativos de cartera, planes de suscripción | Escala con clientes |

Principios que se mantienen: monolito modular, sin microservicios, sin librerías de pago, fórmulas en un solo lugar, la IA redacta sobre agregados y nunca cambia precios sin aprobación.
