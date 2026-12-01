// Genera en el navegador la línea de ADMIN_USUARIOS (ADR-C06): PBKDF2-SHA256 con WebCrypto y secreto TOTP aleatorio.
// Nada sale del dispositivo. Formato: correo:iteraciones:sal:hash:secreto (sal y hash en base64url, secreto en base32).
(function () {
  'use strict';
  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  var ITER = 600000;
  function b32(bytes) {
    var bits = '', out = '';
    for (var i = 0; i < bytes.length; i++) bits += bytes[i].toString(2).padStart(8, '0');
    for (var j = 0; j < bits.length; j += 5) out += B32[parseInt(bits.slice(j, j + 5).padEnd(5, '0'), 2)];
    return out;
  }
  function b64u(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function generarLinea(correo, clave, it) {
    it = it || ITER;
    var sal = crypto.getRandomValues(new Uint8Array(16));
    var secreto = b32(crypto.getRandomValues(new Uint8Array(20)));
    return crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits'])
      .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sal, iterations: it, hash: 'SHA-256' }, k, 256); })
      .then(function (h) {
        return { linea: String(correo).trim().toLowerCase() + ':' + it + ':' + b64u(sal) + ':' + b64u(new Uint8Array(h)) + ':' + secreto, secreto: secreto };
      });
  }
  window.CDB_ALTA = { generarLinea: generarLinea };

  if (typeof document === 'undefined') return;
  var $ = function (id) { return document.getElementById(id); };
  var form = $('alta');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var correo = $('a-correo').value.trim(), clave = $('a-clave').value, err = $('a-error');
    err.textContent = '';
    if (!/^[^\s@:,]+@[^\s@:,]+\.[^\s@:,]+$/.test(correo)) { err.textContent = 'Escribe un correo válido.'; $('a-correo').focus(); return; }
    if (clave.length < 12) { err.textContent = 'La clave debe tener 12 caracteres o más.'; $('a-clave').focus(); return; }
    if (clave !== $('a-clave2').value) { err.textContent = 'Las claves no coinciden.'; $('a-clave2').focus(); return; }
    var btn = $('a-generar');
    btn.disabled = true; btn.textContent = 'Generando…';
    generarLinea(correo, clave).then(function (r) {
      $('a-secreto').textContent = r.secreto.replace(/(.{4})/g, '$1 ').trim();
      $('a-otp').href = 'otpauth://totp/' + encodeURIComponent('Cañón del Blanco:' + correo.toLowerCase()) + '?secret=' + r.secreto + '&issuer=' + encodeURIComponent('Cañón del Blanco');
      $('a-linea').value = r.linea;
      $('a-clave').value = ''; $('a-clave2').value = '';
      $('a-res').hidden = false;
      $('a-res-t').setAttribute('tabindex', '-1'); $('a-res-t').focus();
    }).catch(function () { err.textContent = 'Este navegador no pudo generar el acceso. Prueba con Chrome o Safari actualizados.'; })
      .then(function () { btn.disabled = false; btn.textContent = 'Generar acceso'; });
  });
  $('a-copiar').addEventListener('click', function () {
    var t = $('a-linea');
    var listo = function () { $('a-copiado').textContent = 'Copiada.'; };
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(listo, function () { t.select(); });
    else { t.select(); }
  });
})();
