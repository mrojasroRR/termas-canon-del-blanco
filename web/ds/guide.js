/* Interacciones de la guía viva. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var html = document.documentElement, b = $('tema');
  var saved = localStorage.getItem('cdb-tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function set(t) { html.dataset.theme = t; b.setAttribute('aria-pressed', String(t === 'dark')); b.lastChild.textContent = t === 'dark' ? ' Modo claro' : ' Modo oscuro'; localStorage.setItem('cdb-tema', t); }
  set(saved);
  b.addEventListener('click', function () { set(html.dataset.theme === 'dark' ? 'light' : 'dark'); });

  var ul = $('iconos');
  ['logo','bed','users','calendar','cabin','lodge','steam','tree','pin','chat','arrow-right','chev-left','chev-right','check','alert','info','close','menu','sun','moon','instagram'].forEach(function (n) {
    var li = document.createElement('li');
    li.innerHTML = '<svg class="i" aria-hidden="true"><use href="ds/icons.svg#' + n + '"></use></svg>' + n;
    ul.appendChild(li);
  });

  DS.calendar($('demo-cal'), { months: 2, disabled: function (s) { return s.slice(8) === '24' || s.slice(8) === '25'; },
    onChange: function (r) { $('demo-cal-out').textContent = r.end ? DS.fecha.noches(r.start, r.end) + ' noches' : (r.start ? 'Elige salida' : ''); } });

  $('demo-carga').addEventListener('click', function () {
    var x = this; x.classList.add('is-loading'); x.setAttribute('aria-disabled', 'true');
    setTimeout(function () { x.classList.remove('is-loading'); x.removeAttribute('aria-disabled'); }, 1500);
  });
  var toast = $('toast');
  $('demo-toast').addEventListener('click', function () { toast.textContent = 'Cambios guardados'; toast.classList.add('is-on'); setTimeout(function () { toast.classList.remove('is-on'); }, 2500); });

  // Gráfico de barras agrupadas en SVG puro (datos de ejemplo, en % de capacidad).
  var dias = ['lu','ma','mi','ju','vi','sá','do'], a = [3,2,4,5,9,10,7], t = [8,6,10,12,25,33,28];
  var svg = $('chart'), ns = 'http://www.w3.org/2000/svg', H = 160, x0 = 30, w = 70;
  function el(n, at, txt) { var e = document.createElementNS(ns, n); for (var k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; }
  el('line', { class: 'axis', x1: x0, x2: 550, y1: H, y2: H });
  dias.forEach(function (d, i) {
    var x = x0 + 10 + i * w, ha = a[i] / 10 * (H - 20), ht = t[i] / 33 * (H - 20);
    el('rect', { class: 'bar', x: x, y: H - ha, width: 24, height: ha, rx: 2 });
    el('rect', { class: 'bar bar--alt', x: x + 28, y: H - ht, width: 24, height: ht, rx: 2 });
    el('text', { x: x + 26, y: H + 18, 'text-anchor': 'middle' }, d);
  });
})();
