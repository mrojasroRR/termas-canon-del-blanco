// Servidor del Centro de Dirección (ADR-C06): login de administradores y panel en /admin/. Sin dependencias.
// También sirve el sitio público (con noindex) para que "Ver sitio de clientes" funcione desde el panel.
// Variables: SESSION_SECRET (32+ caracteres), ADMIN_USUARIOS (correo:clave, o líneas de /alta), EXIGIR_CODIGO (si/no),
// NODE_ENV=production, PORT.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as A from './auth.mjs';

const WEB = fileURLToPath(new URL('../web/', import.meta.url));
const PANEL = fileURLToPath(new URL('./', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8' };
export const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
// Solo estos archivos del panel se entregan, y solo con sesión (nunca server.mjs ni auth.mjs).
const PRIVADOS = new Set(['index.html', 'admin.css', 'app.js', 'datos.js', 'export.js', 'graficos.js', 'motor.js', 'tema.js']);
const PUBLICOS = { '/alta': 'alta.html', '/alta.js': 'alta.js', '/acceso.css': 'acceso.css' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function crearPanel({ usuarios, secreto, produccion = false, exigirCodigo = true }) {
  // Límites de ingreso (auditoría 2026-12-08, H05 y H15): 5 intentos por IP en 15 min; por correo, 30 desde cualquier IP.
  // El correo tiene un tope alto para que alguien con una sola IP no pueda dejar fuera a un administrador.
  const porIp = A.limitador(5), porCorreo = A.limitador(30);
  const revocadas = A.revocaciones();
  const nombre = produccion ? '__Host-cdb' : 'cdb';
  const atrib = `Path=/; HttpOnly; SameSite=Strict${produccion ? '; Secure' : ''}`;
  const cab = (extra = {}) => ({
    'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY',
    'referrer-policy': 'same-origin', 'x-robots-tag': 'noindex, nofollow',
    ...(produccion ? { 'strict-transport-security': 'max-age=31536000' } : {}), ...extra,
  });
  // Render agrega la IP real al final de X-Forwarded-For; lo anterior lo puede escribir el cliente.
  const ipDe = (q) => {
    const f = String(q.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    return produccion && f.length ? f[f.length - 1] : q.socket.remoteAddress;
  };
  const sesion = (q) => {
    const c = String(q.headers.cookie || '').split(/;\s*/).find((x) => x.startsWith(nombre + '='));
    return c ? A.datosSesion(secreto, c.slice(nombre.length + 1), usuarios, Date.now(), revocadas) : null;
  };
  const mismoOrigen = (q) => {
    const o = q.headers.origin;
    if (!o || o === 'null') return !o;
    try { return new URL(o).host === q.headers.host; } catch { return false; }
  };
  const cuerpo = (q) => new Promise((ok, mal) => {
    let d = '';
    q.on('data', (c) => { if (d === null) return; d += c; if (d.length > 4096) { d = null; mal(new Error('cuerpo grande')); } });
    q.on('end', () => { if (d !== null) ok(new URLSearchParams(d)); });
    q.on('error', mal);
  });
  const ir = (r, a, extra = {}) => { r.writeHead(303, cab({ location: a, 'cache-control': 'no-store', ...extra })); r.end(); };
  const fin = (r, estado, txt) => { r.writeHead(estado, cab({ 'content-type': 'text/plain; charset=utf-8' })); r.end(txt); };
  const archivo = async (r, ruta, extra = {}) => {
    try {
      const body = await readFile(ruta);
      r.writeHead(200, cab({ 'content-type': TIPOS[extname(ruta)] || 'application/octet-stream', ...extra }));
      r.end(body);
    } catch { fin(r, 404, 'No encontrado'); }
  };
  const login = async (r, estado, aviso = '', correo = '') => {
    const html = (await readFile(join(PANEL, 'ingresar.html'), 'utf8'))
      .replace('{{aviso}}', aviso ? `<p class="alert" role="alert">${esc(aviso)}</p>` : '')
      .replace('{{correo}}', esc(correo))
      .replace('{{codigo}}', exigirCodigo ? '<div class="field"><label class="label" for="codigo">Código de 6 dígitos</label><input class="input" id="codigo" name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></div>' : '')
      .replace('{{ayuda}}', exigirCodigo ? 'Solo administradores. Necesitas tu clave y el código de 6 dígitos de tu app de autenticación.' : 'Solo administradores. Ingresa con tu correo y clave.');
    r.writeHead(estado, cab({ 'content-type': TIPOS['.html'], 'cache-control': 'no-store' }));
    r.end(html);
  };

  return createServer(async (q, r) => {
    try {
      const p = new URL(q.url, 'http://x').pathname;
      const qs = new URL(q.url, 'http://x').searchParams;
      if (p === '/salud') return fin(r, 200, 'ok');

      if (p === '/ingresar' && q.method === 'GET') {
        if (sesion(q)) return ir(r, '/admin/');
        const aviso = qs.has('salio') ? 'Sesión cerrada.' : usuarios.size ? '' : 'Aún no hay administradores. Agrega uno en Render (variable ADMIN_USUARIOS) o créalo en la página /alta.';
        return login(r, 200, aviso);
      }
      if (p === '/ingresar' && q.method === 'POST') {
        if (!mismoOrigen(q)) return fin(r, 403, 'Origen no permitido');
        const f = await cuerpo(q);
        const correo = String(f.get('correo') || '').trim().toLowerCase().slice(0, 200);
        const kIp = 'ip:' + ipDe(q), kC = 'c:' + correo;
        if (porIp.bloqueado(kIp) || porCorreo.bloqueado(kC)) return login(r, 429, 'Demasiados intentos. Espera 15 minutos y vuelve a probar.', correo);
        // Se reserva el intento antes del hash (asíncrono): las solicitudes simultáneas ya cuentan para el límite.
        const tIp = porIp.reservar(kIp); porCorreo.reservar(kC);
        const u = await A.verificar(usuarios, correo, f.get('clave'), f.get('codigo'), Date.now(), exigirCodigo);
        if (!u) return login(r, 401, 'Correo, clave o código incorrectos.', correo);
        porIp.devolver(kIp, tIp); porCorreo.limpiar(kC);
        return ir(r, '/admin/', { 'set-cookie': `${nombre}=${A.crearSesion(secreto, u)}; ${atrib}; Max-Age=${A.SESION_MS / 1000}` });
      }
      if (p === '/salir' && q.method === 'POST') {
        if (!mismoOrigen(q)) return fin(r, 403, 'Origen no permitido');
        const ses = sesion(q);
        if (ses) revocadas.revocar(ses.sid, ses.exp);
        return ir(r, '/ingresar?salio=1', { 'set-cookie': `${nombre}=; ${atrib}; Max-Age=0` });
      }
      if (p === '/admin' || p.startsWith('/admin/')) {
        if (!sesion(q)) return ir(r, '/ingresar');
        const f = p.length <= 7 ? 'index.html' : p.slice(7);
        if (!PRIVADOS.has(f)) return fin(r, 404, 'No encontrado');
        return archivo(r, join(PANEL, f), { 'cache-control': 'no-store' });
      }
      if (q.method !== 'GET' && q.method !== 'HEAD') return fin(r, 405, 'Método no permitido');
      if (PUBLICOS[p]) return archivo(r, join(PANEL, PUBLICOS[p]), { 'cache-control': 'no-store' });

      const ruta = decodeURIComponent(p);
      const f = normalize(join(WEB, ruta.endsWith('/') ? ruta + 'index.html' : ruta));
      if (!f.startsWith(WEB)) return fin(r, 403, 'Prohibido');
      return archivo(r, f);
    } catch {
      if (!r.headersSent) fin(r, 400, 'Solicitud inválida'); else r.end();
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const secreto = process.env.SESSION_SECRET || '';
  if (secreto.length < 32) { console.error('Falta SESSION_SECRET (32 caracteres o más).'); process.exit(1); }
  const usuarios = A.leerUsuarios(process.env.ADMIN_USUARIOS);
  const port = Number(process.env.PORT) || 8081;
  const exigirCodigo = !/^(no|false|0)$/i.test(process.env.EXIGIR_CODIGO || 'si');
  crearPanel({ usuarios, secreto, produccion: process.env.NODE_ENV === 'production', exigirCodigo })
    .listen(port, () => console.log(`Centro de Dirección en el puerto ${port} · administradores: ${usuarios.size} · código TOTP: ${exigirCodigo ? 'exigido' : 'desactivado (prototipo)'}`));
}
