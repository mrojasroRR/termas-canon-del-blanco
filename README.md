# Termas Cañón del Blanco — motor de reservas y sitio web

Proyecto propio de Termas Cañón del Blanco (Curacautín): sitio público, Design System y, en la siguiente etapa, el motor de reservas ajustado a su operación. Diseñado para poder ofrecerse después a otros alojamientos por configuración.

Inventario: 5 habitaciones triples (lodge), 4 cabañas para 2, 1 cabaña para 4, 33 espacios termales.

| Carpeta | Contenido |
| --- | --- |
| `web/` | Sitio público estático. `web/config.js` es lo único que se edita por cliente |
| `web/ds/` | Design System: tokens, componentes, calendario, íconos. Guía viva en `/design-system.html` |
| `test/` | Contraste WCAG, e2e en Chrome con axe-core, servidor local con la CSP de producción |
| `docs/` | Documento maestro, Design System, ADR. `docs/archivo/` guarda lo descartado |
| `render.yaml` | Blueprint de Render (sitio estático) |

## Probar

```
npm install          # solo instala axe-core para las pruebas
npm test             # contraste + e2e (requiere Node 22 y google-chrome)
npm run serve        # http://127.0.0.1:8080
```

## Pendiente del cliente

WhatsApp, dirección, tarifario, políticas de cancelación y de termas, logo, fotos profesionales de termas e interiores.
