/* Centro de Dirección · Motor de indicadores (código determinista, ADR-C05).
   Todos los módulos leen de aquí: mismos filtros, misma fuente, mismas cifras.
   Nada se inventa: cada hallazgo lleva su evidencia calculada y los supuestos a la vista. */
(function (g) {
  'use strict';
  var BI = g.BI, F = BI.fecha, H = BI.HOTEL;
  var D, HOY, porId = {};
  var TIPO = {}, CANAL = {}, SEG = {}, FUENTE = {};
  H.tipos.forEach(function (t) { TIPO[t.id] = t; });
  H.canales.forEach(function (c) { CANAL[c.id] = c; });
  H.segmentos.forEach(function (s) { SEG[s.id] = s; });
  H.fuentes.forEach(function (s) { FUENTE[s.id] = s; });
  var EXTRA = {}; H.extras.forEach(function (e) { EXTRA[e.id] = e; });
  var r1000 = function (x) { return Math.round(x / 1000) * 1000; };
  var div = function (a, b) { return b ? a / b : 0; };

  function init(datos) {
    D = datos; HOY = datos.HOY; porId = {};
    D.huespedes.forEach(function (h) { porId[h.id] = h; });
    return D;
  }

  // ---------- Filtros y períodos ----------
  var coincide = function (r, f) { return (!f.clase || TIPO[r.tipo].clase === f.clase) && (!f.tipo || f.tipo === '*' || r.tipo === f.tipo) && (!f.canal || f.canal === '*' || r.canal === f.canal) && (!f.segmento || f.segmento === '*' || r.segmento === f.segmento); };
  // Capacidad diaria: alojamiento en unidades por noche; termas en turnos (unidades × turnos)
  var unidades = function (f, clase) { clase = clase || 'noche'; return H.tipos.reduce(function (a, t) { return a + (t.clase === clase && (!f.tipo || f.tipo === '*' || f.tipo === t.id) ? t.capDia : 0); }, 0); };
  var conDims = function (f) { return (f.tipo && f.tipo !== '*') || (f.canal && f.canal !== '*') || (f.segmento && f.segmento !== '*'); };
  var menosAnio = function (i) { var s = F.iso(i); var y = +s.slice(0, 4) - 1; var c = y + s.slice(4); if (c.slice(5) === '02-29') c = y + '-02-28'; return F.idx(c); };
  var inicioMes = function (i) { return F.idx(F.iso(i).slice(0, 8) + '01'); };
  var sumaMes = function (i, n) { var s = F.iso(i), y = +s.slice(0, 4), m = +s.slice(5, 7) - 1 + n; return F.idx(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)); };

  var PERIODOS = {
    ult30: { nombre: 'Últimos 30 días', r: function () { return [HOY - 30, HOY]; } },
    mes: { nombre: 'Mes en curso', r: function () { var a = inicioMes(HOY); return [a, sumaMes(a, 1)]; } },
    mesAnt: { nombre: 'Mes anterior', r: function () { var a = inicioMes(HOY); return [sumaMes(a, -1), a]; } },
    trim: { nombre: 'Últimos 3 meses', r: function () { var a = inicioMes(HOY); return [sumaMes(a, -3), a]; } },
    ytd: { nombre: 'Año a la fecha', r: function () { return [F.idx(F.iso(HOY).slice(0, 4) + '-01-01'), HOY]; } },
    u12: { nombre: 'Últimos 12 meses', r: function () { return [menosAnio(HOY), HOY]; } },
    p30: { nombre: 'Próximos 30 días', r: function () { return [HOY, HOY + 30]; } },
    p90: { nombre: 'Próximos 90 días', r: function () { return [HOY, HOY + 90]; } },
    a2025: { nombre: 'Año 2025', r: function () { return [F.idx('2025-01-01'), F.idx('2026-01-01')]; } },
    a2026: { nombre: 'Año 2026 (real + reservado)', r: function () { return [F.idx('2026-01-01'), F.idx('2027-01-01')]; } },
    temp: { nombre: 'Temporada alta (dic–feb)', r: function () { var y = +F.iso(HOY).slice(0, 4); return [F.idx(y + '-12-01'), F.idx(y + 1 + '-03-01')]; } }
  };
  function rango(f) {
    var x = f.periodo === 'custom' && f.d0 != null ? [f.d0, f.d1] : (PERIODOS[f.periodo] || PERIODOS.ytd).r();
    var c = null;
    if (f.comparar === 'yoy') c = [menosAnio(x[0]), menosAnio(x[1])];
    else if (f.comparar === 'prev') c = [x[0] - (x[1] - x[0]), x[0]];
    return { d0: x[0], d1: x[1], c: c, nombre: f.periodo === 'custom' ? 'Personalizado' : (PERIODOS[f.periodo] || PERIODOS.ytd).nombre };
  }

  // ---------- Estadía: lo que ocurre en el complejo día a día ----------
  // Alojamiento se mide en noches (ocupación, ADR, RevPAR); termas en turnos (3 al día por unidad).
  function estadia(f, d0, d1) {
    var n = Math.max(0, d1 - d0);
    var o = { d0: d0, d1: d1, dias: n, cap: unidades(f, 'noche') * n, capT: unidades(f, 'turno') * n, noches: 0, turnos: 0, ingAloj: 0, ingTermas: 0, ingExtras: 0, extrasN: 0, extrasT: 0,
      comisiones: 0, costoExtras: 0, llegadas: 0, llegadasN: 0, visitas: 0, pax: 0, valorLlegadas: 0, extrasLlegadas: 0,
      porCanal: {}, porTipo: {}, porSegmento: {}, porPais: {}, diaNoches: new Float64Array(n), diaTurnos: new Float64Array(n), diaIng: new Float64Array(n), diaIngN: new Float64Array(n), diaIngT: new Float64Array(n) };
    D.reservas.forEach(function (r) {
      if (r.estado === 'cancelada' || !coincide(r, f) || r.salida <= d0 || r.llegada >= d1) return;
      var tasa = CANAL[r.canal].comision, ingR = 0, t = r.clase === 'turno';
      for (var q = 0; q < r.noches; q++) {
        var nn = r.llegada + q; if (nn < d0 || nn >= d1) continue;
        var p = r.precioNoche[q], i = nn - d0; ingR += p; o.diaIng[i] += p;
        if (t) { o.turnos++; o.ingTermas += p; o.diaTurnos[i]++; o.diaIngT[i] += p; } else { o.noches++; o.ingAloj += p; o.diaNoches[i]++; o.diaIngN[i] += p; }
      }
      if (r.llegada >= d0) {
        var j = r.llegada - d0;
        o.llegadas++; if (t) o.visitas++; else o.llegadasN++;
        o.pax += r.adultos + r.ninos; o.valorLlegadas += r.total; o.extrasLlegadas += r.extrasTotal;
        o.ingExtras += r.extrasTotal; ingR += r.extrasTotal; o.diaIng[j] += r.extrasTotal;
        if (t) { o.extrasT += r.extrasTotal; o.diaIngT[j] += r.extrasTotal; } else { o.extrasN += r.extrasTotal; o.diaIngN[j] += r.extrasTotal; }
        r.extras.forEach(function (e) { o.costoExtras += e.monto * EXTRA[e.id].costo; });
      }
      o.comisiones += ingR * tasa;
      [['porCanal', r.canal], ['porTipo', r.tipo], ['porSegmento', r.segmento], ['porPais', r.pais]].forEach(function (k) {
        var m = o[k[0]][k[1]] || (o[k[0]][k[1]] = { ing: 0, llegadas: 0, extras: 0 }); m.ing += ingR; if (r.llegada >= d0) { m.llegadas++; m.extras += r.extrasTotal; }
      });
    });
    o.ingresos = o.ingAloj + o.ingTermas + o.ingExtras;
    o.ocupacion = div(o.noches, o.cap);
    o.adr = div(o.ingAloj, o.noches);
    o.revpar = div(o.ingAloj, o.cap);
    o.ocupTermas = div(o.turnos, o.capT);
    o.ingTurno = div(o.ingTermas, o.turnos);
    o.revpat = div(o.ingTermas, o.capT);
    o.ingDia = div(o.ingresos, n);
    o.ticket = div(o.valorLlegadas, o.llegadas);
    o.extrasPorReserva = div(o.extrasLlegadas, o.llegadas);
    o.costosVar = o.noches * H.costos.porNocheOcupada + o.turnos * H.costos.porTurno + o.costoExtras;
    o.costosFijos = (H.costos.fijosMes * 12 / 365) * n * div(unidades(f, 'noche') + unidades(f, 'turno') / H.nTurnos, unidades({}, 'noche') + unidades({}, 'turno') / H.nTurnos);
    o.gop = o.ingresos - o.comisiones - o.costosVar - o.costosFijos;
    o.gopMargen = div(o.gop, o.ingresos);
    var dir = 0; for (var c in o.porCanal) if (CANAL[c].directo) dir += o.porCanal[c].ing;
    o.directo = div(dir, o.ingresos);
    var per = D.perdidas.filter(function (p) { return p.fecha >= d0 && p.fecha < d1 && coincide(p, f); });
    o.perdidas = per.reduce(function (a, p) { return a + p.noches; }, 0);
    o.perdidasValor = per.reduce(function (a, p) { return a + BI.tarifa(p.tipo) * p.noches; }, 0);
    return o;
  }

  // ---------- Producción: reservas creadas en el período (ritmo comercial) ----------
  function produccion(f, d0, d1) {
    var o = { creadas: 0, canceladas: 0, valor: 0, lead: 0, los: 0, vivas: 0, vivasN: 0 };
    D.reservas.forEach(function (r) {
      if (r.creada < d0 || r.creada >= d1 || !coincide(r, f)) return;
      o.creadas++;
      if (r.estado === 'cancelada') { o.canceladas++; return; }
      o.vivas++; o.valor += r.total; o.lead += r.llegada - r.creada; if (r.clase === 'noche') { o.los += r.noches; o.vivasN++; }
    });
    o.cancelacion = div(o.canceladas, o.creadas); o.lead = div(o.lead, o.vivas); o.los = div(o.los, o.vivasN); o.ticket = div(o.valor, o.vivas);
    return o;
  }

  // ---------- Pronóstico por día y por clase (alojamiento por noche, termas por turno) ----------
  // Pickup clásico: lo que falta por vender = lo que el año anterior (mismo día de semana, −364) se reservó
  // con la misma anticipación restante, × 1,04 de tendencia, con tope en la capacidad.
  var claseDe = function (f) { return f.tipo && f.tipo !== '*' ? TIPO[f.tipo].clase : 'noche'; };
  function pronostico(f, d0, d1, clase) {
    clase = clase || claseDe(f);
    var fc2 = Object.assign({}, f, { clase: clase }), T = clase === 'turno';
    var est = estadia(fc2, d0, d1), ly = estadia(fc2, d0 - 364, d1 - 364), cap = unidades(fc2, clase), n = d1 - d0;
    var uEst = T ? est.diaTurnos : est.diaNoches, iEst = T ? est.diaIngT : est.diaIngN, uLy = T ? ly.diaTurnos : ly.diaNoches;
    var lyUnid = T ? ly.turnos : ly.noches, lyIng = T ? ly.ingTermas : ly.ingAloj, lyExt = T ? ly.extrasT : ly.extrasN;
    var lyPick = new Float64Array(n);
    D.reservas.forEach(function (r) {
      if (r.estado === 'cancelada' || !coincide(r, fc2) || r.salida <= d0 - 364 || r.llegada >= d1 - 364) return;
      for (var q = 0; q < r.noches; q++) { var nn = r.llegada + q, i = nn - (d0 - 364); if (i >= 0 && i < n && nn + 364 >= HOY && r.creada > HOY - 364) lyPick[i]++; }
    });
    var adrLy = div(lyIng, lyUnid) || div(T ? est.ingTermas : est.ingAloj, T ? est.turnos : est.noches), extraRatio = div(lyExt, lyIng);
    var o = { clase: clase, dias: [], noches: 0, ingresos: 0, otb: 0, cap: cap * n };
    for (var i = 0; i < n; i++) {
      var d = d0 + i, otb = uEst[i], fc = otb, ing = iEst[i], pick = 0;
      if (d >= HOY) { pick = Math.max(0, Math.min(cap - otb, lyPick[i] * 1.04)); fc = otb + pick; ing += pick * adrLy * (1 + extraRatio); }
      o.dias.push({ d: d, otb: otb, fc: fc, pick: pick, cap: cap, ing: ing, futuro: d >= HOY, ly: uLy[i] });
      o.noches += fc; o.ingresos += ing; o.otb += otb;
    }
    o.ocupacion = div(o.noches, o.cap); o.adrPick = adrLy; o.extraRatio = extraRatio;
    return o;
  }
  // Ingresos proyectados de todo el complejo (alojamiento + termas), día a día
  function proyeccionTotal(f, d0, d1) {
    var a = pronostico(f, d0, d1, 'noche'), b = pronostico(f, d0, d1, 'turno');
    return { ingresos: a.ingresos + b.ingresos, real: a.dias.concat(b.dias).reduce(function (s, x) { return s + (x.futuro ? 0 : x.ing); }, 0), aloj: a, termas: b };
  }

  // ---------- Precio dinámico: tarifa recomendada según ocupación pronosticada y anticipación ----------
  var BANDAS = [[0.35, 0.88, 'Demanda baja'], [0.5, 0.95, 'Demanda moderada'], [0.7, 1, 'En línea'], [0.82, 1.08, 'Demanda alta'], [0.92, 1.15, 'Demanda muy alta'], [9, 1.25, 'Casi lleno']];
  function recomendar(tipo, d, occ) {
    var bar = BI.tarifa(tipo, d), b = BANDAS.filter(function (x) { return occ < x[0]; })[0], factor = b[1], motivo = b[2];
    if (d - HOY <= 3 && occ < 0.5) { factor = 0.85; motivo = 'Último minuto con baja ocupación'; }
    factor = Math.min(1.3, Math.max(0.85, factor));
    return { bar: bar, precio: r1000(bar * factor), factor: factor, motivo: motivo };
  }
  function calendario(tipo, d0, d1) {
    var p = pronostico({ tipo: tipo }, d0, d1, TIPO[tipo].clase);
    return p.dias.map(function (x) { var occ = div(x.fc, x.cap), rec = recomendar(tipo, x.d, occ); return { d: x.d, otb: div(x.otb, x.cap), fc: occ, bar: rec.bar, rec: rec.precio, factor: rec.factor, motivo: rec.motivo, futuro: x.futuro, libres: x.cap - x.otb, cap: x.cap, pick: x.pick }; });
  }

  // ---------- Simulador de precio: elasticidad sobre la demanda aún no reservada (lo ya vendido no cambia) ----------
  function simularPrecio(f, d0, d1, delta, elasticidad) {
    var base = { ing: 0, u: 0, cap: 0 }, esc = { ing: 0, u: 0, cap: 0 };
    (f.tipo && f.tipo !== '*' ? [claseDe(f)] : ['noche', 'turno']).forEach(function (cl) {
      var p = pronostico(f, d0, d1, cl);
      p.dias.forEach(function (x) {
        base.u += x.fc; base.ing += x.ing; base.cap += x.cap; esc.cap += x.cap;
        if (!x.futuro) { esc.u += x.fc; esc.ing += x.ing; return; }
        var pick2 = Math.max(0, Math.min(x.cap - x.otb, x.pick * (1 + elasticidad * delta)));
        esc.u += x.otb + pick2;
        esc.ing += x.ing - x.pick * p.adrPick * (1 + p.extraRatio) + pick2 * p.adrPick * (1 + delta) * (1 + p.extraRatio);
      });
    });
    [base, esc].forEach(function (o) { o.ocupacion = div(o.u, o.cap); o.porUnidad = div(o.ing, o.cap); });
    return { base: base, esc: esc, dif: esc.ing - base.ing };
  }

  // ---------- Presupuesto (total del complejo, prorrateado por día) ----------
  function presupuesto(d0, d1) {
    var t = 0;
    for (var d = d0; d < d1; d++) { var k = F.iso(d).slice(0, 7), dm = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5), 0)).getUTCDate(); t += (D.presupuesto[k] || 0) / dm; }
    return t;
  }
  function mensual(f, anio) {
    var out = [];
    for (var m = 0; m < 12; m++) {
      var a = F.idx(anio + '-' + String(m + 1).padStart(2, '0') + '-01'), b = sumaMes(a, 1);
      if (a >= D.D1) break;
      var p = proyeccionTotal(f, a, b), ly = estadia(f, menosAnio(a), menosAnio(b));
      out.push({ mes: F.iso(a).slice(0, 7), real: p.real, proyeccion: p.ingresos - p.real, total: p.ingresos, ly: ly.ingresos, presupuesto: conDims(f) ? null : D.presupuesto[F.iso(a).slice(0, 7)] || 0, ocupacion: p.aloj.ocupacion, ocupTermas: p.termas.ocupacion });
    }
    return out;
  }

  // ---------- Embudo web y marketing (sesiones e inversión SIMULADAS hasta conectar GA4, Google Ads y Meta) ----------
  function embudo(f, d0, d1) {
    var o = { sesiones: 0, busquedas: 0, cotizaciones: 0, checkouts: 0, pagos: 0, inversion: 0, porFuente: {}, porDisp: {} };
    if (f.canal && f.canal !== '*' && f.canal !== 'WEB') return o;
    D.embudo.forEach(function (e) {
      if (e.fecha < d0 || e.fecha >= d1) return;
      ['sesiones', 'busquedas', 'cotizaciones', 'checkouts', 'pagos', 'inversion'].forEach(function (k) {
        o[k] += e[k];
        var a = o.porFuente[e.fuente] || (o.porFuente[e.fuente] = { sesiones: 0, busquedas: 0, cotizaciones: 0, checkouts: 0, pagos: 0, inversion: 0, ingresos: 0 }); a[k] += e[k];
        var b = o.porDisp[e.dispositivo] || (o.porDisp[e.dispositivo] = { sesiones: 0, busquedas: 0, cotizaciones: 0, checkouts: 0, pagos: 0, inversion: 0, ingresos: 0 }); b[k] += e[k];
      });
    });
    D.reservas.forEach(function (r) {
      if (r.canal !== 'WEB' || r.creada < d0 || r.creada >= d1 || r.creada > HOY) return;
      o.porFuente[r.fuente] && (o.porFuente[r.fuente].ingresos += r.total); o.porDisp[r.dispositivo] && (o.porDisp[r.dispositivo].ingresos += r.total);
    });
    o.ingresos = 0; for (var k in o.porFuente) { var x = o.porFuente[k]; o.ingresos += x.ingresos; x.conversion = div(x.pagos, x.sesiones); x.roas = x.inversion ? x.ingresos / x.inversion : null; x.cpa = x.inversion ? div(x.inversion, x.pagos) : null; }
    for (k in o.porDisp) { o.porDisp[k].conversion = div(o.porDisp[k].pagos, o.porDisp[k].sesiones); o.porDisp[k].cierre = div(o.porDisp[k].pagos, o.porDisp[k].checkouts); }
    o.conversion = div(o.pagos, o.sesiones); o.abandono = 1 - div(o.pagos, o.checkouts); o.roas = o.inversion ? o.ingresos / o.inversion : null; o.cpa = div(o.inversion, o.pagos);
    return o;
  }

  // ---------- CRM: base única de clientes con segmentación RFM ----------
  function clientes(f) {
    var m = {};
    D.reservas.forEach(function (r) {
      if (!coincide(r, f)) return;
      var c = m[r.huesped] || (m[r.huesped] = { id: r.huesped, estadias: 0, noches: 0, valor: 0, ultima: null, proxima: null, canceladas: 0, canales: {}, segmentos: {} });
      c.canales[r.canal] = (c.canales[r.canal] || 0) + 1; c.segmentos[r.segmento] = (c.segmentos[r.segmento] || 0) + 1;
      if (r.estado === 'cancelada') { c.canceladas++; return; }
      if (r.llegada > HOY) { if (c.proxima === null || r.llegada < c.proxima) c.proxima = r.llegada; }
      else { c.estadias++; c.noches += r.noches; c.valor += r.total; if (c.ultima === null || r.salida > c.ultima) c.ultima = r.salida; }
    });
    var top = function (o) { var b = null; for (var k in o) if (b === null || o[k] > o[b]) b = k; return b; };
    return Object.keys(m).map(function (id) {
      var c = m[id], h = porId[id], rec = c.ultima === null ? null : HOY - c.ultima;
      var rfm = c.estadias === 0 ? 'Por llegar' : c.estadias >= 3 && rec <= 365 ? 'Campeón' : c.estadias >= 2 && rec <= 540 ? 'Leal' : c.estadias >= 2 ? 'En riesgo' : rec <= 120 ? 'Nuevo' : rec > 365 ? 'Dormido' : 'Potencial';
      return { id: id, nombre: h.nombre, email: h.email, telefono: h.telefono, pais: h.pais, ciudad: h.ciudad, consentimiento: h.consentimiento, alta: h.alta,
        estadias: c.estadias, noches: c.noches, valor: c.valor, ticket: div(c.valor, c.estadias), ultima: c.ultima, proxima: c.proxima, recencia: rec, canceladas: c.canceladas,
        canal: top(c.canales), segmento: top(c.segmentos), rfm: rfm };
    });
  }

  // ---------- Operación diaria: alojamiento (llegadas, salidas, limpiezas) y termas (turnos, visitantes) ----------
  function operacion(f, d0, n) {
    var out = [], capN = unidades(f, 'noche'), capT = unidades(f, 'turno');
    for (var i = 0; i < n; i++) {
      var d = d0 + i, o = { d: d, llegadas: 0, salidas: 0, estancias: 0, ocupadas: 0, pax: 0, turnos: 0, visitantes: 0, porTurno: [0, 0, 0], porTipo: {} };
      H.tipos.forEach(function (t) { o.porTipo[t.id] = 0; });
      D.reservas.forEach(function (r) {
        if (r.estado === 'cancelada' || !coincide(r, f)) return;
        if (r.clase === 'turno') { if (r.llegada === d) { o.turnos++; o.visitantes += r.adultos + r.ninos; o.porTurno[r.turno]++; o.porTipo[r.tipo]++; } return; }
        if (r.llegada === d) o.llegadas++;
        if (r.salida === d) o.salidas++;
        if (r.llegada <= d && r.salida > d) { o.ocupadas++; o.pax += r.adultos + r.ninos; o.porTipo[r.tipo]++; if (r.llegada < d) o.estancias++; }
      });
      o.cap = capN; o.capT = capT; o.ocupacion = div(o.ocupadas, capN); o.ocupTermas = div(o.turnos, capT);
      o.limpiezas = o.salidas + o.estancias * 0.5; // salida = limpieza completa, estancia = repaso (media carga)
      // Supuestos: 6 limpiezas por persona y turno; 1 persona de termas cada 20 turnos vendidos (vaciado, llenado y aseo de tinas)
      o.personalAloj = o.limpiezas ? Math.ceil(o.limpiezas / 6) : 0;
      o.personalTermas = Math.max(1, Math.ceil(o.turnos / 20));
      o.personal = o.personalAloj + o.personalTermas;
      out.push(o);
    }
    return out;
  }

  // ---------- Inteligencia: hallazgos, alertas y recomendaciones con evidencia y efecto estimado ----------
  function hallazgos(f) {
    var R = rango(f), est = estadia(f, R.d0, R.d1), out = [], fmt = BI.fmt;
    var push = function (x) { out.push(x); };

    // 1. Abandono del pago en móvil
    var em = embudo(f, R.d0, R.d1), mo = em.porDisp.movil, es = em.porDisp.escritorio;
    if (mo && es && mo.checkouts > 20 && es.cierre - mo.cierre > 0.1) {
      var ticketWeb = div(em.ingresos, em.pagos), extra = Math.round((es.cierre - mo.cierre) * 0.5 * mo.checkouts);
      push({ id: 'abandono-movil', tipo: 'Oportunidad', prioridad: 'Alta', modulo: 'marketing', origen: 'Embudo simulado (GA4 pendiente)',
        titulo: 'El pago en móvil se abandona más que en escritorio',
        evidencia: 'Cierre del pago: móvil ' + fmt.pct(mo.cierre) + ' vs escritorio ' + fmt.pct(es.cierre) + ' (' + fmt.n(mo.checkouts) + ' pagos iniciados en móvil).',
        accion: 'Pago en un paso con Webpay, recordar datos del visitante y rescate por WhatsApp a los 15 minutos de abandono.',
        supuesto: 'Cerrar la mitad de la brecha: +' + extra + ' reservas × ticket web ' + fmt.clp(ticketWeb) + '.', impacto: extra * ticketWeb });
    }
    // 2. Venta intermediada
    var ota = 0, comOta = 0; for (var c in est.porCanal) if (!CANAL[c].directo) { ota += est.porCanal[c].ing; comOta += est.porCanal[c].ing * CANAL[c].comision; }
    if (div(ota, est.ingresos) > 0.15) push({ id: 'dependencia-ota', tipo: 'Oportunidad', prioridad: 'Media', modulo: 'comercial', origen: 'Reservas sintéticas',
      titulo: 'Booking y agencias concentran ' + fmt.pct(div(ota, est.ingresos)) + ' de los ingresos', evidencia: 'Comisiones pagadas en el período: ' + fmt.clp(comOta) + ' (tasa media ' + fmt.pct(div(comOta, ota)) + ').',
      accion: 'Beneficio exclusivo por reserva directa (turno de termas extra o cabalgata con descuento) y enlace al buscador en Instagram.',
      supuesto: 'Mover un tercio de esa venta a canales directos.', impacto: comOta / 3 });
    // 3 y 4. Fechas futuras de alta y baja demanda (próximos 90 días, por producto)
    var altas = 0, bajas = 0, ganancia = 0, valorBajo = 0, faltan = 0;
    H.tipos.forEach(function (t) {
      if (f.tipo && f.tipo !== '*' && f.tipo !== t.id) return;
      calendario(t.id, HOY + 1, HOY + 91).forEach(function (x) {
        if (x.fc >= 0.82 && x.rec > x.bar) { altas++; ganancia += (x.rec - x.bar) * x.pick; }
        if (x.fc < 0.3 && x.d - HOY > 7) { bajas++; faltan += (0.3 - x.fc) * x.cap; valorBajo += (0.3 - x.fc) * x.cap * x.bar * 0.5 * 0.9; }
      });
    });
    if (altas) push({ id: 'subir-tarifa', tipo: 'Oportunidad', prioridad: 'Alta', modulo: 'comercial', origen: 'Tarifas reales + reservas sintéticas',
      titulo: altas + ' fechas-producto con demanda alta y tarifa de catálogo sin ajustar', evidencia: 'Ocupación pronosticada ≥ 82 % en ' + altas + ' combinaciones de fecha y producto en los próximos 90 días (sobre todo fines de semana de verano).',
      accion: 'Activar el precio dinámico del sitio (hoy desactivado en config.js) con la tarifa recomendada del calendario comercial.',
      supuesto: 'Diferencia de tarifa solo sobre lo que falta por vender; lo ya reservado no cambia.', impacto: ganancia });
    if (bajas) push({ id: 'estimular-baja', tipo: 'Riesgo', prioridad: 'Media', modulo: 'comercial', origen: 'Tarifas reales + reservas sintéticas',
      titulo: bajas + ' fechas-producto con ocupación pronosticada bajo 30 %', evidencia: 'Faltan ' + fmt.n(Math.round(faltan)) + ' noches o turnos para llegar al 30 % (sobre todo termas de lunes a jueves).',
      accion: 'Turno de media semana con descuento para residentes de la región y paquete termas + cabalgata para la base con consentimiento.',
      supuesto: 'Recuperar la mitad del déficit a tarifa −10 %.', impacto: valorBajo });
    // 5. Demanda no atendida
    if (est.perdidas > 0) push({ id: 'demanda-no-atendida', tipo: 'Hallazgo', prioridad: est.perdidas > 300 ? 'Alta' : 'Media', modulo: 'comercial', origen: 'Reservas sintéticas',
      titulo: fmt.n(est.perdidas) + ' noches o turnos pedidos sin disponibilidad', evidencia: 'Solicitudes rechazadas por cupo completo en el período, a tarifa de catálogo: ' + fmt.clp(est.perdidasValor) + '.',
      accion: 'En fechas pico: subir tarifa antes, mínimo de 2 noches en sábados y lista de espera con aviso por WhatsApp.',
      supuesto: 'Un 30 % de esa demanda habría pagado 10 % más.', impacto: est.perdidasValor * 0.3 * 0.1 });
    // 6. Cancelaciones por canal
    var p = produccion(f, R.d0, R.d1), peor = null;
    H.canales.forEach(function (ch) { if (f.canal && f.canal !== '*' && f.canal !== ch.id) return; var x = produccion(Object.assign({}, f, { canal: ch.id }), R.d0, R.d1); if (x.creadas > 30 && (!peor || x.cancelacion > peor.x.cancelacion)) peor = { ch: ch, x: x }; });
    if (peor && peor.x.cancelacion > p.cancelacion * 1.25) push({ id: 'cancelacion-canal', tipo: 'Alerta', prioridad: 'Media', modulo: 'reservas', origen: 'Reservas sintéticas',
      titulo: peor.ch.nombre + ' cancela ' + fmt.pct(peor.x.cancelacion) + ' de sus reservas', evidencia: 'Promedio del complejo: ' + fmt.pct(p.cancelacion) + '. ' + peor.x.canceladas + ' cancelaciones en el período.',
      accion: 'Tarifa no reembolsable con 8 % de descuento en ese canal y recordatorio por WhatsApp 48 h antes.',
      supuesto: 'Recuperar 30 % del valor cancelado.', impacto: peor.x.canceladas * peor.x.ticket * 0.3 });
    // 7. Cabalgatas: venta cruzada en alojamiento
    var conC = 0, nA = 0, ticketC = 0, nC = 0;
    D.reservas.forEach(function (r) { if (r.estado === 'cancelada' || r.llegada < R.d0 || r.llegada >= R.d1 || !coincide(r, f)) return; if (r.clase === 'noche') { nA++; if (r.extras.length) conC++; } if (r.extrasTotal) { ticketC += r.extrasTotal; nC++; } });
    if (nA > 30) push({ id: 'upsell-cabalgatas', tipo: 'Oportunidad', prioridad: 'Media', modulo: 'reservas', origen: 'Precios reales de cabalgatas + reservas sintéticas',
      titulo: 'Solo ' + fmt.pct(div(conC, nA), 0) + ' de las estadías compra una cabalgata', evidencia: fmt.n(nA) + ' estadías en el período; ticket medio de cabalgata ' + fmt.clp(div(ticketC, nC)) + '.',
      accion: 'Ofrecer la cabalgata al confirmar la reserva y en el mensaje de bienvenida por WhatsApp (cupos por horario).',
      supuesto: 'Subir la venta cruzada 10 puntos.', impacto: 0.1 * nA * div(ticketC, nC) });
    // 8. Clientes a reactivar
    var cl = clientes(f), riesgo = cl.filter(function (x) { return (x.rfm === 'En riesgo' || x.rfm === 'Dormido') && x.consentimiento; });
    if (riesgo.length > 20) push({ id: 'reactivar-clientes', tipo: 'Oportunidad', prioridad: 'Media', modulo: 'clientes', origen: 'Clientes sintéticos',
      titulo: fmt.n(riesgo.length) + ' clientes a reactivar con consentimiento vigente', evidencia: 'Segmentos En riesgo y Dormido; valor histórico ' + fmt.clp(riesgo.reduce(function (a, x) { return a + x.valor; }, 0)) + '.',
      accion: 'Campaña de regreso por WhatsApp e email con fechas de baja demanda del calendario comercial. Exportar la lista desde Clientes.',
      supuesto: 'Conversión de 4 % con el ticket medio de esos clientes.', impacto: riesgo.length * 0.04 * div(riesgo.reduce(function (a, x) { return a + x.ticket; }, 0), riesgo.length) });
    // 9. Presupuesto de los próximos 3 meses
    if (!conDims(f)) {
      var a0 = inicioMes(HOY), a3 = sumaMes(a0, 3), pr = proyeccionTotal({}, a0, a3), pb = presupuesto(a0, a3);
      var txtRango = ' (' + F.iso(a0).slice(0, 7) + ' a ' + F.iso(a3 - 1).slice(0, 7) + ')';
      if (pb && pr.ingresos < pb * 0.97) push({ id: 'brecha-presupuesto', tipo: 'Alerta', prioridad: 'Alta', modulo: 'resumen', origen: 'Presupuesto sintético',
        titulo: 'La proyección de 3 meses queda ' + fmt.pct(1 - pr.ingresos / pb) + ' bajo el presupuesto', evidencia: 'Proyección ' + fmt.clp(pr.ingresos) + ' vs presupuesto ' + fmt.clp(pb) + txtRango + '.',
        accion: 'Combinar alza en fechas pico con turnos y paquetes en fechas bajas; revisar la meta mensual.', supuesto: 'Brecha a cubrir.', impacto: pb - pr.ingresos });
      else if (pb && pr.ingresos > pb * 1.03) push({ id: 'ritmo-sobre-presupuesto', tipo: 'Hallazgo', prioridad: 'Media', modulo: 'comercial', origen: 'Presupuesto sintético',
        titulo: 'El ritmo de 3 meses supera el presupuesto en ' + fmt.pct(pr.ingresos / pb - 1), evidencia: 'Proyección ' + fmt.clp(pr.ingresos) + ' vs presupuesto ' + fmt.clp(pb) + txtRango + '.',
        accion: 'Proteger tarifa: no abrir descuentos en esas fechas y exigir abono al reservar fines de semana.', supuesto: 'Sin efecto monetario directo: evita regalar margen.', impacto: null });
    }
    // 10. Operación: pico de los próximos 7 días
    var op = operacion(f, HOY, 7), pico = op.reduce(function (a, x) { return x.personal > a.personal ? x : a; }, op[0]);
    push({ id: 'operacion-semana', tipo: 'Alerta', prioridad: pico.ocupTermas > 0.7 || pico.ocupacion > 0.85 ? 'Alta' : 'Baja', modulo: 'reservas', origen: 'Reservas sintéticas',
      titulo: 'Pico operativo el ' + fmt.fecha(pico.d) + ': ' + pico.turnos + ' turnos de termas y ' + (pico.llegadas + pico.salidas) + ' llegadas o salidas',
      evidencia: 'Termas al ' + fmt.pct(pico.ocupTermas) + ' (' + pico.visitantes + ' visitantes) y alojamiento al ' + fmt.pct(pico.ocupacion) + '.',
      accion: 'Programar ' + pico.personal + ' personas (' + pico.personalTermas + ' en termas, ' + pico.personalAloj + ' en alojamiento) y reforzar el cambio de turno de las 15:00.', supuesto: '6 limpiezas por persona; 1 persona cada 20 turnos de termas.', impacto: null });
    // 11. Marketing: ROAS por fuente (simulado)
    var g1 = em.porFuente.GADS, m1 = em.porFuente.META;
    if (g1 && m1 && m1.inversion > 0 && g1.roas > m1.roas * 1.4) push({ id: 'reasignar-pauta', tipo: 'Oportunidad', prioridad: 'Media', modulo: 'marketing', origen: 'Simulado: Meta Ads y Google Ads sin conectar',
      titulo: 'Google Ads rinde ' + fmt.x(g1.roas) + ' y Meta Ads ' + fmt.x(m1.roas), evidencia: 'Inversión Meta ' + fmt.clp(m1.inversion) + ' con ' + m1.pagos + ' reservas; Google ' + fmt.clp(g1.inversion) + ' con ' + g1.pagos + '.',
      accion: 'Mover 20 % de la pauta de Meta a búsqueda de "termas Curacautín" y remarketing; usar Instagram para fechas de baja demanda.',
      supuesto: '20 % de la inversión de Meta rinde el ROAS de Google.', impacto: 0.2 * m1.inversion * (g1.roas - m1.roas) });
    // 12. Ventana de reserva
    if (R.c) {
      var pc = produccion(f, R.c[0], R.c[1]);
      if (pc.lead && p.lead < pc.lead * 0.92) push({ id: 'ventana-corta', tipo: 'Hallazgo', prioridad: 'Baja', modulo: 'marketing', origen: 'Reservas sintéticas',
        titulo: 'Se reserva con menos anticipación que el período de comparación', evidencia: 'Anticipación media ' + Math.round(p.lead) + ' días vs ' + Math.round(pc.lead) + ' días.',
        accion: 'Concentrar pauta en los 14 días previos y abrir tarifas de último minuto solo con baja ocupación.', supuesto: 'Sin efecto monetario directo.', impacto: null });
    }
    var orden = { Alta: 0, Media: 1, Baja: 2 };
    return out.sort(function (a, b) { return orden[a.prioridad] - orden[b.prioridad] || (b.impacto || 0) - (a.impacto || 0); });
  }

  // ---------- Simulador de escenarios (últimos 12 meses como base, alojamiento + termas) ----------
  function escenario(f, x) {
    var b = estadia(f, menosAnio(HOY), HOY), pp = x.ocupacion || 0, pr = x.adr || 0;
    var noches = Math.min(b.cap, b.noches + pp * b.cap), turnos = Math.min(b.capT, b.turnos + pp * b.capT);
    var aloj = noches * b.adr * (1 + pr), termas = turnos * b.ingTurno * (1 + pr);
    var extras = b.ingExtras * div(noches + turnos, b.noches + b.turnos) * (1 + (x.upsell || 0)), ing = aloj + termas + extras;
    var tasa = Math.max(0, div(b.comisiones, b.ingresos) - (x.directo || 0) * 0.15);
    var cv = noches * H.costos.porNocheOcupada + turnos * H.costos.porTurno + div(b.costoExtras, b.ingExtras) * extras;
    var gop = ing - ing * tasa - cv - b.costosFijos;
    return { base: b, ingresos: ing, gop: gop, ocupacion: div(noches, b.cap), ocupTermas: div(turnos, b.capT), adr: div(aloj, noches), revpar: div(aloj, b.cap), difIng: ing - b.ingresos, difGop: gop - b.gop, margen: div(gop, ing) };
  }

  BI.motor = { init: init, rango: rango, PERIODOS: PERIODOS, estadia: estadia, produccion: produccion, pronostico: pronostico, proyeccionTotal: proyeccionTotal, claseDe: claseDe, recomendar: recomendar, calendario: calendario,
    simularPrecio: simularPrecio, presupuesto: presupuesto, mensual: mensual, embudo: embudo, clientes: clientes, operacion: operacion, hallazgos: hallazgos, escenario: escenario,
    unidades: unidades, conDims: conDims, menosAnio: menosAnio, TIPO: TIPO, CANAL: CANAL, SEG: SEG, FUENTE: FUENTE, get HOY() { return HOY; }, get datos() { return D; } };

  // Formatos es-CL (presentación); se usan también en la redacción de hallazgos.
  var nf = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
  BI.fmt = {
    n: function (x) { return nf.format(Math.round(x || 0)); },
    clp: function (x) { return '$' + nf.format(Math.round(x || 0)); },
    mm: function (x) { var a = Math.abs(x || 0); return (x < 0 ? '−' : '') + (a >= 1e6 ? '$' + (a / 1e6).toLocaleString('es-CL', { maximumFractionDigits: a >= 1e8 ? 0 : 1 }) + ' M' : '$' + nf.format(Math.round(a))); },
    pct: function (x, d) { return ((x || 0) * 100).toLocaleString('es-CL', { maximumFractionDigits: d == null ? 1 : d }) + ' %'; },
    x: function (x) { return x == null ? '—' : x.toLocaleString('es-CL', { maximumFractionDigits: 1 }) + '×'; },
    fecha: function (i) { var s = F.iso(i); return +s.slice(8) + ' ' + MESES[+s.slice(5, 7) - 1]; },
    fechaL: function (i) { var s = F.iso(i); return +s.slice(8) + ' ' + MESES[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); },
    mes: function (k) { return MESES[+k.slice(5, 7) - 1] + ' ' + k.slice(2, 4); },
    MESES: MESES
  };
})(typeof window !== 'undefined' ? window : globalThis);
