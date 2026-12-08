# Matriz de hallazgos y riesgos

Auditoría del 08-dic-2026. Generada desde `evidencia/hallazgos.py` (también en `matriz-hallazgos.csv`, separador `;`, abre en Excel).

**Estado tras la ola 0 (08-dic-2026, rama `claude/project-thread-soh3vg`):** H05 corregido en código, falta activar el segundo factor en Render; H06 corregido (revocación en memoria); H14 corregido (publicar al desplegar); H15 corregido. El resto sigue abierto.

P0: impide operar o compromete la seguridad. P1: resolver antes del lanzamiento. P2: eficiencia y conversión. P3: evolución futura.

| ID | Prio | Dimensión | Problema | Complejidad |
| --- | --- | --- | --- | --- |
| H01 | P0 | Motor de reservas | No existe reserva transaccional: el "motor" del sitio arma un mensaje y lo abre en WhatsApp. No hay base de datos de reservas, huéspedes ni inventario. | Alta |
| H02 | P0 | Pagos | No hay medio de pago. No existe integración Webpay ni confirmación de pago desde el backend. | Alta |
| H03 | P0 | Motor de reservas | No hay control de sobreventa. Ningún componente descuenta inventario; dos personas pueden pedir la última unidad y ambas reciben "Solicitud lista". | Media |
| H04 | P0 | Cumplimiento normativo | El sitio no publica política de privacidad, términos y condiciones, política de cancelación y devolución ni identificación del proveedor (razón social, RUT, domicilio). | Baja (técnica) / Media (legal) |
| H05 | P1 | Seguridad | El bloqueo de 5 intentos del login del panel se elude con solicitudes concurrentes, y en producción el panel no exige segundo factor. | Baja |
| H06 | P1 | Seguridad | Cerrar sesión no revoca la sesión: una cookie copiada sigue abriendo el panel hasta 8 h. | Baja |
| H07 | P1 | Gestión comercial / Auditoría | Las aprobaciones de tarifas y hallazgos del panel y su bitácora se guardan en localStorage del navegador: no son compartidas, se pueden borrar y no son auditables. | Media |
| H08 | P1 | Arquitectura | El contrato que espera el sitio (GET /v1/availability?type&from&to&adults&children) no existe en el motor de referencia, que usa GET /availability?propertyId&checkIn&checkOut con cabecera x-org-id y solo modela noches. | Media |
| H09 | P1 | Infraestructura | El panel corre en plan gratuito de Render: se suspende y al primer acceso responde 503 "Application loading". No hay staging, monitoreo, alertas ni dominio propio. | Baja |
| H10 | P1 | Marketing digital | El sitio no mide nada: sin GA4/GTM, sin eventos de embudo, sin atribución de campañas ni gestor de consentimiento. | Media |
| H11 | P1 | Finanzas y BI | Todos los KPIs del panel (ingresos, ocupación, ADR, RevPAR, GOP, RFM, ROAS) se calculan sobre reservas sintéticas. | Media |
| H12 | P1 | Oferta y comercial | Hay datos de oferta sin validar con el cliente: vigencia de precios 2025, tarifas con niños, capacidad de cabalgatas (12 provisoria), cabaña para 4 (precio calculado), autorización de fotos y logotipo propuesto. | Baja |
| H13 | P1 | Arquitectura / Estrategia | Hay dos bases de código y no está decidido cuál será el núcleo del motor: motor-reservas-github (NestJS + PostgreSQL con RLS, auditoría y login TOTP, 110 tests) y termas-canon-del-blanco (sitio y panel estáticos, sin backend). | Media (decisión) |
| H14 | P2 | Marketing digital (SEO) | SEO técnico incompleto: robots.txt y sitemap.xml no existen, no hay canonical ni datos estructurados, og:image es relativa. | Baja |
| H15 | P2 | Seguridad | Un tercero puede bloquear 15 min el acceso de un administrador con 5 intentos fallidos a su correo; el contador vive en memoria y se pierde al reiniciar. | Baja |
| H16 | P2 | Seguridad (dependencias) | motor-reservas-github tiene 3 dependencias con avisos (1 alta, 2 moderadas), todas vía exceljs. | Baja |
| H17 | P2 | Arquitectura (reutilización) | El motor de referencia tiene la marca Corralco fija en el código del sitio y la organización por variable de entorno. | Media |
| H18 | P2 | Motor de reservas / Operación | No hay bloqueos por mantención ni limpieza de unidades (cabañas, fudres, piletas), ni reservas manuales del personal, ni grupos. | Media |
| H19 | P2 | Conversión | No se pueden recuperar solicitudes abandonadas ni medir cuántas terminan en reserva: el contacto y la conversación quedan solo en WhatsApp. | Media |
| H20 | P2 | Comercial / Revenue | No hay cupones, paquetes (alojamiento + cabalgata), convenios ni venta cruzada en el flujo del huésped. | Media |
| H21 | P3 | Distribución | Sin conexión con Booking, Airbnb u otras OTAs. | Media |
| H22 | P3 | Marketing / IA | Agentes de marketing y TI, reportes semanales y conectores de Ads solo están planificados. | Media |
| H23 | P3 | UX / Accesibilidad | Faltan sitio en inglés y portugués y prueba con lector de pantalla y con personas usuarias. | Baja |

## H01 · P0 · Motor de reservas

- **Problema:** No existe reserva transaccional: el "motor" del sitio arma un mensaje y lo abre en WhatsApp. No hay base de datos de reservas, huéspedes ni inventario.
- **Evidencia:** web/config.js apiUrl: ''; web/app.js consultar(): sin apiUrl llama resumen(st, null) y "Enviar por WhatsApp" abre wa.me. No hay servidor de reservas en el repo. En motor-reservas-github no existe tabla de reservas (13 migraciones, ninguna bookings).
- **Causa raíz:** Decisión de piloto (ADR-C03, camino C de la auditoría 360): medir demanda antes de construir pagos. El núcleo transaccional nunca se inició.
- **Impacto:** No se puede vender en línea, no hay confirmación automática, ni historial, ni datos para BI real. Toda la operación depende de que una persona responda WhatsApp.
- **Solución propuesta:** Construir el núcleo transaccional: tablas reservation (contenedor) + reservation_item (estadía, turno de termas, cabalgata, extra), estados (hold, pendiente de pago, confirmada, cancelada, no show), API POST /reservations idempotente. Reutilizar RLS, auditoría y autenticación del motor existente si se resuelve H13.
- **Módulos afectados:** Nuevo backend + BD; web/app.js; panel/datos.js (reemplazo por API)
- **Dependencias:** H13 (decisión de núcleo y propiedad intelectual), H08
- **Complejidad:** Alta
- **Responsable técnico:** Arquitecto de motores + backend
- **Criterio de aceptación:** Una reserva creada por el sitio queda persistida con su ítem, estado y monto en CLP entero; el panel la muestra sin datos sintéticos.
- **Pruebas necesarias:** Integración API+BD; e2e reserva completa; test de aislamiento entre organizaciones.

## H02 · P0 · Pagos

- **Problema:** No hay medio de pago. No existe integración Webpay ni confirmación de pago desde el backend.
- **Evidencia:** grep "webpay|transbank|payment" sin código en ambos repos (solo textos y docs). Panel marca "Transbank: Pendiente · estado de pago simulado" (docs/03 §5).
- **Causa raíz:** Depende de H01 y de la afiliación Transbank a nombre del cliente (docs/04 §10.1).
- **Impacto:** Sin cobro anticipado: riesgo de no show, sin garantía de reserva, conversión limitada a quienes aceptan transferir por chat.
- **Solución propuesta:** Webpay Plus con SDK oficial: crear transacción en servidor, retorno a URL del backend, commit server-side, estado de la reserva solo cambia a "confirmada" tras commit aprobado. Tabla payment con token, buy_order único, monto, estado y respuesta; nunca datos de tarjeta.
- **Módulos afectados:** Backend pagos, reservas, sitio (pantalla de resultado)
- **Dependencias:** H01; afiliación Transbank del cliente
- **Complejidad:** Alta
- **Responsable técnico:** Backend + especialista pagos
- **Criterio de aceptación:** En ambiente de integración Transbank: pago aprobado confirma la reserva; rechazado o abandonado la deja pendiente y libera el hold al vencer; el frontend nunca marca pagado.
- **Pruebas necesarias:** Tarjetas de prueba Transbank (aprobada, rechazada); retorno sin commit; commit repetido; timeout; reintento del usuario.

## H03 · P0 · Motor de reservas

- **Problema:** No hay control de sobreventa. Ningún componente descuenta inventario; dos personas pueden pedir la última unidad y ambas reciben "Solicitud lista".
- **Evidencia:** Sitio sin consulta de disponibilidad (apiUrl vacío). En motor-reservas-github, room_inventory.sold nunca se incrementa (grep "sold" solo en lecturas, availability.controller.ts:163, inventory.controller.ts:104-105). docs/01 §9 ya identifica "Sobreventa por gestión paralela en cuaderno/IG".
- **Causa raíz:** Sin reserva transaccional (H01) y sin inventario por turno para termas (ADR-C02 solo propuesto).
- **Impacto:** Doble venta de cabañas o turnos termales, sobre todo si se agregan OTAs (docs/04 §7 acepta 1-3 h de atraso con iCal).
- **Solución propuesta:** Inventario por noche (alojamiento) y por día+turno (termas, cabalgatas) con UPDATE condicional (sold + held + q <= total) dentro de una transacción, hold con vencimiento (p. ej. 15 min) mientras se paga, y restricción CHECK en BD.
- **Módulos afectados:** BD inventario, API disponibilidad y reservas
- **Dependencias:** H01
- **Complejidad:** Media
- **Responsable técnico:** Backend + DBA
- **Criterio de aceptación:** N solicitudes concurrentes por la última unidad producen exactamente 1 reserva; el resto recibe "sin disponibilidad".
- **Pruebas necesarias:** Test de concurrencia (50 transacciones simultáneas) en CI; test de vencimiento de hold.

## H04 · P0 · Cumplimiento normativo

- **Problema:** El sitio no publica política de privacidad, términos y condiciones, política de cancelación y devolución ni identificación del proveedor (razón social, RUT, domicilio).
- **Evidencia:** grep "privacidad|términos|cancelaci|política" en web/index.html sin resultados. docs/02 §12 lista "políticas de cancelación" como pendiente del cliente. Ley 21.719 vigente desde el 1-dic-2026 (fuente: Diario Constitucional, 12-jun-2026).
- **Causa raíz:** Información legal pendiente del cliente; no se asignó revisión legal.
- **Impacto:** Riesgo regulatorio (Ley 19.496 del consumidor y su reglamento de comercio electrónico, Ley 21.719 de datos personales). Bloquea cualquier cobro en línea y cualquier tag de marketing.
- **Solución propuesta:** Abogado redacta: términos de compra, política de cancelación/no show/devolución, política de privacidad (finalidades, base de licitud, derechos, encargados como Transbank, Google, Meta), aviso de cookies. Publicarlos como páginas del sitio y enlazarlos en el pie y en el resumen de la solicitud.
- **Módulos afectados:** web/index.html, nuevas páginas legales, web/config.js (datos del proveedor)
- **Dependencias:** Datos del cliente; abogado
- **Complejidad:** Baja (técnica) / Media (legal)
- **Responsable técnico:** Abogado + frontend
- **Criterio de aceptación:** Páginas legales publicadas, enlazadas en el pie y antes de enviar la solicitud; revisadas y aprobadas por abogado y cliente.
- **Pruebas necesarias:** e2e: enlaces presentes y accesibles (axe); revisión legal documentada.

## H05 · P1 · Seguridad

- **Problema:** El bloqueo de 5 intentos del login del panel se elude con solicitudes concurrentes, y en producción el panel no exige segundo factor.
- **Evidencia:** evidencia/race.mjs: 100 intentos concurrentes contra un correo y una IP → 99×401 y 1×303; la clave correcta en el intento 78 entró. Solo después responde 429. Producción: /ingresar pide solo correo y clave; render.yaml EXIGIR_CODIGO="no".
- **Causa raíz:** panel/server.mjs consulta intentos.bloqueado() antes del hash asíncrono (PBKDF2 ~80-100 ms) y registra el fallo después: las solicitudes en vuelo no se cuentan. TOTP desactivado por decisión de prototipo (ADR-C06, enmienda).
- **Impacto:** Hoy el panel solo tiene datos sintéticos y el catálogo público: impacto bajo. Pasa a P0 en cuanto el panel muestre reservas o clientes reales.
- **Solución propuesta:** Reservar el intento antes de calcular el hash (registrar fallo provisional y limpiarlo si acierta) y limitar logins simultáneos por clave. Activar EXIGIR_CODIGO=si con administradores creados en /alta antes de cargar datos reales.
- **Módulos afectados:** panel/server.mjs, panel/auth.mjs, render.yaml
- **Dependencias:** Autorización de Matías para cambiar la variable en Render
- **Complejidad:** Baja
- **Responsable técnico:** Backend / CISO
- **Criterio de aceptación:** 100 intentos concurrentes con clave errónea producen como máximo 5 verificaciones y el resto 429; con la clave correcta en la posición 78 no entra.
- **Pruebas necesarias:** evidencia/race.mjs convertido en test de test/auth.mjs; regresión de las 21 pruebas de login.

## H06 · P1 · Seguridad

- **Problema:** Cerrar sesión no revoca la sesión: una cookie copiada sigue abriendo el panel hasta 8 h.
- **Evidencia:** evidencia/probes.mjs: tras POST /salir, la misma cookie obtiene 200 en /admin/datos.js. Documentado como consecuencia aceptada en ADR-C06.
- **Causa raíz:** Sesión sin estado en servidor (token HMAC con vencimiento).
- **Impacto:** Bajo con datos sintéticos; relevante con datos reales o equipos compartidos.
- **Solución propuesta:** Lista de revocación en memoria por id de sesión, o "época" por usuario incluida en el token, y cierre de sesión que la incremente. Al migrar al backend real, sesiones en BD.
- **Módulos afectados:** panel/auth.mjs, panel/server.mjs
- **Dependencias:** Ninguna
- **Complejidad:** Baja
- **Responsable técnico:** Backend
- **Criterio de aceptación:** Una cookie usada para cerrar sesión recibe 303 a /ingresar en la siguiente solicitud.
- **Pruebas necesarias:** Test en test/auth.mjs.

## H07 · P1 · Gestión comercial / Auditoría

- **Problema:** Las aprobaciones de tarifas y hallazgos del panel y su bitácora se guardan en localStorage del navegador: no son compartidas, se pueden borrar y no son auditables.
- **Evidencia:** panel/app.js:12-13 guardar/leer con localStorage. docs/03 describe "aprobación de tarifa con bitácora".
- **Causa raíz:** Panel estático sin backend (ADR-C05).
- **Impacto:** La regla "toda recomendación requiere aprobación humana auditada" no se cumple de verdad; otro administrador no ve lo aprobado; un precio aprobado no cambia ningún precio publicado.
- **Solución propuesta:** Mover aprobaciones a la BD con registro solo inserción (patrón audit_log del motor) y que la aprobación genere un cambio de tarifa versionado con límites (factor 0,85-1,30).
- **Módulos afectados:** panel/app.js, backend
- **Dependencias:** H01/H13
- **Complejidad:** Media
- **Responsable técnico:** Backend + CDO
- **Criterio de aceptación:** Cada aprobación queda con usuario, fecha, valor anterior y nuevo, visible para todos los administradores e inmutable.
- **Pruebas necesarias:** Test de API; e2e aprobar y ver desde otra sesión.

## H08 · P1 · Arquitectura

- **Problema:** El contrato que espera el sitio (GET /v1/availability?type&from&to&adults&children) no existe en el motor de referencia, que usa GET /availability?propertyId&checkIn&checkOut con cabecera x-org-id y solo modela noches.
- **Evidencia:** docs/02-design-system.md §10 vs motor-reservas-github apps/api/src/availability/availability.controller.ts (@Get() con propertyId). Termas por turno: ADR-C02 "Propuesto", sin migración.
- **Causa raíz:** Los dos repos evolucionaron por separado tras el cambio de alcance v1.1 (01-dic-2026).
- **Impacto:** Conectar el sitio a cualquier backend exige adaptar uno de los dos lados; termas (producto principal) no tienen modelo.
- **Solución propuesta:** Definir el contrato OpenAPI único (disponibilidad por producto y turno, cotización, hold, reserva, pago) antes de escribir el backend; registrarlo como ADR.
- **Módulos afectados:** web/app.js, backend
- **Dependencias:** H13
- **Complejidad:** Media
- **Responsable técnico:** Arquitecto de software
- **Criterio de aceptación:** OpenAPI publicado y tests de contrato en ambos lados.
- **Pruebas necesarias:** Tests de contrato (sitio con servidor simulado y backend real).

## H09 · P1 · Infraestructura

- **Problema:** El panel corre en plan gratuito de Render: se suspende y al primer acceso responde 503 "Application loading". No hay staging, monitoreo, alertas ni dominio propio.
- **Evidencia:** Observado el 2026-12-08: /admin/datos.js devolvió 503 y tras 10-20 s redirigió a /ingresar. render.yaml plan: free. docs/04 §5 y §8: monitoreo y dominio solo planificados.
- **Causa raíz:** Etapa de prototipo a costo cero.
- **Impacto:** Mala experiencia del personal; sin aviso si el sitio cae; con backend real, una base gratuita no tiene respaldos suficientes.
- **Solución propuesta:** Al pasar a datos reales: servicio pagado (US$7/mes, 512 MB), Postgres pagado con PITR, monitor externo cada 5 min, ambiente staging separado, dominio canondelblanco.com con TLS.
- **Módulos afectados:** render.yaml, DNS
- **Dependencias:** Aprobación de gasto del cliente
- **Complejidad:** Baja
- **Responsable técnico:** DevOps
- **Criterio de aceptación:** Panel responde en < 2 s en frío; alerta de caída probada; staging con su propia BD.
- **Pruebas necesarias:** Prueba de caída simulada en staging; restauración de respaldo.

## H10 · P1 · Marketing digital

- **Problema:** El sitio no mide nada: sin GA4/GTM, sin eventos de embudo, sin atribución de campañas ni gestor de consentimiento.
- **Evidencia:** Sin scripts de analítica en web/index.html; CSP solo permite script-src self. ADR-C03: "No hay medición del embudo en el sitio estático". Panel → Marketing está marcado "Simulado".
- **Causa raíz:** Decisión de privacidad y costo cero; medición diferida al motor.
- **Impacto:** No se puede saber cuántas visitas llegan a enviar la solicitud, de qué campaña vienen ni calcular ROAS o costo de adquisición.
- **Solución propuesta:** Medición propia mínima sin datos personales (evento por etapa: vista de producto, fechas elegidas, cotización, clic WhatsApp) y, con consentimiento, GA4 + Meta CAPI vía servidor. Cada compra se reporta una sola vez desde el backend con el id de reserva (deduplicación) y se concilia contra pagos.
- **Módulos afectados:** web/app.js, CSP en render.yaml, backend
- **Dependencias:** H04 (aviso de cookies y privacidad)
- **Complejidad:** Media
- **Responsable técnico:** CMO + frontend
- **Criterio de aceptación:** Embudo visible con conteos reales; purchase con transaction_id único; ingresos de GA4 = pagos aprobados del período (± reembolsos).
- **Pruebas necesarias:** e2e que verifica un evento por etapa; test de no duplicación al recargar la página de confirmación.

## H11 · P1 · Finanzas y BI

- **Problema:** Todos los KPIs del panel (ingresos, ocupación, ADR, RevPAR, GOP, RFM, ROAS) se calculan sobre reservas sintéticas.
- **Evidencia:** panel/datos.js: "SINTÉTICO (generado con semilla fija...)"; HOTEL.hoy fijo en 2026-12-01; costos supuestos ($22.000 por noche, $24 M fijos) en datos.js. El panel lo rotula.
- **Causa raíz:** No hay datos reales (H01) ni contabilidad del cliente.
- **Impacto:** Útil como demostración del método; inválido para decidir. Riesgo de que se lean como cifras del negocio en presentaciones.
- **Solución propuesta:** Mantener rótulos; reemplazar datos.js por la API real; pedir al cliente ventas históricas (cuaderno, planillas, transferencias) y costos reales para el presupuesto.
- **Módulos afectados:** panel/datos.js, panel/motor.js
- **Dependencias:** H01, datos del cliente
- **Complejidad:** Media
- **Responsable técnico:** CDO + CFO
- **Criterio de aceptación:** Ningún KPI del panel se calcula con datos sintéticos en producción; cada KPI enlaza a su definición y fuente.
- **Pruebas necesarias:** test/bi.mjs sobre datos reales anonimizados.

## H12 · P1 · Oferta y comercial

- **Problema:** Hay datos de oferta sin validar con el cliente: vigencia de precios 2025, tarifas con niños, capacidad de cabalgatas (12 provisoria), cabaña para 4 (precio calculado), autorización de fotos y logotipo propuesto.
- **Evidencia:** docs/02 §12 "Pendiente del cliente"; web/config.js comentarios "Corregido", "Proporcional"; fuentePrecios "Catálogo 2025".
- **Causa raíz:** Información del cliente incompleta.
- **Impacto:** Publicar o cobrar un precio no vigente; representar condiciones que no existen.
- **Solución propuesta:** Sesión de validación con el cliente con una lista cerrada; registrar respuestas en config.js con fecha y fuente.
- **Módulos afectados:** web/config.js
- **Dependencias:** Cliente
- **Complejidad:** Baja
- **Responsable técnico:** CCO / Matías
- **Criterio de aceptación:** Cada producto y precio con fuente y fecha confirmadas por el cliente por escrito.
- **Pruebas necesarias:** test/bi.mjs y e2e de precios con los valores confirmados.

## H13 · P1 · Arquitectura / Estrategia

- **Problema:** Hay dos bases de código y no está decidido cuál será el núcleo del motor: motor-reservas-github (NestJS + PostgreSQL con RLS, auditoría y login TOTP, 110 tests) y termas-canon-del-blanco (sitio y panel estáticos, sin backend).
- **Evidencia:** docs/01 v1.1: "el motor se construirá en este repositorio"; motor-reservas-github descrito como "prototipo para Corralco". docs/01 §9: "Propiedad intelectual de la plataforma no resuelta".
- **Causa raíz:** Cambio de alcance del 01-dic-2026 y propiedad intelectual sin resolver.
- **Impacto:** Riesgo de reescribir lo que ya existe y está probado (RLS, auditoría, auth, precios) o de usar código cuya titularidad no está clara.
- **Solución propuesta:** Decisión de Matías registrada en ADR: (a) separar un núcleo genérico propio (sin marca, multi-tenant) reutilizando el diseño del motor si la titularidad lo permite, o (b) construir el backend nuevo en este repo copiando solo patrones. En ambos casos identidad del cliente solo por configuración.
- **Módulos afectados:** Ambos repos
- **Dependencias:** Acuerdo de propiedad intelectual
- **Complejidad:** Media (decisión)
- **Responsable técnico:** CEO / CTO
- **Criterio de aceptación:** ADR aceptado con titularidad del código documentada.
- **Pruebas necesarias:** No aplica.

## H14 · P2 · Marketing digital (SEO)

- **Problema:** SEO técnico incompleto: robots.txt y sitemap.xml no existen, no hay canonical ni datos estructurados, og:image es relativa.
- **Evidencia:** Producción 2026-12-08: /robots.txt 404, /sitemap.xml 404, 0 bloques JSON-LD, <meta property="og:image" content="img/valle-1600.jpg">.
- **Causa raíz:** No incluido en el alcance del sitio.
- **Impacto:** Menor visibilidad orgánica y vistas previas pobres al compartir en WhatsApp o redes.
- **Solución propuesta:** robots.txt, sitemap.xml, canonical, JSON-LD (LodgingBusiness / TouristAttraction con dirección y horarios reales), og:image absoluta. Al tener dominio, Search Console.
- **Módulos afectados:** web/
- **Dependencias:** Dominio (H09)
- **Complejidad:** Baja
- **Responsable técnico:** Frontend / SEO
- **Criterio de aceptación:** robots y sitemap 200; JSON-LD válido en el validador de Schema.org; vista previa correcta.
- **Pruebas necesarias:** e2e de archivos y validación de JSON-LD.

## H15 · P2 · Seguridad

- **Problema:** Un tercero puede bloquear 15 min el acceso de un administrador con 5 intentos fallidos a su correo; el contador vive en memoria y se pierde al reiniciar.
- **Evidencia:** panel/auth.mjs limitador() por clave "c:<correo>"; evidencia/probes.mjs: tras 5 fallos ajenos el correo queda bloqueado. Servicio gratuito se reinicia tras inactividad.
- **Causa raíz:** Bloqueo por cuenta sin distinción de origen; estado en memoria.
- **Impacto:** Denegación de acceso al personal; contadores reiniciados.
- **Solución propuesta:** Bloqueo por correo+IP con retraso progresivo en vez de bloqueo duro; con backend real, contadores en Redis/BD.
- **Módulos afectados:** panel/auth.mjs, panel/server.mjs
- **Dependencias:** H05
- **Complejidad:** Baja
- **Responsable técnico:** Backend
- **Criterio de aceptación:** Intentos desde otra IP no bloquean al administrador legítimo.
- **Pruebas necesarias:** Test en test/auth.mjs.

## H16 · P2 · Seguridad (dependencias)

- **Problema:** motor-reservas-github tiene 3 dependencias con avisos (1 alta, 2 moderadas), todas vía exceljs.
- **Evidencia:** pnpm audit --prod: unzipper <=0.12.3 (alta), uuid <11.1.1, glob <=14.0.5. exceljs solo se importa en apps/web/app/admin/exportar/route.ts (escritura).
- **Causa raíz:** Dependencias transitivas sin actualizar.
- **Impacto:** Bajo: el código vulnerable de unzipper es de lectura de ZIP y no se usa.
- **Solución propuesta:** Actualizar exceljs o forzar versiones con pnpm overrides; mantener dependabot.
- **Módulos afectados:** apps/web
- **Dependencias:** —
- **Complejidad:** Baja
- **Responsable técnico:** DevOps
- **Criterio de aceptación:** pnpm audit --prod sin avisos altos.
- **Pruebas necesarias:** Suite completa + exportación XLSX.

## H17 · P2 · Arquitectura (reutilización)

- **Problema:** El motor de referencia tiene la marca Corralco fija en el código del sitio y la organización por variable de entorno.
- **Evidencia:** grep -i corralco en apps/web/app: 42 apariciones en 15 archivos; apps/web/app/lib/api.ts:9 ORG_ID = process.env.DEMO_ORG_ID.
- **Causa raíz:** Construido para un solo cliente.
- **Impacto:** No sirve para otro establecimiento sin tocar código.
- **Solución propuesta:** Marca y textos por organización (organizations.features o tabla brand) y tenant por dominio.
- **Módulos afectados:** apps/web
- **Dependencias:** H13
- **Complejidad:** Media
- **Responsable técnico:** Frontend
- **Criterio de aceptación:** 0 apariciones de nombres de clientes en código; dos organizaciones servidas por una instancia.
- **Pruebas necesarias:** Test por organización.

## H18 · P2 · Motor de reservas / Operación

- **Problema:** No hay bloqueos por mantención ni limpieza de unidades (cabañas, fudres, piletas), ni reservas manuales del personal, ni grupos.
- **Evidencia:** Sin modelo en config.js ni en el panel (las "limpiezas" de Operación se derivan de reservas sintéticas).
- **Causa raíz:** Sin backend (H01).
- **Impacto:** El personal seguirá usando cuaderno/planillas; riesgo de vender una unidad fuera de servicio.
- **Solución propuesta:** Bloqueos por unidad y rango (motivo, responsable), reserva manual desde el panel con el mismo flujo e inventario, tareas de preparación por turno.
- **Módulos afectados:** Backend, panel
- **Dependencias:** H01, H03
- **Complejidad:** Media
- **Responsable técnico:** Backend + COO
- **Criterio de aceptación:** Una unidad bloqueada no aparece disponible; la reserva manual descuenta inventario.
- **Pruebas necesarias:** Integración y e2e del panel.

## H19 · P2 · Conversión

- **Problema:** No se pueden recuperar solicitudes abandonadas ni medir cuántas terminan en reserva: el contacto y la conversación quedan solo en WhatsApp.
- **Evidencia:** web/app.js no guarda datos (por diseño, sin datos personales); no hay estado de la solicitud.
- **Causa raíz:** Flujo por WhatsApp sin registro.
- **Impacto:** Se pierde la cifra más importante (solicitudes → reservas) y la posibilidad de recuperar abandonos.
- **Solución propuesta:** Con backend: código de solicitud en el mensaje de WhatsApp y registro de la solicitud (sin datos personales hasta consentimiento); al tener pago, correo de reserva pendiente con consentimiento.
- **Módulos afectados:** web/app.js, backend
- **Dependencias:** H01, H04, H10
- **Complejidad:** Media
- **Responsable técnico:** CMO + backend
- **Criterio de aceptación:** Tasa solicitud → reserva visible en el panel.
- **Pruebas necesarias:** e2e y conteos de prueba.

## H20 · P2 · Comercial / Revenue

- **Problema:** No hay cupones, paquetes (alojamiento + cabalgata), convenios ni venta cruzada en el flujo del huésped.
- **Evidencia:** web/config.js no modela cupones ni paquetes; el motor de referencia sí tiene coupons y promotions (migraciones 0008, 0011).
- **Causa raíz:** Alcance del sitio estático.
- **Impacto:** Ticket promedio menor; sin herramientas para temporada baja.
- **Solución propuesta:** Paquetes y cupones con vallas (anticipación, no reembolsable, días hábiles) y límites, aprobados por humano.
- **Módulos afectados:** Backend precios, sitio
- **Dependencias:** H01
- **Complejidad:** Media
- **Responsable técnico:** Revenue manager + backend
- **Criterio de aceptación:** Paquete y cupón aplicados en la cotización del servidor y auditados.
- **Pruebas necesarias:** Tests de cotización.

## H21 · P3 · Distribución

- **Problema:** Sin conexión con Booking, Airbnb u otras OTAs.
- **Evidencia:** docs/04 §7 lo planifica (iCal y luego Channex); nada construido.
- **Causa raíz:** Etapa posterior.
- **Impacto:** Gestión manual de calendarios si el cliente vende en OTAs.
- **Solución propuesta:** Fase 1 iCal solo para alojamiento; fase 2 channel manager con API.
- **Módulos afectados:** Backend
- **Dependencias:** H01, H03
- **Complejidad:** Media
- **Responsable técnico:** Integraciones
- **Criterio de aceptación:** Una reserva en OTA bloquea la fecha en el motor dentro del intervalo acordado.
- **Pruebas necesarias:** Pruebas con calendario de prueba.

## H22 · P3 · Marketing / IA

- **Problema:** Agentes de marketing y TI, reportes semanales y conectores de Ads solo están planificados.
- **Evidencia:** docs/04 "planificado, no construido".
- **Causa raíz:** Etapa posterior.
- **Impacto:** —
- **Solución propuesta:** Construir después del núcleo y la medición, con aprobación humana y bitácora.
- **Módulos afectados:** Nuevos
- **Dependencias:** H01, H10
- **Complejidad:** Media
- **Responsable técnico:** CMO + CTO
- **Criterio de aceptación:** Según ADR de agentes.
- **Pruebas necesarias:** Según ADR.

## H23 · P3 · UX / Accesibilidad

- **Problema:** Faltan sitio en inglés y portugués y prueba con lector de pantalla y con personas usuarias.
- **Evidencia:** docs/01 §10 P3; docs/02 §9 "Pendiente: prueba con lector de pantalla real".
- **Causa raíz:** Etapa posterior.
- **Impacto:** Turista extranjero y accesibilidad real sin validar.
- **Solución propuesta:** i18n por configuración; 5 pruebas con usuarios y VoiceOver.
- **Módulos afectados:** web/
- **Dependencias:** —
- **Complejidad:** Baja
- **Responsable técnico:** UX
- **Criterio de aceptación:** Selector de idioma; informe de pruebas con usuarios.
- **Pruebas necesarias:** e2e por idioma.
