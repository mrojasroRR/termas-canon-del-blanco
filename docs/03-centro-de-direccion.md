# Centro de Dirección: backoffice de inteligencia empresarial

Versión 1.0 · 01-dic-2026 · Rama `claude/project-thread-bawr0n` (parte de `ds-01-design-system-web`, PR #1). Decisión de arquitectura: [ADR-C05](adr/C05-centro-de-direccion-estatico.md).

Abrir: `npm run serve` y luego `http://127.0.0.1:8080/admin/` (sin login, solo desarrollo). En Render, el servicio `canon-del-blanco-panel` exige correo, clave y código de 6 dígitos (ADR-C06, sección "Acceso de administradores" al final).

> **El Centro de Dirección es de Termas Cañón del Blanco.** Lo **real** viene de `web/config.js` y `web/precios.js`, la misma fuente del sitio público: nombre, catálogo, 5 habitaciones del lodge, 4 cabañas para dos, 1 cabaña para cuatro, 10 sitios de camping (ampliables en `config.js`), 33 unidades termales (Fudre La Vaca 9, Cajón La Vaca 8, Fudre El Toro 8, Pileta 8; confirmado por el cliente) en 3 turnos diarios, cabalgatas y las tarifas del catálogo 2025. Lo **sintético** es lo que aún no existe: reservas, clientes (personas ficticias, correos `@ejemplo.test`), presupuesto y costos. Lo **simulado** son las fuentes externas no conectadas (GA4, Google Ads, Meta Ads, Transbank). Cada panel lo declara con una etiqueta: **Real del cliente**, **Funcional**, **Datos sintéticos**, **Simulado** e **Integración pendiente**.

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
| **Modelo del negocio** | Termas por **turno** (33 unidades × 3 horarios), alojamiento por **noche** y cabalgatas como venta cruzada; cada uno con sus propios indicadores |
| **Dashboard ejecutivo** | Resumen redactado por reglas, 10 indicadores con variación (ingresos, turnos de termas vendidos e ingreso por turno, ocupación y ADR de alojamiento, cabalgatas, GOP, reservas atendidas, ticket, venta directa, cancelación), ingresos por producto, cumplimiento de presupuesto, ingresos diarios o semanales vs comparación, ingresos mensuales real + proyección vs presupuesto y año anterior, ritmo de 90 días, mezcla por canal, tres prioridades |
| **Reservas y operación** | Termas de hoy por horario y visitantes; llegadas, salidas y ocupación del alojamiento; 14 días con limpiezas, personal de termas y alojamiento y alertas; mapa de calor por producto; listado con búsqueda, estado, paginación, ficha de reserva (precio por noche, extras, comisión) y exportación |
| **Clientes (CRM)** | Base única desde las reservas: historial, valor, recencia, segmentación RFM (Campeón, Leal, Nuevo, Potencial, En riesgo, Dormido, Por llegar), consentimiento, ficha con historial, filtros y exportación Excel/CSV registrada en bitácora |
| **Comercial y precios** | Calendario tarifario mensual por producto (por turno o por noche) con la tarifa real del catálogo, precio recomendado y ocupación pronosticada; aprobación de tarifa con bitácora; reglas de precio dinámico visibles junto a las del cliente en `config.js` (desactivadas); simulador de precio con elasticidad y horizonte; presupuesto vs proyección mensual; rentabilidad neta por canal |
| **Marketing Intelligence** | Estado de integración de GA4, Google Ads y Meta Ads; embudo web de 5 etapas con abandono; móvil vs escritorio; rendimiento por fuente (sesiones, reservas, conversión, ingresos, inversión, ROAS, costo por reserva); costo de adquisición web vs OTA; simulador de inversión |
| **Business Intelligence** | 12 reglas que generan hallazgos, alertas y recomendaciones con evidencia, acción, supuesto y efecto estimado en CLP; aprobación o descarte humano con bitácora; simulador de escenarios (ocupación, ADR, mezcla directa, extras) sobre ingresos y GOP; proyección de 6 meses vs presupuesto; exportación de hallazgos |
| **Estado del sistema** | Matriz honesta de lo funcional, sintético, simulado y pendiente; linaje de datos; definiciones de cada indicador |

Reglas de inteligencia (todas calculadas, ninguna cifra inventada): abandono del pago en móvil, venta intermediada, fechas-producto de alta demanda con tarifa sin ajustar, fechas de baja demanda (termas de media semana), demanda no atendida, cancelación por canal, venta cruzada de cabalgatas, clientes a reactivar con consentimiento, brecha o exceso frente a presupuesto, pico operativo de la semana, ROAS por fuente, ventana de reserva.

Métodos: pronóstico por *pickup* clásico, separado para alojamiento y termas (reservado hoy + lo que el año anterior se reservó con la misma anticipación restante, mismo día de semana, +4 % de tendencia, tope de capacidad). Precio dinámico por bandas de ocupación pronosticada sobre la tarifa real, factor entre 0,85 y 1,30, redondeo a $1.000. GOP = ingresos − comisiones − costos variables ($22.000 por noche ocupada, $7.000 por turno de termas y 45 % de las cabalgatas) − fijos ($24 M al mes): supuestos sintéticos editables en `datos.js` hasta tener la contabilidad del cliente.

## 3. Archivos

| Archivo | Cambio |
| --- | --- |
| `panel/index.html` | Nuevo. Estructura, marca del cliente, navegación, filtros, diálogo |
| `panel/admin.css` | Nuevo. Estilos sobre los tokens del Design System; paleta de datos validada para daltonismo |
| `panel/tema.js` | Nuevo. Tema claro/oscuro sin parpadeo |
| `panel/datos.js` | Nuevo. Lee el catálogo real de `config.js` y genera reservas sintéticas valorizadas con `precios.js` |
| `panel/motor.js` | Nuevo. Indicadores, pronóstico, precios, CRM, operación, hallazgos, escenarios |
| `panel/export.js` | Nuevo. CSV y XLSX sin librerías, protección contra inyección de fórmulas |
| `panel/graficos.js` | Nuevo. Líneas, barras y barras horizontales en SVG con tooltip |
| `panel/app.js` | Nuevo. Vistas, rutas, eventos, bitácora |
| `test/bi.mjs` | Nuevo. 22 pruebas del motor |
| `test/e2e.mjs` | 32 pruebas nuevas del Centro de Dirección |
| `test/serve.mjs` | Sirve `index.html` de carpetas y PNG |
| `package.json` | `npm test` incluye `test/bi.mjs` |
| `render.yaml` | Servicio `canon-del-blanco-panel` con login; el sitio estático ya no publica el panel |
| `docs/03-centro-de-direccion.md`, `docs/adr/C05-…` | Este documento y la decisión |

El sitio público no se modificó.

## 4. Funcionalidades verificadas y pruebas ejecutadas

`npm test` (Node 22, Chrome sin cabeza, axe-core 4.10 WCAG 2.2 AA):

| Suite | Resultado | Qué cubre |
| --- | --- | --- |
| Contraste | 48/48 OK | Roles de color claro y oscuro |
| Motor BI (`test/bi.mjs`) | 25/25 OK | **Unidades, turnos y nombres = config.js; cada reserva cuesta exactamente la tarifa del catálogo**; datos deterministas; sin sobreventa; dinero en enteros CLP; solo personas ficticias; estados coherentes con la fecha de corte; **ingresos del motor = suma independiente de reservas**; suma por tipo, canal y segmento = total; embudo: pagos = reservas web; CRM = reservas cumplidas; presupuesto prorrateado; pronóstico entre reservado y capacidad; precio dentro de 0,85–1,30; simuladores; hallazgos sin NaN y ordenados; marketing marcado como simulado; CSV (BOM, `;`, comillas, anti-fórmulas); XLSX abierto por Python `zipfile` y `openpyxl`; rendimiento < 400 ms |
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

1. **Sin autenticación**: aceptable mientras las reservas y clientes sean sintéticos. Antes de cargar reservas reales: login con TOTP y permisos por sección.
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

- Decir: "catálogo, unidades y tarifas reales; reservas y clientes sintéticos porque aún no hay base de reservas".
- Fecha de corte fija (1 dic 2026): la demo muestra lo mismo cualquier día y en cualquier equipo.
- Funciona sin internet una vez cargada; abrir en pantalla de 1440 px o más, en modo claro para proyector.
- La pantalla **Estado del sistema** responde las preguntas de "¿esto ya funciona?".
- Antes de presentar, en el navegador de la demo: borrar datos del sitio para empezar con la bitácora vacía.

## 9. Guion de demostración ejecutiva (12 minutos)

1. **Dashboard (2 min).** Año a la fecha frente al año anterior: ingresos $1.176 M (+5,5 %); termas $676 M con 28,9 % de los turnos vendidos; alojamiento $389 M con ocupación 57,1 % y ADR $127.602; cabalgatas $111 M. Margen operativo estimado 59,6 % (costos supuestos). "Ingresos por producto": Fudre La Vaca, Pileta y Fudre El Toro lideran.
2. **Filtro global (1 min).** Elegir "Cabaña para dos" y pasar a Reservas: el filtro viaja con el usuario. Volver a "Todos".
3. **Reservas y operación (1,5 min).** Termas de hoy por horario (11:00, 15:30, 20:00), alojamiento, personal sugerido para termas y alojamiento. Abrir una visita de termas: turno y precio real del catálogo.
4. **Clientes (1,5 min).** Segmentos RFM, filtro "En riesgo" + "Solo con consentimiento", exportar a Excel. Ley 21.719 y bitácora.
5. **Comercial (2,5 min).** Calendario de Pileta termal: fines de semana con alza y media semana con descuento. Cambiar a "Cabaña para dos". Aprobar un día. Simulador de precio. Mostrar que las reglas del cliente en config.js existen y están desactivadas.
6. **Marketing (1,5 min).** GA4 y pauta simulados, conexión gratuita pendiente. Pago en móvil cierra 37 % vs 59 % en escritorio.
7. **Business Intelligence (2 min).** Abandono móvil ≈ $39 M, 189 fechas-producto con tarifa sin ajustar ≈ $17,5 M, proyección de 3 meses 3,4 % bajo presupuesto, solo 19 % de las estadías compra cabalgata. Aprobar uno. Simulador de escenarios.
8. **Cierre (30 s).** Estado del sistema: qué es real del cliente, qué es sintético, qué falta.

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

## Acceso de administradores (ADR-C06)

El panel ya no está en el sitio público. Lo entrega `panel/server.mjs`, un servicio Node sin dependencias, y solo con sesión de administrador.

- Ingreso con correo, clave (PBKDF2-SHA256, 600.000 iteraciones) y código de 6 dígitos de Google Authenticator. La sesión dura 8 horas y "Cerrar sesión" está en el menú lateral.
- Se bloquea 15 minutos tras 5 intentos fallidos. Un código no se reutiliza. Los archivos del servidor nunca se entregan.
- Los administradores viven en la variable `ADMIN_USUARIOS` de Render. Cada línea se genera en `/alta`, que calcula todo en el navegador sin enviar la clave.
- El sitio público muestra "Acceso administración" en el pie solo si `panelUrl` está definido en `web/config.js`.

Puesta en marcha en Render:

1. Al unir el PR a `main`, Render crea el servicio `canon-del-blanco-panel` desde `render.yaml` (Blueprint). Si pide `ADMIN_USUARIOS`, se puede dejar vacío.
2. Abrir `https://<url-del-panel>/alta`, escribir correo y clave, y agregar la clave de configuración en Google Authenticator.
3. En Render, servicio del panel → Environment → `ADMIN_USUARIOS`: pegar la línea y guardar. El servicio se reinicia.
4. Ingresar en `https://<url-del-panel>/ingresar`.
5. Poner esa URL en `panelUrl` de `web/config.js` para mostrar el acceso en el pie del sitio.

Costo: el plan gratuito suspende el panel tras 15 minutos sin uso, y el primer ingreso tarda cerca de un minuto. El plan Starter (US$7/mes) lo evita. El sitio público sigue estático y gratis. Dar de baja: borrar la línea de la persona. Cerrar todas las sesiones: regenerar `SESSION_SECRET`.
