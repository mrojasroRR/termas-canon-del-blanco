// Genera los PDF comerciales desde la misma configuración del sitio (web/config.js), para que
// tarifario, sitio y motor nunca difieran. Uso: node tools/pdf-comercial.mjs  (requiere google-chrome)
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

const raiz = new URL('../', import.meta.url).pathname;
const ctx = { window: {} }; ctx.window.window = ctx.window; vm.createContext(ctx);
vm.runInContext(readFileSync(raiz + 'web/config.js', 'utf8'), ctx);
vm.runInContext(readFileSync(raiz + 'web/precios.js', 'utf8'), ctx);
const C = ctx.window.CDB_CONFIG, P = ctx.window.Precios, U = C.productos;
const clp = (n) => P.clp(n);
const fecha = '1 de diciembre de 2026';
const logo = 'data:image/svg+xml;base64,' + readFileSync(raiz + 'web/img/logo/insignia.svg').toString('base64');
const fuente = (f) => `url(data:font/woff2;base64,${readFileSync(raiz + 'web/fonts/' + f).toString('base64')})`;

const css = `
@font-face{font-family:YS;src:${fuente('young-serif-400.woff2')}}
@font-face{font-family:AH;src:${fuente('atkinson-400.woff2')}}@font-face{font-family:AH;font-weight:700;src:${fuente('atkinson-700.woff2')}}
@page{size:A4;margin:16mm 16mm 18mm}
body{font:10.5pt/1.5 AH,sans-serif;color:#1C2320;margin:0}
h1,h2,h3{font-family:YS,serif;font-weight:400;color:#0F4560;line-height:1.15;margin:0 0 6pt}
h1{font-size:22pt}h2{font-size:14pt;margin-top:16pt;border-top:1px solid #D9D2C5;padding-top:10pt}h3{font-size:11.5pt;margin-top:10pt}
p{margin:0 0 6pt}ul{margin:0 0 6pt;padding-left:14pt}li{margin:2pt 0}
.head{display:flex;align-items:center;gap:12pt;margin-bottom:8pt}.head img{width:58pt;height:58pt}
.muted{color:#5A615C}.small{font-size:9pt}
table{width:100%;border-collapse:collapse;margin:4pt 0 8pt;font-size:9.5pt;break-inside:avoid}
th,td{padding:3.5pt 6pt;border-bottom:1px solid #E7E1D6;text-align:left}thead th{background:#F6F3EE;font-size:8.5pt;text-transform:uppercase;letter-spacing:.04em}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.chg{color:#9A4A24;font-weight:700}.box{background:#F6F3EE;border-left:3pt solid #0F4560;padding:6pt 9pt;margin:6pt 0;break-inside:avoid}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:0 16pt}section{break-inside:avoid}
`;
const doc = (titulo, cuerpo) => `<!doctype html><html lang="es-CL"><head><meta charset="utf-8"><title>${titulo}</title><style>${css}</style></head><body>${cuerpo}</body></html>`;
const filas = (k) => U[k].precios.map((r) => `<tr><td>${r.t}</td><td class="n">${clp(r.monto)}${r.pp ? ' c/u' : ''}</td></tr>`).join('');

/* ------------------------------ Tarifario ------------------------------ */
const camping = () => {
  const ns = [1, 2, 3, 4, 5], cambiados = { '1-4': 135000, '1-5': 121500, '4-5': 650000 };
  return `<table><thead><tr><th>Personas</th>${ns.map((n) => `<th class="n">${n} noche${n > 1 ? 's' : ''}</th>`).join('')}</tr></thead><tbody>${[1, 2, 3, 4, 5, 6]
    .map((p) => `<tr><td>${p}</td>${ns.map((n) => { const m = P.cotizar(U.CAMPING, p, n, 0).monto; return `<td class="n${cambiados[p + '-' + n] ? ' chg' : ''}">${clp(m)}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
};
const tarifario = doc('Tarifario Valle Termal Cañón del Blanco', `
<div class="head"><img src="${logo}" alt=""><div><h1>Tarifario 2025–2026</h1><p class="muted">Valle Termal Cañón del Blanco · Curacautín, La Araucanía · versión corregida ${fecha}</p></div></div>
<p class="small muted">Valores en pesos chilenos. Base: catálogo V2.0 (feb-2025), vigente según el cliente. <span class="chg">En color</span>: valores nuevos o corregidos. Niños y grupos grandes: consultar. Reservas por WhatsApp ${C.whatsappVisible}.</p>

<h2>Termas por el día</h2>
<p>Turnos: ${C.horariosTermas.join(' · ')}. Incluye una unidad termal de uso exclusivo, acceso a todo el valle (senderos, miradores, pozones, géiser, picnic) y un jabón termal Trawe por persona.</p>
<div class="grid">
<section><h3>La Vaca · fudre</h3><table><tbody>${filas('VACA_FUDRE')}</tbody></table></section>
<section><h3>La Vaca · cajón</h3><table><tbody>${filas('VACA_CAJON')}</tbody></table></section>
<section><h3>El Toro · fudre</h3><table><tbody>${filas('TORO_FUDRE')}</tbody></table></section>
<section><h3>Piletas termales</h3><table><tbody>${filas('PILETA')}</tbody></table></section>
</div>

<h2>Alojamiento con termas</h2>
<p>Incluye acceso a las termas todos los días y a todo el valle. Lodge y cabañas incluyen desayuno.</p>
<div class="grid">
<section><h3>Lodge de montaña · habitación</h3><table><tbody>${filas('LODGE')}</tbody></table></section>
<section><h3>Cabaña para dos</h3><table><tbody>${filas('CAB2')}</tbody></table>
<h3>Cabaña para cuatro <span class="chg small">nuevo</span></h3><table><tbody>${[2, 3, 4].map((p) => `<tr><td>${p} personas · 1 noche</td><td class="n chg">${clp(P.cotizar(U.CAB4, p, 1, 0).monto)}</td></tr><tr><td>${p} personas · 2 noches</td><td class="n chg">${clp(P.cotizar(U.CAB4, p, 2, 0).monto)}</td></tr>`).join('')}</tbody></table></section>
</div>
<section><h3>Camping · valor total</h3>${camping()}<p class="small muted">Una semana: un día gratis (condición del catálogo).</p></section>

<h2>Cabalgatas</h2>
<table><thead><tr><th>Ruta</th><th class="n">1 a 2 personas</th><th class="n">3 o más, por persona</th></tr></thead><tbody>
${['CAB_DESCAMPADA', 'CAB_SENALADA', 'CAB_CAMPEADA'].map((k) => `<tr><td>${U[k].nombre.replace('Cabalgata ', '')}</td><td class="n">${clp(U[k].precios[0].monto)}</td><td class="n">${clp(U[k].precios[1].monto)}</td></tr>`).join('')}
</tbody></table>
<p class="small muted">Incluyen guía, casco, polainas y un jabón termal Trawe.</p>
`);

/* ------------------------------ Fundamento ------------------------------ */
const ppn = (k, p, n) => P.cotizar(U[k], p, n, 0).monto / p / n;
const comp = [['Lodge single', 'LODGE', 1], ['Lodge doble', 'LODGE', 2], ['Lodge triple', 'LODGE', 3], ['Cabaña para dos', 'CAB2', 2], ['Cabaña para cuatro (4 pers.)', 'CAB4', 4], ['Camping 2 personas', 'CAMPING', 2], ['Camping 4 personas', 'CAMPING', 4]];
const dynEj = JSON.parse(JSON.stringify(C.dinamica)); dynEj.activa = true;
const ej = [['Cabaña para dos, 1 noche, viernes 15-ene-2027', 'CAB2', 2, 1, '2027-01-15'], ['Cabaña para dos, 1 noche, martes 13-abr-2027', 'CAB2', 2, 1, '2027-04-13'], ['Cabaña para dos, vie+sáb 16-abr-2027', 'CAB2', 2, 2, '2027-04-16'], ['Pileta pareja, sábado 16-ene-2027', 'PILETA', 2, 1, '2027-01-16'], ['Pileta pareja, martes 13-abr-2027 reservada el mismo día', 'PILETA', 2, 1, '2027-04-13', '2027-04-13']];
const fundamento = doc('Fundamento comercial de tarifas · Cañón del Blanco', `
<div class="head"><img src="${logo}" alt=""><div><h1>Fundamento comercial de tarifas</h1><p class="muted">Dirección Comercial · Valle Termal Cañón del Blanco · ${fecha}</p></div></div>

<div class="box"><strong>Resumen.</strong> Se mantienen los precios del catálogo 2025 (vigentes según el cliente). Se corrigen tres valores incoherentes del camping, se fija el precio de la cabaña para cuatro de forma proporcional a la cabaña para dos y se deja listo un esquema de precio dinámico, desactivado hasta su aprobación. Todos los valores viven en un único archivo de configuración: el sitio, este documento y el tarifario se generan desde ahí, por lo que corregir un precio es editar un número.</div>

<h2>1. Correcciones al catálogo</h2>
<h3>Camping</h3>
<p>Regla aplicada: el total debe subir con cada noche y con cada persona, y cada noche adicional debe costar igual o menos que la anterior (descuento por estadía creciente). El catálogo violaba la regla en tres celdas:</p>
<table><thead><tr><th>Celda</th><th class="n">Catálogo</th><th class="n">Corregido</th><th>Motivo</th></tr></thead><tbody>
<tr><td>1 persona · 4 noches</td><td class="n">${clp(135000)}</td><td class="n chg">${clp(180000)}</td><td>Era menor que 3 noches (${clp(150000)}). Noche marginal de ${clp(30000)}, siguiendo la serie 50.000 → 40.000 → 30.000.</td></tr>
<tr><td>1 persona · 5 noches</td><td class="n">${clp(121500)}</td><td class="n chg">${clp(200000)}</td><td>Era menor que 4 noches. Noche marginal de ${clp(20000)}.</td></tr>
<tr><td>4 personas · 5 noches</td><td class="n">${clp(650000)}</td><td class="n chg">${clp(640000)}</td><td>La 5.ª noche (${clp(110000)}) costaba más que la 4.ª (${clp(105000)}). Se iguala la tendencia: ${clp(100000)}.</td></tr>
</tbody></table>
<p>La coherencia queda verificada por una prueba automática sobre toda la tabla (30 celdas).</p>

<h3>Cabaña para cuatro</h3>
<p>Criterio pedido: proporcional al valor persona-noche de la cabaña para dos (${clp(85000)} la primera noche y ${clp(67500)} por noche en estadías de 2 noches). Resultado: <strong>${clp(340000)}</strong> una noche y <strong>${clp(540000)}</strong> dos noches para 4 personas; con 2 o 3 personas se cobra por persona.</p>
<table><thead><tr><th>Producto</th><th class="n">Persona-noche, 1 noche</th><th class="n">Persona-noche, 2 noches</th></tr></thead><tbody>
${comp.map(([n, k, p]) => `<tr><td>${n}</td><td class="n">${clp(ppn(k, p, 1))}</td><td class="n">${clp(ppn(k, p, 2))}</td></tr>`).join('')}
</tbody></table>
<p><strong>Observación.</strong> La familia de cuatro paga ${clp(85000)} por persona en la cabaña y ${clp(60000)} en una triple del lodge. Si la cabaña para cuatro no se llena, recomiendo probar ${clp(300000)} por noche para cuatro (${clp(75000)} por persona): sigue sobre el lodge, premia la privacidad y es el precio más visible para el segmento familias. Se deja como opción, no aplicada.</p>

<h2>2. Lectura de la estructura de precios</h2>
<ul>
<li><strong>Las termas incluidas son el mayor valor de la estadía.</strong> Una noche en cabaña para dos (${clp(170000)}) incluye dos días de termas; dos turnos de fudre para pareja comprados aparte suman ${clp(120000)}. Hay que comunicarlo así: «2 días de termas incluidos». Ya está destacado en el sitio.</li>
<li><strong>Riesgo de canibalización.</strong> La habitación doble del lodge (${clp(130000)} con dos días de termas) cuesta menos que dos turnos de pileta para pareja comprados por separado (${clp(140000)}). Para el visitante de día que repite, alojarse sale más barato. Es una buena palanca de conversión a pernoctación, pero hay que confirmar qué significa «acceso a las termas» para huéspedes: si incluye una unidad exclusiva por turno, cada huésped consume inventario termal.</li>
<li><strong>Capacidad.</strong> 33 unidades × 3 turnos = 99 unidades-turno por día. Reparto provisorio proporcional: La Vaca fudre 9, La Vaca cajón 8, El Toro fudre 8, Piletas 8 (pendiente de confirmar). El motor debe reservar una cuota de turnos para huéspedes alojados antes de vender pases de día.</li>
<li><strong>Grupos.</strong> El precio por adulto de ${clp(24000)} desde la 3.ª persona hace que el grupo de 3 pague ${clp(72000)} frente a ${clp(60000)} de la pareja: progresión correcta, sin incentivo a dividir grupos.</li>
</ul>

<h2>3. Estadías largas y precio en el sitio</h2>
<p>El sitio no publica tablas de precios: el huésped elige opción, fechas y personas y el buscador calcula el valor. Para estadías más largas que el catálogo (hasta el tope de 10 noches) se suma, por cada noche extra, el valor de la última noche adicional publicada, que ya incorpora el descuento por estadía. Ejemplos sin precio dinámico, 10 noches: lodge doble $850.000 (80.000 por noche extra); camping 1 persona $300.000 (20.000 por noche extra); cabaña para cuatro $2.140.000. El buscador acepta hasta 10 noches por reserva; estadías más largas se atienden por WhatsApp, donde conviene ofrecer una tarifa negociada.</p>
<h2>3b. Precio dinámico (listo, desactivado)</h2>
<p>Cada noche o día toma el producto de sus factores, acotado entre ${dynEj.min} y ${dynEj.max} del precio base, redondeado a ${clp(dynEj.redondeo)}. Reglas propuestas:</p>
<table><thead><tr><th>Regla</th><th>Aplica a</th><th class="n">Factor</th></tr></thead><tbody>
${C.dinamica.reglas.map((r) => `<tr><td>${r.nombre}</td><td>${r.tipo === 'temporada' ? r.desde.split('-').reverse().join('/') + ' al ' + r.hasta.split('-').reverse().join('/') : r.tipo === 'dias' ? 'noches/días ' + r.dias.map((d) => ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d]).join(', ') + (r.fuera ? ', fuera de temporada' : '') : 'reserva con ' + r.maxDias + ' día o menos de anticipación'}${r.grupos ? ' · ' + r.grupos.join(', ') : ''}</td><td class="n">${r.factor < 1 ? '−' : '+'}${Math.round(Math.abs(r.factor - 1) * 100)} %</td></tr>`).join('')}
</tbody></table>
<table><thead><tr><th>Ejemplo con reglas activas</th><th class="n">Base</th><th class="n">Dinámico</th></tr></thead><tbody>
${ej.map(([n, k, p, no, d, hoy]) => { const q = P.cotizar(U[k], p, no, 0, d, hoy || '2026-12-01', dynEj); return `<tr><td>${n}</td><td class="n">${clp(q.base)}</td><td class="n">${clp(q.monto)}</td></tr>`; }).join('')}
</tbody></table>
<p><strong>Por qué así.</strong> La demanda de termas en Chile se concentra en fines de semana, verano, vacaciones de invierno y Fiestas Patrias, y cae en media semana de temporada baja; las reglas mueven precio en esas mismas fechas. Los factores son moderados (techo +30 %, piso −15 %) para no romper la confianza del cliente habitual de Instagram, y el redondeo a mil conserva precios «limpios». El descuento de último minuto solo aplica a termas de día: un turno vacío no se recupera.</p>
<p><strong>Cuándo activarlo.</strong> Tras 8 semanas midiendo ocupación por turno y solicitudes por fecha. Los factores se ajustan con datos, no con intuición: si un sábado de verano se llena con más de 14 días de anticipación, el factor sube; si un martes queda bajo 30 %, baja. Cada cambio de factor debe quedar aprobado y registrado.</p>

<h2>4. Políticas recomendadas (por validar con el cliente)</h2>
<ul>
<li>Confirmación con abono del 50 % (transferencia hoy; Webpay cuando exista el motor).</li>
<li>Cancelación: más de 7 días, devolución total; entre 7 días y 48 h, 50 %; menos de 48 h, sin devolución. Cierre de camino o alerta climática: reprogramación sin costo.</li>
<li>Niños: hoy «consultar». Propuesta: 0 a 3 años gratis, 4 a 12 años 50 % del valor por persona. Publicar una regla evita conversaciones y pérdidas de venta.</li>
</ul>

<h2>5. Indicadores a seguir</h2>
<p>Ocupación por turno y sector termal; ingreso por unidad-turno disponible; ADR y RevPAR del alojamiento; tasa de conversión de solicitudes de WhatsApp a reservas; anticipación media; mezcla día/estadía. Estos datos son la base para activar y calibrar el precio dinámico.</p>

<h2>6. Pendientes del cliente</h2>
<p>Reparto real de las 33 unidades; qué incluye «acceso a termas» para huéspedes; aprobación de políticas y de la tarifa infantil; logotipo vectorial (SVG o PDF).</p>
`);

const tmp = mkdtempSync(join(tmpdir(), 'cdb-pdf-'));
for (const [nombre, html] of [['tarifario-2025-26-corregido', tarifario], ['fundamento-comercial-tarifas', fundamento]]) {
  const h = join(tmp, nombre + '.html'); writeFileSync(h, html);
  execFileSync(process.env.CHROME_BIN || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${join(tmp, 'perfil')}`, '--no-pdf-header-footer', `--print-to-pdf=${raiz}docs/comercial/${nombre}.pdf`, 'file://' + h], { stdio: 'ignore' });
  console.log('docs/comercial/' + nombre + '.pdf');
}
