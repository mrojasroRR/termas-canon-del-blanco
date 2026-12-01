// Autenticación del Centro de Dirección (ADR-C06): clave PBKDF2, código TOTP y sesión firmada. Sin dependencias.
import { createHmac, pbkdf2, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const pbkdf2A = promisify(pbkdf2);
export const ITERACIONES = 600000;
export const SESION_MS = 8 * 3600 * 1000;
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32(txt) {
  let bits = '';
  for (const c of String(txt).toUpperCase().replace(/[\s=]/g, '')) {
    const v = B32.indexOf(c);
    if (v < 0) throw new Error('base32 inválido');
    bits += v.toString(2).padStart(5, '0');
  }
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}

// Código TOTP (RFC 6238, SHA-1, 30 s, 6 dígitos) para el contador dado.
export function totp(secreto, contador) {
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(contador));
  const h = createHmac('sha1', base32(secreto)).update(c).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
export const contadorDe = (ms = Date.now()) => Math.floor(ms / 30000);

const igual = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

// ADMIN_USUARIOS: una entrada por administrador, separadas por coma o salto de línea. Dos formatos:
// - correo:iteraciones:sal:hash:secretoTOTP (lo genera /alta; la clave nunca queda escrita)
// - correo:clave (modo prototipo, escrito a mano en Render; clave de 8+ caracteres, sin comas). Se convierte a hash al arrancar.
export function leerUsuarios(txt = '') {
  const m = new Map();
  for (const linea of String(txt).split(/[,\n]/)) {
    const i = linea.indexOf(':');
    const correo0 = linea.slice(0, i).trim(), resto = linea.slice(i + 1);
    if (i > 0 && /^[^\s@]+@[^\s@]+$/.test(correo0) && resto.split(':').length !== 4) {
      if (resto.length < 8) continue;
      const sal = randomBytes(16).toString('base64url');
      const hash = pbkdf2Sync(resto, Buffer.from(sal, 'base64url'), ITERACIONES, 32, 'sha256').toString('base64url');
      m.set(correo0.toLowerCase(), { correo: correo0.toLowerCase(), it: ITERACIONES, sal, hash, secreto: null, ultimo: 0 });
      continue;
    }
    const p = linea.trim().split(':');
    if (p.length !== 5) continue;
    const [correo, it, sal, hash, secreto] = p;
    if (!/^[^\s@]+@[^\s@]+$/.test(correo) || !(Number(it) >= 100000)) continue;
    try { base32(secreto); } catch { continue; }
    m.set(correo.toLowerCase(), { correo: correo.toLowerCase(), it: Number(it), sal, hash, secreto, ultimo: 0 });
  }
  return m;
}

export async function hashClave(clave, sal, it = ITERACIONES) {
  return (await pbkdf2A(String(clave), Buffer.from(sal, 'base64url'), it, 32, 'sha256')).toString('base64url');
}

const FALSO = { it: ITERACIONES, sal: randomBytes(16).toString('base64url'), hash: '', secreto: 'AAAAAAAAAAAAAAAA', ultimo: 0 };

// Verifica correo + clave (+ código si exigirCodigo). Siempre calcula el hash (aunque el correo no exista) para no revelar cuentas por tiempo.
// Un código ya usado no vale otra vez (se guarda el último contador aceptado).
export async function verificar(usuarios, correo, clave, codigo, ahora = Date.now(), exigirCodigo = true) {
  const u = usuarios.get(String(correo || '').trim().toLowerCase());
  const ref = u || FALSO;
  const hash = await hashClave(clave || '', ref.sal, ref.it);
  if (!u || !igual(hash, u.hash)) return null;
  if (!exigirCodigo) return u.correo;
  if (!u.secreto || !/^\d{6}$/.test(String(codigo || '').trim())) return null;
  const c0 = contadorDe(ahora);
  for (const d of [0, -1, 1]) {
    const c = c0 + d;
    if (c > u.ultimo && igual(totp(u.secreto, c), String(codigo).trim())) { u.ultimo = c; return u.correo; }
  }
  return null;
}

const firma = (secreto, datos) => createHmac('sha256', secreto).update(datos).digest('base64url');
export function crearSesion(secreto, correo, ahora = Date.now()) {
  const datos = Buffer.from(JSON.stringify({ u: correo, exp: ahora + SESION_MS })).toString('base64url');
  return `${datos}.${firma(secreto, datos)}`;
}
export function leerSesion(secreto, token, usuarios, ahora = Date.now()) {
  const [datos, f] = String(token || '').split('.');
  if (!datos || !f || !igual(f, firma(secreto, datos))) return null;
  try {
    const s = JSON.parse(Buffer.from(datos, 'base64url').toString());
    return s.exp > ahora && usuarios.has(s.u) ? s.u : null;
  } catch { return null; }
}

// Bloqueo tras 5 intentos fallidos en 15 minutos, por clave (IP o correo). En memoria: basta para un solo proceso.
export function limitador(max = 5, ventana = 15 * 60 * 1000) {
  const m = new Map();
  const vivos = (k, ahora) => (m.get(k) || []).filter((t) => ahora - t < ventana);
  return {
    bloqueado: (k, ahora = Date.now()) => vivos(k, ahora).length >= max,
    fallo: (k, ahora = Date.now()) => { m.set(k, [...vivos(k, ahora), ahora]); if (m.size > 5000) m.delete(m.keys().next().value); },
    limpiar: (k) => m.delete(k),
  };
}
