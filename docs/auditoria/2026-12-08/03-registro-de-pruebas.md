# Registro de pruebas ejecutadas

08-dic-2026. Ambiente controlado: contenedor aislado con Node 22.23.5, Chrome sin cabeza y PostgreSQL 16 local. Producción solo se consultó en modo lectura (GET desde el navegador integrado del equipo de Matías); no se hicieron pruebas destructivas ni de carga contra Render. Salidas completas en `evidencia/`.

Estados: **OK** (resultado esperado), **FALLA** (difiere de lo esperado), **N/E** (no ejecutable porque la función no existe; se indica qué se verificó en su lugar).

## 1. Suites automáticas existentes

| Suite | Resultado | Evidencia |
| --- | --- | --- |
| Sitio y panel `npm test` (contraste, motor BI, login, e2e con axe) | OK · 168/168 (48 + 25 + 21 + 74) | `evidencia/salida-suites.txt` |
| `npm audit` sitio | OK · 0 vulnerabilidades | idem |
| Motor de referencia: typecheck, lint, test | OK · 8/8, 5/5, 110/110 | idem |
| `pnpm audit --prod` motor | FALLA · 1 alta, 2 moderadas (vía exceljs) → H16 | idem |

## 2. Escenarios pedidos

| # | Escenario | Esperado | Obtenido | Estado | Evidencia / corrección |
| --- | --- | --- | --- | --- | --- |
| 1 | Reserva exitosa | Reserva persistida y confirmada | No existe reserva. Se probó el flujo vigente: elegir producto, fechas y personas → resumen con valor referencial → mensaje de WhatsApp correcto | N/E (flujo vigente OK) | e2e "motor: disponible muestra total en CLP y envía por WhatsApp" · H01 |
| 2 | Pago exitoso y rechazado | Confirmación solo tras commit del backend | No hay pasarela | N/E | grep sin código Webpay · H02 |
| 3 | Dos clientes por la última unidad | 1 reserva, 1 "sin disponibilidad" | Ambos llegan a "Solicitud lista": el sitio no consulta inventario (apiUrl vacío) y el motor de referencia nunca descuenta `sold` | FALLA (por inspección de código) | `web/app.js` consultar(); `availability.controller.ts:163` · H03 |
| 4 | Solicitudes duplicadas | Una sola reserva por clave de idempotencia | No hay endpoint de reserva | N/E | H01, H02 |
| 5 | Corte de conexión durante la consulta | Mensaje claro, reintento y alternativa | Error accesible con "Reintentar" y "Enviar solicitud igual" | OK | e2e "motor: error del servidor permite reintentar o enviar igual" |
| 5b | Corte durante el pago | Reserva queda pendiente y se concilia | No hay pago | N/E | H02 |
| 6 | Modificación de reserva | Cambio con recálculo y auditoría | No existe | N/E | H01 |
| 7 | Cancelación y devolución | Según política publicada | No existe ni hay política | N/E | H01, H04 |
| 8 | Bloqueo por mantención | Unidad no disponible | No existe | N/E | H18 |
| 9 | Cambio de tarifas | Nuevo precio en la cotización, con límites | Cambiar `config.js` cambia la cotización; precio dinámico respeta piso/techo 0,85–1,30 y redondeo | OK | e2e "precio dinámico…", test/bi "precio dentro de 0,85–1,30" |
| 9b | Aprobación de tarifa auditada | Registro compartido e inmutable | Se guarda solo en localStorage del navegador | FALLA | `panel/app.js:12-13` · H07 |
| 10 | Acceso sin sesión al panel | Redirección al login | /admin, /admin/app.js, /admin/datos.js → 303 /ingresar (local y producción) | OK | test/auth.mjs; navegador en producción |
| 10b | Lectura de archivos del servidor (path traversal) | 403/404 | `/..%2fpanel%2fserver.mjs` 403, `/%2e%2e/panel/auth.mjs` 404, `/ds/..%2f..%2fpackage.json` 403, `/admin/..%2fauth.mjs` 303 | OK | `evidencia/salida-probes.txt` |
| 10c | Fuerza bruta concurrente | Máximo 5 intentos, luego 429 | 100 intentos simultáneos procesados; la clave correcta en el intento 78 entró; recién el siguiente recibió 429 | FALLA | `evidencia/race.mjs`, `salida-race.txt` · H05 |
| 10d | Cookie tras cerrar sesión | 303 al login | 200, el panel sigue abierto | FALLA (riesgo aceptado en ADR-C06) | `salida-probes.txt` · H06 |
| 10e | Bloqueo del administrador por terceros | No debería bloquearse desde otro origen | 5 fallos ajenos bloquean su correo 15 min | FALLA | `salida-probes.txt` · H15 |
| 10f | Permisos por rol | Personal sin acceso a secciones no asignadas | El panel tiene un solo rol (administrador) | N/E | El motor de referencia sí tiene permisos por sección (tests de auth.e2e) |
| 11 | Recuperación de datos | Restaurar respaldo | No hay base de datos. Se respaldó el código: bundles git de ambos repos, SHA-256 y clonado de prueba (HEAD 601cc19 con 224 archivos y 5f3f0f7 con 120) | OK (código) · N/E (datos) | `/mnt/project-files/auditoria-2026-12-08/respaldo/SHA256SUMS` |
| 12 | Uso desde móvil | Sin desplazamiento horizontal, táctiles ≥ 44 px, accesible | Cumple en sitio y panel a 390 px | OK | e2e móvil (5 casos) |
| 13 | Aumento de usuarios simultáneos | Respuestas correctas sin errores | Local: 500 GET concurrentes a `/` OK en 392 ms; a CSS en 122 ms. Producción no se sometió a carga (prohibido). Producción en frío: 503 "Application loading" y luego login tras 10–20 s | OK local · FALLA disponibilidad en frío | `salida-probes.txt`; observación en navegador · H09 |
| 14 | Costo de CPU por intento de login | Acotado | 80–104 ms de CPU por intento (PBKDF2 600.000) | OK, pero amplifica H05 | `salida-probes.txt` |

## 3. Verificaciones en producción (solo lectura)

| Verificación | Resultado |
| --- | --- |
| Sitio responde | 200, HTTP/2, Brotli, HTML 4,7 KB transferido, respuesta ~445 ms, carga completa ~2,2 s (una medición) |
| Cabeceras | CSP estricta y HSTS con preload presentes |
| SEO | robots.txt 404, sitemap.xml 404, sin canonical, sin JSON-LD, og:image relativa (H14) |
| Panel | Suspendido al primer acceso (503) y luego login solo con correo y clave (H05, H09) |

## 4. No ejecutado y por qué

- Pruebas de carga y de seguridad activas contra Render: prohibidas por el protocolo (producción).
- Pago, reserva, modificación, cancelación, reembolso, idempotencia, bloqueos: la función no existe.
- Prueba con lector de pantalla real y con personas: requiere personas usuarias (H23).
