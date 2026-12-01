# ADR-C03 Sitio público estático separado del motor

Estado: Aceptado · Fecha: 2026-12-01

Contexto: el cliente no tiene web (solo Instagram). El sitio del motor hoy lleva marca Corralco y depende de un servicio que en plan gratuito se suspende.

Decisión: sitio HTML/CSS/JS sin dependencias ni backend, publicado como Render Static Site (CDN, gratis). La solicitud se arma en el navegador y se envía al WhatsApp del cliente (o Instagram si no hay número). Enlaza al motor cuando esté listo (`motorUrl`).

Consecuencias: costo cero, carga rápida, superficie de ataque mínima, sin datos personales en servidores propios. No hay medición del embudo en el sitio estático: se recupera al enlazar el motor.
