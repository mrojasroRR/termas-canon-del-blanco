/* Centro de Dirección · Gráficos SVG propios (sin librerías; compatibles con la CSP del sitio).
   Colores por rol desde admin.css (--v-1 serie principal, --v-2 presupuesto, --v-cmp comparación).
   Cada gráfico: role="img" con resumen, leyenda cuando hay ≥ 2 series y tooltip al pasar el cursor o enfocar. */
(function (g) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', BI = g.BI;
  var el = function (n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  var tip = function () { return document.getElementById('tip'); };
  function mostrar(ev, html) {
    var t = tip(); if (!t) return; t.innerHTML = html; t.hidden = false;
    var x = ev.clientX, y = ev.clientY;
    if (x == null) { var r = ev.target.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top; }
    var w = t.offsetWidth; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; t.style.top = Math.max(8, y - t.offsetHeight - 12) + 'px';
  }
  var ocultar = function () { var t = tip(); if (t) t.hidden = true; };
  var escala = function (max) { if (max <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(max))), m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
  function leyenda(cont, series) {
    if (series.length < 2) return;
    var ul = document.createElement('ul'); ul.className = 'leyenda';
    series.forEach(function (s) { var li = document.createElement('li'); li.innerHTML = '<span class="ley ' + s.clase + '" aria-hidden="true"></span>' + s.nombre; ul.appendChild(li); });
    cont.appendChild(ul);
  }

  // Líneas en el tiempo (una sola escala Y). series: [{ nombre, valores[], clase: 'l-1'|'l-cmp'|'l-fc' }]
  function linea(cont, o) {
    cont.innerHTML = ''; leyenda(cont, o.series);
    var W = Math.max(280, cont.clientWidth || 600), Hh = o.alto || 220, m = { l: 56, r: 12, t: 10, b: 26 };
    var n = o.etiquetas.length, max = escala(Math.max.apply(null, o.series.map(function (s) { return Math.max.apply(null, s.valores.filter(function (v) { return v != null; }).concat([0])); })));
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + Hh, class: 'chart', role: 'img', 'aria-label': o.resumen }, cont);
    var X = function (i) { return m.l + (n < 2 ? 0 : (i * (W - m.l - m.r)) / (n - 1)); }, Y = function (v) { return m.t + (Hh - m.t - m.b) * (1 - v / max); };
    for (var k = 0; k <= 4; k++) { var v = (max * k) / 4; el('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'grid' }, svg); el('text', { x: m.l - 8, y: Y(v) + 4, class: 'ax', 'text-anchor': 'end' }, svg).textContent = o.fmtEje ? o.fmtEje(v) : v; }
    var paso = Math.max(1, Math.ceil(n / Math.floor((W - m.l) / 64)));
    o.etiquetas.forEach(function (e, i) { if (i % paso === 0) el('text', { x: X(i), y: Hh - 6, class: 'ax', 'text-anchor': 'middle' }, svg).textContent = e; });
    o.series.forEach(function (s) {
      var d = '', on = false;
      s.valores.forEach(function (v, i) { if (v == null) { on = false; return; } d += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; });
      el('path', { d: d, class: 'ln ' + s.clase }, svg);
    });
    if (o.hoy != null && o.hoy >= 0 && o.hoy < n) { el('line', { x1: X(o.hoy), x2: X(o.hoy), y1: m.t, y2: Hh - m.b, class: 'hoy' }, svg); el('text', { x: X(o.hoy) + 4, y: m.t + 10, class: 'ax' }, svg).textContent = 'hoy'; }
    var cruz = el('line', { y1: m.t, y2: Hh - m.b, class: 'cruz', visibility: 'hidden' }, svg);
    var zona = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: Hh - m.t - m.b, class: 'hit' }, svg);
    zona.addEventListener('mousemove', function (ev) {
      var b = svg.getBoundingClientRect(), px = ((ev.clientX - b.left) * W) / b.width, i = Math.max(0, Math.min(n - 1, Math.round(((px - m.l) * (n - 1)) / (W - m.l - m.r))));
      cruz.setAttribute('x1', X(i)); cruz.setAttribute('x2', X(i)); cruz.setAttribute('visibility', 'visible');
      mostrar(ev, '<b>' + (o.titulos ? o.titulos[i] : o.etiquetas[i]) + '</b>' + o.series.map(function (s) { return '<div><span class="ley ' + s.clase + '"></span>' + s.nombre + ': <b>' + (s.valores[i] == null ? '—' : o.fmt(s.valores[i])) + '</b></div>'; }).join(''));
    });
    zona.addEventListener('mouseleave', function () { cruz.setAttribute('visibility', 'hidden'); ocultar(); });
  }

  // Barras verticales agrupadas + marca opcional (presupuesto). series: [{ nombre, valores[], clase: 'b-1'|'b-cmp'|'b-fc' }]
  function barras(cont, o) {
    cont.innerHTML = '';
    var ley = o.series.slice(); if (o.marca) ley.push({ nombre: o.marca.nombre, clase: 'mk' }); leyenda(cont, o.leyenda || ley);
    var W = Math.max(280, cont.clientWidth || 600), Hh = o.alto || 220, m = { l: 56, r: 8, t: 10, b: 26 }, n = o.cats.length, ns = o.series.length;
    var todos = []; o.series.forEach(function (s) { todos = todos.concat(s.valores); }); if (o.marca) todos = todos.concat(o.marca.valores);
    var max = escala(Math.max.apply(null, todos.filter(function (v) { return v != null; }).concat([0])));
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + Hh, class: 'chart', role: 'img', 'aria-label': o.resumen }, cont);
    var Y = function (v) { return m.t + (Hh - m.t - m.b) * (1 - v / max); }, gw = (W - m.l - m.r) / n, bw = Math.max(3, Math.min(28, (gw * 0.72) / ns - 2));
    for (var k = 0; k <= 4; k++) { var v = (max * k) / 4; el('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'grid' }, svg); el('text', { x: m.l - 8, y: Y(v) + 4, class: 'ax', 'text-anchor': 'end' }, svg).textContent = o.fmtEje ? o.fmtEje(v) : v; }
    o.cats.forEach(function (c, i) {
      var x0 = m.l + i * gw + (gw - (bw + 2) * ns) / 2;
      el('text', { x: m.l + i * gw + gw / 2, y: Hh - 6, class: 'ax', 'text-anchor': 'middle' }, svg).textContent = c;
      o.series.forEach(function (s, j) {
        var val = s.valores[i]; if (val == null) return;
        var cls = typeof s.clase === 'function' ? s.clase(i) : s.clase, y = Y(Math.max(0, val)), h = Math.max(1, Y(0) - y), x = x0 + j * (bw + 2), rr = Math.min(4, bw / 2, h);
        el('path', { d: 'M' + x + ' ' + Y(0) + 'V' + (y + rr) + 'Q' + x + ' ' + y + ' ' + (x + rr) + ' ' + y + 'H' + (x + bw - rr) + 'Q' + (x + bw) + ' ' + y + ' ' + (x + bw) + ' ' + (y + rr) + 'V' + Y(0) + 'Z', class: 'bar ' + cls }, svg);
      });
      if (o.marca && o.marca.valores[i] != null) el('line', { x1: x0 - 3, x2: x0 + (bw + 2) * ns + 1, y1: Y(o.marca.valores[i]), y2: Y(o.marca.valores[i]), class: 'mk' }, svg);
      var hit = el('rect', { x: m.l + i * gw, y: m.t, width: gw, height: Hh - m.t - m.b, class: 'hit', tabindex: '-1' }, svg);
      var html = function () { return '<b>' + (o.titulos ? o.titulos[i] : c) + '</b>' + ley.map(function (s) { var vv = s.clase === 'mk' ? o.marca.valores[i] : s.valores[i]; return '<div><span class="ley ' + (typeof s.clase === 'function' ? s.clase(i) : s.clase) + '"></span>' + s.nombre + ': <b>' + (vv == null ? '—' : o.fmt(vv)) + '</b></div>'; }).join(''); };
      hit.addEventListener('mousemove', function (ev) { mostrar(ev, html()); });
      hit.addEventListener('mouseleave', ocultar);
    });
  }

  // Barras horizontales en HTML (ranking, mezcla, embudo). items: [{ nombre, valor, texto, sub }]
  function barrasH(cont, items, o) {
    o = o || {}; var max = o.max || Math.max.apply(null, items.map(function (x) { return x.valor; }).concat([1]));
    cont.innerHTML = '<ul class="hbar" role="list">' + items.map(function (x) {
      return '<li><div class="hbar__t"><span>' + x.nombre + '</span><b>' + x.texto + '</b></div><div class="hbar__track"><span class="hbar__fill' + (x.clase ? ' ' + x.clase : '') + '" data-w="' + Math.max(0.5, (100 * x.valor) / max).toFixed(2) + '"></span></div>' + (x.sub ? '<div class="hbar__s">' + x.sub + '</div>' : '') + '</li>';
    }).join('') + '</ul>';
    cont.querySelectorAll('[data-w]').forEach(function (s) { s.style.width = s.dataset.w + '%'; }); // CSSOM: permitido por la CSP
  }

  // Minigráfico de tendencia para las tarjetas KPI
  function sparkline(valores) {
    var v = valores.filter(function (x) { return x != null; }); if (v.length < 2) return '';
    var mx = Math.max.apply(null, v), mn = Math.min.apply(null, v), W = 96, Hh = 28;
    var d = v.map(function (x, i) { return (i ? 'L' : 'M') + ((i * W) / (v.length - 1)).toFixed(1) + ' ' + (Hh - 3 - ((x - mn) / (mx - mn || 1)) * (Hh - 6)).toFixed(1); }).join('');
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + Hh + '" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  BI.graficos = { linea: linea, barras: barras, barrasH: barrasH, sparkline: sparkline, ocultar: ocultar };
})(window);
