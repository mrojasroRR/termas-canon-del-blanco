// Verifica en vivo el dominio del sitio después del cambio de DNS (ADR-C07): delegación a Cloudflare,
// DNSSEC, registros de la zona, HTTPS con certificado válido, HSTS y redirecciones.
// Uso: npm run verificar:dominio [-- dominio]   (por defecto el primero de render.yaml; necesita internet; no corre en CI)
import { readFileSync } from 'node:fs';
import { leerZona, txt } from './zona.mjs';

const render = readFileSync(new URL('../render.yaml', import.meta.url), 'utf8');
const DOMINIO = process.argv[2] || render.match(/domains:[^\n]*\n\s+- ([a-z0-9.-]+)/)[1];
const zona = leerZona(readFileSync(new URL(`../docs/dominio/${DOMINIO}.zone`, import.meta.url), 'utf8'));
const TIPOS = { A: 1, NS: 2, CNAME: 5, MX: 15, TXT: 16, AAAA: 28, CAA: 257 };

async function dns(nombre, tipo) {
  const r = await fetch(`https://dns.google/resolve?name=${nombre}&type=${tipo}&do=1`);
  const d = await r.json();
  return { ad: d.AD, datos: (d.Answer || []).filter((a) => a.type === TIPOS[tipo]).map((a) => a.data.replace(/^"|"$/g, '').replace(/" "/g, '')) };
}

const res = [];
const t = async (n, fn) => { try { await fn(); res.push(['OK   ', n]); } catch (e) { res.push(['FALLA', `${n} → ${e.message}`]); } };
const exigir = (cond, msg) => { if (!cond) throw new Error(msg); };

await t('NIC Chile delega a Cloudflare', async () => {
  const { datos } = await dns(DOMINIO, 'NS');
  exigir(datos.length && datos.every((n) => n.endsWith('.ns.cloudflare.com.')), `NS = ${datos.join(', ') || 'ninguno'}`);
});
await t('DNSSEC validado (DS publicado en NIC Chile)', async () => {
  const { ad } = await dns(DOMINIO, 'A');
  exigir(ad === true, 'la respuesta no viene validada (AD=false)');
});
await t('sin registros AAAA', async () => {
  const { datos } = await dns(DOMINIO, 'AAAA');
  exigir(!datos.length, `AAAA = ${datos.join(', ')}`);
});
for (const tipo of ['A', 'CNAME', 'CAA', 'MX', 'TXT']) {
  const esperados = zona.registros.filter((r) => r.tipo === tipo && !r.nombre.startsWith('*'));
  const nombres = [...new Set(esperados.map((r) => r.nombre))];
  for (const nombre of nombres) {
    await t(`${tipo} ${nombre} como en la zona del repo`, async () => {
      const { datos } = await dns(nombre, tipo);
      const norm = (v) => txt(v).toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, '');
      const faltan = esperados.filter((r) => r.nombre === nombre).map((r) => norm(r.valor)).filter((v) => !datos.map(norm).includes(v));
      exigir(!faltan.length, `faltan: ${faltan.join(' | ')} · publicado: ${datos.join(' | ') || 'nada'}`);
    });
  }
}
await t(`https://${DOMINIO} responde 200 con certificado válido y HSTS`, async () => {
  const r = await fetch(`https://${DOMINIO}/`, { redirect: 'manual' });
  exigir(r.status === 200, `estado ${r.status}`);
  exigir(/max-age=\d{7,}/.test(r.headers.get('strict-transport-security') || ''), 'falta Strict-Transport-Security');
  exigir((await r.text()).includes(`<link rel="canonical" href="https://${DOMINIO}/">`), 'canonical no apunta al dominio (¿PR del dominio sin fusionar?)');
});
await t('http:// redirige a https://', async () => {
  const r = await fetch(`http://${DOMINIO}/`, { redirect: 'manual' });
  exigir([301, 302, 307, 308].includes(r.status) && (r.headers.get('location') || '').startsWith('https://'), `estado ${r.status} → ${r.headers.get('location')}`);
});
await t('www redirige a la raíz', async () => {
  const r = await fetch(`https://www.${DOMINIO}/`, { redirect: 'manual' });
  exigir([301, 302, 307, 308].includes(r.status) && new URL(r.headers.get('location') || 'x:').hostname === DOMINIO, `estado ${r.status} → ${r.headers.get('location')}`);
});

for (const [estado, n] of res) console.log(estado, n);
const fallas = res.filter(([e]) => e === 'FALLA').length;
console.log(`\nDominio: ${res.length - fallas}/${res.length} OK`);
process.exit(fallas ? 1 : 0);
