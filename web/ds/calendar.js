/* Cañón del Blanco · Design System · Calendario accesible (rango o día único).
   Teclado: flechas (día/semana), Inicio/Fin (semana), RePág/AvPág (mes), Enter/Espacio (elegir).
   Sin dependencias. Fechas como texto ISO local (AAAA-MM-DD) para evitar errores de zona horaria. */
(function (g) {
  'use strict';
  var MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  var CORTO = ['lu','ma','mi','ju','vi','sá','do'];

  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function add(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function addMonths(s, n) { var d = parse(s); var day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return iso(d); }
  function largo(s) { var d = parse(s); return DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }
  function corto(s) { var d = parse(s); return DIAS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); }
  function noches(a, b) { return Math.round((parse(b) - parse(a)) / 864e5); }

  function calendar(root, opt) {
    opt = opt || {};
    var mode = opt.mode || 'range';
    var months = opt.months || 1;
    var min = opt.min || iso(new Date());
    var max = opt.max || add(min, 365);
    var isOff = opt.disabled || function () { return false; };
    var maxN = opt.maxNights || 0; // tope de noches por rango (0 = sin tope)
    var st = { start: null, end: null, view: (opt.start || min).slice(0, 8) + '01', focus: opt.start || min };
    if (opt.start) st.start = opt.start;
    if (opt.end) st.end = opt.end;

    var live = document.createElement('p');
    live.className = 'sr-only'; live.setAttribute('aria-live', 'polite');
    var wrap = document.createElement('div');
    wrap.className = 'cal' + (months > 1 ? ' cal--2' : '');
    root.textContent = '';
    root.appendChild(wrap); root.appendChild(live);

    function off(s) { return s < min || s > max || isOff(s); }
    function lejos(s) { return mode === 'range' && maxN && st.start && !st.end && s > add(st.start, maxN); }

    function render(keepFocus) {
      wrap.textContent = '';
      for (var m = 0; m < months; m++) wrap.appendChild(month(addMonths(st.view, m), m));
      if (keepFocus) { var b = wrap.querySelector('[data-date="' + st.focus + '"]'); if (b) b.focus(); }
    }

    function month(first, idx) {
      var d0 = parse(first), y = d0.getFullYear(), mo = d0.getMonth();
      var box = document.createElement('div');
      var id = 'cal-' + Math.random().toString(36).slice(2, 8);
      var head = document.createElement('div'); head.className = 'cal__head';
      var prev = navBtn('chev-left', 'Mes anterior', -1);
      var next = navBtn('chev-right', 'Mes siguiente', 1);
      prev.classList.toggle('is-hidden', idx !== 0);
      next.classList.toggle('is-hidden', idx !== months - 1);
      prev.disabled = first <= min.slice(0, 8) + '01';
      next.disabled = addMonths(first, 1) > max;
      var t = document.createElement('h3'); t.className = 'cal__title'; t.id = id;
      t.textContent = MESES[mo] + ' ' + y;
      head.append(prev, t, next);
      var tb = document.createElement('table'); tb.setAttribute('role', 'grid'); tb.setAttribute('aria-labelledby', id);
      var thr = document.createElement('tr');
      CORTO.forEach(function (c, i) { var th = document.createElement('th'); th.scope = 'col'; th.abbr = DIAS[(i + 1) % 7]; th.textContent = c; thr.appendChild(th); });
      var thead = document.createElement('thead'); thead.appendChild(thr); tb.appendChild(thead);
      var body = document.createElement('tbody');
      var lead = (d0.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate(), today = iso(new Date());
      var tr = document.createElement('tr');
      for (var i = 0; i < lead; i++) tr.appendChild(document.createElement('td'));
      for (var day = 1; day <= days; day++) {
        var s = iso(new Date(y, mo, day));
        var td = document.createElement('td');
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'cal__day'; b.textContent = day; b.dataset.date = s;
        b.tabIndex = s === st.focus ? 0 : -1;
        var lab = largo(s);
        if (off(s)) { b.setAttribute('aria-disabled', 'true'); lab += ', no disponible'; }
        else if (lejos(s)) { b.setAttribute('aria-disabled', 'true'); lab += ', supera ' + maxN + ' noches'; }
        if (s === today) b.classList.add('is-today');
        var sel = s === st.start || s === st.end;
        if (s === st.start) { b.classList.add('is-start'); td.classList.add('is-start'); lab += mode === 'range' ? ', llegada' : ', elegido'; }
        if (s === st.end) { b.classList.add('is-end'); td.classList.add('is-end'); lab += ', salida'; }
        if (st.start && st.end && s > st.start && s < st.end) td.classList.add('in-range');
        if (st.start && !st.end && mode === 'range') td.classList.toggle('is-start', s === st.start);
        b.setAttribute('aria-pressed', sel ? 'true' : 'false');
        b.setAttribute('aria-label', lab);
        td.appendChild(b); tr.appendChild(td);
        if ((lead + day) % 7 === 0) { body.appendChild(tr); tr = document.createElement('tr'); }
      }
      if (tr.children.length) body.appendChild(tr);
      tb.appendChild(body);
      box.append(head, tb);
      return box;
    }

    function navBtn(icon, label, dir) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cal__nav'; b.setAttribute('aria-label', label);
      b.innerHTML = '<svg class="i" aria-hidden="true"><use href="' + (opt.sprite || 'ds/icons.svg') + '#' + icon + '"></use></svg>';
      b.addEventListener('click', function () { st.view = addMonths(st.view, dir); st.focus = st.view; render(false); });
      return b;
    }

    function pick(s) {
      if (off(s)) { say('Fecha no disponible.'); return; }
      if (mode === 'single') { st.start = s; st.end = null; say('Elegiste ' + largo(s) + '.'); }
      else if (!st.start || st.end || s <= st.start) { st.start = s; st.end = null; say('Llegada ' + largo(s) + '. Ahora elige la salida.'); }
      else if (lejos(s)) { say('Máximo ' + maxN + ' noches por reserva.'); return; }
      else {
        // No se permite cruzar un día no disponible dentro del rango.
        for (var c = add(st.start, 1); c < s; c = add(c, 1)) if (off(c)) { say('El rango incluye fechas no disponibles.'); return; }
        st.end = s; say('Salida ' + largo(s) + '. ' + noches(st.start, s) + ' noches.');
      }
      st.focus = s; render(true);
      if (opt.onChange) opt.onChange({ start: st.start, end: st.end });
    }

    function say(t) { live.textContent = t; }

    wrap.addEventListener('click', function (e) { var b = e.target.closest('.cal__day'); if (b) pick(b.dataset.date); });
    wrap.addEventListener('keydown', function (e) {
      var b = e.target.closest('.cal__day'); if (!b) return;
      var s = b.dataset.date, n = null, d = parse(s), wd = (d.getDay() + 6) % 7;
      switch (e.key) {
        case 'ArrowLeft': n = add(s, -1); break; case 'ArrowRight': n = add(s, 1); break;
        case 'ArrowUp': n = add(s, -7); break; case 'ArrowDown': n = add(s, 7); break;
        case 'Home': n = add(s, -wd); break; case 'End': n = add(s, 6 - wd); break;
        case 'PageUp': n = addMonths(s, -1); break; case 'PageDown': n = addMonths(s, 1); break;
        case 'Enter': case ' ': e.preventDefault(); pick(s); return;
        default: return;
      }
      e.preventDefault();
      if (n < min) n = min; if (n > max) n = max;
      st.focus = n;
      var last = addMonths(st.view, months - 1);
      if (n < st.view) st.view = n.slice(0, 8) + '01';
      else if (n.slice(0, 7) > last.slice(0, 7)) st.view = addMonths(n.slice(0, 8) + '01', -(months - 1));
      render(true);
    });

    render(false);
    return {
      get: function () { return { start: st.start, end: st.end }; },
      clear: function () { st.start = st.end = null; render(false); if (opt.onChange) opt.onChange({ start: null, end: null }); },
      focus: function () { var b = wrap.querySelector('[tabindex="0"]'); if (b) b.focus(); },
    };
  }

  g.DS = g.DS || {};
  g.DS.calendar = calendar;
  g.DS.fecha = { iso: iso, add: add, largo: largo, corto: corto, noches: noches };
})(window);
