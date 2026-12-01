# ADR-C05 · Centro de Dirección como módulo estático con motor de indicadores determinista

Estado: aceptado (01-dic-2026) · puntos 1 y "sin login" reemplazados por ADR-C06 (el panel pasa a `panel/` con login) · Contexto: presentación comercial del motor de reservas.

## Contexto

No existe aún base de datos de reservas ni pagos (H1 del documento maestro). Se necesita un backoffice de dirección e inteligencia para Termas Cañón del Blanco con datos coherentes y sin costo de infraestructura.

## Decisión

1. El backoffice vive en `web/admin/` del mismo sitio estático (Render Static, gratis), con la CSP estricta existente y sin dependencias de terceros.
2. Una sola fuente: el catálogo, las unidades, los turnos y las tarifas reales se leen de `web/config.js` y `web/precios.js` (los mismos del sitio). `datos.js` genera con semilla fija solo lo que aún no existe (reservas, clientes, embudo, presupuesto), valorizado con esas tarifas reales. Termas se modelan por turno y alojamiento por noche (ADR-C02). `motor.js` concentra todas las fórmulas (ocupación, ADR, RevPAR, GOP, pronóstico, precio dinámico, hallazgos). Las vistas solo leen del motor.
3. La inteligencia es determinista: reglas con evidencia y supuestos visibles. La IA generativa es opcional y solo redactaría sobre agregados (ADR-0009 del motor de referencia). Nada cambia precios sin aprobación humana.
4. Exportación CSV y XLSX propia (ZIP sin compresión), sin librerías.
5. Marketing (GA4, Google Ads, Meta) queda marcado como **simulado** hasta conectar sus API.

## Consecuencias

- Costo de operación cero y demo reproducible (mismas cifras siempre).
- Al llegar la API real, se reemplaza `datos.js` por llamadas a la API con el mismo contrato (`reservas`, `huespedes`, `embudo`, `presupuesto`); `motor.js` puede migrar al servidor sin cambiar fórmulas.
- Limitación aceptada: sin login. La página no contiene datos personales reales (solo el catálogo público) y lleva `noindex`. Antes de usar datos reales se exige autenticación con TOTP (ADR-0014 del motor de referencia).
