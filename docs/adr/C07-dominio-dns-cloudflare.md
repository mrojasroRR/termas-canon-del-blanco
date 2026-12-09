# ADR-C07 · Dominio canondelblanco.cl con DNS en Cloudflare y sitio en Render

Estado: aceptado (09-dic-2026) · Destino elegido por Matías el 08-dic-2026: el sitio actual `canon-del-blanco-web`.

## Contexto

canondelblanco.cl está inscrito en NIC Chile a nombre de Cristian Parra (vence el 28-dic-2027). NIC Chile solo guarda los servidores de nombre; hoy apuntan a DreamHost (ns1, ns2 y ns3.dreamhost.com), que aloja el WordPress caído y tiene un correo configurado sin uso (MX de mailchannels). Se quiere dejar DreamHost y publicar el sitio de Render con el dominio.

## Decisión

1. El DNS pasa a Cloudflare, plan Free, con todos los registros en "DNS only". Render emite y renueva el certificado (Let's Encrypt o Google Trust Services) y fuerza HTTPS; Cloudflare no hace de proxy.
2. La zona vive en el repo: `docs/dominio/canondelblanco.cl.zone`, que se importa tal cual en Cloudflare. Cualquier cambio de DNS se hace primero ahí (con PR y `test/dominio.mjs` en verde) y luego en Cloudflare.
3. La raíz usa un registro A a 216.24.57.1 (balanceador de Render) y `www` un CNAME al servicio. Se prefiere A en la raíz porque permite CAA, MX y TXT en el mismo nombre. Render agrega `www` y lo redirige a la raíz.
4. Seguridad del dominio:
   - CAA: solo letsencrypt.org y pki.goog; sin certificados comodín.
   - DNSSEC: se activa en Cloudflare y el registro DS se publica en NIC Chile.
   - HSTS de 1 año con `includeSubDomains`, declarado en `render.yaml`. Sin `preload`, porque salir de esa lista toma meses.
   - Correo bloqueado mientras no exista: MX nulo (RFC 7505), SPF `-all`, DMARC `p=reject` y DKIM revocado. Al contratar correo, esas cuatro líneas se reemplazan por las del proveedor.
5. El Centro de Dirección sigue en `canon-del-blanco-panel.onrender.com`. Un subdominio `panel.` queda para después, porque el espacio Hobby de Render incluye 2 dominios personalizados.

## Consecuencias

- Cristian mantiene la titularidad y el acceso a NIC Chile. Para cambiar DNS hace falta la cuenta de Cloudflare: conviene que sea de Cañón del Blanco, con Matías como administrador.
- `npm run verificar:dominio` comprueba el resultado en vivo (delegación, DNSSEC, registros, HTTPS, HSTS y redirecciones).
- Si más adelante se activa el proxy de Cloudflare, la raíz debe pasar a CNAME al servicio de Render y el modo SSL debe quedar en Full (strict).

## Enmienda (09-dic-2026): se publica primero en cañondelblanco.cl

canondelblanco.cl lo administra una cuenta de NIC Chile de Cristian a la que hoy no hay acceso. Matías pagó cañondelblanco.cl (`xn--caondelblanco-jkb.cl`, con ñ, a nombre de Horreos Araucanía SpA, vence el 09-dic-2027) y decidió publicar el sitio ahí mientras tanto.
- Zona en Cloudflare con los mismos registros: `docs/dominio/xn--caondelblanco-jkb.cl.zone`. Servidores de nombre cambiados en NIC Chile el 09-dic-2026.
- `render.yaml` declara solo `xn--caondelblanco-jkb.cl`, para no pasar los 2 dominios incluidos en el plan Hobby. Las URL del sitio usan la forma punycode, que es la que exigen sitemap y canonical; el navegador la muestra con ñ.
- Cuando Cristian recupere el acceso, se cambia el DNS de canondelblanco.cl, este vuelve a ser el dominio principal y cañondelblanco.cl redirige a él.

## Enmienda (09-dic-2026): el dominio muestra el motor con clave hasta el lanzamiento

Matías decidió que cañondelblanco.cl no muestre el sitio informativo mientras no esté el pago en línea. El dominio pasa al motor de reservas (`motor-canon-del-blanco-omsk`, Blueprint `deploy/render-canon-del-blanco.yaml` de mrojasroRR/motor-reservas-github), que muestra la portada «Muy pronto» con clave (`SITE_PASSWORD`).
- `render.yaml` ya no declara `domains` en `canon-del-blanco-web`; el sitio sigue en canon-del-blanco-web.onrender.com.
- En la zona, `www` pasa a CNAME `motor-canon-del-blanco-omsk.onrender.com`; la raíz sigue con A 216.24.57.1.
- Para volver atrás: devolver `domains` a este `render.yaml`, quitarlo del Blueprint del motor y restaurar el CNAME de `www`.
