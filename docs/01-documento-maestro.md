# Documento maestro de ingeniería — Termas Cañón del Blanco

> **Cambio de alcance v1.1 (01-dic-2026, decisión de Matías):** este es un proyecto propio, independiente de `motor-reservas-github` (que queda como prototipo para Corralco). El motor se construirá en este repositorio, ajustado a la operación de Cañón del Blanco (lodge, cabañas y termas de uso diario) y configurable para venderse a otros alojamientos. Por eso ADR-C01 queda **reemplazado**, el SQL de alta como tenant se movió a `docs/archivo/`, y las secciones 1, 4, 5 y 7 a 10 describen el análisis de la plataforma Corralco que sirvió de referencia. El diseño vigente y el catálogo real (termas por sector y turno, lodge, cabañas, camping, cabalgatas) están en `02-design-system.md` §11–12. Para el motor esto confirma ADR-C02: las termas son el producto principal, por día y turno (3 turnos), con precio por pareja o por persona.

Versión 1.0 · 01-dic-2026 · Base: `mrojasroRR/motor-reservas-github` commit `601cc19` (rama `main`).

## 1. Estado real verificado de la plataforma

Monolito modular TypeScript (pnpm + Turborepo): `apps/web` Next.js 16 (sitio `/reservar` y backoffice `/admin`), `apps/api` NestJS, `packages/db` (Drizzle + 13 migraciones SQL reversibles), `packages/shared`, `packages/audit`. PostgreSQL con RLS por organización, auditoría solo inserción, login propio con TOTP, 14 ADR, CI en GitHub Actions, despliegue Render + Neon (plan gratuito).

Pruebas ejecutadas hoy en entorno limpio (PostgreSQL 16 local): typecheck 8/8 tareas OK, lint 5/5 OK, **110 de 110 tests OK** (shared 10, web 6, audit 8, db 14, api 72). Migraciones 0001–0013 aplicadas sin error.

Lo que la plataforma **sí** hace: catálogo, inventario por noche, tarifas por plan y ocupación, niveles de precio, promociones y cupones, búsqueda de disponibilidad, embudo de demanda, intención de reserva por WhatsApp, KPIs e importadores (Hotelware, IBE).

Lo que **no** hace aún (hallazgos estructurales):

| # | Hallazgo | Impacto para Cañón del Blanco |
| --- | --- | --- |
| H1 | No existe tabla de reservas ni pagos: la "reserva" es una intención por WhatsApp | Aceptable para piloto (camino C de la auditoría 360) |
| H2 | Sitio del huésped es de una sola organización (`DEMO_ORG_ID` por variable de entorno) | Se resuelve con una instancia por cliente, sin código; no escala a SaaS |
| H3 | Marca Corralco fija en el código de `apps/web` (29 apariciones en 10 archivos) | Viola "sin código por cliente"; el sitio del motor mostraría colores y textos de Corralco |
| H4 | Modelo solo por noche; no hay producto de uso diario con cupos | Las 33 unidades de termas no se pueden vender en el motor |
| H5 | Precio "por persona en base doble" pensado en hotel | Cabañas se cobran por unidad; se modela con ocupación base 2 + persona extra |

## 2. Decisiones de esta intervención

Ver `adr/`. Resumen: Cañón del Blanco entra como **tenant** de la plataforma existente sin tocar su código (ADR-C01); termas quedan fuera del motor hasta crear el producto de uso diario (ADR-C02); el sitio público del cliente es **estático** y separado del motor (ADR-C03).

## 3. Arquitectura lógica y física

```mermaid
flowchart LR
  H[Huésped] --> S[Sitio estático Cañón del Blanco<br/>Render Static, CDN]
  S -- solicitud --> W[WhatsApp / Instagram del cliente]
  S -. enlace cuando exista .-> M[/reservar del motor<br/>Render Web, Docker/]
  M --> API[API NestJS] --> DB[(PostgreSQL Neon<br/>RLS por organización)]
  A[Personal del cliente] --> ADM[/admin + TOTP/] --> API
  API --> AU[(audit_log)]
  API --> F[(funnel_events)] --> BI[KPIs deterministas]
```

Física: dos servicios Render (sitio estático gratuito; motor Docker) y una base Neon compartida entre tenants con aislamiento RLS. Sin microservicios, sin colas obligatorias en el piloto.

## 4. Modelo de datos (alta del cliente, sin migraciones nuevas)

`organizations` (canon-del-blanco) → `properties` (1) → `room_types`: LODGE3 (base 2, máx 3, 5 u.), CAB2 (2/2, 4 u.), CAB4 (base 2, máx 4, 1 u.) → `rate_plans`: SA (sólo alojamiento + termas) → `rate_calendar` y `room_inventory` 365 días. Archivo: `tenant/seed-canon-del-blanco.sql`. Tarifas cargadas con valor centinela 1 CLP: **no hay tarifario del cliente**.

Propuesto (ADR-C02, no implementado): `day_products` (termas: 33 unidades), `day_inventory (product_id, day, slot, total, sold, held)`, `day_rates`.

## 5. Contratos API usados (existentes, sin cambios)

`GET /availability?propertyId&checkIn&checkOut&adults&children` con cabecera `x-org-id` → `{ nights, roomTypes[{ code, available, offers[{ ratePlan, currency, total }] }] }`. `POST /availability/intent` registra intención de reserva. `GET /catalog/room-types`, `GET /catalog/rate-plans`. Futuros (backlog): `POST /bookings` idempotente con `Idempotency-Key`, `POST /payments/webpay/*`, `GET /day-availability`.

## 6. Pruebas de esta intervención (resultados reales)

| Prueba | Resultado |
| --- | --- |
| Suite completa de la plataforma | 110/110 OK |
| Seed del tenant aplicado dos veces (idempotencia) | OK |
| `GET /availability` org Cañón del Blanco, 3 adultos, 2 noches | Devuelve LODGE3 disponible, total 4 CLP (centinela 1×2 noches + extra 1×2) |
| Misma propiedad consultada con org Corralco (aislamiento) | 404 "Establecimiento no encontrado" |
| Sitio: e2e Chrome sin cabeza (`web/test/e2e.mjs`), 10 casos | 10/10 OK |

No probado: despliegue real en Render (requiere la cuenta de Matías), envío real por WhatsApp (falta el número).

## 7. Despliegue (pasos)

1. Sitio: en Render, *New → Blueprint* con este repositorio (`render.yaml`). Gratis.
2. Motor para el cliente: segundo servicio desde `motor-reservas-github` con `DEMO_ORG_ID=33333333-3333-4333-8333-333333333333` y `DEMO_PROPERTY_ID=33333333-0000-4000-8000-000000000001`, y ejecutar el seed sobre la base. **Hacerlo solo después de H3** (si no, se verá la marca Corralco).
3. Poner la URL del motor en `web/config.js` (`motorUrl`).

## 8. Informe de seguridad (sitio y alta)

Sitio sin backend ni almacenamiento de datos personales; los datos van solo al WhatsApp del cliente. Cabeceras CSP estricta (sin scripts ni estilos en línea), `X-Frame-Options DENY`, `nosniff`, `Referrer-Policy`. Validación de entrada en el formulario (fechas, capacidad, largo de comentario). El seed no contiene secretos. Riesgos heredados de la plataforma: ver `docs/AUDITORIA-360` del repositorio base (propiedad intelectual, Ley 21.719, plan gratuito).

## 9. Matriz de riesgos

| Riesgo | Prob. | Impacto | Mitigación |
| --- | --- | --- | --- |
| Publicar precios centinela | Media | Alto | No enlazar el motor hasta cargar tarifario real |
| Marca Corralco visible a otro cliente (H3) | Alta si se despliega | Alto | Backlog P1 marca por organización |
| Sobreventa por gestión paralela en cuaderno/IG | Alta | Medio | Calendario único en `/admin` desde el día 1 |
| Propiedad intelectual de la plataforma no resuelta (auditoría 360) | — | Alto | Acuerdo antes de vender a terceros |
| Fotos usadas sin autorización del cliente | Media | Medio | Son fotos de obras GlobeArt; pedir visto bueno |
| Plan gratuito Render duerme el servicio | Alta | Bajo | Aceptable en piloto; plan pagado al vender |

## 10. Roadmap y backlog priorizado

| Prio | Ítem | Repo | Criterio de aceptación |
| --- | --- | --- | --- |
| P0 | Datos del cliente: WhatsApp, tarifario, dirección, políticas, logo, fotos | cliente | Cargados en `config.js` y seed |
| P0 | Publicar sitio en Render | este | URL pública responde 200 |
| P1 | Marca por organización (logo, colores, textos desde `organizations.features`) | plataforma | 0 apariciones de "Corralco" en código de `apps/web`; test por org |
| P1 | Tenant por dominio o slug en vez de `DEMO_ORG_ID` | plataforma | Dos orgs servidas por una instancia; test de aislamiento |
| P1 | Producto de uso diario (termas 33 u.) — ADR-C02 | plataforma | Búsqueda y cupo por día; test de no sobreventa concurrente |
| P2 | Tabla de reservas + saga + idempotencia (ADR-0006/0007) | plataforma | Doble POST con misma clave crea 1 reserva |
| P2 | Webpay (tras 8 semanas de medición) | plataforma | Pago en integración Transbank |
| P3 | Sitio en inglés y portugués | este | Selector de idioma |
| P3 | Channel manager / OTAs | plataforma | Según ADR-0002 |

## 11. Costos de infraestructura (estimación, verificar en render.com/pricing)

Piloto: sitio estático Render US$ 0 + motor Render gratuito + Neon gratuito = **US$ 0/mes** (con suspensión por inactividad). Producción: la auditoría 360 estima ~US$ 26/mes para el plan pagado de Render; la base y un tenant más no agregan servicios. Dominio propio: costo anual del registrador, por definir.

## 12. Madurez y avance verificable por módulo (para Cañón del Blanco)

| Módulo | Avance | Evidencia |
| --- | --- | --- |
| Sitio público del cliente | 70 % | Construido y probado; falta publicar y datos del cliente |
| Alta del tenant (catálogo e inventario) | 80 % | Seed probado; faltan tarifas reales |
| Búsqueda de disponibilidad alojamiento | 90 % | Endpoint existente probado con el tenant |
| Termas (uso diario) | 5 % | Solo decisión (ADR-C02) |
| Marca multi-cliente en el motor | 0 % | Hallazgo H3 |
| Reserva transaccional y pagos | 0 % | Hallazgo H1 |
| BI / embudo | 60 % | Existe en plataforma; sin datos del cliente |

**Siguiente intervención prioritaria:** P1 marca por organización + tenant por dominio en `motor-reservas-github` (una rama y PR, con tests), porque desbloquea publicar el motor para Cañón del Blanco y cualquier segundo cliente sin código específico.
