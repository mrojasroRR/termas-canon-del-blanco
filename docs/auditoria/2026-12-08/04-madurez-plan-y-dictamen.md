# Madurez, plan de optimización, costos, roadmap, checklist y dictamen

Auditoría del 08-dic-2026 · repos `termas-canon-del-blanco` @ `5f3f0f7` y `motor-reservas-github` @ `601cc19`.

## 1. Matriz de madurez (antes de correcciones)

**Método.** Para no inventar porcentajes, cada dimensión se mide contra una lista cerrada de criterios verificables. Cumplido = 1, parcial = 0,5, no cumplido = 0. Madurez = puntos ÷ criterios. Se evalúa la plataforma de Cañón del Blanco tal como está publicada (sitio + panel); lo que existe solo en `motor-reservas-github` se marca aparte porque hoy no sirve a este cliente. Un criterio cumplido sobre datos sintéticos cuenta como parcial.

| Dimensión | Criterios (✓ 1 · ½ parcial · ✗ 0) | Puntos | Madurez |
| --- | --- | --- | --- |
| Arquitectura tecnológica | ✓ sitio y panel separados (render.yaml) · ✓ catálogo en una sola fuente (`config.js`) · ½ contrato con motor documentado pero no coincide con la API existente (H08) · ✗ persistencia de datos · ✗ API transaccional | 2,5 / 5 | **50 %** |
| Motor de reservas | ✓ validación de fechas, capacidad y tope de noches (e2e) · ✓ cotización determinista desde catálogo (test/bi) · ½ selección de turno de termas sin inventario · ✗ inventario persistente · ✗ disponibilidad real · ✗ anti-sobreventa · ✗ creación de reserva · ✗ modificación/cancelación | 2,5 / 8 | **31 %** |
| Procesamiento de pagos | ✗ pasarela · ✗ confirmación backend · ✗ idempotencia · ✗ conciliación · ✗ reembolsos · ✗ políticas publicadas | 0 / 6 | **0 %** |
| Gestión operacional | ½ vistas de llegadas, turnos y limpieza (datos sintéticos) · ½ usuarios del panel (un solo rol, sin permisos por sección) · ✗ calendario con reservas reales · ✗ bloqueos por mantención · ✗ reservas manuales · ✗ historial de cambios compartido | 1 / 6 | **17 %** |
| Gestión comercial | ✓ tarifario real cargado · ✓ reglas dinámicas con piso y techo (0,85–1,30) · ✓ canal directo operativo (WhatsApp) · ½ aprobación humana (solo en el navegador, H07) · ✗ cupones y convenios · ✗ paquetes | 3,5 / 6 | **58 %** |
| Marketing digital | ½ metadatos básicos (title, description, Open Graph con imagen relativa) · ✗ robots/sitemap/datos estructurados · ✗ GA4/GTM · ✗ eventos de embudo · ✗ consentimiento · ✗ CRM/correo | 0,5 / 6 | **8 %** |
| Diseño y UX/UI | ✓ Design System documentado · ✓ WCAG 2.2 AA sin violaciones axe (74 e2e) · ✓ móvil sin desplazamiento horizontal y objetivos ≥ 44 px · ✓ fotografía del lugar (autorización pendiente, H12) · ✓ peso liviano (HTML 4,7 KB transferido) · ✗ flujo de compra completo | 5 / 6 | **83 %** |
| Finanzas y BI | ✓ fórmulas deterministas y probadas · ✓ exportación CSV/XLSX · ½ alertas por reglas (sobre datos sintéticos) · ✗ datos reales · ✗ presupuesto real · ✗ conciliación pagos/reservas | 2,5 / 6 | **42 %** |
| Seguridad | ✓ CSP estricta, HSTS, nosniff, DENY · ✓ sin datos personales en servidor · ✓ claves PBKDF2 600k · ✓ 0 vulnerabilidades npm · ✗ segundo factor en producción · ✗ bloqueo efectivo (H05) · ✗ revocación de sesión (H06) · ✗ auditoría en servidor | 4 / 8 | **50 %** |
| Infraestructura | ✓ CI con 168 pruebas · ✓ infraestructura como código (Blueprint) · ✗ staging · ✗ monitoreo/alertas · ✗ respaldos de datos · ✗ servicio sin suspensión · ✗ dominio propio | 2 / 7 | **29 %** |
| Cumplimiento normativo | ½ precio rotulado como "valor referencial" · ✗ política de privacidad (Ley 21.719) · ✗ términos y condiciones · ✗ política de cancelación/devolución · ✗ identificación del proveedor · ✗ consentimiento de comunicaciones | 0,5 / 6 | **8 %** |
| Escalabilidad | ✓ sitio en CDN estático (500 GET concurrentes locales en 392 ms) · ½ sesión sin estado, pero limitador en memoria · ½ cliente por configuración, pero un repo por cliente · ✗ aislamiento de datos por cliente · ✗ base de datos | 2 / 5 | **40 %** |
| Preparación para producción | Checklist §6: 7 de 30 ítems cumplidos | 7 / 30 | **23 %** |

Lectura: lo más maduro es lo visual y lo que no maneja dinero (diseño 83 %, comercial 58 %). Lo transaccional, legal y de medición está entre 0 % y 31 %. El avance visual no equivale a madurez funcional: el sitio parece un motor de reservas y funciona como un formulario de contacto.

**Lo que existe en `motor-reservas-github` y podría acelerar** (no cuenta arriba): PostgreSQL con RLS por organización y FK compuestas, `audit_log` solo inserción, login con TOTP y permisos por sección, inventario y tarifas por noche, niveles de precio, promociones, cupones y reglas de revenue con aprobación, 110/110 pruebas. No tiene reservas, pagos ni productos por turno. Su uso depende de la decisión H13.

## 2. Plan de optimización priorizado

Orden por impacto comercial, riesgo y esfuerzo. Detalle de cada hallazgo en `02-matriz-hallazgos.md`.

| Ola | Qué | Hallazgos | Por qué ahora | Complejidad |
| --- | --- | --- | --- | --- |
| 0 · Correcciones rápidas (requieren tu autorización) | Bloqueo de login a prueba de concurrencia, revocación al cerrar sesión, bloqueo por correo+IP, robots/sitemap/canonical/JSON-LD/og:image absoluta | H05, H06, H15, H14 | Bajo esfuerzo, sin tocar producción ni condiciones comerciales; se prueban en CI | Baja |
| 1 · Decisiones y datos del cliente | ADR de núcleo y titularidad del código; validación de oferta y precios; textos legales con abogado | H13, H12, H04 | Bloquean todo lo demás | Baja técnica, depende de terceros |
| 2 · Núcleo transaccional | Contrato OpenAPI, BD con RLS, reserva contenedor de ítems, inventario por noche y por turno con holds, reservas manuales y bloqueos, auditoría | H08, H01, H03, H18, H07 | Sin esto no hay venta en línea ni BI real | Alta |
| 3 · Pagos y confirmación | Webpay Plus (integración → certificación), commit server-side, idempotencia, correo de confirmación, conciliación diaria, cancelación y devolución según política | H02 | Primer cobro en línea | Alta |
| 4 · Medición y conversión | Embudo propio, consentimiento, GA4/Meta CAPI desde servidor con deduplicación, recuperación de abandonos | H10, H19 | Mide el retorno del canal directo | Media |
| 5 · Operación productiva | Plan pagado, PITR, staging, monitoreo, dominio | H09, H16 | Antes del primer peso real | Baja |
| 6 · Crecimiento | Paquetes y cupones, revenue con aprobación auditada, OTAs, agentes, i18n | H20, H21, H22, H23, H17, H11 | Después de tener datos | Media |

## 3. Estimación de costos tecnológicos (mensual, USD, verificar al contratar)

Precios de Render consultados el 08-dic-2026 en render.com/pricing. Transbank y dominio no se cotizaron en esta auditoría.

| Ítem | Hoy | Producción mínima | Fuente |
| --- | --- | --- | --- |
| Sitio estático | 0 | 0 | render.yaml, plan estático |
| Panel / backend web | 0 (plan gratuito, se suspende) | 7 (0,5 CPU, 512 MB) a 25 (1 CPU, 2 GB) | Render pricing |
| PostgreSQL | No existe | 6 (256 MB) a 19 (1 GB); recuperación a un punto en el tiempo de 3 días en plan Hobby y 7 en Pro | Render pricing |
| Monitoreo externo | No existe | 0 (plan gratuito tipo UptimeRobot, 5 min) | docs/04 §5 |
| Correo transaccional | No existe | Por cotizar | — |
| Transbank Webpay | No existe | Comisión por transacción del cliente (docs/04 estima ~4 %, confirmar al afiliar) | docs/04 §1 |
| Dominio .com | No existe | Costo anual del registrador | docs/04 §8 |
| **Total infraestructura** | **0** | **≈ 13 a 44 + correo + dominio** | |

## 4. Roadmap

| Semana | Entregable | Puerta de salida |
| --- | --- | --- |
| 0–1 | Ola 0 (si la autorizas) + reevaluación de madurez | CI verde, comparativo antes/después |
| 1–2 | ADR de núcleo, oferta validada, textos legales encargados | Decisiones firmadas por Matías y cliente |
| 2–6 | Núcleo transaccional en staging | Test de concurrencia: 1 reserva por última unidad |
| 5–8 | Webpay en integración + correos + conciliación | Pago aprobado/rechazado/abandonado probados |
| 8–9 | Medición y consentimiento; producción pagada, dominio, monitoreo | Checklist §6 ≥ 27/30 |
| 9–10 | Piloto con venta real controlada | Conciliación diaria sin diferencias 2 semanas |

Plazos indicativos, sujetos a la afiliación Transbank y a la entrega de datos del cliente, que no dependen del desarrollo.

## 5. Comparativo antes y después (ola 0, autorizada el 08-dic-2026)

Mismas pruebas antes y después; salidas en `evidencia/salida-*.txt` (antes) y `evidencia/salida-*-despues.txt` (después).

| Indicador | Antes | Después |
| --- | --- | --- |
| Ráfaga de 100 intentos de login simultáneos | 100 procesados; la clave correcta en el intento 78 entra | 5 verificados, 95 reciben 429; el intento 78 no entra |
| Cookie tras cerrar sesión | Sigue abriendo el panel (200) | Revocada: 303 a /ingresar |
| Administrador tras 5 fallos de un tercero desde otra IP | Bloqueado 15 min | Entra (límite por IP 5; tope por correo 30 desde cualquier IP) |
| robots.txt / sitemap.xml | 404 / 404 | 200 / 200 (en el repo; se publican al desplegar) |
| Canonical, og:image absoluta, JSON-LD | No / relativa / 0 bloques | Sí / absoluta / LodgingBusiness sin reseñas ni precios |
| Pruebas automáticas del sitio | 168/168 | 173/173 (+4 de login, +1 de SEO) |
| Madurez Seguridad | 50 % (4/8) | **75 %** (6/8: bloqueo efectivo y revocación) |
| Madurez Marketing digital | 8 % (0,5/6) | **33 %** (2/6: metadatos y SEO técnico completos) |
| Checklist de producción | 7/30 (23 %) | **9/30 (30 %)**: ítems 23 y 24 |
| Dictamen | NO GO / CONDITIONAL GO | Sin cambio: la ola 0 no toca H01–H04 |

Pendiente de H05: activar el segundo factor en producción (`EXIGIR_CODIGO=si` en Render y administradores creados en `/alta`). Es un cambio de configuración de producción que debe hacer o autorizar Matías. La revocación vive en memoria: si el servicio se reinicia, una cookie revocada vuelve a valer hasta su vencimiento (máximo 8 h); se resuelve con sesiones en base de datos (H01).

## 6. Checklist de preparación para producción (30 ítems)

| # | Ítem | Estado |
| --- | --- | --- |
| 1 | Pruebas automáticas en CI en verde | ✓ |
| 2 | Cabeceras de seguridad (CSP, HSTS, X-Frame-Options) | ✓ |
| 3 | Accesibilidad WCAG 2.2 AA verificada | ✓ |
| 4 | Sitio usable en móvil | ✓ |
| 5 | Secretos fuera del repositorio | ✓ |
| 6 | Dependencias sin vulnerabilidades altas (sitio) | ✓ |
| 7 | Precios generados desde una sola fuente | ✓ |
| 8 | Oferta y precios confirmados por el cliente por escrito | ✗ |
| 9 | Política de privacidad (Ley 21.719) | ✗ |
| 10 | Términos y condiciones e identificación del proveedor | ✗ |
| 11 | Política de cancelación, no show y devolución | ✗ |
| 12 | Base de datos con respaldo y restauración probada | ✗ |
| 13 | Reserva persistida con estados | ✗ |
| 14 | Inventario por noche y por turno con anti-sobreventa probada | ✗ |
| 15 | Hold con vencimiento durante el pago | ✗ |
| 16 | Webpay certificado; confirmación solo desde backend | ✗ |
| 17 | Idempotencia en reserva y pago | ✗ |
| 18 | Correo de confirmación con voucher | ✗ |
| 19 | Conciliación diaria pagos ↔ reservas | ✗ |
| 20 | Cancelación y reembolso operables desde el panel | ✗ |
| 21 | Reservas manuales y bloqueos por mantención | ✗ |
| 22 | MFA obligatorio para el personal | ✗ |
| 23 | Bloqueo de fuerza bruta efectivo | ✓ (ola 0) |
| 24 | Revocación de sesiones | ✓ (ola 0, en memoria) |
| 25 | Registro de auditoría en servidor, solo inserción | ✗ |
| 26 | Ambiente staging separado | ✗ |
| 27 | Monitoreo y alertas de caída | ✗ |
| 28 | Servicio sin suspensión por inactividad | ✗ |
| 29 | Dominio propio con TLS | ✗ |
| 30 | Medición de embudo con consentimiento | ✗ |

Cumplidos: **9 de 30** tras la ola 0 (antes 7).

## 7. Dictamen

**NO GO** como plataforma de reservas y pagos en línea. No existe reserva transaccional, inventario, pago ni marco legal publicado (H01–H04). Ningún ajuste menor lo resuelve: requiere las olas 1 a 3 y 5.

**CONDITIONAL GO** solo para el uso actual, es decir, sitio informativo con solicitud por WhatsApp y panel de demostración con datos sintéticos rotulados, sujeto a:
1. publicar política de privacidad, términos e identificación del proveedor (H04);
2. confirmar con el cliente precios y oferta vigentes (H12);
3. mantener el panel sin datos reales hasta cerrar H05 y H06 y activar el segundo factor.
