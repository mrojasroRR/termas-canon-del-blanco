# Cambio de canondelblanco.cl a Render (procedimiento de corte)

Decisión y fundamentos: `docs/adr/C07-dominio-dns-cloudflare.md`. Zona: `canondelblanco.cl.zone`.

Quién hace cada paso: **C** = Cristian (titular en NIC Chile), **M** = Matías (Render y GitHub). Nada de esto está hecho todavía.

## Antes del día del corte

1. **C** · En DreamHost (Mail, Manage Email) confirmar que no hay buzones ni reenvíos de @canondelblanco.cl en uso. Si hay alguno, avisar antes de seguir.
2. **C o M** · Crear la cuenta en cloudflare.com (idealmente con un correo de Cañón del Blanco) e invitar a Matías como administrador.
3. **C o M** · Add a domain: `canondelblanco.cl`, plan Free. Cuando Cloudflare muestre los registros que copió de DreamHost, **borrarlos todos**.
4. **C o M** · DNS, Records, Import and Export: importar `canondelblanco.cl.zone` sin marcar "Proxy imported DNS records". Revisar que queden 9 registros, todos con nube gris (DNS only).
5. **C o M** · SSL/TLS, Overview: modo **Full (strict)**. Anotar los dos servidores de nombre que entrega Cloudflare (terminan en `.ns.cloudflare.com`).

## Día del corte

6. **M** · Fusionar el PR del dominio. Render lee `render.yaml`, agrega canondelblanco.cl y www al servicio `canon-del-blanco-web` y suma HSTS. Si el Blueprint no sincroniza solo, en Render: Blueprints, canon-del-blanco, Manual Sync.
7. **C** · En clientes.nic.cl, Mis dominios, canondelblanco.cl, Servidores de nombre: quitar ns1, ns2 y ns3.dreamhost.com, agregar los dos de Cloudflare y pulsar "Actualizar datos de dominio". La propagación puede tardar hasta 48 horas, normalmente menos de 2.
8. **M** · En Render, servicio canon-del-blanco-web, Settings, Custom Domains: pulsar **Verify** en ambos dominios hasta que el certificado aparezca emitido. Un 502 en los primeros minutos es normal.

## Después del corte

9. **C o M** · Cloudflare, DNS, Settings: **Enable DNSSEC**. Copiar el registro DS.
10. **C** · En clientes.nic.cl, sección Servidores de nombre, enlace "(DNSSec)": elegir DS, pegar el registro, marcar "Publicar", "Usar estos datos" y "Actualizar datos de dominio".
11. **M** · `npm run verificar:dominio` hasta que todo salga OK.
12. **C** · Dar de baja DreamHost cuando el paso 11 esté en verde.

## Cuando se contrate correo

En `canondelblanco.cl.zone`, reemplazar las cuatro líneas del bloque "Correo" por las del proveedor (MX, SPF con su `include`, DKIM del panel del proveedor y DMARC con `p=none` las primeras semanas), correr `npm test`, fusionar y cargar los mismos cambios en Cloudflare.
