/* Centro de Dirección · interfaz. Una sola fuente (BI.generar → BI.motor), filtros globales en la URL,
   seis módulos interconectados y estado de aprobaciones en el navegador (demo; en producción: audit_log). */
(function () {
  'use strict';
  var BI = window.BI, M = BI.motor, F = BI.fecha, fmt = BI.fmt, G = BI.graficos, H = BI.HOTEL;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var D = M.init(BI.generar()), HOY = M.HOY;
  var DEF = { periodo: 'ytd', comparar: 'yoy', tipo: '*', canal: '*', segmento: '*' };
  var est = { f: Object.assign({}, DEF), vista: 'resumen', ui: { pagR: 0, pagC: 0, calMes: 0, buscarR: '', estadoR: '*', buscarC: '', rfm: '*', consent: false, ordenC: 'valor', precio: 0, elast: -1.2, horiz: 90, inv: 1000000, esc: { ocupacion: 0.03, adr: 0.04, directo: 0.08, upsell: 0.1 } } };
  var VISTAS = { resumen: 'Dashboard ejecutivo', reservas: 'Reservas y operación', clientes: 'Clientes (CRM)', comercial: 'Comercial y precios', marketing: 'Marketing Intelligence', inteligencia: 'Business Intelligence', estado: 'Estado del sistema' };
  var guardar = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var leer = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  var decisiones = leer('cdb-bi-decisiones', {}), bitacora = leer('cdb-bi-bitacora', []);
  function registrar(accion, detalle) { bitacora.unshift({ t: new Date().toISOString(), accion: accion, detalle: detalle }); bitacora = bitacora.slice(0, 50); guardar('cdb-bi-bitacora', bitacora); }
  function toast(t) { var x = $('toast'); x.textContent = t; x.classList.add('is-on'); clearTimeout(toast.h); toast.h = setTimeout(function () { x.classList.remove('is-on'); }, 2600); }

  // ---------- Procedencia (diferencia lo funcional, lo sintético, lo simulado y lo pendiente) ----------
  var SRC = { real: ['src--real', 'Real del cliente'], fun: ['src--fun', 'Funcional'], sin: ['src--sin', 'Datos sintéticos'], sim: ['src--sim', 'Simulado'], pen: ['src--pen', 'Integración pendiente'] };
  var src = function (k, t) { return '<span class="src ' + SRC[k][0] + '">' + (t || SRC[k][1]) + '</span>'; };

  // ---------- Filtros globales ----------
  function opciones(sel, lista, todos) { sel.innerHTML = (todos ? '<option value="*">' + todos + '</option>' : '') + lista.map(function (x) { return '<option value="' + x[0] + '">' + esc(x[1]) + '</option>'; }).join(''); }
  opciones($('f-periodo'), Object.keys(M.PERIODOS).map(function (k) { return [k, M.PERIODOS[k].nombre]; }));
  opciones($('f-tipo'), H.tipos.map(function (t) { return [t.id, (t.clase === 'turno' ? 'Termas · ' : 'Alojamiento · ') + t.nombre]; }), 'Todos los productos');
  opciones($('f-canal'), H.canales.map(function (c) { return [c.id, c.nombre]; }), 'Todos los canales');
  opciones($('f-segmento'), H.segmentos.map(function (s) { return [s.id, s.nombre]; }), 'Todos los segmentos');
  function leerHash() {
    var h = location.hash.replace(/^#\/?/, ''), p = h.split('?'), v = p[0] || 'resumen';
    est.vista = VISTAS[v] ? v : 'resumen'; est.f = Object.assign({}, DEF);
    new URLSearchParams(p[1] || '').forEach(function (val, k) { if (k in DEF) est.f[k] = val; });
    if (!M.PERIODOS[est.f.periodo]) est.f.periodo = 'ytd';
    ['periodo', 'comparar', 'tipo', 'canal', 'segmento'].forEach(function (k) { $('f-' + k).value = est.f[k]; });
  }
  function hash(v) { var q = new URLSearchParams(); for (var k in DEF) if (est.f[k] !== DEF[k]) q.set(k, est.f[k]); var s = q.toString(); return '#/' + (v || est.vista) + (s ? '?' + s : ''); }
  $('filtros').addEventListener('change', function (e) { if (!e.target.name) return; est.f[e.target.name] = e.target.value; est.ui.pagR = est.ui.pagC = 0; history.replaceState(null, '', hash()); pintar(); });
  $('filtros').addEventListener('reset', function (e) { e.preventDefault(); est.f = Object.assign({}, DEF); history.replaceState(null, '', hash()); leerHash(); pintar(); });
  addEventListener('hashchange', function () { leerHash(); pintar(true); });

  // ---------- Utilidades de vista ----------
  var R, coincide = function (r) { var f = est.f; return (f.tipo === '*' || r.tipo === f.tipo) && (f.canal === '*' || r.canal === f.canal) && (f.segmento === '*' || r.segmento === f.segmento); };
  var cmpNombre = function () { return est.f.comparar === 'yoy' ? 'año anterior' : 'período anterior'; };
  function delta(a, b, o) {
    o = o || {}; if (b == null || !R.c) return '';
    var d = o.pp ? (a - b) * 100 : b ? (a / b - 1) * 100 : 0, bueno = o.inverso ? d < 0 : d > 0, cls = Math.abs(d) < 0.05 ? 'flat' : bueno ? 'up' : 'down';
    return '<span class="' + cls + '">' + (d > 0 ? '▲ +' : d < 0 ? '▼ ' : '■ ') + d.toLocaleString('es-CL', { maximumFractionDigits: 1 }) + (o.pp ? ' pp' : ' %') + '</span><span class="muted">vs ' + cmpNombre() + '</span>';
  }
  function kpi(l, v, d, extra, spark) { return '<div class="card kpi"><span class="kpi__l">' + l + '</span><span class="kpi__row"><span class="kpi__v">' + v + '</span>' + (spark || '') + '</span>' + (d === '' ? '' : '<span class="kpi__d">' + (d || '<span class="muted">sin comparación</span>') + '</span>') + (extra ? '<span class="kpi__d muted">' + extra + '</span>' : '') + '</div>'; }
  function card(t, sub, cuerpo, cls, fuente) { return '<section class="card ' + (cls || '') + '"><div class="card__h"><h2>' + t + '</h2>' + (fuente || '') + '</div>' + (sub ? '<p class="small muted">' + sub + '</p>' : '') + cuerpo + '</section>'; }
  function vh(t, sub, fuentes, acciones) { return '<div class="vh"><div><h1>' + t + '</h1><p>' + sub + '</p></div><div class="cluster">' + (fuentes || '') + (acciones || '') + '</div></div>'; }
  var periodoTxt = function () { return R.nombre + ' · ' + fmt.fechaL(R.d0) + ' al ' + fmt.fechaL(R.d1 - 1) + (R.c ? ' · comparado con ' + cmpNombre() : '') + (R.d1 > HOY ? ' · incluye reservas futuras ya confirmadas' : ''); };
  var exportBtns = function (q) { return '<button class="btn btn--quiet btn--sm" type="button" data-act="exp" data-q="' + q + '" data-fmt="xlsx">Excel</button><button class="btn btn--quiet btn--sm" type="button" data-act="exp" data-q="' + q + '" data-fmt="csv">CSV</button>'; };
  var semanal = function (arr, n) { var out = []; for (var i = 0; i < arr.length; i += n) { var s = 0; for (var j = i; j < Math.min(arr.length, i + n); j++) s += arr[j]; out.push(s); } return out; };
  var lv = function (x) { return 'lv' + (x < 0.3 ? 0 : x < 0.5 ? 1 : x < 0.65 ? 2 : x < 0.8 ? 3 : x < 0.92 ? 4 : 5); };
  var escalaHtml = '<div class="escala" aria-hidden="true">Ocupación: <span class="sw lv0"></span>&lt;30 % <span class="sw lv1"></span><span class="sw lv2"></span><span class="sw lv3"></span><span class="sw lv4"></span><span class="sw lv5"></span>≥92 %</div>';
  var ESTADO = { confirmada: ['badge--ok', 'Confirmada'], en_casa: ['badge--ok', 'En casa'], finalizada: ['badge--muted', 'Finalizada'], cancelada: ['badge--error', 'Cancelada'], no_show: ['badge--warn', 'No show'] };
  var badgeEstado = function (s) { return '<span class="badge ' + ESTADO[s][0] + '">' + ESTADO[s][1] + '</span>'; };
  var huesped = {}; D.huespedes.forEach(function (h) { huesped[h.id] = h; });
  var PAIS = { CL: 'Chile', AR: 'Argentina', BR: 'Brasil', US: 'EE. UU.', DE: 'Alemania', FR: 'Francia', OT: 'Otros' };
  var nombreProd = function (r) { return M.TIPO[r.tipo].nombre + (r.clase === 'turno' ? ' · ' + BI.HOTEL.turnos[r.turno] : ''); };
  var kfmt = function (x) { return '$' + Math.round(x / 1000) + ' mil'; };

  // ---------- Consultas exportables (misma lógica que las tablas en pantalla) ----------
  function listaReservas() {
    var q = est.ui.buscarR.trim().toLowerCase();
    return D.reservas.filter(function (r) {
      return r.llegada >= R.d0 && r.llegada < R.d1 && coincide(r) && (est.ui.estadoR === '*' || r.estado === est.ui.estadoR) && (!q || r.id.toLowerCase().indexOf(q) >= 0 || huesped[r.huesped].nombre.toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) { return a.llegada - b.llegada || (a.id < b.id ? -1 : 1); });
  }
  function listaClientes() {
    var q = est.ui.buscarC.trim().toLowerCase(), o = est.ui.ordenC;
    return M.clientes(est.f).filter(function (c) { return (est.ui.rfm === '*' || c.rfm === est.ui.rfm) && (!est.ui.consent || c.consentimiento) && (!q || c.nombre.toLowerCase().indexOf(q) >= 0 || c.email.indexOf(q) >= 0); })
      .sort(function (a, b) { return o === 'recencia' ? (a.recencia == null ? 1e9 : a.recencia) - (b.recencia == null ? 1e9 : b.recencia) : o === 'estadias' ? b.estadias - a.estadias || b.valor - a.valor : b.valor - a.valor; });
  }
  var EXPORT = {
    reservas: function () { return { base: 'reservas', hoja: 'Reservas', filas: listaReservas(), cols: [
      { t: 'Reserva', v: function (r) { return r.id; } }, { t: 'Creada', v: function (r) { return F.iso(r.creada); } }, { t: 'Llegada', v: function (r) { return F.iso(r.llegada); } }, { t: 'Salida', v: function (r) { return F.iso(r.salida); } },
      { t: 'Noches', v: function (r) { return r.noches; } }, { t: 'Producto', v: function (r) { return M.TIPO[r.tipo].nombre; } }, { t: 'Turno termas', v: function (r) { return r.clase === 'turno' ? BI.HOTEL.turnos[r.turno] : ''; } }, { t: 'Canal', v: function (r) { return M.CANAL[r.canal].nombre; } }, { t: 'Segmento', v: function (r) { return M.SEG[r.segmento].nombre; } },
      { t: 'Huésped', v: function (r) { return r.huesped; } }, { t: 'Adultos', v: function (r) { return r.adultos; } }, { t: 'Niños', v: function (r) { return r.ninos; } }, { t: 'Estado', v: function (r) { return ESTADO[r.estado][1]; } }, { t: 'Pago', v: function (r) { return r.pago; } },
      { t: 'Producto CLP', v: function (r) { return r.alojamiento; } }, { t: 'Cabalgatas CLP', v: function (r) { return r.extrasTotal; } }, { t: 'Total CLP', v: function (r) { return r.total; } }, { t: 'Comisión CLP', v: function (r) { return r.comision; } }] }; },
    clientes: function () { return { base: 'clientes', hoja: 'Clientes', filas: listaClientes(), cols: [
      { t: 'ID', v: function (c) { return c.id; } }, { t: 'Nombre', v: function (c) { return c.nombre; } }, { t: 'Correo', v: function (c) { return c.email; } }, { t: 'Teléfono', v: function (c) { return c.telefono; } },
      { t: 'País', v: function (c) { return PAIS[c.pais] || c.pais; } }, { t: 'Ciudad', v: function (c) { return c.ciudad; } }, { t: 'Consentimiento marketing', v: function (c) { return c.consentimiento ? 'Sí' : 'No'; } },
      { t: 'Segmento RFM', v: function (c) { return c.rfm; } }, { t: 'Estadías', v: function (c) { return c.estadias; } }, { t: 'Noches', v: function (c) { return c.noches; } }, { t: 'Valor histórico CLP', v: function (c) { return c.valor; } },
      { t: 'Ticket medio CLP', v: function (c) { return Math.round(c.ticket); } }, { t: 'Última salida', v: function (c) { return c.ultima == null ? '' : F.iso(c.ultima); } }, { t: 'Próxima llegada', v: function (c) { return c.proxima == null ? '' : F.iso(c.proxima); } },
      { t: 'Canal principal', v: function (c) { return M.CANAL[c.canal].nombre; } }] }; },
    hallazgos: function () { return { base: 'hallazgos', hoja: 'Hallazgos', filas: M.hallazgos(est.f), cols: [
      { t: 'Prioridad', v: function (h) { return h.prioridad; } }, { t: 'Tipo', v: function (h) { return h.tipo; } }, { t: 'Hallazgo', v: function (h) { return h.titulo; } }, { t: 'Evidencia', v: function (h) { return h.evidencia; } },
      { t: 'Acción recomendada', v: function (h) { return h.accion; } }, { t: 'Supuesto', v: function (h) { return h.supuesto; } }, { t: 'Efecto estimado CLP', v: function (h) { return h.impacto == null ? '' : Math.round(h.impacto); } },
      { t: 'Origen de datos', v: function (h) { return h.origen; } }, { t: 'Decisión', v: function (h) { return (decisiones[h.id] || {}).estado || 'Pendiente'; } }] }; },
    kpis: function () { var e = M.estadia(est.f, R.d0, R.d1), c = R.c ? M.estadia(est.f, R.c[0], R.c[1]) : {}, filas = [
      ['Ingresos totales', e.ingresos, c.ingresos], ['Ingresos alojamiento', e.ingAloj, c.ingAloj], ['Ingresos extras', e.ingExtras, c.ingExtras], ['Noches vendidas', e.noches, c.noches], ['Ocupación', e.ocupacion, c.ocupacion],
      ['ADR', e.adr, c.adr], ['RevPAR', e.revpar, c.revpar], ['TRevPAR', e.trevpar, c.trevpar], ['Llegadas', e.llegadas, c.llegadas], ['Ticket promedio', e.ticket, c.ticket], ['Comisiones', e.comisiones, c.comisiones],
      ['GOP', e.gop, c.gop], ['Margen GOP', e.gopMargen, c.gopMargen], ['Venta directa', e.directo, c.directo], ['Noches no atendidas', e.perdidas, c.perdidas]];
      return { base: 'indicadores', hoja: 'Indicadores', filas: filas, cols: [{ t: 'Indicador', v: function (x) { return x[0]; } }, { t: R.nombre, v: function (x) { return Math.round(x[1] * 1000) / 1000; } }, { t: 'Comparación', v: function (x) { return x[2] == null ? '' : Math.round(x[2] * 1000) / 1000; } }] }; }
  };

  // ======================= Vistas =======================
  var V = {};

  V.resumen = function () {
    var f = est.f, e = M.estadia(f, R.d0, R.d1), c = R.c && M.estadia(f, R.c[0], R.c[1]), p = M.produccion(f, R.d0, R.d1), pc = R.c && M.produccion(f, R.c[0], R.c[1]);
    var pres = M.conDims(f) ? null : M.presupuesto(R.d0, R.d1), hs = M.hallazgos(f), sem = e.dias > 62;
    var serie = sem ? semanal(Array.from(e.diaIng), 7) : Array.from(e.diaIng), serieC = c ? (sem ? semanal(Array.from(c.diaIng), 7) : Array.from(c.diaIng)) : null;
    var spk = G.sparkline(semanal(Array.from(e.diaIng), 7));
    var top = hs.filter(function (h) { return h.impacto; })[0];
    var narr = 'En ' + R.nombre.toLowerCase() + ' el complejo generó <b>' + fmt.mm(e.ingresos) + '</b>' + (c ? ' (' + (e.ingresos >= c.ingresos ? '+' : '') + fmt.pct(e.ingresos / c.ingresos - 1) + ' vs ' + cmpNombre() + ')' : '') + ': termas ' + fmt.mm(e.ingTermas) + ' (' + fmt.pct(e.ocupTermas) + ' de los turnos), alojamiento ' + fmt.mm(e.ingAloj) + ' (ocupación ' + fmt.pct(e.ocupacion) + ', ADR ' + fmt.clp(e.adr) + ') y cabalgatas ' + fmt.mm(e.ingExtras) + '. ' +
      'El margen operativo estimado es ' + fmt.pct(e.gopMargen) + ' y la venta directa representa ' + fmt.pct(e.directo) + ' de los ingresos.' + (top ? ' Mayor oportunidad detectada: <b>' + esc(top.titulo.toLowerCase()) + '</b> (efecto estimado ' + fmt.mm(top.impacto) + ').' : '');
    var h = vh('Dashboard ejecutivo', periodoTxt(), src('real', 'Catálogo y tarifas reales') + ' ' + src('fun', 'Cálculo funcional') + ' ' + src('sin', 'Reservas sintéticas'), exportBtns('kpis'));
    h += '<section class="card" aria-labelledby="t-narr"><div class="card__h"><h2 id="t-narr">Resumen de la dirección</h2>' + src('fun', 'Redactado por reglas · IA generativa opcional') + '</div><p>' + narr + '</p></section>';
    h += '<div class="grid g-kpi">' +
      kpi('Ingresos totales', fmt.mm(e.ingresos), delta(e.ingresos, c && c.ingresos), pres ? 'Presupuesto: ' + fmt.pct(e.ingresos / pres, 0) + ' cumplido' : 'Presupuesto: solo complejo completo', spk) +
      kpi('Termas: turnos vendidos', fmt.pct(e.ocupTermas), delta(e.ocupTermas, c && c.ocupTermas, { pp: true }), fmt.n(e.turnos) + ' de ' + fmt.n(e.capT) + ' turnos · ' + fmt.clp(e.ingTurno) + ' por turno') +
      kpi('Alojamiento: ocupación', fmt.pct(e.ocupacion), delta(e.ocupacion, c && c.ocupacion, { pp: true }), fmt.n(e.noches) + ' noches de ' + fmt.n(e.cap)) +
      kpi('Alojamiento: ADR', fmt.clp(e.adr), delta(e.adr, c && c.adr), 'RevPAR ' + fmt.clp(e.revpar)) +
      kpi('Cabalgatas', fmt.mm(e.ingExtras), delta(e.ingExtras, c && c.ingExtras), fmt.clp(e.extrasPorReserva) + ' por reserva') +
      kpi('GOP estimado', fmt.mm(e.gop), delta(e.gop, c && c.gop), 'Margen ' + fmt.pct(e.gopMargen) + ' · costos supuestos') +
      kpi('Reservas atendidas', fmt.n(e.llegadas), delta(e.llegadas, c && c.llegadas), fmt.n(e.visitas) + ' de termas · ' + fmt.n(e.llegadasN) + ' estadías · ' + fmt.n(e.pax) + ' personas') +
      kpi('Ticket promedio', fmt.clp(e.ticket), delta(e.ticket, c && c.ticket), 'Ingreso diario medio ' + fmt.mm(e.ingDia)) +
      kpi('Venta directa', fmt.pct(e.directo), delta(e.directo, c && c.directo, { pp: true }), 'Comisiones ' + fmt.mm(e.comisiones)) +
      kpi('Cancelación', fmt.pct(p.cancelacion), delta(p.cancelacion, pc && pc.cancelacion, { pp: true, inverso: true }), 'Anticipación media ' + Math.round(p.lead) + ' días · estadía ' + p.los.toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' noches') +
      '</div>';
    h += '<div class="grid g-2">' +
      card('Ingresos ' + (sem ? 'por semana' : 'por día'), 'Termas por turno, alojamiento por noche y cabalgatas al llegar.', '<div id="g-ing"></div>', 'span-2', src('sin')) +
      card('Ingresos mensuales vs presupuesto', 'Barras azules: real. Celestes: real + reservado + recogida esperada. Línea naranja: presupuesto.', '<div id="g-mes"></div>', '', src('sin', 'Presupuesto sintético')) +
      card('Ritmo de los próximos 90 días · ' + (M.claseDe(est.f) === 'turno' ? 'termas' : 'alojamiento'), 'Ocupación ya reservada y pronóstico, frente al resultado final del año anterior (semanal). Las termas se reservan con pocos días: su ritmo se lee mejor en el calendario.', '<div id="g-ritmo"></div>', '', src('fun', 'Pronóstico funcional')) +
      card('Ingresos por producto', 'Catálogo real del cliente; ventas sintéticas.', '<div id="g-prod"></div>', '', src('real', 'Productos reales') + ' ' + src('sin')) +
      card('Mezcla por canal', 'Ingresos del período y participación.', '<div id="g-canal"></div>', '', src('sin')) +
      card('Prioridades de la semana', 'Los tres hallazgos de mayor prioridad. Detalle y aprobación en Business Intelligence.', '<div class="hall">' + hs.slice(0, 3).map(hallazgoHtml.bind(null, true)).join('') + '</div><p class="small"><a href="' + hash('inteligencia') + '">Ver los ' + hs.length + ' hallazgos →</a></p>', '', '') +
      '</div>';
    $('main').innerHTML = h;
    var etq = sem ? serie.map(function (_, i) { return fmt.fecha(R.d0 + i * 7); }) : serie.map(function (_, i) { return fmt.fecha(R.d0 + i); });
    G.linea($('g-ing'), { resumen: 'Ingresos ' + R.nombre + ': ' + fmt.mm(e.ingresos), etiquetas: etq, titulos: sem ? etq.map(function (x) { return 'Semana del ' + x; }) : null, fmt: fmt.clp, fmtEje: fmt.mm, hoy: R.d1 > HOY && R.d0 <= HOY ? Math.floor((HOY - R.d0) / (sem ? 7 : 1)) : null,
      series: [{ nombre: 'Período', valores: serie, clase: 'l-1' }].concat(serieC ? [{ nombre: 'Comparación (' + cmpNombre() + ')', valores: serieC.slice(0, serie.length), clase: 'l-cmp' }] : []) });
    var anio = F.anio(R.d1 - 1), mens = M.mensual(est.f, anio), mesHoy = F.iso(HOY).slice(0, 7);
    G.barras($('g-mes'), { resumen: 'Ingresos mensuales ' + anio, cats: mens.map(function (m) { return fmt.MESES[+m.mes.slice(5) - 1]; }), titulos: mens.map(function (m) { return fmt.mes(m.mes); }), fmt: fmt.mm, fmtEje: fmt.mm,
      series: [{ nombre: 'Ingresos', valores: mens.map(function (m) { return m.total; }), clase: function (i) { return mens[i].mes >= mesHoy ? 'b-fc' : 'b-1'; } }, { nombre: 'Año anterior', valores: mens.map(function (m) { return m.ly; }), clase: 'b-cmp' }],
      leyenda: [{ nombre: 'Real', clase: 'b-1' }, { nombre: 'Proyección', clase: 'b-fc' }, { nombre: 'Año anterior', clase: 'b-cmp' }].concat(M.conDims(est.f) ? [] : [{ nombre: 'Presupuesto', clase: 'mk' }]),
      marca: M.conDims(est.f) ? null : { nombre: 'Presupuesto', valores: mens.map(function (m) { return m.presupuesto; }) } });
    var pr = M.pronostico(est.f, HOY, HOY + 91, M.claseDe(est.f)), w = function (k) { return semanal(pr.dias.map(function (x) { return x[k]; }), 7).map(function (v) { return v / (pr.dias[0].cap * 7); }); };
    G.linea($('g-ritmo'), { resumen: 'Ritmo próximos 90 días', etiquetas: w('otb').map(function (_, i) { return fmt.fecha(HOY + i * 7); }), fmt: function (v) { return fmt.pct(v); }, fmtEje: function (v) { return Math.round(v * 100) + ' %'; },
      series: [{ nombre: 'Reservado hoy', valores: w('otb'), clase: 'l-1' }, { nombre: 'Pronóstico', valores: w('fc'), clase: 'l-fc' }, { nombre: 'Final año anterior', valores: w('ly'), clase: 'l-cmp' }] });
    var prods = Object.keys(e.porTipo).sort(function (a, b) { return e.porTipo[b].ing - e.porTipo[a].ing; });
    G.barrasH($('g-prod'), prods.map(function (k) { var x = e.porTipo[k], neto = x.ing - x.extras; return { nombre: M.TIPO[k].nombre, valor: neto, texto: fmt.mm(neto) + ' · ' + fmt.pct(neto / e.ingresos, 0), clase: M.TIPO[k].clase === 'turno' ? '' : 'alt', sub: (M.TIPO[k].clase === 'turno' ? 'Termas · ' + M.TIPO[k].unidades + ' unidades × ' + BI.HOTEL.nTurnos + ' turnos' : 'Alojamiento · ' + M.TIPO[k].unidades + ' unidades') }; }).concat([{ nombre: 'Cabalgatas', valor: e.ingExtras, texto: fmt.mm(e.ingExtras) + ' · ' + fmt.pct(e.ingExtras / e.ingresos, 0), clase: 'cmp', sub: 'Venta cruzada con estadías y termas' }]));
    var canales = Object.keys(e.porCanal).sort(function (a, b) { return e.porCanal[b].ing - e.porCanal[a].ing; });
    G.barrasH($('g-canal'), canales.map(function (k) { return { nombre: M.CANAL[k].nombre, valor: e.porCanal[k].ing, texto: fmt.mm(e.porCanal[k].ing) + ' · ' + fmt.pct(e.porCanal[k].ing / e.ingresos, 0), clase: M.CANAL[k].directo ? '' : 'cmp', sub: (M.CANAL[k].directo ? 'Directo' : 'Intermediado') + ' · comisión ' + fmt.pct(M.CANAL[k].comision, 1) }; }));
  };

  V.reservas = function () {
    var ops = M.operacion(est.f, HOY, 14), hoy = ops[0], lista = listaReservas(), PP = 20, pag = Math.min(est.ui.pagR, Math.max(0, Math.ceil(lista.length / PP) - 1)), filas = lista.slice(pag * PP, pag * PP + PP);
    var h = vh('Reservas y operación', 'Operación de hoy (' + fmt.fechaL(HOY) + '): termas por horario y alojamiento; próximos 14 días y listado de reservas del período.', src('fun', 'Funcional') + ' ' + src('sin'));
    h += '<div class="grid g-kpi">' + kpi('Termas hoy', hoy.turnos + ' turnos', '', hoy.visitantes + ' visitantes · ' + fmt.pct(hoy.ocupTermas) + ' de ' + hoy.capT + ' turnos') +
      kpi('Por horario', hoy.porTurno.join(' · '), '', BI.HOTEL.turnos.join(' · ')) + kpi('Llegadas y salidas', hoy.llegadas + ' / ' + hoy.salidas, '', 'Alojamiento') +
      kpi('Alojamiento ocupado', hoy.ocupadas + ' de ' + hoy.cap, '', fmt.pct(hoy.ocupacion) + ' · ' + hoy.pax + ' huéspedes') + kpi('Personal sugerido', hoy.personal, '', hoy.personalTermas + ' termas · ' + hoy.personalAloj + ' alojamiento') + '</div>';
    h += '<div class="grid g-2">' + card('Próximos 14 días', 'Lo ya reservado: las termas se reservan con pocos días, así que los turnos crecen al acercarse la fecha. Supuestos: 6 limpiezas por persona; 1 persona cada 20 turnos.',
      '<div class="tabla-wrap" tabindex="0"><table class="tabla heat"><caption class="sr-only">Operación próximos 14 días</caption><thead><tr><th scope="col">Fecha</th><th scope="col" class="num">Turnos termas</th><th scope="col" class="num">Visitantes</th><th scope="col" class="num">Llegadas</th><th scope="col" class="num">Salidas</th><th scope="col" class="num">Alojamiento</th><th scope="col" class="num">Limpiezas</th><th scope="col" class="num">Personal</th><th scope="col">Alerta</th></tr></thead><tbody>' +
      ops.map(function (o) { return '<tr><th scope="row">' + ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][F.dow(o.d)] + ' ' + fmt.fecha(o.d) + '</th><td class="c ' + lv(o.ocupTermas) + '">' + o.turnos + '</td><td class="num">' + o.visitantes + '</td><td class="num">' + o.llegadas + '</td><td class="num">' + o.salidas + '</td><td class="c ' + lv(o.ocupacion) + '">' + fmt.pct(o.ocupacion, 0) + '</td><td class="num">' + Math.ceil(o.limpiezas) + '</td><td class="num">' + o.personal + '</td><td>' + (o.ocupacion >= 0.9 ? '<span class="badge badge--error">Alojamiento lleno</span>' : o.ocupTermas >= 0.7 ? '<span class="badge badge--warn">Termas alta</span>' : o.llegadas + o.salidas >= 8 ? '<span class="badge badge--warn">Rotación alta</span>' : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div>', 'span-2', src('fun')) +
      card('Ocupación por producto', 'Alojamiento: unidades ocupadas. Termas: turnos vendidos (unidades × ' + BI.HOTEL.nTurnos + ' turnos). Próximos 14 días.', escalaHtml + '<div class="tabla-wrap" tabindex="0"><table class="tabla heat"><caption class="sr-only">Ocupación por tipo</caption><thead><tr><th scope="col">Tipo</th>' + ops.map(function (o) { return '<th scope="col" class="num">' + fmt.fecha(o.d).split(' ')[0] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      H.tipos.filter(function (t) { return est.f.tipo === '*' || t.id === est.f.tipo; }).map(function (t) { return '<tr><th scope="row">' + t.nombre + ' (' + t.capDia + ')</th>' + ops.map(function (o) { var x = o.porTipo[t.id] / t.capDia; return '<td class="c ' + lv(x) + '" title="' + fmt.fecha(o.d) + ': ' + o.porTipo[t.id] + ' de ' + t.capDia + '">' + o.porTipo[t.id] + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>', 'span-2', src('fun')) + '</div>';
    h += card('Reservas del período (visitas de termas y estadías)', fmt.n(lista.length) + ' reservas · ' + fmt.mm(lista.reduce(function (a, r) { return a + (r.estado === 'cancelada' ? 0 : r.total); }, 0)) + ' vigentes.',
      '<div class="barra-herr"><div class="field"><label class="label" for="b-r">Buscar reserva o huésped</label><input class="input" id="b-r" data-in="buscarR" value="' + esc(est.ui.buscarR) + '" autocomplete="off"></div>' +
      '<div class="field"><label class="label" for="e-r">Estado</label><select class="select" id="e-r" data-in="estadoR"><option value="*">Todos</option>' + Object.keys(ESTADO).map(function (k) { return '<option value="' + k + '"' + (est.ui.estadoR === k ? ' selected' : '') + '>' + ESTADO[k][1] + '</option>'; }).join('') + '</select></div><div class="cluster">' + exportBtns('reservas') + '</div></div>' +
      '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Reservas</caption><thead><tr><th scope="col">Reserva</th><th scope="col">Huésped</th><th scope="col">Fecha</th><th scope="col" class="num">Noches</th><th scope="col">Producto</th><th scope="col">Canal</th><th scope="col">Estado</th><th scope="col">Pago</th><th scope="col" class="num">Total</th></tr></thead><tbody>' +
      (filas.length ? filas.map(function (r) { return '<tr><td><button class="link" type="button" data-act="res" data-id="' + r.id + '">' + r.id + '</button></td><td><button class="link" type="button" data-act="cli" data-id="' + r.huesped + '">' + esc(huesped[r.huesped].nombre) + '</button></td><td>' + fmt.fechaL(r.llegada) + '</td><td class="num">' + (r.clase === 'turno' ? '—' : r.noches) + '</td><td>' + nombreProd(r) + '</td><td>' + M.CANAL[r.canal].nombre + '</td><td>' + badgeEstado(r.estado) + '</td><td>' + r.pago + '</td><td class="num">' + fmt.clp(r.total) + '</td></tr>'; }).join('') : '<tr><td colspan="9">Sin reservas para estos filtros.</td></tr>') +
      '</tbody></table></div>' + paginador('pagR', pag, lista.length, PP), '', src('real', 'Precios reales') + ' ' + src('sin') + ' ' + src('sim', 'Pago Transbank simulado'));
    $('main').innerHTML = h;
  };
  function paginador(k, pag, n, pp) {
    var tot = Math.max(1, Math.ceil(n / pp));
    return '<div class="pag"><span class="muted">Página ' + (pag + 1) + ' de ' + tot + '</span><button class="btn btn--quiet btn--sm" type="button" data-act="pag" data-k="' + k + '" data-d="-1"' + (pag ? '' : ' disabled') + '>Anterior</button><button class="btn btn--quiet btn--sm" type="button" data-act="pag" data-k="' + k + '" data-d="1"' + (pag + 1 < tot ? '' : ' disabled') + '>Siguiente</button></div>';
  }

  V.clientes = function () {
    var todos = M.clientes(est.f), lista = listaClientes(), PP = 20, pag = Math.min(est.ui.pagC, Math.max(0, Math.ceil(lista.length / PP) - 1)), filas = lista.slice(pag * PP, pag * PP + PP);
    var conE = todos.filter(function (c) { return c.estadias > 0; }), rec = conE.filter(function (c) { return c.estadias >= 2; }).length, rfm = {};
    todos.forEach(function (c) { var x = rfm[c.rfm] || (rfm[c.rfm] = { n: 0, v: 0 }); x.n++; x.v += c.valor; });
    var ORDEN = ['Campeón', 'Leal', 'Nuevo', 'Potencial', 'En riesgo', 'Dormido', 'Por llegar'];
    var DESC = { 'Campeón': '3+ estadías, última hace menos de un año', Leal: '2+ estadías recientes', Nuevo: 'Primera estadía en los últimos 120 días', Potencial: 'Una estadía hace 4 a 12 meses', 'En riesgo': '2+ estadías, sin volver hace 18 meses', Dormido: 'Una estadía hace más de un año', 'Por llegar': 'Solo reservas futuras' };
    var h = vh('Clientes (CRM)', 'Base única de clientes de termas y alojamiento construida desde las reservas: historial, valor, segmentación RFM y consentimiento (Ley 21.719).', src('fun', 'Funcional') + ' ' + src('sin', 'Clientes ficticios'), exportBtns('clientes'));
    h += '<div class="grid g-kpi">' + kpi('Clientes', fmt.n(todos.length), '', fmt.n(conE.length) + ' con estadía cumplida') + kpi('Recurrentes', fmt.pct(rec / (conE.length || 1)), '', fmt.n(rec) + ' con 2 o más estadías') +
      kpi('Valor medio por cliente', fmt.clp(conE.reduce(function (a, c) { return a + c.valor; }, 0) / (conE.length || 1)), '', 'Histórico, estadías cumplidas') +
      kpi('Con consentimiento', fmt.pct(todos.filter(function (c) { return c.consentimiento; }).length / (todos.length || 1)), '', 'Contactables para marketing') +
      kpi('Internacionales', fmt.pct(todos.filter(function (c) { return c.pais !== 'CL'; }).length / (todos.length || 1)), '', 'País distinto de Chile') + '</div>';
    h += '<div class="grid g-2">' + card('Segmentos RFM', 'Recencia, frecuencia y valor. Elige un segmento para filtrar la lista y exportarla.', '<div id="g-rfm"></div>', '', src('fun')) +
      card('Uso responsable de datos personales', '', '<ul class="small"><li>Exportar contiene datos personales: queda en la bitácora.</li><li>Para campañas, marca “Solo con consentimiento”.</li><li>La IA solo recibe agregados, nunca nombres ni correos.</li><li>En esta demo todas las personas son ficticias y los correos usan el dominio reservado <code>ejemplo.test</code>.</li></ul>', '', src('fun', 'Regla aplicada')) + '</div>';
    h += card('Clientes', fmt.n(lista.length) + ' clientes con los filtros actuales.',
      '<div class="barra-herr"><div class="field"><label class="label" for="b-c">Buscar nombre o correo</label><input class="input" id="b-c" data-in="buscarC" value="' + esc(est.ui.buscarC) + '" autocomplete="off"></div>' +
      '<div class="field"><label class="label" for="s-c">Segmento RFM</label><select class="select" id="s-c" data-in="rfm"><option value="*">Todos</option>' + ORDEN.map(function (k) { return '<option' + (est.ui.rfm === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label class="label" for="o-c">Ordenar por</label><select class="select" id="o-c" data-in="ordenC"><option value="valor">Mayor valor</option><option value="estadias"' + (est.ui.ordenC === 'estadias' ? ' selected' : '') + '>Más estadías</option><option value="recencia"' + (est.ui.ordenC === 'recencia' ? ' selected' : '') + '>Más reciente</option></select></div>' +
      '<label class="cluster small"><input type="checkbox" data-in="consent"' + (est.ui.consent ? ' checked' : '') + '> Solo con consentimiento</label></div>' +
      '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Clientes</caption><thead><tr><th scope="col">Cliente</th><th scope="col">País</th><th scope="col" class="num">Estadías</th><th scope="col" class="num">Valor histórico</th><th scope="col">Última salida</th><th scope="col">Próxima llegada</th><th scope="col">Segmento</th><th scope="col">Canal principal</th><th scope="col">Consentimiento</th></tr></thead><tbody>' +
      (filas.length ? filas.map(function (c) { return '<tr><td><button class="link" type="button" data-act="cli" data-id="' + c.id + '">' + esc(c.nombre) + '</button></td><td>' + (PAIS[c.pais] || c.pais) + '</td><td class="num">' + c.estadias + '</td><td class="num">' + fmt.clp(c.valor) + '</td><td>' + (c.ultima == null ? '—' : fmt.fechaL(c.ultima)) + '</td><td>' + (c.proxima == null ? '—' : fmt.fechaL(c.proxima)) + '</td><td>' + c.rfm + '</td><td>' + M.CANAL[c.canal].nombre + '</td><td>' + (c.consentimiento ? '<span class="badge badge--ok">Sí</span>' : '<span class="badge badge--muted">No</span>') + '</td></tr>'; }).join('') : '<tr><td colspan="9">Sin clientes para estos filtros.</td></tr>') +
      '</tbody></table></div>' + paginador('pagC', pag, lista.length, PP), '', src('sin'));
    $('main').innerHTML = h;
    G.barrasH($('g-rfm'), ORDEN.filter(function (k) { return rfm[k]; }).map(function (k) { return { nombre: k, valor: rfm[k].n, texto: fmt.n(rfm[k].n) + ' · ' + fmt.mm(rfm[k].v), sub: DESC[k] }; }));
  };

  V.comercial = function () {
    var tipo = est.ui.calTipo || (est.f.tipo !== '*' ? est.f.tipo : 'PILETA'), a = F.idx(F.iso(HOY).slice(0, 8) + '01');
    for (var i = 0; i < est.ui.calMes; i++) a = F.idx(new Date(Date.UTC(F.anio(a), F.mes(a) + 1, 1)).toISOString().slice(0, 10));
    var b = F.idx(new Date(Date.UTC(F.anio(a), F.mes(a) + 1, 1)).toISOString().slice(0, 10)), cal = M.calendario(tipo, a, b);
    var e = M.estadia(est.f, R.d0, R.d1), anio = F.anio(R.d1 - 1), mens = M.mensual(est.f, anio), mesHoy = F.iso(HOY).slice(0, 7);
    var dif = cal.filter(function (x) { return x.futuro && x.rec !== x.bar; }).length;
    var h = vh('Comercial y precios', 'Calendario tarifario con precio dinámico recomendado, simulador de precio, presupuesto y rentabilidad por canal.', src('fun', 'Funcional') + ' ' + src('sin'));
    h += card('Calendario tarifario · ' + M.TIPO[tipo].nombre, (M.TIPO[tipo].clase === 'turno' ? 'Por turno (' + M.TIPO[tipo].unidades + ' unidades × ' + BI.HOTEL.nTurnos + ' turnos). ' : 'Por noche. ') + 'BAR = tarifa real del catálogo para ' + M.TIPO[tipo].refPax + ' personas; precio recomendado y ocupación pronosticada por día. ' + dif + ' días con ajuste sugerido. Los cambios requieren aprobación: el sistema no publica precios solo.',
      '<div class="barra-herr"><div class="field"><label class="label" for="c-t">Producto</label><select class="select" id="c-t" data-in="calTipo">' + H.tipos.map(function (t) { return '<option value="' + t.id + '"' + (t.id === tipo ? ' selected' : '') + '>' + t.nombre + '</option>'; }).join('') + '</select></div>' +
      '<div class="cluster"><button class="btn btn--quiet btn--sm" type="button" data-act="mes" data-d="-1"' + (est.ui.calMes ? '' : ' disabled') + ' aria-label="Mes anterior"><svg class="i" aria-hidden="true"><use href="../ds/icons.svg#chev-left"></use></svg></button><b class="cal__title">' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][F.mes(a)] + ' ' + F.anio(a) + '</b><button class="btn btn--quiet btn--sm" type="button" data-act="mes" data-d="1"' + (est.ui.calMes < 6 ? '' : ' disabled') + ' aria-label="Mes siguiente"><svg class="i" aria-hidden="true"><use href="../ds/icons.svg#chev-right"></use></svg></button></div>' + escalaHtml + '</div>' +
      '<div class="cal-t" role="group" aria-label="Calendario tarifario">' + ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(function (d) { return '<div class="dh" aria-hidden="true">' + d + '</div>'; }).join('') +
      new Array((F.dow(a) + 6) % 7 + 1).join('<div class="pad" aria-hidden="true"></div>') +
      cal.map(function (x) { var s = x.rec > x.bar ? '▲' : x.rec < x.bar ? '▼' : '='; return '<button type="button" class="' + lv(x.fc) + '" data-act="dia" data-d="' + x.d + '" data-t="' + tipo + '"' + (x.futuro ? '' : ' disabled') + ' aria-label="' + fmt.fechaL(x.d) + ': tarifa ' + fmt.clp(x.bar) + ', recomendada ' + fmt.clp(x.rec) + ', ocupación ' + fmt.pct(x.fc, 0) + '"><span class="n">' + +F.iso(x.d).slice(8) + '</span><span class="bar-p">BAR ' + kfmt(x.bar) + '</span>' + (x.futuro ? '<span class="rec">' + s + ' ' + kfmt(x.rec) + '</span>' : '<span>Cerrado</span>') + '<span>' + fmt.pct(x.fc, 0) + '</span></button>'; }).join('') + '</div>', '', src('real', 'Tarifa real') + ' ' + src('fun', 'Precio dinámico funcional'));
    h += '<div class="grid g-2">' + card('Simulador de precio', 'Efecto de un cambio de tarifa sobre lo que falta por vender (lo ya reservado no cambia).',
      '<div class="sim"><div class="field"><div class="fila"><label class="label" for="s-p">Cambio de tarifa</label><b id="s-p-v">' + (est.ui.precio > 0 ? '+' : '') + Math.round(est.ui.precio * 100) + ' %</b></div><input type="range" id="s-p" data-in="precio" min="-0.2" max="0.3" step="0.01" value="' + est.ui.precio + '"></div>' +
      '<div class="cluster"><div class="field"><label class="label" for="s-e">Sensibilidad al precio</label><select class="select" id="s-e" data-in="elast"><option value="-0.6"' + (est.ui.elast === -0.6 ? ' selected' : '') + '>Baja (−0,6)</option><option value="-1.2"' + (est.ui.elast === -1.2 ? ' selected' : '') + '>Media (−1,2)</option><option value="-1.8"' + (est.ui.elast === -1.8 ? ' selected' : '') + '>Alta (−1,8)</option></select></div>' +
      '<div class="field"><label class="label" for="s-h">Horizonte</label><select class="select" id="s-h" data-in="horiz"><option value="30"' + (est.ui.horiz === 30 ? ' selected' : '') + '>Próximos 30 días</option><option value="90"' + (est.ui.horiz === 90 ? ' selected' : '') + '>Próximos 90 días</option><option value="180"' + (est.ui.horiz === 180 ? ' selected' : '') + '>Próximos 180 días</option></select></div></div><div id="s-res" class="res" aria-live="polite"></div></div>', '', src('fun', 'Simulador funcional')) +
      card('Reglas de precio dinámico', 'Recomendación por ocupación pronosticada (abajo) y reglas del cliente ya escritas en config.js, hoy desactivadas hasta su aprobación.',
        '<p class="small"><b>Reglas del cliente (config.js):</b> ' + (window.CDB_CONFIG.dinamica.activa ? 'activas' : 'desactivadas') + ' · ' + window.CDB_CONFIG.dinamica.reglas.map(function (x) { return esc(x.nombre) + ' ' + x.factor.toLocaleString('es-CL') + '×'; }).join(' · ') + '</p>' +
        '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Reglas</caption><thead><tr><th scope="col">Ocupación pronosticada</th><th scope="col" class="num">Factor</th><th scope="col">Lectura</th></tr></thead><tbody>' +
        [['Menos de 35 %', 0.88, 'Demanda baja'], ['35 % a 50 %', 0.95, 'Demanda moderada'], ['50 % a 70 %', 1, 'En línea'], ['70 % a 82 %', 1.08, 'Demanda alta'], ['82 % a 92 %', 1.15, 'Demanda muy alta'], ['92 % o más', 1.25, 'Casi lleno'], ['Faltan ≤ 3 días y < 50 %', 0.85, 'Último minuto']].map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num">' + x[1].toLocaleString('es-CL') + '×</td><td>' + x[2] + '</td></tr>'; }).join('') + '</tbody></table></div>', '', src('fun')) + '</div>';
    h += '<div class="grid g-2">' + card('Presupuesto y proyección ' + anio, M.conDims(est.f) ? 'El presupuesto es del complejo completo: quita los filtros de tipo, canal y segmento para compararlo.' : 'Real hasta hoy; desde hoy, reservado + recogida esperada (pickup del año anterior).',
      '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Presupuesto</caption><thead><tr><th scope="col">Mes</th><th scope="col" class="num">Presupuesto</th><th scope="col" class="num">Real / proyección</th><th scope="col" class="num">Cumplimiento</th><th scope="col" class="num">Año anterior</th><th scope="col" class="num">Var. anual</th></tr></thead><tbody>' +
      mens.map(function (m) { return '<tr><th scope="row">' + fmt.mes(m.mes) + (m.mes >= mesHoy ? ' <span class="badge badge--muted">proy.</span>' : '') + '</th><td class="num">' + (m.presupuesto == null ? '—' : fmt.mm(m.presupuesto)) + '</td><td class="num">' + fmt.mm(m.total) + '</td><td class="num">' + (m.presupuesto ? '<span class="' + (m.total >= m.presupuesto * 0.995 ? 'up' : 'down') + '">' + fmt.pct(m.total / m.presupuesto, 0) + '</span>' : '—') + '</td><td class="num">' + fmt.mm(m.ly) + '</td><td class="num">' + (m.ly ? fmt.pct(m.total / m.ly - 1) : '—') + '</td></tr>'; }).join('') +
      (function () { var t = mens.reduce(function (s, m) { s.p += m.presupuesto || 0; s.t += m.total; s.l += m.ly; return s; }, { p: 0, t: 0, l: 0 }); return '</tbody><tfoot><tr><td>Total</td><td class="num">' + (M.conDims(est.f) ? '—' : fmt.mm(t.p)) + '</td><td class="num">' + fmt.mm(t.t) + '</td><td class="num">' + (M.conDims(est.f) || !t.p ? '—' : fmt.pct(t.t / t.p, 0)) + '</td><td class="num">' + fmt.mm(t.l) + '</td><td class="num">' + fmt.pct(t.t / t.l - 1) + '</td></tr></tfoot>'; })() + '</table></div>', '', src('sin', 'Presupuesto sintético')) +
      card('Rentabilidad por canal', 'Ingreso neto después de comisiones en el período. Base para negociar con OTA y empujar venta directa.',
        '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Canales</caption><thead><tr><th scope="col">Canal</th><th scope="col" class="num">Ingresos</th><th scope="col" class="num">Comisión</th><th scope="col" class="num">Neto</th><th scope="col" class="num">Cancelación</th></tr></thead><tbody>' +
        Object.keys(e.porCanal).sort(function (x, y) { return e.porCanal[y].ing - e.porCanal[x].ing; }).map(function (k) { var x = e.porCanal[k], com = x.ing * M.CANAL[k].comision, p = M.produccion(Object.assign({}, est.f, { canal: k }), R.d0, R.d1); return '<tr><th scope="row">' + M.CANAL[k].nombre + '</th><td class="num">' + fmt.mm(x.ing) + '</td><td class="num">' + fmt.mm(com) + '</td><td class="num">' + fmt.mm(x.ing - com) + '</td><td class="num">' + fmt.pct(p.cancelacion) + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td>Total</td><td class="num">' + fmt.mm(e.ingresos) + '</td><td class="num">' + fmt.mm(e.comisiones) + '</td><td class="num">' + fmt.mm(e.ingresos - e.comisiones) + '</td><td></td></tr></tfoot></table></div>', '', src('sin')) + '</div>';
    $('main').innerHTML = h; simPrecio();
  };
  function simPrecio() {
    var s = M.simularPrecio(est.f, HOY, HOY + est.ui.horiz, est.ui.precio, est.ui.elast), el = $('s-res'); if (!el) return;
    $('s-p-v').textContent = (est.ui.precio > 0 ? '+' : '') + Math.round(est.ui.precio * 100) + ' %';
    el.innerHTML = '<div><span class="small muted">Ingresos proyectados</span><b>' + fmt.mm(s.esc.ing) + '</b><span class="small ' + (s.dif >= 0 ? 'up' : 'down') + '">' + (s.dif >= 0 ? '+' : '') + fmt.mm(s.dif) + '</span></div>' +
      '<div><span class="small muted">Ocupación (noches y turnos)</span><b>' + fmt.pct(s.esc.ocupacion) + '</b><span class="small muted">base ' + fmt.pct(s.base.ocupacion) + '</span></div>' +
      '<div><span class="small muted">Ingreso por unidad disponible</span><b>' + fmt.clp(s.esc.porUnidad) + '</b><span class="small muted">base ' + fmt.clp(s.base.porUnidad) + '</span></div>';
  }

  V.marketing = function () {
    var em = M.embudo(est.f, R.d0, Math.min(R.d1, HOY + 1)), c = R.c ? M.embudo(est.f, R.c[0], R.c[1]) : null, e = M.estadia(est.f, R.d0, R.d1);
    var otaTicket = 0, otaN = 0; D.reservas.forEach(function (r) { if (r.estado !== 'cancelada' && r.creada >= R.d0 && r.creada < R.d1 && !M.CANAL[r.canal].directo && coincide(r)) { otaTicket += r.total * M.CANAL[r.canal].comision; otaN++; } });
    var cpaOta = otaN ? otaTicket / otaN : 0, ticketWeb = em.pagos ? em.ingresos / em.pagos : 0, cpaWeb = em.pagos ? em.inversion / em.pagos + ticketWeb * 0.025 : 0;
    var h = vh('Marketing Intelligence', 'Embudo de la web directa, rendimiento por fuente y costo de adquisición. Las fuentes publicitarias aún no están conectadas: sus cifras son simuladas.', src('sim', 'Sesiones e inversión simuladas') + ' ' + src('pen', 'GA4, Google Ads y Meta pendientes'));
    h += '<div class="grid g-3">' + [
      ['Google Analytics 4', 'GA4 Data API (gratuita) con cuenta de servicio de solo lectura.', 'Sesiones, fuente/medio, dispositivo, eventos del embudo (search, view_item, begin_checkout, purchase).'],
      ['Google Ads', 'Google Ads API (gratuita; requiere token de desarrollador y OAuth del cliente).', 'Inversión, clics, CPC y conversiones por campaña; ROAS real por reserva pagada.'],
      ['Meta Ads', 'Marketing API de Meta (gratuita; app de Meta y token de sistema).', 'Inversión, alcance, CTR y conversiones (Conversions API desde el motor, sin datos personales en claro).']
    ].map(function (x) { return '<div class="integ"><div class="h-meta"><h3>' + x[0] + '</h3>' + src('pen', 'Pendiente') + '</div><p class="small"><b>Conexión:</b> ' + x[1] + '</p><p class="small"><b>Aportará:</b> ' + x[2] + '</p></div>'; }).join('') + '</div>';
    if (!em.sesiones) { $('main').innerHTML = h + card('Sin datos de embudo', '', '<p>El embudo existe solo para la web directa y para fechas pasadas. Cambia el filtro de canal a “Web directa” o “Todos” y elige un período pasado.</p>'); return; }
    h += '<div class="grid g-kpi">' + kpi('Sesiones web', fmt.n(em.sesiones), c && delta(em.sesiones, c.sesiones), 'Simulado hasta conectar GA4') + kpi('Conversión', fmt.pct(em.conversion, 2), c && delta(em.conversion, c.conversion, { pp: true }), 'Sesión → reserva pagada') +
      kpi('Abandono del pago', fmt.pct(em.abandono), c && delta(em.abandono, c.abandono, { pp: true, inverso: true }), fmt.n(em.checkouts - em.pagos) + ' pagos no terminados') + kpi('Inversión publicitaria', fmt.mm(em.inversion), c && delta(em.inversion, c.inversion, { inverso: true }), 'Simulada') +
      kpi('ROAS', fmt.x(em.roas), c && delta(em.roas || 0, c.roas || 0), 'Ingresos web / inversión') + kpi('Costo por reserva web', fmt.clp(cpaWeb), '', 'Pauta + pasarela 2,5 % · OTA: ' + fmt.clp(cpaOta)) + '</div>';
    h += '<div class="grid g-2">' + card('Embudo de reserva web', 'Cada etapa con su conversión desde la anterior. Los pagos son las reservas web reales del sistema.', '<div id="g-emb"></div>', '', src('sim', 'Etapas previas al pago simuladas')) +
      card('Costo de adquirir una reserva', 'Cuánto cuesta, en promedio, cada reserva según el canal en el período.', '<div id="g-cpa"></div><p class="small muted">Lectura: cada punto de venta que pasa de OTA a web directa ahorra en torno a ' + fmt.clp(cpaOta - cpaWeb) + ' por reserva.</p>', '', src('sim')) + '</div>';
    h += card('Rendimiento por fuente', 'Atribución de último clic de la web directa.', '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Fuentes</caption><thead><tr><th scope="col">Fuente</th><th scope="col" class="num">Sesiones</th><th scope="col" class="num">Reservas</th><th scope="col" class="num">Conversión</th><th scope="col" class="num">Ingresos</th><th scope="col" class="num">Inversión</th><th scope="col" class="num">ROAS</th><th scope="col" class="num">Costo por reserva</th></tr></thead><tbody>' +
      Object.keys(em.porFuente).sort(function (a, b) { return em.porFuente[b].ingresos - em.porFuente[a].ingresos; }).map(function (k) { var x = em.porFuente[k]; return '<tr><th scope="row">' + M.FUENTE[k].nombre + '</th><td class="num">' + fmt.n(x.sesiones) + '</td><td class="num">' + fmt.n(x.pagos) + '</td><td class="num">' + fmt.pct(x.conversion, 2) + '</td><td class="num">' + fmt.mm(x.ingresos) + '</td><td class="num">' + (x.inversion ? fmt.mm(x.inversion) : '—') + '</td><td class="num">' + fmt.x(x.roas) + '</td><td class="num">' + (x.cpa ? fmt.clp(x.cpa) : '—') + '</td></tr>'; }).join('') +
      '</tbody></table></div>', '', src('sim'));
    h += '<div class="grid g-2">' + card('Móvil y escritorio', 'Cierre del pago = pagos / pagos iniciados.', '<div id="g-disp"></div>', '', src('sim')) +
      card('Simulador de inversión en Google Ads', 'Inversión mensual adicional con rendimientos decrecientes sobre el costo por reserva actual.', '<div class="sim"><div class="field"><div class="fila"><label class="label" for="s-i">Inversión adicional por mes</label><b id="s-i-v">' + fmt.clp(est.ui.inv) + '</b></div><input type="range" id="s-i" data-in="inv" min="0" max="5000000" step="100000" value="' + est.ui.inv + '"></div><div id="s-i-res" class="res" aria-live="polite"></div></div>', '', src('sim')) + '</div>';
    $('main').innerHTML = h;
    var et = [['Sesiones', em.sesiones], ['Búsquedas con fechas', em.busquedas], ['Vieron precio', em.cotizaciones], ['Iniciaron pago', em.checkouts], ['Reservas pagadas', em.pagos]];
    G.barrasH($('g-emb'), et.map(function (x, i) { return { nombre: x[0], valor: x[1], texto: fmt.n(x[1]), sub: i ? fmt.pct(x[1] / et[i - 1][1]) + ' de la etapa anterior · abandono ' + fmt.pct(1 - x[1] / et[i - 1][1]) : '100 %' }; }));
    G.barrasH($('g-cpa'), [{ nombre: 'Web directa (pauta + pasarela)', valor: cpaWeb, texto: fmt.clp(cpaWeb) }, { nombre: 'OTA y agencias (comisión)', valor: cpaOta, texto: fmt.clp(cpaOta), clase: 'cmp' }]);
    G.barrasH($('g-disp'), ['movil', 'escritorio'].map(function (k) { var x = em.porDisp[k]; return { nombre: k === 'movil' ? 'Móvil' : 'Escritorio', valor: x.cierre, texto: fmt.pct(x.cierre) + ' cierre', sub: fmt.n(x.sesiones) + ' sesiones · conversión ' + fmt.pct(x.conversion, 2) + ' · ' + fmt.n(x.pagos) + ' reservas' }; }), { max: 1 });
    simInv(em, ticketWeb);
  };
  function simInv(em, ticketWeb) {
    var el = $('s-i-res'); if (!el) return;
    var meses = Math.max(1, (Math.min(R.d1, HOY + 1) - R.d0) / 30.4), g = em.porFuente.GADS || { inversion: 0, pagos: 0 }, cpa = g.pagos ? g.inversion / g.pagos : 20000, base = g.inversion / meses || 1;
    var x = est.ui.inv, res = x / (cpa * (1 + x / (2 * base))), ing = res * ticketWeb;
    $('s-i-v').textContent = fmt.clp(x);
    el.innerHTML = '<div><span class="small muted">Reservas adicionales/mes</span><b>' + res.toLocaleString('es-CL', { maximumFractionDigits: 1 }) + '</b></div><div><span class="small muted">Ingresos adicionales/mes</span><b>' + fmt.mm(ing) + '</b></div><div><span class="small muted">ROAS incremental</span><b>' + fmt.x(x ? ing / x : null) + '</b></div>';
  }

  function hallazgoHtml(compacto, x) {
    var d = decisiones[x.id];
    return '<article class="h-card h-card--' + x.prioridad + '"><div class="h-meta"><span class="badge ' + (x.prioridad === 'Alta' ? 'badge--error' : x.prioridad === 'Media' ? 'badge--warn' : 'badge--ok') + '">Prioridad ' + x.prioridad.toLowerCase() + '</span><span class="badge badge--muted">' + x.tipo + '</span>' + (d ? '<span class="' + (d.estado === 'Aprobada' ? 'estado-ok' : 'estado-no') + '">' + d.estado + '</span>' : '') + '</div>' +
      '<h3>' + esc(x.titulo) + '</h3><p><b>Evidencia:</b> ' + esc(x.evidencia) + '</p><p><b>Acción:</b> ' + esc(x.accion) + '</p>' +
      (compacto ? '' : '<p class="small muted"><b>Supuesto:</b> ' + esc(x.supuesto) + ' · <b>Origen:</b> ' + esc(x.origen) + '</p>') +
      '<div class="h-acc">' + (x.impacto ? '<span class="h-imp">' + fmt.mm(x.impacto) + '</span><span class="small muted">efecto estimado</span>' : '') +
      (compacto ? '' : '<a class="btn btn--quiet btn--sm" href="' + hash(x.modulo) + '">Ver en ' + VISTAS[x.modulo] + '</a><button class="btn btn--brand btn--sm" type="button" data-act="dec" data-id="' + x.id + '" data-e="Aprobada">Aprobar</button><button class="btn btn--quiet btn--sm" type="button" data-act="dec" data-id="' + x.id + '" data-e="Descartada">Descartar</button>') + '</div></article>';
  }

  V.inteligencia = function () {
    var hs = M.hallazgos(est.f), imp = hs.reduce(function (a, x) { return a + (x.impacto || 0); }, 0), apr = hs.filter(function (x) { return (decisiones[x.id] || {}).estado === 'Aprobada'; });
    var h = vh('Business Intelligence', 'Hallazgos, alertas y recomendaciones calculados con reglas deterministas sobre la misma fuente de datos. Ninguna acción se ejecuta sin aprobación humana.', src('fun', 'Motor de reglas funcional') + ' ' + src('sin'), exportBtns('hallazgos'));
    h += '<div class="grid g-kpi">' + kpi('Hallazgos activos', hs.length, '', hs.filter(function (x) { return x.prioridad === 'Alta'; }).length + ' de prioridad alta') + kpi('Efecto potencial', fmt.mm(imp), '', 'Suma de estimaciones, no aditivas en rigor') +
      kpi('Aprobados', apr.length + ' de ' + hs.length, '', fmt.mm(apr.reduce(function (a, x) { return a + (x.impacto || 0); }, 0)) + ' en efecto estimado') + '</div>';
    h += '<div class="grid g-2"><section class="card span-2" aria-labelledby="t-h"><div class="card__h"><h2 id="t-h">Hallazgos y recomendaciones</h2>' + src('fun') + '</div><div class="hall">' + hs.map(hallazgoHtml.bind(null, false)).join('') + '</div></section>';
    var s = est.ui.esc, sl = function (k, l, min, max, step, unidad) { return '<div class="field"><div class="fila"><label class="label" for="e-' + k + '">' + l + '</label><b id="e-' + k + '-v"></b></div><input type="range" id="e-' + k + '" data-in="esc.' + k + '" data-u="' + unidad + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + s[k] + '"></div>'; };
    h += card('Simulador de escenarios', 'Base: últimos 12 meses con los filtros actuales. Mueve las palancas y observa ingresos y GOP.', '<div class="sim">' + sl('ocupacion', 'Ocupación (noches y turnos)', -0.1, 0.15, 0.01, 'pp') + sl('adr', 'Tarifas', -0.1, 0.2, 0.01, '%') + sl('directo', 'Venta directa (mezcla)', 0, 0.25, 0.01, 'pp') + sl('upsell', 'Venta de cabalgatas', 0, 0.5, 0.05, '%') + '<div id="e-res" class="res" aria-live="polite"></div></div>', '', src('fun', 'Simulador funcional')) +
      card('Próximos 6 meses vs presupuesto', 'Reservado + recogida esperada, por mes.', '<div id="g-6m"></div>', '', src('sin', 'Presupuesto sintético')) + '</div>';
    h += card('Bitácora de decisiones', 'Aprobaciones, descartes y exportaciones de esta sesión de demostración (en producción: audit_log inmutable con usuario y TOTP).',
      bitacora.length ? '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Bitácora</caption><thead><tr><th scope="col">Fecha y hora</th><th scope="col">Acción</th><th scope="col">Detalle</th></tr></thead><tbody>' + bitacora.map(function (b) { return '<tr><td>' + new Date(b.t).toLocaleString('es-CL', { timeZone: 'America/Santiago' }) + '</td><td>' + esc(b.accion) + '</td><td>' + esc(b.detalle) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">Aún no hay decisiones registradas.</p>', '', src('sim', 'Bitácora local de demo'));
    $('main').innerHTML = h; simEsc();
    var meses = M.mensual({}, F.anio(HOY)).concat(M.mensual({}, F.anio(HOY) + 1)).filter(function (m) { return m.mes >= F.iso(HOY).slice(0, 7); }).slice(0, 6);
    var fil = M.conDims(est.f) ? M.mensual(est.f, F.anio(HOY)).concat(M.mensual(est.f, F.anio(HOY) + 1)).filter(function (m) { return m.mes >= F.iso(HOY).slice(0, 7); }).slice(0, 6) : meses;
    G.barras($('g-6m'), { resumen: 'Proyección 6 meses', cats: fil.map(function (m) { return fmt.mes(m.mes); }), fmt: fmt.mm, fmtEje: fmt.mm, series: [{ nombre: 'Proyección', valores: fil.map(function (m) { return m.total; }), clase: 'b-fc' }, { nombre: 'Año anterior', valores: fil.map(function (m) { return m.ly; }), clase: 'b-cmp' }],
      marca: M.conDims(est.f) ? null : { nombre: 'Presupuesto', valores: meses.map(function (m) { return m.presupuesto; }) } });
  };
  function simEsc() {
    var el = $('e-res'); if (!el) return; var s = est.ui.esc, r = M.escenario(est.f, s);
    ['ocupacion', 'adr', 'directo', 'upsell'].forEach(function (k) { var u = $('e-' + k).dataset.u; $('e-' + k + '-v').textContent = (s[k] > 0 ? '+' : '') + (s[k] * 100).toLocaleString('es-CL', { maximumFractionDigits: 0 }) + ' ' + u; });
    el.innerHTML = '<div><span class="small muted">Ingresos anuales</span><b>' + fmt.mm(r.ingresos) + '</b><span class="small ' + (r.difIng >= 0 ? 'up' : 'down') + '">' + (r.difIng >= 0 ? '+' : '') + fmt.mm(r.difIng) + '</span></div><div><span class="small muted">GOP anual</span><b>' + fmt.mm(r.gop) + '</b><span class="small ' + (r.difGop >= 0 ? 'up' : 'down') + '">' + (r.difGop >= 0 ? '+' : '') + fmt.mm(r.difGop) + '</span></div><div><span class="small muted">Margen GOP</span><b>' + fmt.pct(r.margen) + '</b><span class="small muted">base ' + fmt.pct(r.base.gopMargen) + '</span></div><div><span class="small muted">RevPAR</span><b>' + fmt.clp(r.revpar) + '</b><span class="small muted">base ' + fmt.clp(r.base.revpar) + '</span></div>';
  }

  V.estado = function () {
    var filas = [
      ['Catálogo y tarifas', 'Nombres, grupos, capacidades por unidad y tarifas del catálogo 2025, leídos de web/config.js y cotizados con web/precios.js (los mismos del sitio público)', 'real', 'Confirmar vigencia de precios 2025 y tarifas con niños'],
      ['Inventario', '5 habitaciones del lodge, 4 cabañas para dos, 1 para cuatro, ' + M.TIPO.CAMPING.unidades + ' sitios de camping; 33 unidades termales (9/8/8/8) × ' + BI.HOTEL.nTurnos + ' turnos (' + BI.HOTEL.turnos.join(', ') + ')', 'real', 'Confirmado por el cliente. Para agregar sitios de camping, subir unidades en config.js'],
      ['Reservas, clientes y presupuesto', fmt.n(D.reservas.length) + ' reservas, ' + fmt.n(D.huespedes.length) + ' clientes ficticios, ene 2025 – jun 2027; presupuesto y costos supuestos', 'sin', 'Base de reservas propia (PostgreSQL) o importación desde planillas del cliente'],
      ['Dashboard ejecutivo', 'Indicadores de termas (turnos), alojamiento (noches) y cabalgatas, comparación histórica, presupuesto, ritmo y resumen redactado', 'fun', 'Conectar a la API del motor (mismas fórmulas)'],
      ['Filtros globales', 'Período, comparación, producto, canal y segmento; se comparten por URL y aplican a todos los módulos', 'fun', 'Ninguno'],
      ['Reservas y operación', 'Termas por horario, llegadas y salidas, personal sugerido, mapa de calor por producto, listado, ficha y exportación', 'fun', 'Modelo de reservas por noche y por turno (ADR-C02)'],
      ['Pagos', 'Estado de pago mostrado en cada reserva', 'sim', 'Transbank Webpay Plus (integración y certificación)'],
      ['Clientes (CRM)', 'Base única desde reservas, RFM, consentimiento, ficha con historial, Excel y CSV', 'fun', 'Tabla de clientes con consentimientos y supresión (Ley 21.719)'],
      ['Comercial y precios', 'Calendario por producto con tarifa real y precio recomendado, simulador, presupuesto y rentabilidad por canal', 'fun', 'Aprobar tarifa → activar reglas de config.js o tarifa por fecha'],
      ['Marketing Intelligence', 'Embudo, fuentes, costo de adquisición, simulador de inversión', 'sim', 'GA4 Data API, Google Ads API, Meta Marketing API'],
      ['Business Intelligence', 'Hallazgos con evidencia, efecto estimado, aprobación humana y simulador de escenarios', 'fun', 'Persistir decisiones en bitácora inmutable'],
      ['Seguridad de acceso', 'Login de administradores con clave y código TOTP, sesión de 8 h y bloqueo por intentos (ADR-C06)', 'fun', 'Permisos por sección y bitácora por usuario al conectar la API del motor']
    ];
    var h = vh('Estado del sistema', 'Qué es funcional hoy, qué usa datos sintéticos, qué está simulado y qué integración falta. Sirve como guía honesta para la presentación.', src('real') + ' ' + src('fun') + ' ' + src('sin') + ' ' + src('sim') + ' ' + src('pen'));
    h += card('Módulos y procedencia', '', '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Estado por módulo</caption><thead><tr><th scope="col">Módulo</th><th scope="col">Qué hace hoy</th><th scope="col">Estado</th><th scope="col">Para producción</th></tr></thead><tbody>' +
      filas.map(function (x) { return '<tr><th scope="row">' + x[0] + '</th><td>' + x[1] + '</td><td>' + src(x[2]) + '</td><td>' + x[3] + '</td></tr>'; }).join('') + '</tbody></table></div>');
    h += '<div class="grid g-2">' + card('Una sola fuente de datos', '', '<ol class="small"><li><b>Generador sintético</b> (datos.js): reservas con precio por noche, huéspedes, demanda no atendida, embudo y presupuesto. Semilla fija: mismas cifras siempre.</li><li><b>Motor de indicadores</b> (motor.js): fórmulas únicas para ocupación, ADR, RevPAR, GOP, pronóstico, precios y hallazgos.</li><li><b>Módulos</b>: solo leen del motor. Por eso el total del dashboard coincide con la suma de reservas y con BI.</li></ol><p class="small muted">En producción el paso 1 se reemplaza por la API del motor sobre PostgreSQL; los pasos 2 y 3 no cambian.</p>') +
      card('Definiciones', '', '<dl class="dl small"><dt>Turnos vendidos</dt><dd>Turnos de termas vendidos / (unidades × 3 turnos × días)</dd><dt>Ocupación</dt><dd>Noches vendidas / noches disponibles (alojamiento)</dd><dt>ADR</dt><dd>Ingreso de alojamiento / noches vendidas</dd><dt>RevPAR</dt><dd>Ingreso de alojamiento / noches disponibles</dd><dt>TRevPAR</dt><dd>Ingreso total / noches disponibles</dd><dt>GOP</dt><dd>Ingresos − comisiones − costos variables − costos fijos prorrateados (supuestos sintéticos)</dd><dt>Ticket</dt><dd>Valor total de las reservas que llegan / llegadas</dd><dt>Cancelación</dt><dd>Canceladas / creadas en el período</dd><dt>ROAS</dt><dd>Ingresos atribuidos / inversión</dd></dl>') + '</div>';
    $('main').innerHTML = h;
  };

  // ---------- Diálogos: ficha de reserva y de cliente ----------
  function abrir(t, html) { $('dlg-t').textContent = t; $('dlg-b').innerHTML = html; if (!$('dlg').open) $('dlg').showModal(); }
  $('dlg-x').addEventListener('click', function () { $('dlg').close(); });
  function fichaReserva(id) {
    var r = D.reservas.filter(function (x) { return x.id === id; })[0], h = huesped[r.huesped];
    abrir('Reserva ' + r.id, '<dl class="dl"><dt>Huésped</dt><dd>' + esc(h.nombre) + '</dd><dt>Estado</dt><dd>' + badgeEstado(r.estado) + '</dd><dt>' + (r.clase === 'turno' ? 'Visita' : 'Estadía') + '</dt><dd>' + (r.clase === 'turno' ? fmt.fechaL(r.llegada) + ', turno ' + BI.HOTEL.turnos[r.turno] : fmt.fechaL(r.llegada) + ' → ' + fmt.fechaL(r.salida) + ' (' + r.noches + ' noches)') + '</dd><dt>Producto</dt><dd>' + M.TIPO[r.tipo].nombre + '</dd><dt>Ocupantes</dt><dd>' + r.adultos + ' adultos, ' + r.ninos + ' niños</dd><dt>Canal</dt><dd>' + M.CANAL[r.canal].nombre + (r.fuente ? ' · ' + M.FUENTE[r.fuente].nombre + ' (' + (r.dispositivo === 'movil' ? 'móvil' : 'escritorio') + ')' : '') + '</dd><dt>Creada</dt><dd>' + fmt.fechaL(r.creada) + ' (' + (r.llegada - r.creada) + ' días antes)</dd><dt>Pago</dt><dd>' + r.pago + ' <span class="src src--sim">Simulado</span></dd></dl>' +
      '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Detalle de cobro</caption><tbody>' + r.precioNoche.map(function (p, i) { return '<tr><td>' + (r.clase === 'turno' ? 'Turno ' + BI.HOTEL.turnos[r.turno] : 'Noche ' + fmt.fechaL(r.llegada + i)) + '</td><td class="num">' + fmt.clp(p) + '</td></tr>'; }).join('') + r.extras.map(function (e) { return '<tr><td>' + BI.HOTEL.extras.filter(function (x) { return x.id === e.id; })[0].nombre + '</td><td class="num">' + fmt.clp(e.monto) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Total</td><td class="num">' + fmt.clp(r.total) + '</td></tr><tr><td>Comisión del canal</td><td class="num">' + fmt.clp(r.comision) + '</td></tr></tfoot></table></div><p class="cluster"><button class="btn btn--quiet btn--sm" type="button" data-act="cli" data-id="' + r.huesped + '">Ver cliente</button></p>');
  }
  function fichaCliente(id) {
    var c = M.clientes({}).filter(function (x) { return x.id === id; })[0], rs = D.reservas.filter(function (r) { return r.huesped === id; }).sort(function (a, b) { return b.llegada - a.llegada; });
    registrar('cliente.ver', id + ' (ficha)');
    abrir(c.nombre, '<dl class="dl"><dt>Correo</dt><dd>' + esc(c.email) + '</dd><dt>Teléfono</dt><dd>' + esc(c.telefono) + '</dd><dt>País</dt><dd>' + (PAIS[c.pais] || c.pais) + (c.ciudad ? ' · ' + c.ciudad : '') + '</dd><dt>Segmento</dt><dd>' + c.rfm + '</dd><dt>Valor histórico</dt><dd>' + fmt.clp(c.valor) + ' en ' + c.estadias + ' estadías</dd><dt>Consentimiento</dt><dd>' + (c.consentimiento ? 'Sí, marketing' : 'No') + '</dd></dl>' +
      '<div class="tabla-wrap" tabindex="0"><table class="tabla"><caption class="sr-only">Historial</caption><thead><tr><th scope="col">Reserva</th><th scope="col">Llegada</th><th scope="col">Unidad</th><th scope="col">Estado</th><th scope="col" class="num">Total</th></tr></thead><tbody>' +
      rs.map(function (r) { return '<tr><td><button class="link" type="button" data-act="res" data-id="' + r.id + '">' + r.id + '</button></td><td>' + fmt.fechaL(r.llegada) + '</td><td>' + nombreProd(r) + '</td><td>' + badgeEstado(r.estado) + '</td><td class="num">' + fmt.clp(r.total) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="small muted">Ficha sintética. En producción: acceso auditado, rectificación y supresión a solicitud del titular.</p>');
  }
  function fichaDia(d, tipo) {
    var x = M.calendario(tipo, d, d + 1)[0];
    abrir(M.TIPO[tipo].nombre + ' · ' + fmt.fechaL(d), '<dl class="dl"><dt>Tarifa publicada (BAR)</dt><dd>' + fmt.clp(x.bar) + '</dd><dt>Precio recomendado</dt><dd>' + fmt.clp(x.rec) + ' (' + x.factor.toLocaleString('es-CL') + '×)</dd><dt>Motivo</dt><dd>' + x.motivo + '</dd><dt>Ya reservado</dt><dd>' + fmt.pct(x.otb, 0) + ' (' + x.libres + ' unidades libres)</dd><dt>Ocupación pronosticada</dt><dd>' + fmt.pct(x.fc, 0) + '</dd></dl>' +
      '<p class="small muted">Aprobar registra la decisión en la bitácora. En producción actualiza rate_calendar con auditoría y, si hay PMS o channel manager, la distribuye.</p><p class="cluster"><button class="btn btn--brand btn--sm" type="button" data-act="aprobar-tarifa" data-d="' + d + '" data-t="' + tipo + '" data-p="' + x.rec + '">Aprobar ' + fmt.clp(x.rec) + '</button><button class="btn btn--quiet btn--sm" type="button" data-act="cerrar">Mantener ' + fmt.clp(x.bar) + '</button></p>');
  }

  // ---------- Eventos delegados (sin manejadores en línea: CSP estricta) ----------
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act;
    if (a === 'exp') { var q = EXPORT[b.dataset.q](), n = BI.exportar.descargar(b.dataset.fmt, q.base, q.cols, q.filas, q.hoja); registrar('exportar.' + b.dataset.fmt, n + ' · ' + q.filas.length + ' filas'); toast('Descargado ' + n); }
    else if (a === 'res') fichaReserva(b.dataset.id);
    else if (a === 'cli') fichaCliente(b.dataset.id);
    else if (a === 'dia') fichaDia(+b.dataset.d, b.dataset.t);
    else if (a === 'cerrar') $('dlg').close();
    else if (a === 'aprobar-tarifa') { registrar('price.approve', M.TIPO[b.dataset.t].nombre + ' ' + F.iso(+b.dataset.d) + ' → ' + fmt.clp(+b.dataset.p)); $('dlg').close(); toast('Tarifa aprobada y registrada en la bitácora'); }
    else if (a === 'pag') { est.ui[b.dataset.k] = Math.max(0, est.ui[b.dataset.k] + +b.dataset.d); pintar(); }
    else if (a === 'mes') { est.ui.calMes = Math.max(0, Math.min(6, est.ui.calMes + +b.dataset.d)); pintar(); }
    else if (a === 'dec') { decisiones[b.dataset.id] = { estado: b.dataset.e, t: new Date().toISOString() }; guardar('cdb-bi-decisiones', decisiones); registrar('proposal.' + (b.dataset.e === 'Aprobada' ? 'approve' : 'dismiss'), b.dataset.id); toast('Recomendación ' + b.dataset.e.toLowerCase()); pintar(); }
  });
  var tIn;
  function entrada(ev) {
    var t = ev.target, k = t.dataset && t.dataset.in; if (!k) return;
    var v = t.type === 'checkbox' ? t.checked : t.type === 'range' || k === 'elast' || k === 'horiz' ? +t.value : t.value;
    if (k.indexOf('esc.') === 0) { est.ui.esc[k.slice(4)] = v; return simEsc(); }
    est.ui[k] = v;
    if (k === 'precio' || k === 'elast' || k === 'horiz') return simPrecio();
    if (k === 'inv') { var em = M.embudo(est.f, R.d0, Math.min(R.d1, HOY + 1)); return simInv(em, em.pagos ? em.ingresos / em.pagos : 0); }
    if (k === 'buscarR' || k === 'buscarC') { est.ui.pagR = est.ui.pagC = 0; clearTimeout(tIn); tIn = setTimeout(function () { var id = t.id, pos = t.selectionStart; pintar(); var n = $(id); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250); return; }
    est.ui.pagR = est.ui.pagC = 0; var id = t.id; pintar(); var n = $(id); if (n) n.focus();
  }
  $('main').addEventListener('input', function (ev) { var t = ev.target; if (t.tagName === 'INPUT' && t.type !== 'checkbox') entrada(ev); });
  $('main').addEventListener('change', function (ev) { var t = ev.target; if (t.tagName === 'SELECT' || t.type === 'checkbox') entrada(ev); });

  // ---------- Pintado ----------
  function pintar(foco) {
    R = M.rango(Object.assign({}, est.f, { comparar: est.f.comparar === 'no' ? null : est.f.comparar }));
    document.querySelectorAll('#nav a').forEach(function (a) { a.href = hash(a.dataset.v); if (a.dataset.v === est.vista) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = VISTAS[est.vista] + ' · Centro de Dirección · Cañón del Blanco';
    G.ocultar(); V[est.vista](); $('main').setAttribute('aria-busy', 'false');
    if (foco) { $('main').focus({ preventScroll: true }); scrollTo(0, 0); }
  }
  var tRs; addEventListener('resize', function () { clearTimeout(tRs); tRs = setTimeout(function () { if (['resumen', 'inteligencia'].indexOf(est.vista) >= 0) pintar(); }, 200); });

  // Tema (comparte preferencia con la guía del Design System)
  var html = document.documentElement, bt = $('tema');
  function tema(t) { html.dataset.theme = t; bt.setAttribute('aria-pressed', String(t === 'dark')); bt.lastChild.textContent = t === 'dark' ? ' Modo claro' : ' Modo oscuro'; try { localStorage.setItem('cdb-tema', t); } catch (e) {} }
  tema(html.dataset.theme || 'light');
  bt.addEventListener('click', function () { tema(html.dataset.theme === 'dark' ? 'light' : 'dark'); });

  // "Ver sitio de clientes" apunta al sitio público real si sitioUrl está configurado (si no, a la copia que sirve el panel).
  var cfgS = (window.CDB_CONFIG || {}).sitioUrl || '';
  if (/^https:\/\//.test(cfgS) && $('ver-sitio')) $('ver-sitio').href = cfgS;

  BI.app = { estado: est, pintar: pintar, export: EXPORT };
  leerHash(); pintar();
})();
