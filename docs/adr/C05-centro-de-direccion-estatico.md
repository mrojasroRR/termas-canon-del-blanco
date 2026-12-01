# ADR-C05 · Centro de Dirección como módulo estático con motor de indicadores determinista

Estado: aceptado (01-dic-2026) · Contexto: presentación comercial del motor de reservas.

## Contexto

No existe aún base de datos de reservas ni pagos (H1 del documento maestro). Se necesita demostrar un backoffice de dirección e inteligencia con datos coherentes, sin costo de infraestructura y sin mezclar datos reales de Cañón del Blanco.

## Decisión

1. El backoffice vive en `web/admin/` del mismo sitio estático (Render Static, gratis), con la CSP estricta existente y sin dependencias de terceros.
2. Una sola fuente: `datos.js` genera con semilla fija un hotel ficticio (Lodge Andino Demo). `motor.js` concentra todas las fórmulas (ocupación, ADR, RevPAR, GOP, pronóstico, precio dinámico, hallazgos). Las vistas solo leen del motor.
3. La inteligencia es determinista: reglas con evidencia y supuestos visibles. La IA generativa es opcional y solo redactaría sobre agregados (ADR-0009 del motor de referencia). Nada cambia precios sin aprobación humana.
4. Exportación CSV y XLSX propia (ZIP sin compresión), sin librerías.
5. Marketing (GA4, Google Ads, Meta) queda marcado como **simulado** hasta conectar sus API.

## Consecuencias

- Costo de operación cero y demo reproducible (mismas cifras siempre).
- Al llegar la API real, se reemplaza `datos.js` por llamadas a la API con el mismo contrato (`reservas`, `huespedes`, `embudo`, `presupuesto`); `motor.js` puede migrar al servidor sin cambiar fórmulas.
- Limitación aceptada: sin login. La página no contiene datos reales y lleva `noindex`. Antes de usar datos reales se exige autenticación con TOTP (ADR-0014 del motor de referencia).
