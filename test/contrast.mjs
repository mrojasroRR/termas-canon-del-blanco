// Verifica contrastes WCAG 2.2 AA de los roles de color en modo claro y oscuro, leyendo tokens.css.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../web/ds/tokens.css', import.meta.url), 'utf8');
const block = (sel) => css.slice(css.indexOf(sel)).split('}')[0];
const vars = (txt) => Object.fromEntries([...txt.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const base = vars(block(':root{'));
const dark = { ...base, ...vars(block('[data-theme="dark"]{')) };
const resolve = (v, t) => { let x = t[v]; while (x && x.startsWith('var(')) x = t[x.slice(6, -1)]; return x; };
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// [primer plano, fondo, mínimo]  4.5 texto normal · 3 componentes de interfaz y bordes (1.4.11)
const pares = [
  ['c-text', 'c-bg', 4.5], ['c-text', 'c-surface', 4.5], ['c-text', 'c-surface-2', 4.5],
  ['c-muted', 'c-bg', 4.5], ['c-muted', 'c-surface', 4.5], ['c-muted', 'c-surface-2', 4.5],
  ['c-link', 'c-bg', 4.5], ['c-link', 'c-surface', 4.5],
  ['c-on-action', 'c-action', 4.5], ['c-on-action', 'c-action-hover', 4.5], ['c-on-brand', 'c-brand', 4.5],
  ['c-brand', 'c-surface', 4.5], ['c-action', 'c-surface', 4.5],
  ['c-ok', 'c-surface', 4.5], ['c-error', 'c-surface', 4.5], ['c-warn', 'c-surface', 4.5],
  ['c-text', 'c-ok-bg', 4.5], ['c-text', 'c-error-bg', 4.5], ['c-text', 'c-warn-bg', 4.5], ['c-error', 'c-error-bg', 4.5],
  ['c-border', 'c-surface', 3], ['c-border', 'c-bg', 3], ['c-focus', 'c-bg', 3], ['c-focus', 'c-surface', 3],
];
let fallas = 0;
for (const [tema, t] of [['claro', base], ['oscuro', dark]]) {
  for (const [f, b, min] of pares) {
    const r = ratio(resolve(f, t), resolve(b, t));
    const ok = r >= min; if (!ok) fallas++;
    console.log(`${ok ? 'OK   ' : 'FALLA'} ${tema.padEnd(6)} ${f} / ${b}: ${r.toFixed(2)} (mín ${min})`);
  }
}
console.log(`\nContraste: ${pares.length * 2 - fallas}/${pares.length * 2} OK`);
process.exit(fallas ? 1 : 0);
