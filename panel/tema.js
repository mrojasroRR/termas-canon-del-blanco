/* Tema claro/oscuro del Centro de Dirección antes de pintar (evita parpadeo). Comparte preferencia con la guía. */
(function () { try { var t = localStorage.getItem('cdb-tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = t; } catch (e) {} })();
