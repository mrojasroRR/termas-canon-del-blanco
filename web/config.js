// Configuración del sitio: datos del cliente, catálogo y precios. Es lo único que se edita por cliente.
// Fuente de precios: "Catalogo Cañon del blanco V2.0" (PDF, 26-feb-2025). Valores referenciales en CLP:
// se confirman por WhatsApp antes de reservar. Una regla sin precio = "consultar".
// Regla: { p: personas (número o [mín, máx]), n: noches (solo alojamiento), monto, pp: true si es por persona, t: etiqueta }
// unidades: inventario por producto. Termas: 33 en total, reparto 9/8/8/8 confirmado por el cliente (01-dic-2026).
// Camping: 10 sitios (01-dic-2026); para agregar más, subir 'unidades' en CAMPING.
// Ajustes del 01-dic-2026 (fundamento en docs/comercial/): cabaña para 4 proporcional por persona-noche; camping coherente.
window.CDB_CONFIG = {
  nombre: 'Valle Termal Cañón del Blanco',
  whatsapp: '56976684925',
  whatsappVisible: '+56 9 7668 4925',
  instagram: 'canondelblanco',
  sitioUrl: 'https://xn--caondelblanco-jkb.cl', // sitio público (Render Static con dominio propio; DNS en Cloudflare); destino de "Ver sitio de clientes" en el panel
  panelUrl: 'https://canon-del-blanco-panel.onrender.com', // Centro de Dirección con login (ADR-C06). Vacío = sin enlace en el pie
  apiUrl: '', // URL del motor (contrato en docs/02-design-system.md §10). Vacío = solicitud por WhatsApp
  fuentePrecios: 'Catálogo 2025',
  maxNoches: 10, // tope por reserva en el buscador; estadías más largas, por WhatsApp
  horariosTermas: ['11:00 a 15:00', '15:30 a 19:30', '20:00 a 00:00'],
  // Precio dinámico: factores sobre el precio base por fecha. Desactivado hasta que el cliente lo apruebe.
  // Valores propuestos en docs/comercial/fundamento-comercial.md. Cada noche (o día) toma el producto de sus factores,
  // acotado entre min y max, y el total se redondea a 'redondeo' CLP.
  dinamica: {
    activa: false,
    redondeo: 1000,
    min: 0.85,
    max: 1.3,
    reglas: [
      { nombre: 'Temporada alta verano', tipo: 'temporada', desde: '12-26', hasta: '02-28', factor: 1.15 },
      { nombre: 'Vacaciones de invierno', tipo: 'temporada', desde: '07-06', hasta: '07-26', factor: 1.1 },
      { nombre: 'Fiestas Patrias', tipo: 'temporada', desde: '09-17', hasta: '09-20', factor: 1.15 },
      { nombre: 'Viernes y sábado', tipo: 'dias', dias: [5, 6], factor: 1.1 },
      { nombre: 'Media semana temporada baja', tipo: 'dias', dias: [0, 1, 2, 3, 4], fuera: ['Temporada alta verano', 'Vacaciones de invierno', 'Fiestas Patrias'], factor: 0.9 },
      { nombre: 'Último minuto termas', tipo: 'anticipacion', maxDias: 1, grupos: ['Termas por el día'], factor: 0.9 },
    ],
  },
  productos: {
    // ---------- Termas por el día ----------
    VACA_FUDRE: { grupo: 'Termas por el día', nombre: 'Fudre La Vaca', dia: true, horario: true, max: 6, unidades: 9, precios: [
      { p: 2, monto: 60000, t: 'Pareja' }, { p: [3, 6], monto: 24000, pp: true, t: 'Por adulto, 3 a 6 personas' }] },
    VACA_CAJON: { grupo: 'Termas por el día', nombre: 'Cajón La Vaca', dia: true, horario: true, max: 2, unidades: 8, precios: [
      { p: 1, monto: 30000, t: '1 persona' }, { p: 2, monto: 40000, t: 'Pareja' }] },
    TORO_FUDRE: { grupo: 'Termas por el día', nombre: 'Fudre El Toro', dia: true, horario: true, max: 6, unidades: 8, precios: [
      { p: 2, monto: 60000, t: 'Pareja' }, { p: [3, 6], monto: 24000, pp: true, t: 'Por adulto, 3 a 6 personas' }] },
    PILETA: { grupo: 'Termas por el día', nombre: 'Pileta termal', dia: true, horario: true, max: 6, unidades: 8, precios: [
      { p: 2, monto: 70000, t: 'Pareja' }, { p: [3, 6], monto: 24000, pp: true, t: 'Por adulto, 3 a 6 personas' }] },

    // Playas Cordilleranas: catálogo V3.1 (dic-2026). Precios cargados por decisión de Matías (09-dic-2026),
    // POR VALIDAR con Cristian Parra. Capacidad y horario no están en el catálogo: 'max' 10 por reserva es provisorio.
    // nino: precio por niño menor de 'edad' años. La regla «3 niños = 1 adulto» del catálogo queda por aclarar.
    PLAYAS: { grupo: 'Lagunas por el día', nombre: 'Playas Cordilleranas', dia: true, max: 10, porValidar: true,
      nino: { monto: 4000, edad: 10 }, precios: [
      { p: [1, 10], monto: 7000, pp: true, t: 'Entrada por adulto' }] },

    // ---------- Alojamiento (incluye termas todos los días) ----------
    LODGE: { grupo: 'Alojamiento con termas', nombre: 'Habitación del lodge', max: 3, unidades: 5, precios: [
      { p: 1, n: 1, monto: 95000, t: 'Single · 1 noche' }, { p: 1, n: 2, monto: 160000, t: 'Single · 2 noches' },
      { p: 2, n: 1, monto: 130000, t: 'Doble · 1 noche' }, { p: 2, n: 2, monto: 210000, t: 'Doble · 2 noches' },
      { p: 3, n: 1, monto: 180000, t: 'Triple · 1 noche' }, { p: 3, n: 2, monto: 288000, t: 'Triple · 2 noches' }] },
    CAB2: { grupo: 'Alojamiento con termas', nombre: 'Cabaña para dos', max: 2, unidades: 4, precios: [
      { p: 2, n: 1, monto: 170000, t: '1 noche' }, { p: 2, n: 2, monto: 270000, t: '2 noches' }] },
    // Proporcional a la cabaña para dos: $85.000 por persona la 1.ª noche ($170.000 / 2) y $67.500 por persona-noche en 2 noches.
    CAB4: { grupo: 'Alojamiento con termas', nombre: 'Cabaña para cuatro', max: 4, unidades: 1, precios: [
      { p: [2, 4], n: 1, monto: 85000, pp: true, t: '1 noche, por persona (4 personas: $340.000)' },
      { p: [2, 4], n: 2, monto: 135000, pp: true, t: '2 noches, por persona (4 personas: $540.000)' }] },
    // Corregido: 1 persona 4 y 5 noches (catálogo: 135.000 y 121.500, menos que 3 noches) y 4 personas 5 noches (650.000 → 640.000)
    // para que cada noche adicional cueste igual o menos que la anterior y nunca baje el total.
    CAMPING: { grupo: 'Alojamiento con termas', nombre: 'Camping', max: 6, unidades: 10, tabla: true, precios: [
      { p: 1, n: 1, monto: 60000 }, { p: 1, n: 2, monto: 110000 }, { p: 1, n: 3, monto: 150000 }, { p: 1, n: 4, monto: 180000 }, { p: 1, n: 5, monto: 200000 },
      { p: 2, n: 1, monto: 90000 }, { p: 2, n: 2, monto: 170000 }, { p: 2, n: 3, monto: 240000 }, { p: 2, n: 4, monto: 300000 }, { p: 2, n: 5, monto: 350000 },
      { p: 3, n: 1, monto: 130000 }, { p: 3, n: 2, monto: 240000 }, { p: 3, n: 3, monto: 345000 }, { p: 3, n: 4, monto: 440000 }, { p: 3, n: 5, monto: 525000 },
      { p: 4, n: 1, monto: 160000 }, { p: 4, n: 2, monto: 300000 }, { p: 4, n: 3, monto: 435000 }, { p: 4, n: 4, monto: 540000 }, { p: 4, n: 5, monto: 640000 },
      { p: 5, n: 1, monto: 190000 }, { p: 5, n: 2, monto: 350000 }, { p: 5, n: 3, monto: 500000 }, { p: 5, n: 4, monto: 630000 }, { p: 5, n: 5, monto: 750000 },
      { p: 6, n: 1, monto: 210000 }, { p: 6, n: 2, monto: 390000 }, { p: 6, n: 3, monto: 540000 }, { p: 6, n: 4, monto: 675000 }, { p: 6, n: 5, monto: 780000 }] },

    // ---------- Cabalgatas ----------
    CAB_DESCAMPADA: { grupo: 'Cabalgatas', nombre: 'Cabalgata La Descampada · 1 h', dia: true, max: 12, precios: [
      { p: [1, 2], monto: 50000, t: '1 a 2 personas' }, { p: [3, 12], monto: 23000, pp: true, t: 'Por persona, 3 o más' }] },
    CAB_SENALADA: { grupo: 'Cabalgatas', nombre: 'Cabalgata Señalada · 2 h', dia: true, max: 12, precios: [
      { p: [1, 2], monto: 86000, t: '1 a 2 personas' }, { p: [3, 12], monto: 39000, pp: true, t: 'Por persona, 3 o más' }] },
    CAB_CAMPEADA: { grupo: 'Cabalgatas', nombre: 'Cabalgata Campeada con termas · 2 h + 3 h', dia: true, max: 12, precios: [
      { p: [1, 2], monto: 160000, t: '1 a 2 personas' }, { p: [3, 12], monto: 68000, pp: true, t: 'Por persona, 3 o más' }] },
  },
};
