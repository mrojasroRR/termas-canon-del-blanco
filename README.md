# Termas Cañón del Blanco — Prototipo de reserva directa

Cliente piloto de la plataforma SaaS de reservas e inteligencia (`mrojasroRR/motor-reservas-github`).
Este repositorio guarda **solo lo propio del cliente**: no copia ni modifica la plataforma.

| Carpeta | Contenido |
| --- | --- |
| `web/` | Sitio público estático (HTML/CSS/JS, sin dependencias). Editar `web/config.js` |
| `tenant/` | Alta del cliente como organización en la plataforma (SQL idempotente) |
| `docs/` | Documento maestro, ADR, riesgos, backlog, costos, pruebas |
| `render.yaml` | Blueprint de Render para el sitio |

Inventario: 5 habitaciones triples (lodge), 4 cabañas para 2, 1 cabaña para 4, 33 unidades de termas.

## Probar

```
node web/test/e2e.mjs                         # requiere Node 22 y google-chrome
psql "$DATABASE_ADMIN_URL" -f tenant/seed-canon-del-blanco.sql   # sobre la base del motor ya migrada
```

## Pendiente del cliente

WhatsApp, dirección y ruta, tarifario, política de cancelación, condiciones de termas, autorización de fotos y logo.
