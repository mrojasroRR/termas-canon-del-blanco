// Lógica mínima del sitio: arma la solicitud y la envía por WhatsApp (o Instagram si no hay número).
// Sin datos personales almacenados: nada se guarda en el navegador ni se envía a servidores propios.
(function () {
  'use strict';
  var cfg = window.CDB_CONFIG || {};
  var f = document.getElementById('f');
  var err = document.getElementById('err');
  var today = new Date().toISOString().slice(0, 10);
  f.desde.min = today;
  f.hasta.min = today;

  // Botones "Reservar termas" preseleccionan el tipo.
  document.querySelectorAll('[data-tipo]').forEach(function (a) {
    a.addEventListener('click', function () { f.tipo.value = a.getAttribute('data-tipo'); });
  });

  if (cfg.motorUrl && /^https:\/\//.test(cfg.motorUrl)) {
    var m = document.getElementById('motor');
    m.href = cfg.motorUrl.replace(/\/$/, '') + '/reservar';
    m.hidden = false;
  }

  function validar(d) {
    var termas = /^Termas/.test(d.tipo);
    if (!d.desde || d.desde < today) return 'Indica una fecha de llegada válida.';
    if (!termas && (!d.hasta || d.hasta <= d.desde)) return 'La salida debe ser posterior a la llegada.';
    var a = parseInt(d.adultos, 10), n = parseInt(d.ninos || '0', 10);
    if (!(a >= 1 && a <= 20) || !(n >= 0 && n <= 20)) return 'Revisa el número de personas.';
    var cap = { 'Habitación triple del lodge': 3, 'Cabaña para dos': 2, 'Cabaña para cuatro': 4 }[d.tipo];
    if (cap && a + n > cap) return 'Esa unidad admite hasta ' + cap + ' personas. Puedes pedir más de una en el comentario.';
    return '';
  }
  window.CDB_validar = validar; // expuesto para pruebas

  function mensaje(d) {
    var t = 'Hola, quiero reservar: ' + d.tipo + '. Llegada ' + d.desde;
    if (d.hasta && !/^Termas/.test(d.tipo)) t += ', salida ' + d.hasta;
    t += '. Adultos: ' + d.adultos + ', niños: ' + (d.ninos || 0) + '.';
    if (d.nota) t += ' ' + d.nota.trim().slice(0, 300);
    return t;
  }
  window.CDB_mensaje = mensaje;

  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = Object.fromEntries(new FormData(f).entries());
    var msg = validar(d);
    err.textContent = msg;
    if (msg) return;
    var txt = encodeURIComponent(mensaje(d));
    var url = /^\d{8,15}$/.test(cfg.whatsapp || '')
      ? 'https://wa.me/' + cfg.whatsapp + '?text=' + txt
      : 'https://ig.me/m/' + (cfg.instagram || 'canondelblanco');
    window.open(url, '_blank', 'noopener');
  });
})();
