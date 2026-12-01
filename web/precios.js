/* Cálculo de valor referencial a partir de config.js. Determinista y sin red.
   1) Precio base: regla exacta del catálogo (personas y noches). Sin regla → null ("a confirmar").
   2) Precio dinámico (opcional, cfg.dinamica.activa): factor por noche/día según temporada, día de la semana
      y anticipación; acotado [min, max]; el total usa el factor promedio y se redondea. */
(function (g) {
  'use strict';
  function enRango(v, r) { return Array.isArray(r) ? v >= r[0] && v <= r[1] : v === r; }
  function base(prod, personas, noches, ninos) {
    if (!prod || ninos > 0) return null; // el catálogo pide consultar tarifas con niños
    for (var i = 0; i < prod.precios.length; i++) {
      var r = prod.precios[i];
      if (!enRango(personas, r.p)) continue;
      if (!prod.dia && r.n !== noches) continue;
      return { monto: r.pp ? r.monto * personas : r.monto, regla: r };
    }
    return null;
  }

  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function enTemporada(md, r) { return r.desde <= r.hasta ? md >= r.desde && md <= r.hasta : md >= r.desde || md <= r.hasta; }
  function coincide(r, fecha, prod, hoy, reglas) {
    if (r.grupos && r.grupos.indexOf(prod.grupo) < 0) return false;
    var d = parse(fecha), md = fecha.slice(5);
    if (r.tipo === 'temporada') return enTemporada(md, r);
    if (r.tipo === 'dias') {
      if (r.dias.indexOf(d.getDay()) < 0) return false;
      return !(r.fuera || []).some(function (n) { var t = reglas.filter(function (x) { return x.nombre === n; })[0]; return t && enTemporada(md, t); });
    }
    if (r.tipo === 'anticipacion') {
      var dias = Math.round((d - parse(hoy)) / 864e5);
      return (r.maxDias == null || dias <= r.maxDias) && (r.minDias == null || dias >= r.minDias);
    }
    return false;
  }
  /** Factor dinámico de una fecha (1 si está desactivado). Devuelve también las reglas aplicadas. */
  function factor(dyn, fecha, prod, hoy) {
    if (!dyn || !dyn.activa || !fecha) return { f: 1, reglas: [] };
    var f = 1, aplicadas = [];
    dyn.reglas.forEach(function (r) { if (coincide(r, fecha, prod, hoy, dyn.reglas)) { f *= r.factor; aplicadas.push(r.nombre); } });
    return { f: Math.min(dyn.max || 9, Math.max(dyn.min || 0, f)), reglas: aplicadas };
  }

  /** cotizar(prod, personas, noches, ninos, desde?, hoy?, dinamica?) → { monto, base, factor, reglas } | null */
  function cotizar(prod, personas, noches, ninos, desde, hoy, dyn) {
    var b = base(prod, personas, noches, ninos);
    if (!b) return null;
    dyn = dyn || (g.CDB_CONFIG && g.CDB_CONFIG.dinamica);
    if (!dyn || !dyn.activa || !desde) return { monto: b.monto, base: b.monto, factor: 1, reglas: [], regla: b.regla };
    hoy = hoy || iso(new Date());
    var dias = prod.dia ? 1 : noches, suma = 0, todas = {};
    for (var i = 0; i < dias; i++) {
      var d = parse(desde); d.setDate(d.getDate() + i);
      var x = factor(dyn, iso(d), prod, hoy); suma += x.f; x.reglas.forEach(function (n) { todas[n] = 1; });
    }
    var f = suma / dias, red = dyn.redondeo || 1;
    return { monto: Math.round(b.monto * f / red) * red, base: b.monto, factor: f, reglas: Object.keys(todas), regla: b.regla };
  }
  function desde(prod) {
    var m = prod.precios.map(function (r) { return r.pp ? r.monto * (Array.isArray(r.p) ? r.p[0] : r.p) : r.monto; });
    return m.length ? Math.min.apply(null, m) : null;
  }
  var fmt = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
  g.Precios = { cotizar: cotizar, factor: factor, desde: desde, clp: function (n) { return fmt.format(n); } };
})(window);
