// Pruebas del login del Centro de Dirección (ADR-C06): TOTP, clave, sesión, bloqueo, origen, archivos privados y cabeceras.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as A from '../panel/auth.mjs';
import { crearPanel } from '../panel/server.mjs';

// La línea se genera con el mismo código que usa /alta en el navegador (WebCrypto), para probar que servidor y página calzan.
const ctx = { window: {}, crypto: globalThis.crypto, TextEncoder, btoa };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../panel/alta.js', import.meta.url), 'utf8'), ctx);
const generar = (c, k) => ctx.window.CDB_ALTA.generarLinea(c, k, 100000);

const SECRETO = 'x'.repeat(40);
const CLAVE = 'clave-de-prueba-larga';
const { linea, secreto } = await generar('Matias@Ejemplo.cl', CLAVE);
const res = [];
const t = async (n, fn) => { try { await fn(); res.push(['OK   ', n]); } catch (e) { res.push(['FALLA', n + ' → ' + String(e.message).split('\n')[0]]); } };

const levantar = (usuarios, produccion = false) => new Promise((ok) => {
  const s = crearPanel({ usuarios, secreto: SECRETO, produccion }).listen(0, '127.0.0.1', () => ok(s));
});
const base = (s) => `http://127.0.0.1:${s.address().port}`;
const pedir = (s, ruta, o = {}) => fetch(base(s) + ruta, { redirect: 'manual', ...o });
const ingresar = (s, campos, extra = {}) => pedir(s, '/ingresar', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...extra }, body: new URLSearchParams(campos).toString() });
const cookieDe = (r) => (r.headers.get('set-cookie') || '').split(';')[0];
// Código vigente (o desplazado en pasos de 30 s) para el secreto de prueba.
const codigo = (desfase = 0) => A.totp(secreto, A.contadorDe() + desfase);

await t('TOTP cumple el vector de RFC 6238 (T=59 s → 287082)', () => {
  assert.equal(A.totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', A.contadorDe(59000)), '287082');
});
await t('la línea de /alta se lee y normaliza el correo', () => {
  const u = A.leerUsuarios(linea);
  assert.equal(u.size, 1);
  assert.ok(u.has('matias@ejemplo.cl'));
  assert.equal(secreto.length, 32);
});
await t('ADMIN_USUARIOS acepta varios separados por coma y descarta líneas inválidas', async () => {
  const otra = (await generar('otra@ejemplo.cl', CLAVE)).linea;
  assert.equal(A.leerUsuarios(`${linea},\n${otra}, basura, a:b:c:d:e`).size, 2);
});
await t('sesión: firma, vencimiento y usuario dado de baja', () => {
  const u = A.leerUsuarios(linea);
  const tok = A.crearSesion(SECRETO, 'matias@ejemplo.cl');
  assert.equal(A.leerSesion(SECRETO, tok, u), 'matias@ejemplo.cl');
  assert.equal(A.leerSesion('y'.repeat(40), tok, u), null);
  assert.equal(A.leerSesion(SECRETO, tok, u, Date.now() + A.SESION_MS + 1), null);
  assert.equal(A.leerSesion(SECRETO, tok, new Map()), null);
  const [d, f] = tok.split('.');
  const otro = Buffer.from(JSON.stringify({ u: 'matias@ejemplo.cl', exp: Date.now() + 9e9 })).toString('base64url');
  assert.equal(A.leerSesion(SECRETO, `${otro}.${f}`, u), null);
  assert.ok(d);
});

const s = await levantar(A.leerUsuarios(linea));
await t('sin sesión, /admin/ redirige a /ingresar', async () => {
  for (const r of ['/admin', '/admin/', '/admin/app.js', '/admin/datos.js']) {
    const x = await pedir(s, r);
    assert.equal(x.status, 303, r);
    assert.equal(x.headers.get('location'), '/ingresar');
  }
});
await t('página de ingreso con CSP, noindex y sin caché', async () => {
  const x = await pedir(s, '/ingresar');
  assert.equal(x.status, 200);
  assert.match(x.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(x.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(x.headers.get('x-frame-options'), 'DENY');
  assert.equal(x.headers.get('cache-control'), 'no-store');
  assert.match(await x.text(), /autocomplete="one-time-code"/);
});
await t('clave o código incorrectos: 401, mensaje único y sin cookie', async () => {
  for (const c of [{ correo: 'matias@ejemplo.cl', clave: 'mala-clave-larga', codigo: codigo() }, { correo: 'matias@ejemplo.cl', clave: CLAVE, codigo: '000000' }, { correo: 'nadie@ejemplo.cl', clave: CLAVE, codigo: codigo() }]) {
    const x = await ingresar(s, c);
    assert.equal(x.status, 401);
    assert.equal(x.headers.get('set-cookie'), null);
    assert.match(await x.text(), /Correo, clave o código incorrectos/);
  }
});
let galleta = '', usado = '';
await t('correo + clave + código correctos: entra y la cookie es HttpOnly y SameSite=Strict', async () => {
  usado = codigo();
  const x = await ingresar(s, { correo: ' MATIAS@ejemplo.cl ', clave: CLAVE, codigo: usado });
  assert.equal(x.status, 303);
  assert.equal(x.headers.get('location'), '/admin/');
  const sc = x.headers.get('set-cookie');
  assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/); assert.match(sc, /Max-Age=28800/);
  galleta = cookieDe(x);
  const p = await pedir(s, '/admin/', { headers: { cookie: galleta } });
  assert.equal(p.status, 200);
  assert.match(await p.text(), /Centro de Dirección/);
  assert.equal(p.headers.get('cache-control'), 'no-store');
});
await t('un código ya usado no sirve otra vez', async () => {
  const x = await ingresar(s, { correo: 'matias@ejemplo.cl', clave: CLAVE, codigo: usado });
  assert.equal(x.status, 401);
});
await t('con sesión, /ingresar lleva directo al panel', async () => {
  const x = await pedir(s, '/ingresar', { headers: { cookie: galleta } });
  assert.equal(x.headers.get('location'), '/admin/');
});
await t('archivos del servidor nunca se entregan, ni con sesión', async () => {
  for (const r of ['/admin/server.mjs', '/admin/auth.mjs', '/admin/alta.html', '/admin/../panel/server.mjs', '/%2e%2e/panel/server.mjs', '/..%2fpanel%2fauth.mjs']) {
    const x = await pedir(s, r, { headers: { cookie: galleta } });
    assert.ok([303, 400, 403, 404].includes(x.status), `${r} → ${x.status}`);
    assert.doesNotMatch(await x.text(), /createHmac|crearPanel/);
  }
});
await t('cookie alterada no da acceso', async () => {
  const x = await pedir(s, '/admin/', { headers: { cookie: galleta.slice(0, -2) + 'xx' } });
  assert.equal(x.status, 303);
});
await t('POST desde otro origen se rechaza', async () => {
  const x = await ingresar(s, { correo: 'matias@ejemplo.cl', clave: CLAVE, codigo: codigo(1) }, { origin: 'https://atacante.example' });
  assert.equal(x.status, 403);
  const y = await pedir(s, '/salir', { method: 'POST', headers: { origin: 'https://atacante.example', cookie: galleta } });
  assert.equal(y.status, 403);
});
await t('cerrar sesión borra la cookie', async () => {
  const x = await pedir(s, '/salir', { method: 'POST', headers: { cookie: galleta } });
  assert.equal(x.status, 303);
  assert.equal(x.headers.get('location'), '/ingresar?salio=1');
  assert.match(x.headers.get('set-cookie'), /Max-Age=0/);
  assert.match(await (await pedir(s, '/ingresar?salio=1')).text(), /Sesión cerrada/);
});
await t('sitio público y /alta sin login, con noindex', async () => {
  for (const r of ['/', '/config.js', '/ds/tokens.css', '/alta', '/alta.js', '/acceso.css']) {
    const x = await pedir(s, r);
    assert.equal(x.status, 200, r);
    assert.equal(x.headers.get('x-robots-tag'), 'noindex, nofollow');
  }
});
await t('cuerpo de más de 4 KB se rechaza', async () => {
  const x = await ingresar(s, { correo: 'a'.repeat(5000), clave: 'x', codigo: '1' });
  assert.equal(x.status, 400);
});
s.close();

await t('5 intentos fallidos bloquean 15 minutos, aunque luego la clave sea correcta', async () => {
  const s2 = await levantar(A.leerUsuarios(linea));
  for (let i = 0; i < 5; i++) assert.equal((await ingresar(s2, { correo: 'matias@ejemplo.cl', clave: 'mala-clave-larga', codigo: '123456' })).status, 401);
  const x = await ingresar(s2, { correo: 'matias@ejemplo.cl', clave: CLAVE, codigo: codigo(-1) });
  assert.equal(x.status, 429);
  assert.match(await x.text(), /Demasiados intentos/);
  s2.close();
});
await t('sin administradores, la página de ingreso indica cómo crear el primero', async () => {
  const s3 = await levantar(new Map());
  assert.match(await (await pedir(s3, '/ingresar')).text(), /Agrega uno en Render \(variable ADMIN_USUARIOS\)/);
  s3.close();
});
await t('en producción: cookie __Host- con Secure y HSTS', async () => {
  const s4 = await levantar(A.leerUsuarios(linea), true);
  const x = await ingresar(s4, { correo: 'matias@ejemplo.cl', clave: CLAVE, codigo: codigo(1) });
  assert.equal(x.status, 303);
  assert.match(x.headers.get('set-cookie'), /^__Host-cdb=.*Secure/);
  assert.match(x.headers.get('strict-transport-security'), /max-age=/);
  s4.close();
});
await t('modo prototipo (EXIGIR_CODIGO=no): correo:clave escrito a mano entra sin código', async () => {
  const u = A.leerUsuarios('pendiente, corta@ejemplo.cl:1234567, Jefe@Ejemplo.cl:clave:con:dos-puntos');
  assert.equal(u.size, 1, 'descarta "pendiente" y claves de menos de 8');
  assert.equal(u.get('jefe@ejemplo.cl').secreto, null);
  const s5 = await new Promise((ok) => { const x = crearPanel({ usuarios: u, secreto: SECRETO, exigirCodigo: false }).listen(0, '127.0.0.1', () => ok(x)); });
  const pag = await (await pedir(s5, '/ingresar')).text();
  assert.doesNotMatch(pag, /name="codigo"/);
  assert.match(pag, /correo y clave/);
  assert.equal((await ingresar(s5, { correo: 'jefe@ejemplo.cl', clave: 'otra-clave-mala' })).status, 401);
  const x = await ingresar(s5, { correo: 'jefe@ejemplo.cl', clave: 'clave:con:dos-puntos' });
  assert.equal(x.status, 303);
  assert.equal((await pedir(s5, '/admin/', { headers: { cookie: cookieDe(x) } })).status, 200);
  s5.close();
});
await t('con código exigido, un usuario sin secreto TOTP no puede entrar', async () => {
  const u = A.leerUsuarios('jefe@ejemplo.cl:clave-de-prueba');
  const s6 = await levantar(u);
  assert.match(await (await pedir(s6, '/ingresar')).text(), /name="codigo"/);
  assert.equal((await ingresar(s6, { correo: 'jefe@ejemplo.cl', clave: 'clave-de-prueba', codigo: '123456' })).status, 401);
  s6.close();
});

// ---- Auditoría 2026-12-08 (ola 0): H05, H06 y H15 ----
await t('ráfaga simultánea de 100 intentos: como máximo 5 se verifican y la clave correcta en el intento 78 no entra', async () => {
  const s7 = await levantar(A.leerUsuarios(linea));
  const claves = Array.from({ length: 100 }, (_, i) => 'mala-clave-' + i);
  const st = await Promise.all(claves.map((c, i) => ingresar(s7, { correo: 'matias@ejemplo.cl', clave: i === 77 ? CLAVE : c, codigo: i === 77 ? codigo() : '123456' }).then((x) => x.status)));
  assert.ok(st.filter((x) => x !== 429).length <= 5, JSON.stringify(st.filter((x) => x !== 429)));
  assert.equal(st[77], 429);
  s7.close();
});
await t('cerrar sesión revoca la cookie: reutilizarla ya no abre el panel', async () => {
  const s8 = await levantar(A.leerUsuarios(linea));
  const x = await ingresar(s8, { correo: 'matias@ejemplo.cl', clave: CLAVE, codigo: codigo() });
  const ck = cookieDe(x);
  assert.equal((await pedir(s8, '/admin/datos.js', { headers: { cookie: ck } })).status, 200);
  assert.equal((await pedir(s8, '/salir', { method: 'POST', headers: { cookie: ck } })).status, 303);
  const y = await pedir(s8, '/admin/datos.js', { headers: { cookie: ck } });
  assert.equal(y.status, 303);
  assert.equal(y.headers.get('location'), '/ingresar');
  s8.close();
});
await t('un tercero con otra IP no deja fuera al administrador con 5 intentos fallidos', async () => {
  const s9 = await levantar(A.leerUsuarios(linea), true);
  const desde = (ip) => ({ 'x-forwarded-for': ip });
  for (let i = 0; i < 5; i++) assert.equal((await ingresar(s9, { correo: 'matias@ejemplo.cl', clave: 'mala-clave-larga', codigo: '123456' }, desde('203.0.113.9'))).status, 401);
  assert.equal((await ingresar(s9, { correo: 'matias@ejemplo.cl', clave: 'mala-clave-larga', codigo: '123456' }, desde('203.0.113.9'))).status, 429);
  assert.equal((await ingresar(s9, { correo: 'matias@ejemplo.cl', clave: CLAVE, codigo: codigo() }, desde('198.51.100.7'))).status, 303);
  s9.close();
});
await t('por correo hay un tope de 30 intentos fallidos desde cualquier IP', async () => {
  const s10 = await levantar(A.leerUsuarios(linea), true);
  for (let i = 0; i < 30; i++) await ingresar(s10, { correo: 'matias@ejemplo.cl', clave: 'mala-clave-larga', codigo: '123456' }, { 'x-forwarded-for': '192.0.2.' + i });
  assert.equal((await ingresar(s10, { correo: 'matias@ejemplo.cl', clave: CLAVE, codigo: codigo() }, { 'x-forwarded-for': '198.51.100.8' })).status, 429);
  s10.close();
});

for (const [e, n] of res) console.log(e, n);
console.log(`\nLogin: ${res.filter((r) => r[0].startsWith('OK')).length}/${res.length} OK`);
process.exit(res.some((r) => r[0] === 'FALLA') ? 1 : 0);
