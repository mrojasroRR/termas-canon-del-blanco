/* Carrusel de portada: rota las fotos en orden, con pausa (WCAG 2.2.2), puntos de navegación
   y sin autoavance si el usuario pide movimiento reducido. */
(function () {
  var root = document.querySelector('.hero__slides');
  if (!root) return;
  var slides = root.querySelectorAll('.hero__slide');
  var dots = root.querySelectorAll('.hero__dot');
  var track = root.querySelector('.hero__track');
  var btn = root.querySelector('.hero__pause');
  var ctrl = root.querySelector('.hero__ctrl');
  if (slides.length < 2) return;
  var INTERVALO = 6000;
  var actual = 0, timer = null, sobre = false;
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pausado = reducido; // con movimiento reducido parte detenido

  function ir(i) {
    i = (i + slides.length) % slides.length;
    slides[actual].classList.remove('is-active');
    slides[actual].setAttribute('aria-hidden', 'true');
    dots[actual].removeAttribute('aria-current');
    actual = i;
    var img = slides[i].querySelector('img');
    if (img) img.loading = 'eager';
    slides[i].classList.add('is-active');
    slides[i].removeAttribute('aria-hidden');
    dots[i].setAttribute('aria-current', 'true');
    // precarga la siguiente para que el fundido no muestre un hueco
    var sig = slides[(i + 1) % slides.length].querySelector('img');
    if (sig) sig.loading = 'eager';
  }
  function detener() { clearInterval(timer); timer = null; }
  function programar() {
    detener();
    if (!pausado && !sobre && !document.hidden) timer = setInterval(function () { ir(actual + 1); }, INTERVALO);
  }
  function pintarBoton() {
    btn.setAttribute('aria-label', pausado ? 'Reanudar fotos' : 'Pausar fotos');
    btn.querySelector('use').setAttribute('href', 'ds/icons.svg#' + (pausado ? 'play' : 'pause'));
    track.setAttribute('aria-live', pausado ? 'polite' : 'off');
  }

  btn.addEventListener('click', function () { pausado = !pausado; pintarBoton(); programar(); });
  Array.prototype.forEach.call(dots, function (d, i) {
    d.addEventListener('click', function () { ir(i); programar(); });
  });
  root.addEventListener('mouseenter', function () { sobre = true; programar(); });
  root.addEventListener('mouseleave', function () { sobre = false; programar(); });
  root.addEventListener('focusin', function () { sobre = true; programar(); });
  root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { sobre = false; programar(); } });
  document.addEventListener('visibilitychange', programar);

  ctrl.hidden = false;
  pintarBoton();
  programar();
  window.CDBHero = { ir: ir, actual: function () { return actual; }, pausado: function () { return pausado; } }; // para pruebas
})();
