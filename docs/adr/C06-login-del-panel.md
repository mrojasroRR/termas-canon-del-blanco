# ADR-C06 · Login del Centro de Dirección con servidor mínimo propio

Estado: aceptado (01-dic-2026) · Reemplaza la limitación "sin login" de ADR-C05.

## Contexto

El Centro de Dirección vivía en `web/admin/`, publicado por el sitio estático: cualquiera con la URL lo abría. Un sitio estático no puede exigir login (los archivos se entregan a quien los pida), y Render Static no ofrece contraseña. Se pide que solo entren administradores, con costo bajo y sin servicios de terceros.

## Decisión

1. El panel sale del sitio público: `web/admin/` pasa a `panel/`, fuera de `staticPublishPath`. El sitio público sigue estático, gratis y rápido.
2. Un servicio web Node en Render (`panel/server.mjs`, sin dependencias, solo `node:http` y `node:crypto`) entrega el panel en `/admin/` únicamente con sesión válida. También sirve el sitio público (mismos archivos, con `noindex`) para que el botón "Ver sitio de clientes" funcione.
3. Ingreso con correo + clave + código TOTP de 6 dígitos (Google Authenticator u otra app), igual que ADR-0014 del motor de referencia.
   - Clave con PBKDF2-SHA256, 600.000 iteraciones y sal aleatoria (recomendación OWASP 2023). Se eligió PBKDF2 y no scrypt porque el navegador lo calcula con WebCrypto (ver punto 4).
   - TOTP RFC 6238 (SHA-1, 30 s, ventana ±1) y un código no se puede reutilizar.
   - Sesión en cookie firmada con HMAC-SHA256 (`SESSION_SECRET`), `HttpOnly`, `SameSite=Strict`, `Secure` y prefijo `__Host-` en producción, válida por 8 horas.
   - Se bloquea por 15 minutos tras 5 intentos fallidos por IP o por correo. Se rechaza un POST de otro origen. Mensaje de error único, sin revelar si el correo existe.
4. Los administradores se declaran en la variable de entorno `ADMIN_USUARIOS` de Render. No hay base de datos. Cada línea se genera en `/alta`, una página que calcula sal, hash y secreto TOTP **en el navegador** y no envía nada al servidor. Para dar de baja a alguien, se borra su línea y la sesión deja de valer al reiniciar.
5. El sitio público muestra "Acceso administración" en el pie solo si `panelUrl` está definido en `web/config.js`.

## Consecuencias

- Costo: el plan gratuito de Render suspende el servicio tras 15 minutos sin uso, así que el primer ingreso tarda cerca de un minuto. El plan Starter (US$7/mes) lo evita. El sitio público no se ve afectado.
- Cerrar sesión borra la cookie del navegador. Como la sesión no se guarda en servidor, una cookie copiada vale hasta su vencimiento (8 h). Si se roba, se cambia `SESSION_SECRET` y se invalidan todas las sesiones.
- Al llegar la API real del motor, el login migra al módulo de autenticación del motor (ADR-0014) sin cambiar la experiencia.

## Enmienda (01-dic-2026): modo prototipo sin código

Por decisión del cliente, mientras el panel muestre solo datos sintéticos el ingreso es con correo y clave, sin código TOTP.
- `EXIGIR_CODIGO=no` en `render.yaml` desactiva el código. Con `si` vuelve a exigirse, y un administrador sin secreto TOTP no puede entrar.
- `ADMIN_USUARIOS` también acepta `correo:clave` escrito directo en Render (clave de 8 caracteres o más, sin comas). Al arrancar se convierte a hash PBKDF2 en memoria. La clave queda guardada en Render como variable secreta, no en el repositorio.
- Antes de cargar datos reales: `EXIGIR_CODIGO=si` y administradores creados en `/alta`.

## Enmienda (08-dic-2026): correcciones de la auditoría integral (ola 0)

- El intento de ingreso se registra antes de verificar la clave, así una ráfaga de solicitudes simultáneas no supera el límite (antes, 100 intentos simultáneos se procesaban todos).
- Límites: 5 intentos fallidos por IP en 15 minutos y, por correo, 30 desde cualquier IP. Un tercero con una sola IP ya no deja fuera a un administrador.
- Cada sesión tiene un identificador y cerrar sesión la revoca. La lista de revocadas vive en memoria: tras un reinicio una cookie revocada vuelve a valer hasta su vencimiento. Se resuelve al pasar las sesiones a la base de datos del motor.
