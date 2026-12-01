// Prueba de extremo a extremo con Chrome sin cabeza vía CDP (sin dependencias npm).
// Uso: node web/test/e2e.mjs  (requiere google-chrome y Node 22)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
const srv = createServer(async (q, r) => {
  try { const p = join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
    const body = await readFile(p); r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(body);
  } catch { r.writeHead(404); r.end(); }
}).listen(0);
const port = srv.address().port;
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--remote-debugging-port=9333', '--window-size=390,844', 'about:blank']);
let ws;
for (let i = 0; i < 50 && !ws; i++) {
  await new Promise((r) => setTimeout(r, 200));
  try { const t = await (await fetch('http://127.0.0.1:9333/json')).json(); ws = t.find((x) => x.type === 'page')?.webSocketDebuggerUrl; } catch {}
}
const sock = new WebSocket(ws); await new Promise((r) => (sock.onopen = r));
let id = 0; const pend = new Map(); const errors = [];
sock.onmessage = (e) => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text); };
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); sock.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, returnByValue: true })).result.result.value;

const results = [];
const t = async (name, fn) => { try { await fn(); results.push(['OK', name]); } catch (e) { results.push(['FALLA', name + ': ' + e.message]); } };
await cdp('Runtime.enable');
await cdp('Page.enable');
await cdp('Page.navigate', { url: `http://127.0.0.1:${port}/` });
await new Promise((r) => setTimeout(r, 1500));

const tomorrow = await ev(`new Date(Date.now()+864e5).toISOString().slice(0,10)`);
const later = await ev(`new Date(Date.now()+3*864e5).toISOString().slice(0,10)`);
await t('carga sin errores de JavaScript', () => assert.equal(errors.length, 0, errors.join(';')));
await t('muestra los 3 tipos de alojamiento', async () => assert.equal(await ev(`document.querySelectorAll('.card').length`), 3));
await t('todas las imágenes existen', async () => assert.equal(await ev(`[...document.images].every(i=>i.complete&&i.naturalWidth>0)||[...document.images].find(i=>!i.naturalWidth).src`), true));
await t('rechaza fecha pasada', async () => assert.match(await ev(`CDB_validar({tipo:'Cabaña para dos',desde:'2000-01-01',hasta:'2000-01-02',adultos:'2',ninos:'0'})`), /llegada/));
await t('rechaza salida anterior a llegada', async () => assert.match(await ev(`CDB_validar({tipo:'Cabaña para dos',desde:'${later}',hasta:'${tomorrow}',adultos:'2'})`), /salida/));
await t('rechaza exceso de capacidad (cabaña 2 con 3)', async () => assert.match(await ev(`CDB_validar({tipo:'Cabaña para dos',desde:'${tomorrow}',hasta:'${later}',adultos:'3',ninos:'0'})`), /hasta 2/));
await t('acepta triple del lodge con 3', async () => assert.equal(await ev(`CDB_validar({tipo:'Habitación triple del lodge',desde:'${tomorrow}',hasta:'${later}',adultos:'2',ninos:'1'})`), ''));
await t('termas no exigen salida', async () => assert.equal(await ev(`CDB_validar({tipo:'Termas (uso diario)',desde:'${tomorrow}',hasta:'',adultos:'4'})`), ''));
await t('mensaje incluye tipo, fechas y personas', async () => assert.match(await ev(`CDB_mensaje({tipo:'Cabaña para cuatro',desde:'${tomorrow}',hasta:'${later}',adultos:'2',ninos:'2'})`), /Cabaña para cuatro.*Llegada.*salida.*Adultos: 2, niños: 2/));
await t('sin motorUrl el botón de motor queda oculto', async () => assert.equal(await ev(`document.getElementById('motor').hidden`), true));
const shot = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 60, captureBeyondViewport: false });
(await import('node:fs')).writeFileSync('/tmp/cdb-movil.jpg', Buffer.from(shot.result.data, 'base64'));
for (const [s, n] of results) console.log(s, n);
sock.close(); chrome.kill(); srv.close();
process.exit(results.some(([s]) => s !== 'OK') ? 1 : 0);
