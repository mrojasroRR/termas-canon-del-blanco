import { crearPanel } from '../../../../panel/server.mjs';
import * as A from '../../../../panel/auth.mjs';
const SECRETO='s'.repeat(40);
const usuarios=A.leerUsuarios('admin@ejemplo.test:clave-prototipo-123');
const s=crearPanel({usuarios,secreto:SECRETO,produccion:false,exigirCodigo:false}).listen(0,'127.0.0.1');
await new Promise(r=>s.on('listening',r));
const B=`http://127.0.0.1:${s.address().port}`;
const post=(campos,h={})=>fetch(B+'/ingresar',{method:'POST',redirect:'manual',headers:{'content-type':'application/x-www-form-urlencoded',...h},body:new URLSearchParams(campos)});
const out=[];const log=(n,v)=>{out.push([n,v]);};
// 1 path traversal
for (const p of ['/..%2fpanel%2fserver.mjs','/%2e%2e/panel/auth.mjs','/admin/..%2fauth.mjs','/admin/../panel/server.mjs','/ds/..%2f..%2fpackage.json']) { const r=await fetch(B+p,{redirect:'manual'}); log('traversal '+p, r.status); }
// 2 logout does not revoke token
let r=await post({correo:'admin@ejemplo.test',clave:'clave-prototipo-123'}); const ck=(r.headers.get('set-cookie')||'').split(';')[0];
log('login correcto (sin TOTP) status',r.status);
await fetch(B+'/salir',{method:'POST',redirect:'manual',headers:{cookie:ck}});
r=await fetch(B+'/admin/datos.js',{redirect:'manual',headers:{cookie:ck}}); log('cookie reutilizada tras cerrar sesión → /admin/datos.js',r.status);
// 3 lockout del administrador legítimo por terceros (otra IP simulada no aplica en dev: misma IP) -> usar limitador directo
{ const sp=crearPanel({usuarios:A.leerUsuarios('admin@ejemplo.test:clave-prototipo-123'),secreto:SECRETO,produccion:true,exigirCodigo:false}).listen(0,'127.0.0.1'); await new Promise(r=>sp.on('listening',r));
  const P=`http://127.0.0.1:${sp.address().port}`; const pp=(clave,ip)=>fetch(P+'/ingresar',{method:'POST',redirect:'manual',headers:{'content-type':'application/x-www-form-urlencoded','x-forwarded-for':ip},body:new URLSearchParams({correo:'admin@ejemplo.test',clave})}).then(x=>x.status);
  for(let i=0;i<5;i++) await pp('mala-clave-1','203.0.113.9');
  log('tras 5 fallos desde otra IP, el admin entra desde la suya (303 = entra, 429 = bloqueado)', await pp('clave-prototipo-123','198.51.100.7')); sp.close(); }
// 4 costo CPU de un intento de login
let t0=performance.now(); await A.hashClave('x','AAAAAAAAAAAAAAAAAAAAAA'); log('ms por intento de login (PBKDF2 600k)', Math.round(performance.now()-t0));
// 5 carga: 500 GET concurrentes a / y /admin (sin sesión)
for (const ruta of ['/','/ds/components.css']) { t0=performance.now(); const rs=await Promise.all(Array.from({length:500},()=>fetch(B+ruta).then(x=>x.status).catch(()=>0))); const ok=rs.filter(x=>x===200).length; log(`500 GET concurrentes ${ruta}: OK`, ok+' en '+Math.round(performance.now()-t0)+' ms'); }
// 6 login concurrente: 20 intentos con correos distintos (misma IP => bloqueo IP tras 5)
t0=performance.now(); const st=await Promise.all(Array.from({length:20},(_,i)=>post({correo:`x${i}@ejemplo.test`,clave:'mala-clave-1'}).then(x=>x.status))); log('20 logins fallidos concurrentes: estados', JSON.stringify(st.reduce((a,c)=>(a[c]=(a[c]||0)+1,a),{}))+' en '+Math.round(performance.now()-t0)+' ms');
s.close(); console.log(out.map(x=>x.join(' = ')).join('\n'));
