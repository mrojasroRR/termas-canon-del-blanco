// Lectura mínima de un archivo de zona BIND (solo lo que usa docs/dominio/canondelblanco.cl.zone).
export function leerZona(texto) {
  let origen = '';
  const registros = [];
  for (const cruda of texto.split('\n')) {
    const linea = cruda.replace(/;(?=(?:[^"]*"[^"]*")*[^"]*$).*/, '').trim();
    if (!linea) continue;
    if (linea.startsWith('$ORIGIN')) { origen = linea.split(/\s+/)[1]; continue; }
    if (linea.startsWith('$')) continue;
    const m = linea.match(/^(\S+)\s+(?:(\d+)\s+)?IN\s+(\S+)\s+(.+)$/);
    if (!m) throw new Error('Línea de zona no reconocida: ' + linea);
    const [, nombre, , tipo, valor] = m;
    const fqdn = nombre === '@' ? origen : nombre.endsWith('.') ? nombre : `${nombre}.${origen}`;
    registros.push({ nombre: fqdn.toLowerCase(), tipo: tipo.toUpperCase(), valor: valor.trim() });
  }
  return { origen, registros };
}

export const txt = (valor) => valor.replace(/^"|"$/g, '');
