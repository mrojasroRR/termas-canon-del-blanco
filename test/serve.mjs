// Servidor estático de desarrollo/prueba con las mismas cabeceras de seguridad que render.yaml.
// Opcional: sobrescribe config.js y simula el motor en /api para pruebas.
// /admin/ sirve el Centro de Dirección (panel/) SIN login, solo para desarrollo y pruebas; en producción va panel/server.mjs.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../web/', import.meta.url));
const panel = fileURLToPath(new URL('../panel/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8' };
export const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'";

export function serve({ port = 0, config = null, api = null } = {}) {
  return new Promise((ok) => {
    const s = createServer(async (q, r) => {
      const url = new URL(q.url, 'http://x');
      if (api && url.pathname.startsWith('/api/')) return api(url, r);
      if (config && url.pathname === '/config.js') { r.writeHead(200, { 'content-type': types['.js'] }); return r.end(config); }
      let ruta = decodeURIComponent(url.pathname), base = root;
      if (ruta.startsWith('/admin/')) { ruta = ruta.slice(6); base = panel; }
      const p = normalize(join(base, ruta.endsWith('/') ? ruta + 'index.html' : ruta));
      if (!p.startsWith(base)) { r.writeHead(403); return r.end(); }
      try {
        const body = await readFile(p);
        r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' });
        r.end(body);
      } catch { r.writeHead(404); r.end(); }
    }).listen(port, '127.0.0.1', () => ok(s));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await serve({ port: Number(process.env.PORT) || 8080 });
  console.log(`Sitio en http://127.0.0.1:${s.address().port}/  · guía en /design-system.html`);
}
