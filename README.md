# Termas Cañón del Blanco — motor de reservas y sitio web

Proyecto propio de Termas Cañón del Blanco (Curacautín): sitio público, Design System y, en la siguiente etapa, el motor de reservas ajustado a su operación. Diseñado para poder ofrecerse después a otros alojamientos por configuración.

Inventario: 5 habitaciones del lodge (hasta 3 personas), 4 cabañas para 2, 1 cabaña para 4, camping y 33 unidades termales en tres sectores (La Vaca, El Toro, Piletas), con 3 turnos diarios. Cabalgatas. Precios en `web/config.js` (catálogo 2025).

| Carpeta | Contenido |
| --- | --- |
| `web/` | Sitio público estático. `web/config.js` es lo único que se edita por cliente |
| `panel/` | Centro de Dirección (backoffice de inteligencia) con login de administradores (ADR-C06), fuera del sitio público: catálogo y tarifas reales de `config.js`, reservas y clientes sintéticos. Ver `docs/03-centro-de-direccion.md` |
| `web/ds/` | Design System: tokens, componentes, calendario, íconos. Guía viva en `/design-system.html` |
| `test/` | Contraste WCAG, e2e en Chrome con axe-core, servidor local con la CSP de producción |
| `docs/` | Documento maestro, Design System, ADR. `docs/archivo/` guarda lo descartado |
| `render.yaml` | Blueprint de Render (sitio estático) |

## Probar

```
npm install          # solo instala axe-core para las pruebas
npm test             # contraste + motor BI + e2e (requiere Node 22 y google-chrome)
npm run serve        # http://127.0.0.1:8080 · Centro de Dirección en /admin/ (sin login, solo desarrollo)
SESSION_SECRET=$(openssl rand -hex 32) npm run panel   # panel con login en :8081 · crear administrador en /alta
```

## Pendiente del cliente

Ver `docs/02-design-system.md` §12.
