# Design System Cañón del Blanco — decisiones

Versión 1.0 · 01-dic-2026 · Código: `web/ds/` · Guía viva: `/design-system.html` (claro y oscuro).

Cada decisión indica su razón en cuatro ejes: **UX**, **conversión**, **rendimiento** y **marca**.

## 1. Identidad

Concepto: *basalto, bosque, agua termal y vapor*. El lugar es el producto, así que la interfaz se retira y deja el protagonismo a la fotografía. Logotipo: monograma de dos paredes de cañón, el río al fondo y dos columnas de vapor, dibujado a trazo (sin relleno) para que funcione a 16 px y en un color. Es una **propuesta**: validar con el cliente o reemplazar por su logo.

Qué evitamos y por qué: rejillas de tarjetas (el alojamiento se presenta en filas editoriales foto + texto, como una revista: más lectura, menos ruido), degradados decorativos (el único degradado es funcional: oscurece la base de la foto para que el título cumpla contraste), sombras fuertes (una sola sombra sutil, solo en lo que flota: barra de reserva y popovers), textos de relleno (cada texto informa algo verificable; no se inventaron servicios).

## 2. Color

| Rol | Claro | Oscuro (admin) | Uso |
| --- | --- | --- | --- |
| Texto | Basalto `#1C2320` | `#E7E4DD` | Texto principal |
| Marca | Coihue `#26402F` | `#8CC7A8` | Selección, pie, botones de marca |
| Acción | Raulí `#9A4A24` | `#E59A6C` | Solo la acción principal de cada vista |
| Enlace y foco | Termal `#1F5F5A` | `#7CC4BE` | Enlaces y anillo de foco |
| Secundario | Ceniza `#5A615C` | `#A3AAA4` | Ayudas y notas |
| Fondo | Vapor `#F6F3EE` | `#141917` | Fondo cálido, menos fatiga que blanco puro |

UX y conversión: un único color de acción (raulí, cálido, de la madera de las fotos) hace evidente qué pulsar; nunca se usa como decoración. Marca: verdes y basalto del bosque y la roca del cañón; nada de turquesas de resort genérico. Accesibilidad: los componentes usan **roles**, no colores; el modo oscuro solo reasigna roles. 48 de 48 pares verificados ≥ 4,5:1 (texto) y ≥ 3:1 (bordes y foco) por `test/contrast.mjs`.

## 3. Tipografía

**Young Serif** para títulos (carácter, calidez, presencia en móvil) y **Atkinson Hyperlegible** para texto, formularios y datos, diseñada por el Braille Institute para baja visión: distingue I, l, 1 y 0, O, crítico en fechas, montos y códigos de reserva. Ambas OFL, autoalojadas: 41 KB en total, `font-display: swap`, sin peticiones a terceros (rendimiento y privacidad). Escala modular 1,25; texto base 17 px; medida máxima 62 caracteres; cifras tabulares en tablas y calendario.

## 4. Espaciado y forma

Base 4 px (4, 8, 12, 16, 24, 32, 48, 64, 96). Radios pequeños (4 y 8 px): sobrio y arquitectónico, coherente con la madera recta de las construcciones. Objetivo táctil mínimo 44 px (WCAG 2.5.8 exige 24 px; usamos el estándar más exigente porque la mayoría de las reservas de turismo llega desde Instagram en móvil).

## 5. Iconografía

21 íconos propios en un sprite SVG (`ds/icons.svg`): retícula 24, trazo 1,5, extremos redondeados, sin relleno. Siempre con texto al lado (el ícono apoya, no reemplaza) y `aria-hidden`. No se usan logos de terceros (WhatsApp se representa con un globo de conversación genérico).

## 6. Componentes

Botones (acción, marca, discreto, deshabilitado, cargando), campo, selector, área de texto, selector de cantidad, segmentado, alertas (confirmación, aviso, error), insignias de estado, esqueleto de carga, aviso breve (toast), panel, popover, **calendario de rango o día único**, tabla, gráfico de barras SVG, KPIs, cabecera con menú móvil. Todos en `ds/components.css`; el sitio solo agrega composición (`site.css`).

Calendario: dos meses en escritorio y uno en móvil; teclado completo (flechas, Inicio, Fin, RePág, AvPág, Enter, Escape); anuncia selección y noches por región viva; impide rangos que cruzan fechas no disponibles; modo día único para termas. Hecho a medida porque el `input type=date` nativo no permite rangos ni marcar días sin disponibilidad, que es la información que más influye en la conversión.

## 7. Estados, microinteracciones y movimiento

Carga: esqueleto con la forma del resultado y botón ocupado (`aria-busy`), nunca pantalla en blanco. Error: texto + ícono + color, enlazado con `aria-describedby`, foco al primer campo con error y opción de **seguir sin el motor** (la venta no se pierde por una falla técnica). Sin disponibilidad: alternativas de otra unidad en un clic. Confirmación: marca que se dibuja y enlace para reabrir el mensaje. Movimiento funcional y breve (120 a 220 ms), solo opacidad y desplazamiento de 6 px; todo se desactiva con `prefers-reduced-motion`.

## 8. Responsive y rendimiento

Móvil primero. Imágenes WebP con respaldo JPEG en 800 y 1600 px (`srcset`), carga diferida fuera de la primera pantalla y `fetchpriority=high` en la portada. Sin frameworks ni dependencias en producción: HTML, CSS, JS e íconos suman 55 KB sin comprimir (~16 KB con gzip), más 41 KB de fuentes. CSP estricta sin estilos ni scripts en línea.

## 9. Accesibilidad WCAG 2.2 AA (verificado)

axe-core 4.10 con etiquetas wcag2a, wcag2aa, wcag21aa y wcag22aa en 9 estados (portada, calendario abierto, huéspedes abierto, confirmación, móvil con menú, sin disponibilidad, guía clara y oscura): **0 violaciones**. Además: enlace para saltar al contenido, foco visible de 3 px, orden de foco lógico, Escape cierra y devuelve el foco, sin desplazamiento horizontal a 390 px. Pendiente: prueba con lector de pantalla real (VoiceOver) y con personas usuarias.

## 10. Contrato con el motor (a implementar)

El sitio funciona hoy sin motor (solicitud por WhatsApp o Instagram). Al definir `apiUrl` en `config.js` consulta:

`GET {apiUrl}/v1/availability?type=LODGE3|CAB2|CAB4|TERMAS&from=AAAA-MM-DD&to=AAAA-MM-DD&adults=n&children=n`
→ `200 { "available": bool, "units": int, "total": { "amount": int, "currency": "CLP" } }` (monto entero en la unidad mínima).

Al activarlo hay que agregar el origen del motor a `connect-src` en la CSP de `render.yaml`.

## 11. Pendiente del cliente

Logo propio (o aprobar la propuesta), fotos profesionales de **termas** e interiores terminados (las actuales son de obra), WhatsApp, dirección, tarifas y políticas.
