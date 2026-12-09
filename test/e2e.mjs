// Pruebas de extremo a extremo en Chrome sin cabeza (protocolo CDP, sin Playwright).
// Cubre: carga sin errores ni recursos rotos, CSP, accesibilidad axe WCAG 2.2 AA, teclado del calendario,
// validación, capacidad, flujo con y sin motor (disponible, sin disponibilidad, error, carga) y guía en modo oscuro.
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';
import { crearPanel } from '../panel/server.mjs';
import * as A from '../panel/auth.mjs';

const AXE = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const OUT = new URL('../test-results/', import.meta.url); mkdirSync(OUT, { recursive: true });

// Motor simulado según el contrato GET /v1/availability (docs/02-design-system.md).
let modo = 'ok';
const api = (url, r) => {
  const h = { 'content-type': 'application/json', 'access-control-allow-origin': '*' };
  const send = () => {
    if (modo === 'error') { r.writeHead(500, h); return r.end('{}'); }
    const p = Object.fromEntries(url.searchParams);
    r.writeHead(200, h);
    r.end(JSON.stringify(modo === 'lleno' ? { available: false } : { available: true, units: 2, total: { amount: 180000, currency: 'CLP' }, echo: p }));
  };
  setTimeout(send, 400);
};
const s1 = await serve();
const base1 = `http://127.0.0.1:${s1.address().port}`;
const port2 = 18000 + Math.floor(Math.random() * 1000);
const base2 = `http://127.0.0.1:${port2}`;
const cfgMotor = readFileSync(new URL('../web/config.js', import.meta.url), 'utf8')
  .replace("apiUrl: ''", `apiUrl: '${base2}/api'`);
const s3 = await serve({ port: port2, api, config: cfgMotor });

// Chrome con perfil temporal; en CI el arranque puede tardar más y a veces no abre pestaña: se crea una.
const perfil = mkdtempSync(join(tmpdir(), 'cdb-chrome-'));
const chrome = spawn(process.env.CHROME_BIN || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run', `--user-data-dir=${perfil}`, '--remote-debugging-port=9334', 'about:blank'], { stdio: 'ignore' });
let wsUrl;
for (let i = 0; i < 150 && !wsUrl; i++) {
  await new Promise((r) => setTimeout(r, 200));
  try {
    const lista = await (await fetch('http://127.0.0.1:9334/json')).json();
    wsUrl = lista.find((x) => x.type === 'page')?.webSocketDebuggerUrl;
    if (!wsUrl && i > 10) wsUrl = (await (await fetch('http://127.0.0.1:9334/json/new?about:blank', { method: 'PUT' })).json()).webSocketDebuggerUrl;
  } catch {}
}
if (!wsUrl) { console.error('No se pudo conectar con Chrome en 30 s'); process.exit(1); }
const ws = new WebSocket(wsUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); let problemas = []; const waiters = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') problemas.push('JS: ' + m.params.exceptionDetails.exception?.description);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problemas.push('Consola: ' + m.params.entry.text);
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && !m.params.response.url.includes('/api/')) problemas.push(`HTTP ${m.params.response.status} ${m.params.response.url}`);
  if (m.method === 'Page.loadEventFired') waiters.splice(0).forEach((w) => w());
};
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, code = k) => { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: { ArrowRight: 39, ArrowDown: 40, ArrowLeft: 37, ArrowUp: 38, Enter: 13, Escape: 27, Tab: 9 }[k] || 0 }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code }); };
const load = async (url, w = 1280, h = 900, mobile = false) => {
  await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
  problemas = []; const p = new Promise((r) => waiters.push(r)); await cdp('Page.navigate', { url }); await p; await sleep(300);
  await ev(`window.__abiertos=[];window.open=(u)=>{window.__abiertos.push(u);return null}`);
};
const axe = async (ctx = 'document') => {
  await sleep(400); // esperar fin de animaciones (opacidad en transición da falsos positivos)
  await ev(AXE.includes('axe') && `if(!window.axe){${AXE}}`);
  const v = await ev(`axe.run(${ctx},{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}).then(r=>r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes[0].target.join(' ')))`);
  assert.deepEqual(v, []);
};
const shot = async (name) => { const r = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); writeFileSync(new URL(name, OUT), Buffer.from(r.result.data, 'base64')); };

const res = [];
const t = async (n, fn) => { try { await fn(); res.push(['OK   ', n]); } catch (e) { res.push(['FALLA', n + ' → ' + String(e.message).split('\n').slice(0, 6).join(' ')]); } };
await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Log.enable'); await cdp('Network.enable');
// Las CSP violadas se reportan como error de consola: quedan capturadas en "problemas".

/* ---------- Sitio sin motor (configuración real del repositorio) ---------- */
await load(base1 + '/');
await t('carga sin errores JS, sin violaciones CSP y sin recursos rotos', async () => { await sleep(500); assert.deepEqual(problemas, []); });
await t('todas las imágenes cargan (incluidas diferidas)', async () => {
  await ev(`document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')`); await sleep(800);
  assert.equal(await ev(`[...document.images].filter(i=>!i.naturalWidth).map(i=>i.currentSrc).join()`), '');
});
await t('fuentes propias cargadas', async () => assert.equal(await ev(`document.fonts.ready.then(()=>document.fonts.check('16px "Young Serif"')&&document.fonts.check('16px "Atkinson Hyperlegible"'))`), true));
await t('accesibilidad axe WCAG 2.2 AA · portada escritorio', () => axe());
await t('carrusel de portada: avanza en orden, puntos y pausa accesibles', async () => {
  const r = await ev(`(async()=>{const H=window.CDBHero,q=s=>document.querySelector(s);
    const ctrlVisible=!q('.hero__ctrl').hidden, n=document.querySelectorAll('.hero__slide').length, a0=H.actual();
    document.querySelectorAll('.hero__dot')[2].click(); await new Promise(r=>setTimeout(r,50));
    const tras=H.actual(), cur=q('.hero__dot[aria-current="true"]').getAttribute('aria-label'), ocultas=document.querySelectorAll('.hero__slide[aria-hidden="true"]').length;
    H.ir(n-1); H.ir(H.actual()+1); const vuelta=H.actual();
    q('.hero__pause').click(); const pausa=[H.pausado(),q('.hero__pause').getAttribute('aria-label'),q('.hero__track').getAttribute('aria-live')];
    q('.hero__pause').click(); return {ctrlVisible,n,a0,tras,cur,ocultas,vuelta,pausa,reanuda:H.pausado()};})()`);
  assert.deepEqual(r, { ctrlVisible: true, n: 6, a0: 0, tras: 2, cur: 'Ver foto 3 de 6', ocultas: 5, vuelta: 0, pausa: [true, 'Reanudar fotos', 'polite'], reanuda: false });
});
await shot('escritorio.jpg');
await t('enviar sin fechas muestra error accesible y mueve el foco', async () => {
  await ev(`(()=>{const s=document.getElementById('tipo');s.value='LODGE';s.dispatchEvent(new Event('change'))})()`);
  await ev(`document.getElementById('go').click()`);
  assert.equal(await ev(`document.getElementById('b-fechas').getAttribute('aria-invalid')`), 'true');
  assert.match(await ev(`document.getElementById('e-fechas').textContent`), /llegada/);
  assert.equal(await ev(`document.activeElement.id`), 'b-fechas');
});
await t('calendario: se abre con foco en hoy y elige rango solo con teclado', async () => {
  await ev(`document.getElementById('b-fechas').click()`); await sleep(100);
  assert.equal(await ev(`document.activeElement.dataset.date`), await ev(`DS.fecha.iso(new Date())`));
  await key('ArrowRight'); await key('Enter');
  await key('ArrowDown'); await key('Enter');
  assert.equal(await ev(`DS.fecha.noches(CDB.estado.desde,CDB.estado.hasta)`), 7);
  assert.match(await ev(`document.getElementById('cal-resumen').textContent`), /7 noches/);
});
await t('accesibilidad axe · calendario abierto', () => axe());
await shot('calendario.jpg');
await t('Escape cierra el calendario y devuelve el foco', async () => {
  await key('Escape');
  assert.equal(await ev(`document.getElementById('p-fechas').hidden`), true);
  assert.equal(await ev(`document.activeElement.id`), 'b-fechas');
});
await t('capacidad: cabaña para dos bloquea el tercer huésped', async () => {
  await ev(`(()=>{const s=document.getElementById('tipo');s.value='CAB2';s.dispatchEvent(new Event('change'))})()`);
  await ev(`document.getElementById('b-huespedes').click()`);
  assert.equal(await ev(`document.querySelector('[data-step=adultos][data-d="1"]').disabled`), true);
  assert.equal(await ev(`document.querySelector('[data-step=ninos][data-d="1"]').disabled`), true);
});
await t('accesibilidad axe · huéspedes abierto', () => axe());
await t('sin motor: resumen y envío por WhatsApp del cliente', async () => {
  await key('Escape');
  await ev(`document.getElementById('go').click()`); await sleep(50);
  assert.match(await ev(`document.getElementById('resultado').textContent`), /Cabaña para dos/);
  await ev(`document.getElementById('nota').value='Llegamos tarde'`);
  await ev(`document.getElementById('enviar').click()`);
  assert.match(await ev(`window.__abiertos[0]`), /^https:\/\/wa\.me\/56976684925\?text=.*Llegamos%20tarde/);
  assert.match(await ev(`document.getElementById('resultado').textContent`), /Solicitud lista/);
});
await t('accesibilidad axe · confirmación', () => axe());
await t('termas: modo día único con turno', async () => {
  await ev(`document.querySelector('[data-elegir=PILETA]').click()`); await sleep(150);
  assert.equal(await ev(`document.getElementById('campo-horario').hidden`), false);
  assert.equal(await ev(`document.getElementById('fechas-ph').textContent`), 'Día de visita');
  await key('ArrowRight'); await key('Enter');
  assert.equal(await ev(`CDB.estado.hasta`), null);
  assert.deepEqual(await ev(`Object.keys(CDB.validar(CDB.estado))`), []);
  await key('Escape'); await ev(`document.getElementById('go').click()`); await sleep(50);
  assert.match(await ev(`document.getElementById('resultado').textContent`), /Turno11:00 a 15:00.*Valor referencial\$\s?70\.000/);
  assert.match(await ev(`CDB.mensaje(CDB.estado,'')`), /Pileta termal\. Día .*Turno 11:00 a 15:00\. Adultos: 2/);
});
await t('precios: lodge doble 2 noches = $210.000 , 3 noches con noche extra y con niños queda a confirmar', async () => {
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.LODGE,2,2,0).monto`), 210000);
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.LODGE,2,2,1)`), null);
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.LODGE,2,3,0).monto`), 290000); // noche extra = 80.000
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.VACA_FUDRE,4,1,0).monto`), 96000);
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.CAB_SENALADA,2,1,0).monto`), 86000);
  // Playas Cordilleranas (catálogo V3.1, por validar): $7.000 por adulto y $4.000 por niño menor de 10.
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.PLAYAS,2,1,0).monto`), 14000);
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.PLAYAS,3,1,1).monto`), 18000);
  assert.equal(await ev(`[...document.querySelectorAll('#tipo option')].some(o=>o.value==='PLAYAS'&&o.textContent==='Playas Cordilleranas')`), true);
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.CAB4,1,1,0)`), null);
});
await t('precios corregidos: cabaña para 4 proporcional y camping coherente', async () => {
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.CAB4,4,1,0).monto`), 340000);
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.CAB4,4,2,0).monto`), 540000);
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.CAB4,3,1,0).monto`), 255000);
  // Camping: el total sube con las noches y con las personas, y cada noche extra cuesta igual o menos que la anterior.
  const malos = await ev(`(()=>{const c=CDB_CONFIG.productos.CAMPING,P=(p,n)=>Precios.cotizar(c,p,n,0).monto,m=[];
    for(let p=1;p<=6;p++)for(let n=1;n<=5;n++){if(n>1&&P(p,n)<=P(p,n-1))m.push('total '+p+'p'+n+'n');
      if(n>2&&P(p,n)-P(p,n-1)>P(p,n-1)-P(p,n-2))m.push('marginal '+p+'p'+n+'n');if(p>1&&P(p,n)<=P(p-1,n))m.push('personas '+p+'p'+n+'n')}return m})()`);
  assert.deepEqual(malos, []);
  assert.equal(await ev(`[...Object.values(CDB_CONFIG.productos)].filter(p=>p.grupo==='Termas por el día').reduce((a,p)=>a+p.unidades,0)`), 33);
});
await t('precio dinámico: desactivado = catálogo; activado aplica temporada, fin de semana, piso/techo y redondeo', async () => {
  const P = (expr) => ev(`(()=>{const d=JSON.parse(JSON.stringify(CDB_CONFIG.dinamica));d.activa=true;return ${expr}})()`);
  assert.equal(await ev(`Precios.cotizar(CDB_CONFIG.productos.CAB2,2,1,0,'2027-01-15').monto`), 170000);
  // vie 15-ene-2027: verano 1.15 × viernes 1.10 = 1.265 → 215.050 → 215.000
  assert.equal(await P(`Precios.cotizar(CDB_CONFIG.productos.CAB2,2,1,0,'2027-01-15','2026-12-01',d).monto`), 215000);
  // mar 13-abr-2027 (baja, media semana): 0.90 → 153.000
  assert.equal(await P(`Precios.cotizar(CDB_CONFIG.productos.CAB2,2,1,0,'2027-04-13','2026-12-01',d).monto`), 153000);
  // 2 noches vie+sáb en abril: factor 1.10 cada una → 270.000 × 1.10 = 297.000
  assert.equal(await P(`Precios.cotizar(CDB_CONFIG.productos.CAB2,2,2,0,'2027-04-16','2026-12-01',d).monto`), 297000);
  // termas mismo día en media semana baja: 0.90 × 0.90 = 0.81 → piso 0.85 → 70.000 × 0.85 = 59.500 → 60.000 (redondeo a mil)
  assert.equal(await P(`Precios.cotizar(CDB_CONFIG.productos.PILETA,2,1,0,'2027-04-13','2027-04-13',d).monto`), 60000);
});
await t('sin precios fijos publicados: el valor solo lo da el buscador', async () => {
  assert.equal(await ev(`document.querySelectorAll('[data-precios],#tabla-camping,#tabla-cabalgatas').length`), 0);
  assert.equal(await ev(`/\$\s?\d{2,3}\.\d{3}/.test(document.querySelector('main').innerText)`), false);
  assert.equal(await ev(`document.querySelectorAll('#lista-cabalgatas li [data-elegir]').length`), 3);
});
await t('tope de 10 noches: validación y calendario bloquean días más allá', async () => {
  const r = await ev(`(()=>{const s=Object.assign({},CDB.estado,{tipo:'LODGE',adultos:2,ninos:0});const d=x=>{const t=new Date();t.setDate(t.getDate()+x);return t.toISOString().slice(0,10)};
    s.desde=d(5);s.hasta=d(16);const e11=CDB.validar(s).fechas||'';s.hasta=d(15);const e10=CDB.validar(s).fechas||'';return [e11,e10];})()`);
  assert.match(r[0], /Máximo 10 noches/); assert.equal(r[1], '');
  const box = await ev(`(()=>{const el=document.createElement('div');document.body.appendChild(el);const c=DS.calendar(el,{mode:'range',min:'2030-01-01',maxNights:10});
    el.querySelector('[data-date="2030-01-05"]').click();const a=el.querySelector('[data-date="2030-01-15"]').getAttribute('aria-disabled'),b=el.querySelector('[data-date="2030-01-16"]').getAttribute('aria-disabled');el.remove();return [a,b];})()`);
  assert.deepEqual(box, [null, 'true']);
});
await t('estadías largas: 30 noches en lodge y camping se cotizan con la última noche adicional del catálogo', async () => {
  const r = await ev(`(()=>{const U=CDB_CONFIG.productos,q=(k,p,n)=>{const x=Precios.cotizar(U[k],p,n,0,null,null,{activa:false});return x&&x.monto};
    return [q('LODGE',2,30),q('LODGE',1,30),q('CAMPING',1,30),q('CAMPING',4,6),q('CAB4',4,30),q('CAB2',2,3),q('LODGE',2,2)];})()`);
  // lodge 2p: 210.000 + 28×80.000 · lodge 1p: 160.000 + 28×65.000 · camping 1p: 200.000 + 25×20.000
  // camping 4p 6 noches: 640.000 + 100.000 · cabaña 4: 4×(135.000 + 28×50.000) · cabaña 2: 270.000 + 100.000 · sin cambio dentro del catálogo
  assert.deepEqual(r, [2450000, 1980000, 700000, 740000, 6140000, 370000, 210000]);
});
await t('el mensaje no excede 300 caracteres de comentario', async () => assert.ok((await ev(`CDB.mensaje(CDB.estado,'x'.repeat(900)).length`)) < 450));

/* ---------- Móvil ---------- */
await load(base1 + '/', 390, 844, true);
await t('móvil: menú accesible abre y cierra', async () => {
  assert.equal(await ev(`document.getElementById('nav').hidden`), true);
  await ev(`document.querySelector('.menu-btn').click()`);
  assert.equal(await ev(`document.querySelector('.menu-btn').getAttribute('aria-expanded')`), 'true');
  assert.equal(await ev(`document.getElementById('nav').hidden`), false);
});
await t('accesibilidad axe · móvil con menú abierto', () => axe());
await t('móvil: sin desplazamiento horizontal', async () => assert.equal(await ev(`document.documentElement.scrollWidth<=innerWidth`), true));
await t('móvil: objetivos táctiles ≥ 44 px en la reserva', async () => assert.equal(await ev(`[...document.querySelectorAll('#f button,#f select')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<44).length`), 0));
await ev(`document.querySelector('.menu-btn').click()`); await shot('movil.jpg');

/* ---------- Con motor simulado ---------- */
const elegir = `(()=>{const s=document.getElementById('tipo');s.value='CAB4';s.dispatchEvent(new Event('change'));
  CDB.estado.desde=DS.fecha.add(DS.fecha.iso(new Date()),10);CDB.estado.hasta=DS.fecha.add(CDB.estado.desde,2);CDB.estado.adultos=2;CDB.estado.ninos=2})()`;
await load(base2 + '/');
await t('motor: estado de carga visible y botón ocupado', async () => {
  modo = 'ok'; await ev(elegir); await ev(`document.getElementById('go').click()`); await sleep(100);
  assert.equal(await ev(`!!document.querySelector('#resultado [aria-busy=true]')`), true);
  assert.equal(await ev(`document.getElementById('go').classList.contains('is-loading')`), true);
});
await t('motor: disponible muestra total en CLP y envía por WhatsApp', async () => {
  await sleep(700);
  assert.match(await ev(`document.getElementById('resultado').textContent`), /Disponible/);
  assert.match(await ev(`document.getElementById('resultado').textContent`), /\$\s?180\.000/);
  await ev(`document.getElementById('enviar').click()`);
  const u = await ev(`window.__abiertos[0]`);
  assert.match(u, /^https:\/\/wa\.me\/56976684925\?text=/);
  assert.match(decodeURIComponent(u), /Cabaña para cuatro.*2 noches.*Adultos: 2, niños: 2/);
});
await t('motor: sin disponibilidad ofrece alternativas', async () => {
  modo = 'lleno'; await ev(`document.getElementById('go').click()`); await sleep(700);
  assert.match(await ev(`document.getElementById('resultado').textContent`), /No quedan unidades/);
});
await t('accesibilidad axe · sin disponibilidad', () => axe());
await t('motor: error del servidor permite reintentar o enviar igual', async () => {
  modo = 'error'; await ev(`document.getElementById('go').click()`); await sleep(700);
  assert.equal(await ev(`document.querySelector('#resultado [role=alert]')!==null`), true);
  await ev(`document.getElementById('sin-motor').click()`);
  assert.match(await ev(`document.getElementById('resultado').textContent`), /Te confirmamos disponibilidad/);
});

/* ---------- Guía viva del Design System ---------- */
await load(base1 + '/design-system.html');
await t('guía: carga sin errores ni violaciones CSP', async () => { await sleep(300); assert.deepEqual(problemas, []); });
await t('accesibilidad axe · guía modo claro', () => axe());
await shot('guia-claro.jpg');
await t('guía: modo oscuro se activa y persiste', async () => {
  await ev(`document.getElementById('tema').click()`);
  assert.equal(await ev(`document.documentElement.dataset.theme`), 'dark');
  assert.equal(await ev(`localStorage.getItem('cdb-tema')`), 'dark');
});
await t('accesibilidad axe · guía modo oscuro', () => axe());
await ev(`document.getElementById('g-admin').scrollIntoView({behavior:'instant'})`); await shot('guia-oscuro-admin.jpg');
await ev(`localStorage.clear()`);

/* ---------- Centro de Dirección (backoffice de inteligencia, datos sintéticos) ---------- */
const vistas = { resumen: 'Dashboard ejecutivo', reservas: 'Reservas y operación', clientes: 'Clientes (CRM)', comercial: 'Comercial y precios', marketing: 'Marketing Intelligence', inteligencia: 'Business Intelligence', estado: 'Estado del sistema' };
const ir = async (v) => { await ev(`location.hash='#/${v}'`); await sleep(500); };
await load(base1 + '/admin/', 1440, 950);
await t('admin: carga sin errores ni violaciones CSP', async () => { await sleep(300); assert.deepEqual(problemas, []); });
await t('admin: es de Cañón del Blanco y declara lo real y lo sintético, con noindex', async () => {
  assert.match(await ev(`document.querySelector('.demo-banner').textContent`), /Termas Cañón del Blanco.*tarifas reales.*sintéticos/);
  assert.equal(await ev(`document.querySelector('meta[name=robots]').content`), 'noindex, nofollow');
});
await t('admin: botón al sitio de clientes en otra pestaña', async () => {
  assert.equal(await ev(`document.querySelector('#ver-sitio').href`), 'https://xn--caondelblanco-jkb.cl/');
  assert.equal(await ev(`document.querySelector('#ver-sitio').target`), '_blank');
});
for (const [v, titulo] of Object.entries(vistas)) {
  await ir(v);
  await t(`admin ${v}: muestra su módulo sin errores`, async () => { assert.equal(await ev(`document.querySelector('main h1').textContent`), titulo); assert.equal(await ev(`document.querySelector('#nav a[aria-current=page]').dataset.v`), v); assert.deepEqual(problemas, []); });
  await t(`accesibilidad axe · admin ${v}`, () => axe());
  await shot(`admin-${v}.jpg`);
}
await t('admin: marketing distingue simulado y pendiente', async () => { await ir('marketing'); const x = await ev(`document.querySelector('main').textContent`); assert.match(x, /Integración pendiente|Pendiente/); assert.match(x, /simulad/i); });
await t('admin: filtro global recalcula el dashboard y queda en la URL', async () => {
  await ir('resumen');
  await ev(`(()=>{const s=document.getElementById('f-tipo');s.value='CAB2';s.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(400);
  assert.match(await ev('location.hash'), /tipo=CAB2/);
  const esperado = await ev(`(()=>{const M=BI.motor,R=M.rango({periodo:'ytd',comparar:'yoy'});return BI.fmt.mm(M.estadia({tipo:'CAB2'},R.d0,R.d1).ingresos)})()`);
  assert.equal(await ev(`document.querySelector('.kpi .kpi__v').textContent`), esperado);
});
await t('admin: el filtro se mantiene al cambiar de módulo', async () => {
  await ev(`document.querySelector('#nav a[data-v=reservas]').click()`); await sleep(500);
  assert.match(await ev('location.hash'), /^#\/reservas\?.*tipo=CAB2/);
  assert.equal(await ev(`document.getElementById('f-tipo').value`), 'CAB2');
  assert.equal(await ev(`[...[...document.querySelectorAll('main .tabla')].pop().querySelectorAll('tbody td:nth-child(5)')].every(td=>td.textContent==='Cabaña para dos'||td.colSpan>1)`), true);
});
await t('admin: exporta reservas a CSV con todas las filas filtradas', async () => {
  await ev(`document.querySelector('[data-act=exp][data-fmt=csv]').click()`); await sleep(200);
  assert.match(await ev(`BI.ultimaDescarga.nombre`), /^reservas-2026-12-01\.csv$/);
  const lineas = await ev(`BI.ultimaDescarga.blob.text().then(t=>t.trim().split('\\r\\n').length)`);
  assert.equal(lineas, (await ev(`BI.app.export.reservas().filas.length`)) + 1);
});
await t('admin: exporta clientes a Excel (.xlsx) y lo registra en la bitácora', async () => {
  await ir('clientes');
  await ev(`document.querySelector('[data-act=exp][data-fmt=xlsx]').click()`); await sleep(200);
  assert.match(await ev(`BI.ultimaDescarga.nombre`), /^clientes-2026-12-01\.xlsx$/);
  assert.equal(await ev(`BI.ultimaDescarga.blob.arrayBuffer().then(b=>String.fromCharCode(...new Uint8Array(b).slice(0,2)))`), 'PK');
  assert.match(await ev(`localStorage.getItem('cdb-bi-bitacora')`), /exportar\.xlsx/);
});
await t('admin: ficha de cliente con historial en diálogo accesible', async () => {
  await ev(`document.querySelector('main [data-act=cli]').click()`); await sleep(300);
  assert.equal(await ev(`document.getElementById('dlg').open`), true);
  assert.ok(await ev(`document.querySelectorAll('#dlg-b tbody tr').length`) >= 1);
  await axe(`document.getElementById('dlg')`);
  await ev(`document.getElementById('dlg-x').click()`);
});
await ev(`document.getElementById('f-limpiar').click()`); await sleep(300);
await t('admin: limpiar filtros vuelve a todos los tipos', async () => assert.equal(await ev(`document.getElementById('f-tipo').value`), '*'));
await t('admin: aprobar una tarifa del calendario queda en la bitácora', async () => {
  await ir('comercial');
  await ev(`document.querySelector('.cal-t button:not([disabled])').click()`); await sleep(300);
  assert.match(await ev(`document.getElementById('dlg-b').textContent`), /Precio recomendado/);
  await ev(`document.querySelector('[data-act=aprobar-tarifa]').click()`); await sleep(200);
  assert.match(await ev(`localStorage.getItem('cdb-bi-bitacora')`), /price\.approve/);
});
await t('admin: simulador de precio responde al control', async () => {
  const antes = await ev(`document.getElementById('s-res').textContent`);
  await ev(`(()=>{const r=document.getElementById('s-p');r.value='0.15';r.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  assert.notEqual(await ev(`document.getElementById('s-res').textContent`), antes);
  assert.equal(await ev(`document.getElementById('s-p-v').textContent`), '+15 %');
});
await t('admin: aprobar un hallazgo persiste tras recargar', async () => {
  await ir('inteligencia');
  await ev(`document.querySelector('[data-act=dec][data-e=Aprobada]').click()`); await sleep(300);
  await load(base1 + '/admin/?recarga=1#/inteligencia', 1440, 950);
  assert.match(await ev(`document.querySelector('.h-card').textContent`), /Aprobada/);
  assert.match(await ev(`document.querySelector('main').textContent`), /proposal\.approve/);
});
await t('admin: modo oscuro', async () => { await ev(`document.getElementById('tema').click()`); assert.equal(await ev(`document.documentElement.dataset.theme`), 'dark'); });
await t('accesibilidad axe · admin inteligencia oscuro', () => axe());
await ir('comercial'); await t('accesibilidad axe · admin comercial oscuro', () => axe()); await shot('admin-comercial-oscuro.jpg');
await ir('resumen'); await t('accesibilidad axe · admin dashboard oscuro', () => axe()); await shot('admin-resumen-oscuro.jpg');
await ev(`localStorage.clear()`);
await load(base1 + '/admin/', 390, 844, true);
await t('admin móvil: sin desplazamiento horizontal', async () => { await sleep(300); assert.equal(await ev(`document.documentElement.scrollWidth<=innerWidth`), true); assert.equal(await ev(`[...document.querySelectorAll('main .card,.filtros')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)`), true); });
await t('accesibilidad axe · admin móvil', () => axe());
await shot('admin-movil.jpg');
await ev(`localStorage.clear()`);

/* ---------- Login del Centro de Dirección (ADR-C06): alta en el navegador → ingreso → panel → salir ---------- */
const admins = new Map();
const sp = await new Promise((ok) => { const x = crearPanel({ usuarios: admins, secreto: 'e2e'.repeat(12) }).listen(0, '127.0.0.1', () => ok(x)); });
const bp = `http://127.0.0.1:${sp.address().port}`;
const enviar = async (js) => { problemas = []; const p = new Promise((r) => waiters.push(r)); await ev(js); await p; await sleep(300); };
await load(bp + '/');
await t('sitio: el pie enlaza al panel configurado en panelUrl', async () => {
  assert.equal(await ev(`document.getElementById('acceso-panel').hidden`), false);
  assert.equal(await ev(`document.getElementById('acceso-panel').href`), 'https://canon-del-blanco-panel.onrender.com/admin/');
});
await t('SEO técnico: canonical, og:image absoluta, JSON-LD válido, robots.txt y sitemap.xml', async () => {
  assert.equal(await ev(`document.querySelector('link[rel=canonical]').href`), 'https://xn--caondelblanco-jkb.cl/');
  assert.match(await ev(`document.querySelector('meta[property="og:image"]').content`), /^https:\/\//);
  const ld = JSON.parse(await ev(`document.querySelector('script[type="application/ld+json"]').textContent`));
  assert.equal(ld['@type'], 'LodgingBusiness');
  assert.equal(ld.address.addressLocality, 'Curacautín');
  assert.equal(ld.aggregateRating, undefined, 'sin reseñas inventadas');
  const rb = await fetch(base1 + '/robots.txt');
  assert.equal(rb.status, 200);
  assert.match(await rb.text(), /Sitemap: https:\/\/.+\/sitemap\.xml/);
  const sm = await fetch(base1 + '/sitemap.xml');
  assert.equal(sm.status, 200);
  assert.match(sm.headers.get('content-type'), /xml/);
  assert.match(await sm.text(), /<loc>https:\/\/xn--caondelblanco-jkb\.cl\/<\/loc>/);
});
await load(bp + '/alta', 390, 844, true);
await t('alta: página sin errores y accesible', async () => { assert.deepEqual(problemas, []); await axe(); });
let secretoE2E = '';
await t('alta: genera la línea en el navegador y valida claves', async () => {
  await ev(`document.getElementById('a-correo').value='admin@ejemplo.cl';document.getElementById('a-clave').value='una-clave-segura-1';document.getElementById('a-clave2').value='otra';document.getElementById('a-generar').click()`);
  assert.equal(await ev(`document.getElementById('a-error').textContent`), 'Las claves no coinciden.');
  await ev(`document.getElementById('a-clave2').value='una-clave-segura-1';document.getElementById('a-generar').click()`);
  for (let i = 0; i < 40 && await ev(`document.getElementById('a-res').hidden`); i++) await sleep(150);
  const linea = await ev(`document.getElementById('a-linea').value`);
  const u = A.leerUsuarios(linea);
  assert.equal(u.size, 1);
  u.forEach((v, k) => admins.set(k, v));
  secretoE2E = admins.get('admin@ejemplo.cl').secreto;
  assert.equal((await ev(`document.getElementById('a-secreto').textContent`)).replace(/ /g, ''), secretoE2E);
  assert.match(await ev(`document.getElementById('a-otp').href`), /^otpauth:\/\/totp\//);
  assert.equal(await ev(`document.getElementById('a-clave').value`), '');
  await axe();
});
await shot('panel-alta-movil.jpg');
await load(bp + '/admin/', 390, 844, true);
await t('ingresar: el panel sin sesión lleva al login, accesible', async () => {
  assert.equal(await ev(`location.pathname`), '/ingresar');
  assert.deepEqual(problemas, []);
  await axe();
});
await shot('panel-ingresar-movil.jpg');
await t('ingresar: datos incorrectos muestran error', async () => {
  await enviar(`document.getElementById('correo').value='admin@ejemplo.cl';document.getElementById('clave').value='mala-clave-123';document.getElementById('codigo').value='123456';document.querySelector('#ingresar button').click()`);
  assert.match(await ev(`document.querySelector('[role=alert]').textContent`), /incorrectos/);
  assert.equal(await ev(`document.getElementById('correo').value`), 'admin@ejemplo.cl');
  await axe();
});
await t('ingresar: correo, clave y código correctos abren el panel', async () => {
  await enviar(`document.getElementById('clave').value='una-clave-segura-1';document.getElementById('codigo').value='${A.totp(secretoE2E, A.contadorDe())}';document.querySelector('#ingresar button').click()`);
  await sleep(500);
  assert.equal(await ev(`location.pathname`), '/admin/');
  assert.equal(await ev(`document.querySelector('main h1').textContent`), 'Dashboard ejecutivo');
  assert.deepEqual(problemas, []);
});
await t('panel: cerrar sesión vuelve al login y el panel queda cerrado', async () => {
  await enviar(`document.getElementById('salir').click()`);
  assert.match(await ev(`document.body.textContent`), /Sesión cerrada/);
  await load(bp + '/admin/');
  assert.equal(await ev(`location.pathname`), '/ingresar');
});
sp.close();

for (const [s, n] of res) console.log(s, n);
console.log(`\nE2E: ${res.filter((r) => r[0].startsWith('OK')).length}/${res.length} OK · capturas en test-results/`);
ws.close(); chrome.kill(); s1.close(); s3.close();
process.exit(res.some((r) => r[0] === 'FALLA') ? 1 : 0);
