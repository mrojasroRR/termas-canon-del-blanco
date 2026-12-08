# Informe técnico de auditoría · Termas Cañón del Blanco

08-dic-2026 · Base auditada: `termas-canon-del-blanco` @ `5f3f0f7` (main) y, como referencia, `motor-reservas-github` @ `601cc19` (main). Sin cambios de código en esta etapa.

## 0. Método, fuentes y límites

**Equipo.** El análisis se organizó por las 17 disciplinas pedidas; cada sección indica la mirada principal. Es un análisis hecho por Claude con esos enfoques, no por personas con esos cargos.

**Fuentes consultadas realmente.**
- Código, documentación, ADR y pruebas de los dos repositorios.
- Ejecución de las suites (168 + 110 pruebas), auditoría de dependencias y pruebas propias (`evidencia/`).
- Sitio y panel publicados en Render, solo lectura.
- Biblioteca CKRI (`Corralco-IA/conocimiento`, 120 fichas): se leyeron las fichas de Stuart-Hill (revenue management hotelero), Kaushik (analítica web), Krug (usabilidad), OMT (e-business en turismo), Lima Silva (marketing digital turístico), Nagle (pricing), Hyndman (pronóstico), Guidara (hospitalidad) y Thaler (arquitectura de decisiones). Se citan por nombre de ficha.
- Web: precios de Render (render.com/pricing, 08-dic-2026) y vigencia de la Ley 21.719 (Diario Constitucional, 12-jun-2026: entra en vigor el 1-dic-2026).

**Skills.** Disponibles y pertinentes: `base-conocimiento` y `ckri-consulta` (biblioteca, usada vía la carpeta), `ckri-web-conversion` y `ckri-director-visual-3s` (criterios de conversión y revisión visual, aplicados en §10). No se consultó ningún otro recurso.

**Brechas de conocimiento CKRI.** La biblioteca es fuerte en marketing, ventas, turismo y pricing, pero no tiene fuentes sobre: ingeniería de software y arquitectura (p. ej. diseño de sistemas transaccionales), seguridad (OWASP ASVS, PCI DSS), derecho chileno del consumidor y de datos (Ley 19.496 y su reglamento de comercio electrónico, Ley 21.719), operación de pagos (Transbank) ni distribución hotelera moderna (channel managers, OTAs; la ficha de Stuart-Hill lo advierte como límite). Se recomienda incorporarlas; las conclusiones de esas áreas en este informe se basan en el código y en estándares públicos, no en CKRI.

**Límites.** No se hizo carga ni pruebas activas contra producción. No se verificó la contabilidad ni las ventas reales del cliente: no hay datos.

## 1. Diagnóstico del prototipo (CTO, CIO, auditor de calidad)

### 1.1 Arquitectura y estructura

| Pieza | Tecnología | Dónde | Estado |
| --- | --- | --- | --- |
| Sitio público | HTML, CSS y JS sin dependencias; Design System propio | `web/` · Render Static | Publicado |
| Catálogo y precios | Objeto `CDB_CONFIG` + `precios.js` determinista | `web/config.js`, `web/precios.js` | Real (catálogo 2025, pendiente de confirmar vigencia) |
| Centro de Dirección | JS en el navegador; servidor Node sin dependencias para login | `panel/` · Render Web (gratis) | Publicado, datos sintéticos |
| Autenticación del panel | PBKDF2 600k, TOTP opcional, cookie HMAC 8 h | `panel/auth.mjs` | TOTP desactivado en producción |
| Pruebas | Contraste, motor BI, login, e2e con axe | `test/` · GitHub Actions | 168/168 OK |
| Backend de reservas, BD, pagos | — | — | **No existe** |
| Motor de referencia | NestJS 12, Next.js 16, PostgreSQL con RLS, Drizzle, Turborepo | repo `motor-reservas-github` | Prototipo para Corralco; no conectado |

### 1.2 Funcional, parcial y simulado

| Funciona de verdad | Parcial | Solo representación visual o simulado |
| --- | --- | --- |
| Catálogo con 33 unidades termales (9/8/8/8), 5 hab. lodge, 4 cabañas para 2, 1 para 4, 10 sitios de camping, 3 cabalgatas | Selección de turno de termas (no hay cupos por turno) | Reservas, huéspedes, embudo, inversión publicitaria, presupuesto y costos del panel (`datos.js`, semilla fija, fecha de corte 01-dic-2026) |
| Cotización referencial desde catálogo, con "A confirmar" si no hay regla (niños, grupos) | Precio dinámico: implementado y probado, **desactivado** (`activa: false`) | GA4, Google Ads, Meta Ads y Transbank en el panel |
| Validación de fechas, capacidad y tope de 10 noches | Contrato con motor (`apiUrl`) implementado en el sitio pero sin servidor que lo cumpla | "Disponible" y "sin disponibilidad" del sitio (solo con servidor simulado en pruebas) |
| Solicitud por WhatsApp con mensaje armado | Aprobaciones de tarifas y hallazgos (localStorage) | Ocupación, ADR, RevPAR, GOP, RFM y pronósticos (fórmulas reales sobre datos sintéticos) |
| Login del panel, exportación CSV/XLSX | | |

**Datos de prueba.** Personas ficticias con correos `@ejemplo.test`; reservas generadas y valorizadas con tarifas reales. Correctamente rotuladas en el panel.

**Dependencias.** Sitio y panel: ninguna en producción (solo `axe-core` para pruebas). Motor de referencia: 3 avisos de seguridad vía `exceljs` (H16).

**Deuda técnica.** Dos repos con contratos distintos (H08); lógica de negocio en el navegador (`panel/motor.js`), que deberá migrar al servidor; estado en memoria del limitador; bitácora en localStorage.

**Procesos manuales automatizables.** Respuesta de cotizaciones por WhatsApp, control de cupos en cuaderno o Instagram (docs/01 §9), confirmación de pagos por transferencia, cuadratura de pagos, preparación de turnos y limpieza, actualización de calendarios en OTAs.

## 2. Motor de reservas (arquitecto de motores, COO)

**Oferta validada contra el código** (falta confirmación escrita del cliente, H12): alojamiento por noche con termas incluidas (lodge, cabañas, camping), termas por día y turno (Fudre La Vaca, Cajón La Vaca, Fudre El Toro, Pileta; 3 turnos: 11:00–15:00, 15:30–19:30, 20:00–00:00) y cabalgatas. En el catálogo los **fudres son tinas termales**, no alojamiento: la "preparación de fudres" es por turno, no por noche. No se encontraron "tinajas/hot tubs" distintos de fudres, cajones y piletas, ni experiencias aparte de cabalgatas; no se deben representar.

| Proceso | Estado | Nota |
| --- | --- | --- |
| Disponibilidad en tiempo real | ✗ | Sin inventario (H01, H03) |
| Calendario de ocupación | Solo sintético en el panel | |
| Capacidad por unidad | ✓ en la búsqueda (máx. personas por producto) | Cupos por turno ✗ |
| Reservas simultáneas / sobreventa | ✗ | H03 |
| Horarios y bloques | ✓ catálogo de turnos con 30 min entre ellos | Sin inventario por turno |
| Tarifas por temporada y día | ✓ reglas definidas, desactivadas | Activarlas requiere aprobación del cliente |
| Promociones, cupones, paquetes | ✗ en este repo | Existen en el motor de referencia |
| Reservas anticipadas | Regla "último minuto termas" definida | Sin vallas de compra anticipada |
| Servicios adicionales | Cabalgatas como producto separado | Sin venta cruzada en el flujo |
| Modificación, cancelación, reembolso | ✗ | H01, H04 |
| Confirmación automática | ✗ | H02 |
| Recuperación de abandonos | ✗ | H19 |
| Bloqueos por mantención, reservas del personal | ✗ | H18 |

**Inventarios diferenciados e integrados.** Hoy solo existe la diferenciación conceptual (ADR-C02 y el panel distinguen noche y turno). Propuesta: una reserva contenedora con ítems de dos clases de inventario: `night_inventory(unit_type, date)` y `slot_inventory(product, date, slot)`, ambas con `total/sold/held` y la misma regla de descuento atómico. El alojamiento que incluye termas consume además un cupo del turno elegido, para no vender a externos el cupo que usará un huésped.

**OTAs.** No hay integración (correcto no asumirla). El plan de docs/04 (iCal y luego un channel manager) es razonable para alojamiento; las termas por turno quedan fuera de las OTAs de alojamiento.

## 3. Compra y pagos (CFO, especialista UX, CISO)

Flujo actual: 4 decisiones (producto, fechas, personas, turno) + "Ver disponibilidad" + "Enviar por WhatsApp" + enviar el mensaje en WhatsApp. El precio es claro y honesto ("Valor referencial", "Se confirma por mensaje", "A confirmar" si no hay regla). Formularios accesibles con errores enlazados y foco.

No existe pago. **La regla de que una reserva no se considera pagada por una respuesta del frontend hoy se cumple por omisión:** no hay ningún estado "pagado". El diseño propuesto (H02): el estado pasa a confirmada solo tras el commit de Webpay hecho desde el backend, con `buy_order` único (impide cobros duplicados), reintento idempotente del commit, hold de inventario con vencimiento, conciliación diaria (cada pago aprobado tiene reserva confirmada y viceversa, docs/04 §5) y correo de confirmación enviado por el backend. Los datos de tarjeta nunca tocan servidores propios (Webpay redirige al formulario de Transbank).

## 4. Arquitectura y flujos de información (Ingeniero Civil Industrial, arquitecto)

### AS-IS

```mermaid
flowchart LR
  C[Cliente] -->|elige y cotiza en el navegador| S[Sitio estático<br/>config.js + precios.js]
  S -->|mensaje armado| W[WhatsApp del cliente]
  W --> P[Personal: revisa cupo en cuaderno / IG]
  P -->|datos de transferencia| C
  C -->|transferencia| B[(Banco)]
  P -->|confirma a mano| C
  P -.->|sin registro digital| F[Finanzas: cuadra extractos]
  O[OTAs, si existen] -.->|calendario aparte| P
  D[Dirección] --> CD[Centro de Dirección<br/>datos SINTÉTICOS]
  M[Marketing] -.->|sin medición| S
```

Duplicidades y pérdidas: la disponibilidad vive en la cabeza o el cuaderno del personal; la misma información se reescribe en WhatsApp, transferencia y cuaderno; no hay clave común que una visita, conversación, pago y reserva (Kaushik lo llama el problema del marketing "nonline"); dirección decide sin datos reales. Cuello de botella: la persona que responde WhatsApp.

### TO-BE

```mermaid
flowchart LR
  C[Cliente] --> S[Sitio / motor<br/>marca por configuración]
  S -->|disponibilidad y cotización| API[API del núcleo]
  API --> DB[(PostgreSQL<br/>RLS por establecimiento)]
  S -->|hold + reserva| API
  API -->|crear transacción| WP[Webpay]
  WP -->|retorno| API
  API -->|commit server-side, confirma| DB
  API -->|outbox| N[Correo / WhatsApp de confirmación]
  API --> AU[(Auditoría solo inserción)]
  OP[Operaciones] --> ADM[Panel: llegadas, turnos,<br/>bloqueos, reservas manuales] --> API
  FIN[Finanzas] --> CON[Conciliación diaria pagos ↔ reservas] --> DB
  DIR[Dirección] --> BI[KPIs deterministas sobre datos reales] --> DB
  MK[Marketing] --> EV[Embudo propio + GA4/Meta vía servidor<br/>con consentimiento y deduplicación] --> API
  OTA[Channel manager] <-->|disponibilidad / reservas| API
```

**Producto reutilizable.** Separar en tres capas: núcleo (inventario, reservas, pagos, auditoría, BI; sin marca), configuración del establecimiento (catálogo, reglas, textos, colores, dominio) y sitio de marca. El sitio actual ya cumple "lo único que se edita por cliente es `config.js`"; falta que el backend sea multi-establecimiento con aislamiento de datos. El motor de referencia ya resuelve aislamiento (RLS + FK compuestas), pero su web tiene la marca de otro cliente (H17) y su titularidad no está resuelta (H13).

## 5. Backoffice operacional (COO)

El Centro de Dirección tiene vistas bien pensadas (termas de hoy por turno, llegadas y salidas, 14 días con limpiezas y alertas, mapa de calor, ficha de reserva, CRM), todas sobre datos sintéticos. Falta lo que reemplaza el cuaderno y WhatsApp: reservas reales, reservas manuales, bloqueos por mantención, tareas asignadas, incidencias, solicitudes especiales, permisos por rol (hoy un solo rol) e historial compartido (hoy localStorage). Mientras no exista H01, el panel no puede reducir la dependencia de planillas.

## 6. Comercial y revenue management (CCO, director de RM)

Fortalezas: tarifas reales con una sola fuente; reglas por temporada, día y anticipación con piso y techo; precio de la cabaña para 4 y camping corregidos con fundamento documentado; el panel separa termas (por turno) de alojamiento (por noche), que es lo que Stuart-Hill pide al gestionar inventarios perecibles distintos.

Brechas:
- Sin datos de demanda reales, el pronóstico pickup y el precio dinámico no se pueden calibrar. Hyndman: sin historia se usa juicio estructurado y se compara con métodos ingenuos; el pronóstico no es la meta.
- Faltan vallas tarifarias (compra anticipada no reembolsable, media semana) y paquetes (alojamiento + cabalgata) para mover demanda a días valle (Stuart-Hill).
- Paridad de precios entre web y OTAs y "mejor precio en la web propia", condición para que el precio dinámico no erosione la confianza (Stuart-Hill; Nagle sobre justicia percibida).

**Sistema de recomendaciones propuesto.** Reglas deterministas que proponen, nunca publican: (1) ocupación pronosticada de un turno o noche vs. umbral → sube o baja el factor dentro de 0,85–1,30; (2) ritmo de reservas vs. año anterior a igual anticipación; (3) demanda no atendida (búsquedas sin disponibilidad); (4) mezcla de canal y comisión. Cada propuesta muestra evidencia, efecto estimado y límites, y requiere aprobación de una persona con permiso de tarifas, registrada en auditoría. Límites configurables por producto (piso, techo, máximo cambio por semana) y bloqueo de cambios dentro de N días si ya hay reservas a otro precio. El panel ya implementa la parte visual y de cálculo; falta persistencia y auditoría (H07).

## 7. Marketing digital (CMO)

Sin medición (H10). Kaushik: definir una macroconversión (reserva pagada) y microconversiones con valor (cotización, clic a WhatsApp, elección de turno), medir conversión por visitante y no por visita, y pocas métricas accionables. Orden recomendado:
1. Embudo propio sin datos personales (sesión anónima), igual que `funnel_events` del motor de referencia.
2. Consentimiento (Ley 21.719) antes de cualquier tag de terceros.
3. GA4 y Meta Conversions API enviados **desde el servidor** al confirmar el pago, con el id de reserva como `transaction_id`/`event_id`: se deduplican y se pueden conciliar contra pagos.
4. Parámetros UTM y gclid/fbclid guardados en la reserva para atribución.
5. SEO técnico (H14).

El modelo comercial de docs/04 (presupuesto fijo que sube solo si el ROAS supera una meta) es coherente con Kaushik (preferir experimentos y metas a créditos arbitrarios).

## 8. Diseño y UX/UI (director creativo, especialista UX)

Revisión con los criterios de `ckri-director-visual-3s` y `ckri-web-conversion` (un mensaje, jerarquía, contraste, acción, marca) y Krug (no me hagas pensar):
- **Fuerte:** identidad sobria basada en el lugar (basalto, bosque, agua termal), un solo color de acción, tipografía legible para fechas y montos, fotografía real del sitio, carga liviana, WCAG 2.2 AA verificado, móvil primero. Coherencia sitio-panel por tokens compartidos.
- **A mejorar:** el usuario puede creer que reservó; aunque el texto dice "envíalo para que te respondamos", conviene un título que diga "Solicitud, no reserva" y el tiempo de respuesta esperado (Thaler: decir con claridad qué pasa después). Mostrar política de cancelación y condiciones junto al total (Lima Silva: la información verificable reduce el riesgo percibido). Agregar prueba social verificable (reseñas reales) cuando exista. Confirmar autorización de fotos y logotipo (H12).
- No se encontraron servicios inexistentes representados en la portada; las figuras (fumarola, pozones, fogón) deben confirmarse con el cliente como parte de la oferta.

## 9. Finanzas y BI (CFO, CDO)

Las fórmulas existen y están probadas: ingresos, ocupación, ADR, RevPAR, GOP, ticket, cancelación, mezcla por canal, presupuesto vs. real, proyección, comparación interanual, filtros, exportación CSV/XLSX con protección contra inyección de fórmulas. **Ninguna cifra es real.** Datos necesarios para construirlas de verdad: reservas con ítems, estados y canal (H01); pagos y reembolsos (H02); comisiones por canal; costos variables por noche y por turno y fijos mensuales del cliente; presupuesto anual del cliente; inversión publicitaria por campaña (APIs de Ads); historial de ventas previo (planillas o cuaderno, a digitalizar). Alertas e identificación de desviaciones ya están modeladas como reglas.

## 10. Seguridad y protección de datos (CISO, abogado)

| Control | Estado |
| --- | --- |
| Autenticación | Clave PBKDF2 600k ✓; TOTP implementado pero desactivado en producción ✗; bloqueo eludible por concurrencia ✗ (H05) |
| Autorización / roles | Un solo rol en el panel; archivos del servidor nunca se entregan ✓ |
| Sesiones | Cookie HttpOnly, SameSite=Strict, Secure, `__Host-` ✓; sin revocación ✗ (H06) |
| Variables de entorno | `SESSION_SECRET` generado por Render ✓; `ADMIN_USUARIOS` admite `correo:clave` en texto plano en el panel de Render (aceptado como prototipo) |
| Validación de entradas | Cuerpo ≤ 4 KB, correo normalizado, comentario ≤ 300 caracteres ✓ |
| SQL Injection | No aplica (sin BD); motor de referencia usa Drizzle parametrizado |
| XSS | CSP sin inline ✓; escape de HTML en plantillas ✓ |
| CSRF | Origin verificado en POST + SameSite=Strict ✓ |
| CORS | Sitio no expone API; motor de referencia con lista de orígenes ✓ |
| Path traversal | Probado, bloqueado ✓ |
| Datos personales | El sitio no los almacena ✓; panel con personas ficticias ✓ |
| Auditoría | Solo localStorage ✗ (H07) |
| Respaldos / recuperación | Código respaldado en esta auditoría; sin datos que respaldar |
| Dependencias | Sitio 0 avisos ✓; motor 1 alta, 2 moderadas (H16) |
| Pagos | No existen |

**Cumplimiento en Chile (requiere validación de abogado; CKRI no tiene fuentes legales).** Ley 21.719 vigente desde el 1-dic-2026: al empezar a recolectar datos (reservas, correos, analítica) se necesitan política de privacidad, base de licitud, consentimiento para marketing, contratos con encargados (hosting, Transbank, Google, Meta), atención de derechos y medidas de seguridad. Ley 19.496 y su reglamento de comercio electrónico: identificación del proveedor, información de precio total, términos accesibles antes de contratar, condiciones de cancelación y retracto, y confirmación escrita de la transacción. Hoy el sitio no publica nada de esto (H04).

## 11. Infraestructura y escalabilidad (DevOps)

GitHub con PR y CI ✓; Render Blueprint ✓; sin staging, monitoreo, logs centralizados ni alertas; panel en plan gratuito con suspensión (observado 503 en frío). Portabilidad alta: sitio estático y Node sin dependencias corren en cualquier proveedor. **¿SaaS multiempresa?** Con el diseño actual, solo como "una copia del repo por cliente". Para SaaS real se necesita un backend con aislamiento por establecimiento: el patrón de RLS + FK compuestas + `withTenant` del motor de referencia es el adecuado y está probado (test de aislamiento), por eso la decisión H13 es la más importante del roadmap.

## 12. Evaluación multidisciplinaria final

Coinciden todas las disciplinas en que el prototipo tiene una base visual, de accesibilidad y de método de BI superior a lo habitual en un prototipo, y en que **la brecha es transaccional, legal y de medición**. El riesgo mayor no es técnico sino de expectativa: el sitio y el panel parecen un sistema operativo completo y no lo son. La recomendación es no agregar más vistas ni simuladores hasta tener reservas, inventario y pagos reales, y decidir primero el núcleo (H13).

Matriz completa: `02-matriz-hallazgos.md`. Pruebas: `03-registro-de-pruebas.md`. Madurez, costos, roadmap, checklist y dictamen: `04-madurez-plan-y-dictamen.md`.
