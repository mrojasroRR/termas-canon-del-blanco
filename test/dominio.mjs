// Pruebas sin red de la zona DNS (ADR-C07) y de su coherencia con render.yaml y el sitio.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerZona, txt } from '../tools/zona.mjs';

const leer = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const { origen, registros } = leerZona(leer('docs/dominio/canondelblanco.cl.zone'));
const render = leer('render.yaml');
const de = (nombre, tipo) => registros.filter((r) => r.nombre === nombre && (!tipo || r.tipo === tipo));
const res = [];
const t = (n, fn) => { try { fn(); res.push(['OK   ', n]); } catch (e) { res.push(['FALLA', n + ' → ' + String(e.message).split('\n')[0]]); } };

t('zona de canondelblanco.cl', () => assert.equal(origen, 'canondelblanco.cl.'));
t('raíz con A al balanceador de Render y sin AAAA', () => {
  assert.deepEqual(de(origen, 'A').map((r) => r.valor), ['216.24.57.1']);
  assert.equal(registros.filter((r) => r.tipo === 'AAAA').length, 0);
});
t('www apunta al servicio estático declarado en render.yaml', () => {
  const [cname] = de('www.' + origen, 'CNAME');
  const servicio = cname.valor.replace(/\.onrender\.com\.$/, '');
  assert.match(render, new RegExp(`name: ${servicio}\\n\\s+runtime: static`));
});
t('un CNAME no convive con otros registros del mismo nombre', () => {
  for (const c of registros.filter((r) => r.tipo === 'CNAME')) assert.equal(de(c.nombre).length, 1, c.nombre);
});
t('CAA solo permite las autoridades de Render y ningún comodín', () => {
  const caa = de(origen, 'CAA').map((r) => r.valor);
  assert.deepEqual(caa.filter((v) => v.includes(' issue ')).sort(), ['0 issue "letsencrypt.org"', '0 issue "pki.goog"']);
  assert.ok(caa.includes('0 issuewild ";"'));
});
t('correo: un solo SPF y DMARC presente', () => {
  assert.equal(de(origen, 'TXT').filter((r) => txt(r.valor).startsWith('v=spf1')).length, 1);
  assert.match(txt(de('_dmarc.' + origen, 'TXT')[0].valor), /^v=DMARC1; p=(none|quarantine|reject)/);
});
t('sin correo, el dominio queda bloqueado (MX nulo, SPF -all, DMARC reject)', () => {
  const mx = de(origen, 'MX').map((r) => r.valor);
  if (mx.join() !== '0 .') return; // ya hay proveedor de correo: esta regla no aplica
  assert.ok(de(origen, 'TXT').some((r) => txt(r.valor) === 'v=spf1 -all'));
  assert.match(txt(de('_dmarc.' + origen, 'TXT')[0].valor), /p=reject/);
});
t('render.yaml declara el dominio y HSTS en el sitio', () => {
  assert.match(render, /domains:[^\n]*\n\s+- canondelblanco\.cl\n/);
  assert.match(render, /name: Strict-Transport-Security[^\n]*\n\s+value: max-age=31536000; includeSubDomains\n/);
  assert.doesNotMatch(render, /value: [^\n]*preload/);
});
t('el sitio declara el dominio en canonical, sitemap y robots', () => {
  assert.match(leer('web/index.html'), /<link rel="canonical" href="https:\/\/canondelblanco\.cl\/">/);
  assert.match(leer('web/sitemap.xml'), /<loc>https:\/\/canondelblanco\.cl\/<\/loc>/);
  assert.match(leer('web/robots.txt'), /Sitemap: https:\/\/canondelblanco\.cl\/sitemap\.xml/);
});

for (const [e, n] of res) console.log(e, n);
const fallas = res.filter(([e]) => e === 'FALLA').length;
console.log(`\nDominio (sin red): ${res.length - fallas}/${res.length} OK`);
process.exit(fallas ? 1 : 0);
