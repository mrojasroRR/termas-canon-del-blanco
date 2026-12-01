/* Cálculo de valor referencial a partir de las reglas de config.js. Determinista y sin red.
   Devuelve null cuando el catálogo no tiene una regla exacta: el sitio muestra "a confirmar". */
(function (g) {
  'use strict';
  function enRango(v, r) { return Array.isArray(r) ? v >= r[0] && v <= r[1] : v === r; }
  function cotizar(prod, personas, noches, ninos) {
    if (!prod || ninos > 0) return null; // el catálogo pide consultar tarifas con niños
    for (var i = 0; i < prod.precios.length; i++) {
      var r = prod.precios[i];
      if (!enRango(personas, r.p)) continue;
      if (!prod.dia && r.n !== noches) continue;
      return { monto: r.pp ? r.monto * personas : r.monto, regla: r };
    }
    return null;
  }
  function desde(prod) {
    var m = prod.precios.map(function (r) { return r.pp ? r.monto * (Array.isArray(r.p) ? r.p[0] : r.p) : r.monto; });
    return m.length ? Math.min.apply(null, m) : null;
  }
  var fmt = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
  g.Precios = { cotizar: cotizar, desde: desde, clp: function (n) { return fmt.format(n); } };
})(window);
