// Pruebas del motor de inteligencia (Node, sin navegador): datos sintéticos, coherencia entre módulos,
// pronóstico, precios dinámicos, hallazgos y exportación CSV/XLSX (validada con Python zipfile + openpyxl si existe).
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ctx = { console, Intl, TextEncoder }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['web/config.js', 'web/precios.js', 'panel/datos.js', 'panel/motor.js', 'panel/export.js']) vm.runInContext(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), ctx);
const BI = ctx.BI, M = BI.motor, F = BI.fecha;
const D = M.init(BI.generar()), HOY = D.HOY;
const res = [];
const t = (n, fn) => { try { fn(); res.push(['OK   ', n]); } catch (e) { res.push(['FALLA', n + ' → ' + e.message.split('\n')[0]]); } };
const vigentes = D.reservas.filter((r) => r.estado !== 'cancelada');

t('datos: deterministas (misma semilla, mismos datos)', () => assert.equal(JSON.stringify(BI.generar().reservas.slice(0, 300)), JSON.stringify(D.reservas.slice(0, 300))));
t('datos: volumen suficiente para la demo', () => { assert.ok(D.reservas.length > 10000); assert.ok(D.huespedes.length > 5000); assert.ok(D.perdidas.length > 100); });
t('real: unidades, turnos y nombres salen de config.js (misma fuente que el sitio)', () => {
  const C = ctx.CDB_CONFIG, T = BI.HOTEL.tipos.filter((t) => t.clase === 'turno');
  assert.equal(T.reduce((a, t) => a + t.unidades, 0), 33);
  assert.equal(BI.HOTEL.nTurnos, C.horariosTermas.length);
  for (const t of BI.HOTEL.tipos) { assert.equal(t.nombre, C.productos[t.id].nombre); if (C.productos[t.id].unidades) assert.equal(t.unidades, C.productos[t.id].unidades); }
  assert.equal(BI.HOTEL.nombre, C.nombre);
});
t('real: cada reserva cuesta exactamente la tarifa del catálogo (precios.js)', () => {
  for (const r of D.reservas.slice(0, 3000)) { const pax = r.adultos + r.ninos, q = ctx.Precios.cotizar(ctx.CDB_CONFIG.productos[r.tipo], pax, r.noches, 0) || ctx.Precios.cotizar(ctx.CDB_CONFIG.productos[r.tipo], Math.max(2, pax), r.noches, 0); assert.equal(r.alojamiento, q.monto, r.id); }
});
t('datos: sin sobreventa en ninguna noche ni tipo', () => {
  const occ = {};
  for (const r of vigentes) for (let q = 0; q < r.noches; q++) { const k = r.tipo + (r.llegada + q) + '|' + r.turno; occ[k] = (occ[k] || 0) + 1; assert.ok(occ[k] <= M.TIPO[r.tipo].unidades, 'sobreventa ' + k); }
});
t('dinero: montos enteros en CLP y total = alojamiento + extras', () => {
  for (const r of D.reservas) { assert.ok(Number.isInteger(r.total) && Number.isInteger(r.comision)); r.precioNoche.forEach((p) => assert.ok(Number.isInteger(p))); assert.equal(r.total, r.alojamiento + r.extrasTotal); assert.equal(r.alojamiento, r.precioNoche.reduce((a, b) => a + b, 0)); }
});
t('datos personales: solo personas ficticias con dominio reservado .test', () => D.huespedes.forEach((h) => { assert.match(h.email, /@ejemplo\.test$/); assert.match(h.telefono, /^\+56 9 0000 /); }));
t('datos: estados coherentes con la fecha de corte', () => {
  for (const r of D.reservas) {
    assert.ok(r.creada <= HOY);
    if (r.estado === 'finalizada' || r.estado === 'no_show') assert.ok(r.salida <= HOY);
    if (r.estado === 'confirmada') assert.ok(r.llegada > HOY);
    if (r.estado === 'cancelada') assert.ok(r.cancelada <= HOY && r.cancelada >= r.creada);
  }
});

const a = F.idx('2026-01-01'), b = HOY, e = M.estadia({}, a, b);
t('coherencia: ingresos del motor = suma independiente de reservas', () => {
  let s = 0; for (const r of vigentes) { r.precioNoche.forEach((p, q) => { if (r.llegada + q >= a && r.llegada + q < b) s += p; }); if (r.llegada >= a && r.llegada < b) s += r.extrasTotal; }
  assert.equal(e.ingresos, s);
});
t('coherencia: suma por tipo, canal y segmento = total', () => {
  for (const dim of ['tipo', 'canal', 'segmento']) {
    const ids = dim === 'tipo' ? BI.HOTEL.tipos : dim === 'canal' ? BI.HOTEL.canales : BI.HOTEL.segmentos;
    const s = ids.reduce((acc, x) => acc + M.estadia({ [dim]: x.id }, a, b).ingresos, 0);
    assert.equal(s, e.ingresos, dim);
  }
});
t('coherencia: serie diaria suma el total y noches ≤ capacidad', () => {
  assert.equal(Array.from(e.diaIng).reduce((x, y) => x + y, 0), e.ingresos);
  Array.from(e.diaNoches).forEach((n) => assert.ok(n <= M.estadia({}, a, a + 1).cap));
  Array.from(e.diaTurnos).forEach((n) => assert.ok(n <= 99));
  assert.ok(e.ocupacion > 0 && e.ocupacion <= 1 && e.ocupTermas > 0 && e.ocupTermas <= 1);
});
t('coherencia: embudo web: pagos = reservas web creadas y etapas decrecientes', () => {
  const web = D.reservas.filter((r) => r.canal === 'WEB' && r.creada >= D.D0 && r.creada <= HOY).length;
  assert.equal(D.embudo.reduce((s, x) => s + x.pagos, 0), web);
  D.embudo.forEach((x) => assert.ok(x.sesiones >= x.busquedas && x.busquedas >= x.cotizaciones && x.cotizaciones >= x.checkouts && x.checkouts >= x.pagos));
});
t('coherencia: CRM suma el mismo valor que las reservas cumplidas', () => {
  const v = M.clientes({}).reduce((s, c) => s + c.valor, 0), r = vigentes.filter((x) => x.llegada <= HOY).reduce((s, x) => s + x.total, 0);
  assert.equal(v, r);
});
t('CRM: todo cliente tiene canal y segmento principal', () => M.clientes({}).forEach((c) => { assert.ok(M.CANAL[c.canal] && M.SEG[c.segmento], c.id); }));
t('presupuesto: prorrateo diario suma el presupuesto mensual del año', () => {
  const p = M.presupuesto(F.idx('2026-01-01'), F.idx('2027-01-01')), m = Object.keys(D.presupuesto).filter((k) => k.startsWith('2026')).reduce((s, k) => s + D.presupuesto[k], 0);
  assert.ok(Math.abs(p - m) < 1);
});
t('pronóstico: entre lo reservado y la capacidad; pasado = real', () => {
  for (const cl of ['noche', 'turno']) M.pronostico({}, HOY - 30, HOY + 120, cl).dias.forEach((x) => { assert.ok(x.fc >= x.otb - 1e-9 && x.fc <= x.cap + 1e-9); if (!x.futuro) assert.equal(x.fc, x.otb); });
});
t('precio dinámico: siempre entre 0,85 y 1,30 de la tarifa publicada', () => {
  for (const tp of BI.HOTEL.tipos) M.calendario(tp.id, HOY, HOY + 180).forEach((x) => { assert.ok(x.rec >= Math.round(x.bar * 0.85 / 1000) * 1000 && x.rec <= Math.round(x.bar * 1.3 / 1000) * 1000); assert.equal(x.rec % 1000, 0); });
});
t('simulador de precio: 0 % no cambia nada; subir precio con demanda elástica baja la ocupación', () => {
  const s0 = M.simularPrecio({}, HOY, HOY + 90, 0, -1.2); assert.ok(Math.abs(s0.dif) < 1);
  const s1 = M.simularPrecio({}, HOY, HOY + 90, 0.2, -1.8); assert.ok(s1.esc.ocupacion < s1.base.ocupacion);
});
t('escenarios: palancas positivas suben ingresos y GOP', () => { const x = M.escenario({}, { ocupacion: 0.03, adr: 0.04, directo: 0.05, upsell: 0.1 }); assert.ok(x.difIng > 0 && x.difGop > 0); });
t('hallazgos: con evidencia, acción, cifras finitas y orden por prioridad', () => {
  for (const per of ['ytd', 'u12', 'ult30', 'a2025']) {
    const hs = M.hallazgos({ periodo: per, comparar: 'yoy' }); assert.ok(hs.length >= 5, per);
    const o = { Alta: 0, Media: 1, Baja: 2 };
    hs.forEach((h, i) => { assert.ok(h.evidencia && h.accion && h.titulo && h.origen); assert.ok(h.impacto === null || Number.isFinite(h.impacto)); assert.doesNotMatch(h.titulo + h.evidencia, /NaN|undefined|Infinity/); if (i) assert.ok(o[hs[i - 1].prioridad] <= o[h.prioridad]); });
  }
});
t('hallazgos: marketing simulado se declara como tal', () => M.hallazgos({ periodo: 'ytd' }).filter((h) => h.modulo === 'marketing' && h.id !== 'ventana-corta').forEach((h) => assert.match(h.origen, /simulad|pendiente/i)));
t('hallazgos: todo origen declara qué es real y qué es sintético o simulado', () => M.hallazgos({ periodo: 'ytd' }).forEach((h) => assert.match(h.origen, /real|sintétic|simulad/i)));

const cols = [{ t: 'Nombre', v: (x) => x[0] }, { t: 'Monto', v: (x) => x[1] }];
const filas = [['Ana; "la jefa"', 1500], ['=HYPERLINK("x")', 2], ['Ñuñoa áéí', 3.5]];
t('CSV: BOM, separador ;, comillas escapadas y sin inyección de fórmulas', () => {
  const c = BI.exportar.csv(cols, filas);
  assert.ok(c.startsWith('﻿Nombre;Monto\r\n'));
  assert.match(c, /"Ana; ""la jefa""";1500/);
  assert.match(c, /"'=HYPERLINK\(""x""\)";2/);
  assert.match(c, /Ñuñoa áéí;3,5/);
});
t('XLSX: ZIP válido y legible por Python (zipfile + openpyxl)', () => {
  const x = BI.exportar.xlsx(cols, filas, 'Prueba');
  assert.equal(String.fromCharCode(x[0], x[1]), 'PK');
  const dir = mkdtempSync(join(tmpdir(), 'cdb-xlsx-')), f = join(dir, 'p.xlsx'); writeFileSync(f, x);
  const py = `import zipfile,sys,xml.dom.minidom as m
z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
for n in z.namelist(): m.parseString(z.read(n))
try:
  import openpyxl
  ws=openpyxl.load_workbook(sys.argv[1]).active
  print('|'.join(str(c.value) for r in ws.iter_rows() for c in r))
except ImportError: print('sin-openpyxl')`;
  const out = execFileSync('python3', ['-c', py, f], { encoding: 'utf8' }).trim();
  if (out !== 'sin-openpyxl') assert.equal(out, 'Nombre|Monto|Ana; "la jefa"|1500|=HYPERLINK("x")|2|Ñuñoa áéí|3.5');
});
t('rendimiento: cálculo de hallazgos < 1,5 s', () => { const t0 = Date.now(); M.hallazgos({ periodo: 'u12', comparar: 'yoy' }); assert.ok(Date.now() - t0 < 1500); });

for (const [s, n] of res) console.log(s, n);
console.log(`\nMotor BI: ${res.filter((r) => r[0].startsWith('OK')).length}/${res.length} OK`);
process.exit(res.some((r) => r[0] === 'FALLA') ? 1 : 0);
