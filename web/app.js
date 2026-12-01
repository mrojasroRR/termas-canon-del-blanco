/* Sitio público Cañón del Blanco. Flujo: elegir → validar → (consultar motor si existe) → resumen → WhatsApp.
   No guarda datos personales: el navegador arma el mensaje y lo entrega al canal del cliente. */
(function () {
  'use strict';
  var cfg = window.CDB_CONFIG || {};
  var U = cfg.productos;
  // "noches" = se reserva por estadía; los productos de día (termas, cabalgatas) eligen un solo día.
  Object.keys(U).forEach(function (k) { U[k].noches = !U[k].dia; });
  var F = DS.fecha;
  var $ = function (id) { return document.getElementById(id); };
  var hoy = F.iso(new Date());
  var st = { tipo: Object.keys(U)[0], desde: null, hasta: null, adultos: 2, ninos: 0, horario: null };

  /* ---------- Catálogo desde la configuración (una sola fuente de verdad) ---------- */
  var sel = $('tipo'), grupos = {};
  Object.keys(U).forEach(function (k) {
    var g = U[k].grupo; if (!grupos[g]) { grupos[g] = document.createElement('optgroup'); grupos[g].label = g; sel.appendChild(grupos[g]); }
    var o = document.createElement('option'); o.value = k; o.textContent = U[k].nombre; grupos[g].appendChild(o);
  });
  (cfg.horariosTermas || []).forEach(function (h) { var o = document.createElement('option'); o.value = o.textContent = h; $('horario').appendChild(o); });
  var ht = $('horarios-txt'); if (ht) ht.textContent = (cfg.horariosTermas || []).join(' · ');
  document.querySelectorAll('[data-precios]').forEach(function (dl) {
    var pr = U[dl.dataset.precios];
    if (!pr.precios.length) { dl.innerHTML = '<dt>Valor</dt><dd>A confirmar</dd>'; return; }
    pr.precios.forEach(function (r) { var dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = r.t; dd.textContent = Precios.clp(r.monto) + (r.pp ? ' c/u' : ''); dl.append(dt, dd); });
  });
  (function tablaCamping() {
    var c = U.CAMPING, box = $('tabla-camping'); if (!c || !box) return;
    var ns = [1, 2, 3, 4, 5], ps = [1, 2, 3, 4, 5, 6];
    var h = '<table class="table"><caption>Camping · valor total por noches y personas</caption><thead><tr><th scope="col">Personas</th>' + ns.map(function (n) { return '<th scope="col" class="num">' + n + (n === 1 ? ' noche' : ' noches') + '</th>'; }).join('') + '</tr></thead><tbody>';
    ps.forEach(function (p) { h += '<tr><th scope="row">' + p + '</th>' + ns.map(function (n) { var q = Precios.cotizar(c, p, n, 0); return '<td class="num">' + (q ? Precios.clp(q.monto) : 'A confirmar') + '</td>'; }).join('') + '</tr>'; });
    box.innerHTML = h + '</tbody></table>';
  })();
  (function tablaCabalgatas() {
    var tb = document.querySelector('#tabla-cabalgatas tbody'); if (!tb) return;
    Object.keys(U).filter(function (k) { return U[k].grupo === 'Cabalgatas'; }).forEach(function (k) {
      var r = U[k].precios, tr = document.createElement('tr');
      tr.innerHTML = '<th scope="row"></th><td class="num">' + Precios.clp(r[0].monto) + '</td><td class="num">' + Precios.clp(r[1].monto) + '</td><td><button class="btn btn--quiet btn--sm" type="button" data-elegir="' + k + '">Reservar</button></td>';
      tr.firstChild.textContent = U[k].nombre.replace('Cabalgata ', ''); tb.appendChild(tr);
    });
  })();
  if (cfg.fuentePrecios) $('nota-precios').textContent = 'Valores referenciales en CLP (' + cfg.fuentePrecios + '), se confirman al reservar. Niños y grupos: consultar.';

  /* ---------- Cabecera y menú ---------- */
  var head = $('cabecera'), menuBtn = document.querySelector('.menu-btn'), nav = $('nav');
  addEventListener('scroll', function () { head.classList.toggle('is-scrolled', scrollY > 8); }, { passive: true });
  menuBtn.addEventListener('click', function () {
    var open = menuBtn.getAttribute('aria-expanded') !== 'true';
    menuBtn.setAttribute('aria-expanded', String(open)); nav.hidden = !open;
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a') && matchMedia('(max-width:820px)').matches) { nav.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); } });
  if (matchMedia('(min-width:821px)').matches) nav.hidden = false;

  /* ---------- Contacto configurable ---------- */
  var waOk = /^\d{8,15}$/.test(cfg.whatsapp || '');
  if (waOk) { $('wa').href = 'https://wa.me/' + cfg.whatsapp; $('wa').textContent = 'WhatsApp ' + (cfg.whatsappVisible || cfg.whatsapp); }
  else $('wa').parentNode.hidden = true;

  /* ---------- Popovers (fechas, huéspedes) ---------- */
  var abierto = null;
  function abrir(btn, pop, foco) {
    cerrar(); pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); abierto = { btn: btn, pop: pop };
    (foco || function () { var f = pop.querySelector('button'); if (f) f.focus(); })();
  }
  function cerrar(devolver) {
    if (!abierto) return; abierto.pop.hidden = true; abierto.btn.setAttribute('aria-expanded', 'false');
    if (devolver) abierto.btn.focus(); abierto = null;
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(true); });
  document.addEventListener('pointerdown', function (e) { if (abierto && !abierto.pop.contains(e.target) && !abierto.btn.contains(e.target)) cerrar(false); });

  /* ---------- Calendario ---------- */
  var cal;
  function montarCal() {
    var noches = U[st.tipo].noches;
    cal = DS.calendar($('cal'), {
      mode: noches ? 'range' : 'single', months: matchMedia('(min-width:720px)').matches ? 2 : 1,
      min: hoy, start: st.desde, end: noches ? st.hasta : null,
      onChange: function (r) { st.desde = r.start; st.hasta = noches ? r.end : null; pintarFechas(); },
    });
  }
  function pintarFechas() {
    var noches = U[st.tipo].noches, v = $('fechas-val'), ph = $('fechas-ph'), r = $('cal-resumen');
    ph.textContent = noches ? 'Llegada — salida' : 'Día de visita';
    if (!st.desde) { v.textContent = noches ? 'Elegir fechas' : 'Elegir día'; r.textContent = ''; return; }
    if (!noches) { v.textContent = F.corto(st.desde); r.textContent = F.largo(st.desde); return; }
    v.textContent = F.corto(st.desde) + ' — ' + (st.hasta ? F.corto(st.hasta) : '…');
    r.textContent = st.hasta ? F.noches(st.desde, st.hasta) + ' noches' : 'Elige la salida';
  }
  $('b-fechas').addEventListener('click', function () {
    if (abierto && abierto.pop.id === 'p-fechas') return cerrar(true);
    montarCal(); abrir(this, $('p-fechas'), function () { cal.focus(); });
  });
  $('cal-listo').addEventListener('click', function () { cerrar(true); });
  $('cal-limpiar').addEventListener('click', function () { cal.clear(); });

  /* ---------- Huéspedes ---------- */
  function pintarHuespedes() {
    var max = U[st.tipo].max;
    $('adultos').textContent = st.adultos; $('ninos').textContent = st.ninos;
    var t = st.adultos + (st.adultos === 1 ? ' adulto' : ' adultos');
    if (st.ninos) t += ', ' + st.ninos + (st.ninos === 1 ? ' niño' : ' niños');
    $('huespedes-val').textContent = t;
    document.querySelectorAll('[data-step]').forEach(function (b) {
      var k = b.dataset.step, d = +b.dataset.d, v = st[k] + d;
      b.disabled = (k === 'adultos' ? v < 1 : v < 0) || (d > 0 && st.adultos + st.ninos >= max);
    });
    $('cap-nota').textContent = 'Capacidad máxima: ' + max + ' personas.';
  }
  document.querySelectorAll('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () { st[b.dataset.step] += +b.dataset.d; pintarHuespedes(); });
  });
  $('b-huespedes').addEventListener('click', function () {
    if (abierto && abierto.pop.id === 'p-huespedes') return cerrar(true);
    abrir(this, $('p-huespedes'));
  });
  $('huespedes-listo').addEventListener('click', function () { cerrar(true); });

  /* ---------- Tipo ---------- */
  function cambiarTipo(t) {
    var antes = U[st.tipo].noches; st.tipo = t; $('tipo').value = t;
    if (antes !== U[t].noches) st.hasta = null;
    var max = U[t].max;
    if (st.adultos + st.ninos > max) { st.ninos = Math.max(0, max - st.adultos); st.adultos = Math.min(st.adultos, max); }
    $('campo-horario').hidden = !U[t].horario; st.horario = U[t].horario ? $('horario').value : null;
    pintarFechas(); pintarHuespedes(); limpiarErrores(); $('resultado').textContent = '';
  }
  $('tipo').addEventListener('change', function () { cambiarTipo(this.value); });
  $('horario').addEventListener('change', function () { st.horario = this.value; });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-elegir]'); if (!b) return;
    cambiarTipo(b.dataset.elegir);
    $('reserva').scrollIntoView({ block: 'start' });
    setTimeout(function () { $('b-fechas').click(); }, 50);
  });

  /* ---------- Validación ---------- */
  function validar(s) {
    var e = {}, u = U[s.tipo];
    if (!u) e.tipo = 'Elige qué quieres reservar.';
    if (!s.desde || s.desde < hoy) e.fechas = u && u.noches ? 'Elige la fecha de llegada.' : 'Elige el día de tu visita.';
    else if (u && u.noches && (!s.hasta || s.hasta <= s.desde)) e.fechas = 'Elige la fecha de salida.';
    if (s.adultos < 1) e.huespedes = 'Debe viajar al menos un adulto.';
    else if (u && s.adultos + s.ninos > u.max) e.huespedes = u.nombre + ' admite hasta ' + u.max + ' personas.';
    return e;
  }
  function limpiarErrores() { ['fechas', 'huespedes'].forEach(function (k) { $('e-' + k).textContent = ''; $('b-' + k).removeAttribute('aria-invalid'); }); }
  function mostrarErrores(e) {
    limpiarErrores();
    var primero = null;
    ['fechas', 'huespedes'].forEach(function (k) {
      if (!e[k]) return;
      $('e-' + k).innerHTML = '<svg class="i" aria-hidden="true"><use href="ds/icons.svg#alert"></use></svg>';
      $('e-' + k).appendChild(document.createTextNode(e[k]));
      $('b-' + k).setAttribute('aria-invalid', 'true'); primero = primero || $('b-' + k);
    });
    if (primero) primero.focus();
  }

  /* ---------- Mensaje ---------- */
  function mensaje(s, nota) {
    var u = U[s.tipo];
    var t = 'Hola, quiero reservar: ' + u.nombre + '. ';
    t += u.noches ? 'Llegada ' + F.largo(s.desde) + ', salida ' + F.largo(s.hasta) + ' (' + F.noches(s.desde, s.hasta) + ' noches). ' : 'Día ' + F.largo(s.desde) + '. ';
    if (s.horario && u.horario) t += 'Turno ' + s.horario + '. ';
    t += 'Adultos: ' + s.adultos + ', niños: ' + s.ninos + '.';
    if (nota) t += ' ' + String(nota).trim().slice(0, 300);
    return t;
  }
  function destino(txt) {
    return waOk ? 'https://wa.me/' + cfg.whatsapp + '?text=' + encodeURIComponent(txt) : 'https://ig.me/m/' + (cfg.instagram || 'canondelblanco');
  }

  /* ---------- Resultado: carga, error, disponible, no disponible, confirmación ---------- */
  var R = $('resultado');
  function html(s) { R.innerHTML = s; R.firstElementChild && R.firstElementChild.classList.add('reveal'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function precio(p) { return p && Number.isInteger(p.amount) ? new Intl.NumberFormat('es-CL', { style: 'currency', currency: p.currency || 'CLP' }).format(p.amount) : null; }

  function resumen(s, disp) {
    var u = U[s.tipo], p = disp && precio(disp.total), ref = false;
    var q = null;
    if (!p) { q = Precios.cotizar(u, s.adultos + s.ninos, u.noches ? F.noches(s.desde, s.hasta) : 1, s.ninos, s.desde); if (q) { p = Precios.clp(q.monto); ref = true; } }
    var fechas = u.noches ? esc(F.largo(s.desde)) + '<br>' + esc(F.largo(s.hasta)) : esc(F.largo(s.desde));
    html('<div class="panel summary">' +
      '<div><p class="eyebrow">Tu solicitud</p><dl>' +
      '<dt>Alojamiento</dt><dd>' + esc(u.nombre) + '</dd>' +
      '<dt>' + (u.noches ? 'Fechas' : 'Día') + '</dt><dd>' + fechas + '</dd>' +
      (u.noches ? '<dt>Noches</dt><dd>' + F.noches(s.desde, s.hasta) + '</dd>' : '') +
      (u.horario && s.horario ? '<dt>Turno</dt><dd>' + esc(s.horario) + '</dd>' : '') +
      '<dt>Personas</dt><dd>' + esc($('huespedes-val').textContent) + '</dd>' +
      '<dt>' + (ref ? 'Valor referencial' : 'Total') + '</dt><dd>' + (p ? esc(p) : 'A confirmar') + '</dd></dl>' +
      (ref ? '<p class="small muted">' + (q.factor !== 1 ? 'Incluye ajuste por fecha (' + esc(q.reglas.join(', ')) + '). ' : 'Según catálogo. ') + 'Se confirma por mensaje.</p>' : '') + '</div>' +
      '<div class="stack">' +
      (disp ? '<p><span class="badge badge--ok"><svg class="i" aria-hidden="true"><use href="ds/icons.svg#check"></use></svg>Disponible</span></p>' : '<p class="small muted">Te confirmamos disponibilidad por mensaje.</p>') +
      '<div class="field"><label class="label" for="nota">Comentario (opcional)</label><textarea class="textarea" id="nota" rows="2" maxlength="300"></textarea></div>' +
      '<button class="btn btn--block" type="button" id="enviar"><svg class="i" aria-hidden="true"><use href="ds/icons.svg#chat"></use></svg>' + (waOk ? 'Enviar por WhatsApp' : 'Enviar por Instagram') + '</button>' +
      '</div></div>');
    $('enviar').addEventListener('click', function () {
      var url = destino(mensaje(s, $('nota').value));
      window.open(url, '_blank', 'noopener');
      confirmar(url);
    });
  }
  function confirmar(url) {
    html('<div class="alert alert--ok" role="status"><svg class="i check-draw" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7"/></svg>' +
      '<div><p><strong>Solicitud lista.</strong> Abrimos ' + (waOk ? 'WhatsApp' : 'Instagram') + ' con tu mensaje; envíalo para que te respondamos.</p>' +
      '<p class="small">¿No se abrió? <a href="' + esc(url) + '" target="_blank" rel="noopener">Abrir de nuevo</a></p></div></div>');
    R.focus();
  }
  function error(msg, reintentar) {
    html('<div class="alert alert--error" role="alert"><svg class="i" aria-hidden="true"><use href="ds/icons.svg#alert"></use></svg><div><p>' + esc(msg) + '</p>' +
      '<p class="cluster"><button class="btn btn--quiet btn--sm" type="button" id="reintentar">Reintentar</button><button class="btn btn--quiet btn--sm" type="button" id="sin-motor">Enviar solicitud igual</button></p></div></div>');
    $('reintentar').addEventListener('click', reintentar);
    $('sin-motor').addEventListener('click', function () { resumen(st, null); });
  }
  function noDisponible() {
    var otros = Object.keys(U).filter(function (k) { return k !== st.tipo && U[k].noches === U[st.tipo].noches && U[k].max >= st.adultos + st.ninos; });
    html('<div class="alert alert--warn" role="status"><svg class="i" aria-hidden="true"><use href="ds/icons.svg#info"></use></svg><div><p>No quedan unidades de ' + esc(U[st.tipo].nombre.toLowerCase()) + ' para esas fechas.</p>' +
      (otros.length ? '<p class="cluster">' + otros.map(function (k) { return '<button class="btn btn--quiet btn--sm" type="button" data-alt="' + k + '">Probar ' + esc(U[k].nombre.toLowerCase()) + '</button>'; }).join('') + '</p>' : '') +
      '<p class="small">También puedes cambiar las fechas.</p></div></div>');
    R.querySelectorAll('[data-alt]').forEach(function (b) { b.addEventListener('click', function () { var d = st.desde, h = st.hasta; cambiarTipo(b.dataset.alt); st.desde = d; st.hasta = h; pintarFechas(); consultar(); }); });
  }
  function cargando() {
    html('<div class="panel summary" aria-busy="true"><span class="sr-only">Consultando disponibilidad…</span>' +
      '<div class="stack"><div class="skeleton w-40"></div><div class="skeleton"></div><div class="skeleton w-70"></div></div>' +
      '<div class="stack"><div class="skeleton h-target"></div></div></div>');
  }

  var go = $('go');
  function consultar() {
    var api = /^https:\/\//.test(cfg.apiUrl || '') || /^http:\/\/(localhost|127\.0\.0\.1)/.test(cfg.apiUrl || '') ? cfg.apiUrl.replace(/\/$/, '') : '';
    if (!api) { resumen(st, null); R.focus(); return; }
    go.classList.add('is-loading'); go.setAttribute('aria-disabled', 'true'); cargando();
    var q = new URLSearchParams({ type: st.tipo, from: st.desde, to: st.hasta || st.desde, adults: st.adultos, children: st.ninos });
    var ctl = new AbortController(); var tm = setTimeout(function () { ctl.abort(); }, 8000);
    fetch(api + '/v1/availability?' + q, { signal: ctl.signal, headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function (d) { if (d.available) resumen(st, d); else noDisponible(); })
      .catch(function () { error('No pudimos consultar la disponibilidad en este momento.', consultar); })
      .finally(function () { clearTimeout(tm); go.classList.remove('is-loading'); go.removeAttribute('aria-disabled'); R.focus(); });
  }
  $('f').addEventListener('submit', function (e) {
    e.preventDefault(); cerrar(false);
    var errs = validar(st);
    if (Object.keys(errs).length) { mostrarErrores(errs); return; }
    limpiarErrores(); consultar();
  });

  cambiarTipo(st.tipo);
  window.CDB = { validar: validar, mensaje: mensaje, estado: st }; // para pruebas
})();
