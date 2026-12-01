# ADR-C04 Design System propio, sin frameworks

Estado: Aceptado · Fecha: 2026-12-01

Contexto: el sitio debe ser rápido en móvil (tráfico desde Instagram), accesible AA, con identidad propia y reutilizable en el futuro panel de administración.

Decisión: Design System en CSS con variables (tokens por roles, tema oscuro por reasignación), componentes en CSS + JS sin dependencias y calendario propio. Sin Tailwind, Bootstrap ni librerías de UI: evitan el aspecto de plantilla, agregan peso y no resuelven el calendario de rango con disponibilidad.

Consecuencias: 16 KB con gzip para el sitio; mantenimiento a cargo del equipo; el panel de administración debe usar los mismos tokens y componentes. Accesibilidad y contraste se verifican en CI con `npm test`.
