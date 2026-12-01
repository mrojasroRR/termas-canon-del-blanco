/* Centro de Dirección · Generador determinista de datos SINTÉTICOS para la demo.
   Hotel ficticio "Lodge Andino Demo": ningún dato pertenece a Cañón del Blanco ni a personas reales.
   Misma semilla = mismos datos en cualquier navegador y en las pruebas (test/bi.mjs).
   Produce una única fuente: reservas (con precio por noche), huéspedes, demanda no atendida, embudo web y presupuesto.
   En producción esta capa se reemplaza por la API del motor; motor.js y la interfaz no cambian. */
(function (g) {
  'use strict';
  var DIA = 86400000;
  var idx = function (iso) { return Math.round(Date.parse(iso + 'T00:00:00Z') / DIA); };
  var iso = function (i) { return new Date(i * DIA).toISOString().slice(0, 10); };
  var dow = function (i) { return new Date(i * DIA).getUTCDay(); };
  var mes = function (i) { return new Date(i * DIA).getUTCMonth(); };
  var anio = function (i) { return new Date(i * DIA).getUTCFullYear(); };

  var HOTEL = {
    nombre: 'Lodge Andino Demo',
    aviso: 'Hotel ficticio · datos sintéticos',
    zona: 'Sur de Chile (ficticio)',
    moneda: 'CLP',
    semilla: 20261201,
    hoy: '2026-12-01', // fecha de corte fija: la demo se ve igual cualquier día
    desde: '2025-01-01',
    hasta: '2027-07-01',
    tipos: [
      { id: 'STD', nombre: 'Habitación Estándar', unidades: 12, base: 89000, max: 2 },
      { id: 'SUP', nombre: 'Superior vista al valle', unidades: 8, base: 119000, max: 3 },
      { id: 'SUI', nombre: 'Suite con tinaja', unidades: 4, base: 179000, max: 2 },
      { id: 'CAB', nombre: 'Cabaña familiar', unidades: 6, base: 149000, max: 5 }
    ],
    canales: [
      { id: 'WEB', nombre: 'Web directa', comision: 0.025, peso: 0.27, cancel: 0.07, directo: true },
      { id: 'WSP', nombre: 'WhatsApp', comision: 0, peso: 0.13, cancel: 0.05, directo: true },
      { id: 'TEL', nombre: 'Teléfono y correo', comision: 0, peso: 0.05, cancel: 0.04, directo: true },
      { id: 'BKG', nombre: 'Booking.com', comision: 0.17, peso: 0.33, cancel: 0.19, directo: false },
      { id: 'EXP', nombre: 'Expedia', comision: 0.18, peso: 0.1, cancel: 0.15, directo: false },
      { id: 'AGE', nombre: 'Agencias', comision: 0.12, peso: 0.12, cancel: 0.06, directo: false }
    ],
    segmentos: [
      { id: 'PAR', nombre: 'Pareja', ad: [2, 2], ni: [0, 0] },
      { id: 'FAM', nombre: 'Familia', ad: [2, 2], ni: [1, 3] },
      { id: 'AMI', nombre: 'Amigos', ad: [3, 4], ni: [0, 0] },
      { id: 'COR', nombre: 'Corporativo', ad: [1, 2], ni: [0, 0] },
      { id: 'IND', nombre: 'Individual', ad: [1, 1], ni: [0, 0] }
    ],
    // Afinidad segmento por tipo (pesos); la capacidad del tipo filtra los incompatibles.
    afinidad: { STD: { PAR: 4, COR: 3, IND: 2 }, SUP: { PAR: 4, FAM: 2, AMI: 2, COR: 1 }, SUI: { PAR: 9, COR: 1 }, CAB: { FAM: 6, AMI: 3, PAR: 1 } },
    extras: [
      { id: 'SPA', nombre: 'Circuito termal y spa', precio: 28000, pp: true, costo: 0.35, prob: 0.34 },
      { id: 'CEN', nombre: 'Cena de autor', precio: 34000, pp: true, costo: 0.45, prob: 0.36 },
      { id: 'EXC', nombre: 'Excursión guiada', precio: 42000, pp: true, costo: 0.55, prob: 0.15 },
      { id: 'TRF', nombre: 'Traslado aeropuerto', precio: 45000, pp: false, costo: 0.6, prob: 0.1 }
    ],
    // Supuestos económicos sintéticos (editables cuando exista contabilidad real)
    costos: { porNocheOcupada: 26000, fijosMes: 31000000 },
    fuentes: [
      { id: 'ORG', nombre: 'Búsqueda orgánica', peso: 0.3, interes: 0.26, cpc: 0 },
      { id: 'GADS', nombre: 'Google Ads', peso: 0.24, interes: 0.3, cpc: 950 },
      { id: 'META', nombre: 'Meta Ads', peso: 0.13, interes: 0.13, cpc: 520 },
      { id: 'DIR', nombre: 'Directo', peso: 0.19, interes: 0.38, cpc: 0 },
      { id: 'MAIL', nombre: 'Email', peso: 0.08, interes: 0.4, cpc: 0 },
      { id: 'REF', nombre: 'Referidos', peso: 0.06, interes: 0.3, cpc: 0 }
    ],
    // Demanda y precio por mes (ene..dic): estacionalidad de destino de naturaleza en el sur de Chile
    demandaMes: [0.95, 0.97, 0.7, 0.52, 0.38, 0.42, 0.8, 0.55, 0.62, 0.5, 0.56, 0.74],
    precioMes: [1.25, 1.3, 1.05, 0.92, 0.85, 0.88, 1.12, 0.95, 1.0, 0.92, 0.95, 1.1],
    llegadaDia: [0.75, 0.6, 0.65, 0.8, 1.15, 1.75, 1.3], // dom..sáb
    crecimiento: { 2025: 1, 2026: 1.06, 2027: 1.1 },
    alzaAnual: { 2025: 1, 2026: 1.04, 2027: 1.08 }
  };

  // Tarifa publicada (BAR) por tipo y noche: base × temporada × fin de semana × alza anual, redondeada a $1.000.
  function tarifa(tipo, noche) {
    var t = typeof tipo === 'string' ? HOTEL.tipos.filter(function (x) { return x.id === tipo; })[0] : tipo;
    var d = dow(noche), fds = d === 5 || d === 6 ? 1.1 : 1;
    return Math.round((t.base * HOTEL.precioMes[mes(noche)] * fds * (HOTEL.alzaAnual[anio(noche)] || 1)) / 1000) * 1000;
  }

  function generar(semilla) {
    var s = (semilla || HOTEL.semilla) >>> 0;
    var r = function () { s = (s + 0x6d2b79f5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    var pick = function (pares) { var tot = 0, k; for (k in pares) tot += pares[k]; var x = r() * tot; for (k in pares) { x -= pares[k]; if (x <= 0) return k; } return k; };
    var entre = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };
    var rd = function (x) { return Math.floor(x + r()); }; // redondeo estocástico: conserva el valor esperado
    var poisson = function (l) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };

    var D0 = idx(HOTEL.desde), D1 = idx(HOTEL.hasta), HOY = idx(HOTEL.hoy), N = D1 - D0;
    var ocup = {}; HOTEL.tipos.forEach(function (t) { ocup[t.id] = new Uint8Array(N + 20); });
    var reservas = [], perdidas = [], huespedes = [];
    var canalPesos = {}; HOTEL.canales.forEach(function (c) { canalPesos[c.id] = c.peso; });
    var canal = {}; HOTEL.canales.forEach(function (c) { canal[c.id] = c; });
    var seg = {}; HOTEL.segmentos.forEach(function (x) { seg[x.id] = x; });
    var fuentePesos = {}; HOTEL.fuentes.forEach(function (f) { fuentePesos[f.id] = f.peso; });

    var NOM = ['Camila', 'Valentina', 'Sofía', 'Isidora', 'Antonia', 'Martina', 'Josefa', 'Catalina', 'Fernanda', 'Javiera', 'Constanza', 'Daniela', 'Francisca', 'Paula', 'Carolina', 'Benjamín', 'Vicente', 'Martín', 'Matías', 'Joaquín', 'Agustín', 'Tomás', 'Cristóbal', 'Sebastián', 'Diego', 'Felipe', 'Nicolás', 'Ignacio', 'Rodrigo', 'Andrés', 'Lucas', 'Emma', 'Julia', 'Pedro', 'Gabriel'];
    var APE = ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva', 'Martínez', 'Sepúlveda', 'Morales', 'Rodríguez', 'López', 'Fuentes', 'Hernández', 'Torres', 'Araya', 'Flores', 'Espinoza', 'Valenzuela', 'Castillo', 'Tapia', 'Reyes', 'Gutiérrez', 'Castro', 'Pizarro', 'Álvarez', 'Vásquez', 'Sánchez', 'Fernández'];
    var PAIS_DIR = { CL: 86, AR: 6, BR: 3, US: 2, DE: 1, OT: 2 }, PAIS_OTA = { CL: 58, AR: 12, BR: 10, US: 8, DE: 5, FR: 3, OT: 4 };
    var CIUD = ['Santiago', 'Concepción', 'Temuco', 'Valparaíso', 'Viña del Mar', 'Puerto Montt', 'Rancagua', 'Talca', 'Chillán', 'Valdivia'];
    var sinTilde = function (x) { return x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };

    function nuevoHuesped(alta, otaa) {
      var n = NOM[entre(0, NOM.length - 1)], a = APE[entre(0, APE.length - 1)], pais = pick(otaa ? PAIS_OTA : PAIS_DIR);
      var h = { id: 'H' + String(huespedes.length + 1).padStart(5, '0'), nombre: n + ' ' + a, email: sinTilde(n) + '.' + sinTilde(a) + (huespedes.length + 1) + '@ejemplo.test',
        telefono: '+56 9 0000 ' + String(entre(0, 9999)).padStart(4, '0'), pais: pais, ciudad: pais === 'CL' ? CIUD[entre(0, CIUD.length - 1)] : '',
        consentimiento: r() < (otaa ? 0.38 : 0.74), alta: alta };
      huespedes.push(h); return h;
    }

    var nRes = 0;
    for (var d = D0; d < D1; d++) {
      var m = mes(d), y = anio(d), lleg = HOTEL.llegadaDia[dow(d)];
      for (var ti = 0; ti < HOTEL.tipos.length; ti++) {
        var tp = HOTEL.tipos[ti];
        var lambda = (tp.unidades * HOTEL.demandaMes[m] * lleg * (HOTEL.crecimiento[y] || 1) * 1.08) / 2.35;
        var k = poisson(lambda);
        for (var j = 0; j < k; j++) {
          var noches = +pick({ 1: 20, 2: 38, 3: 22, 4: 10, 5: 5, 7: 4, 10: 1 });
          var segId = pick(HOTEL.afinidad[tp.id]), sg = seg[segId];
          var ad = entre(sg.ad[0], sg.ad[1]), ni = entre(sg.ni[0], sg.ni[1]);
          while (ad + ni > tp.max) { if (ni > 0) ni--; else ad--; }
          var ch = pick(canalPesos);
          if (segId === 'COR' && r() < 0.5) ch = 'TEL';
          var verano = m <= 1 || m === 11 || m === 6;
          var lead = Math.floor(-Math.log(1 - r()) * (segId === 'COR' ? 9 : verano ? 48 : 22) * (y >= 2026 ? 0.88 : 1));
          var creada = d - lead;
          if (creada > HOY || creada < D0 - 200) continue; // aún no reservada a la fecha de corte
          var cancela = r() < canal[ch].cancel;
          var fCancel = cancela ? creada + Math.floor(r() * Math.max(1, d - creada)) : null;
          if (fCancel !== null && fCancel > HOY) { cancela = false; fCancel = null; }
          // Inventario: una reserva vigente no puede exceder las unidades del tipo en ninguna noche
          var libre = true;
          if (!cancela) { for (var q = 0; q < noches; q++) if (d + q - D0 >= N || ocup[tp.id][d + q - D0] >= tp.unidades) { libre = false; break; } }
          if (!libre) { if (creada <= HOY) perdidas.push({ fecha: d, tipo: tp.id, noches: noches, canal: ch, segmento: segId }); continue; }
          if (!cancela) for (q = 0; q < noches; q++) ocup[tp.id][d + q - D0]++;

          var precioNoche = [], aloj = 0, factorSeg = segId === 'COR' ? 0.9 : 1;
          for (q = 0; q < noches; q++) { var p = Math.round((tarifa(tp, d + q) * factorSeg * (noches >= 4 ? 0.95 : 1)) / 1000) * 1000; precioNoche.push(p); aloj += p; }
          var otaa = !canal[ch].directo, extras = [], pax = ad + ni;
          HOTEL.extras.forEach(function (e) {
            var prob = e.prob * (otaa ? 0.55 : 1.15) * (segId === 'PAR' && e.id !== 'TRF' ? 1.25 : 1);
            if (r() < prob) extras.push({ id: e.id, monto: e.pp ? e.precio * Math.min(pax, segId === 'FAM' ? ad : pax) : e.precio });
          });
          var extrasTot = extras.reduce(function (a2, e) { return a2 + e.monto; }, 0);

          var h = null;
          if (huespedes.length > 40 && r() < (otaa ? 0.08 : 0.22)) {
            var cand = huespedes[entre(0, huespedes.length - 1)];
            if (cand.alta < creada) h = cand;
          }
          if (!h) h = nuevoHuesped(creada, otaa);

          var estado = cancela ? 'cancelada' : d + noches <= HOY ? 'finalizada' : d <= HOY ? 'en_casa' : 'confirmada';
          if (estado === 'finalizada' && r() < 0.015) estado = 'no_show';
          var pago = otaa ? (ch === 'AGE' ? 'Factura agencia' : 'Cobro OTA') : ch === 'WEB' ? 'Pagado en línea' : estado === 'confirmada' && r() < 0.4 ? 'Abono 30%' : 'Pagado';
          nRes++;
          reservas.push({
            id: 'R' + String(nRes).padStart(5, '0'), creada: creada, llegada: d, salida: d + noches, noches: noches, tipo: tp.id, canal: ch, segmento: segId,
            huesped: h.id, pais: h.pais, adultos: ad, ninos: ni, precioNoche: precioNoche, alojamiento: aloj, extras: extras, extrasTotal: extrasTot,
            total: aloj + extrasTot, comision: Math.round((aloj + extrasTot) * canal[ch].comision), estado: estado, cancelada: fCancel, pago: pago,
            fuente: ch === 'WEB' ? pick(fuentePesos) : null, dispositivo: ch === 'WEB' ? (r() < 0.47 ? 'movil' : 'escritorio') : null
          });
        }
      }
    }

    // Embudo web diario (sesión → búsqueda → cotización → checkout → pago). Los pagos son exactamente
    // las reservas WEB creadas ese día: el embudo y las reservas son la misma fuente.
    var pagosDia = {};
    reservas.forEach(function (x) { if (x.canal === 'WEB' && x.creada >= D0 && x.creada <= HOY) { var kk = x.creada + '|' + x.fuente + '|' + x.dispositivo; pagosDia[kk] = (pagosDia[kk] || 0) + 1; } });
    var webTot = 0; for (var kk in pagosDia) webTot += pagosDia[kk];
    var esperado = webTot / (HOY - D0 + 1);
    var tasas = { movil: { pago: 0.36, checkout: 0.24 }, escritorio: { pago: 0.6, checkout: 0.33 } };
    var embudo = [];
    for (d = D0; d <= HOY; d++) {
      var est = HOTEL.demandaMes[mes(d)] / 0.65;
      HOTEL.fuentes.forEach(function (f) {
        ['movil', 'escritorio'].forEach(function (dv) {
          var pg = pagosDia[d + '|' + f.id + '|' + dv] || 0, tz = tasas[dv];
          var E = esperado * f.peso * (dv === 'movil' ? 0.47 : 0.53) * est;
          var co = pg + rd((E * (1 - tz.pago)) / tz.pago * (0.7 + 0.6 * r()));
          var Eco = E / tz.pago;
          var cot = co + rd((Eco * (1 - tz.checkout)) / tz.checkout * (0.75 + 0.5 * r()));
          var Ecot = Eco / tz.checkout;
          var bus = cot + rd(Ecot * 0.47 * (0.8 + 0.4 * r()));
          var Ebus = Ecot * 1.47;
          var ses = bus + rd((Ebus * (1 - f.interes)) / f.interes * (dv === 'movil' ? 1.25 : 0.9) * (0.8 + 0.4 * r()));
          embudo.push({ fecha: d, fuente: f.id, dispositivo: dv, sesiones: ses, busquedas: bus, cotizaciones: cot, checkouts: co, pagos: pg, inversion: Math.round(ses * f.cpc) });
        });
      });
    }

    // Presupuesto mensual de ingresos totales (sintético): 2025 ≈ real ±4 %, 2026 = real 2025 × 1,10, 2027 = proyección × 1,08.
    var realMes = {};
    reservas.forEach(function (x) {
      if (x.estado === 'cancelada') return;
      x.precioNoche.forEach(function (p, q) { var kk2 = iso(x.llegada + q).slice(0, 7); realMes[kk2] = (realMes[kk2] || 0) + p; });
      var k3 = iso(x.llegada).slice(0, 7); realMes[k3] = (realMes[k3] || 0) + x.extrasTotal;
    });
    var presupuesto = {};
    for (var mm = 0; mm < 12; mm++) {
      var a25 = '2025-' + String(mm + 1).padStart(2, '0');
      presupuesto[a25] = Math.round((realMes[a25] || 0) * (0.96 + r() * 0.08) / 1e5) * 1e5;
      presupuesto['2026-' + a25.slice(5)] = Math.round((realMes[a25] || 0) * 1.1 / 1e5) * 1e5;
      if (mm < 6) presupuesto['2027-' + a25.slice(5)] = Math.round((realMes[a25] || 0) * 1.1 * 1.08 / 1e5) * 1e5;
    }

    return { hotel: HOTEL, reservas: reservas, huespedes: huespedes, perdidas: perdidas, embudo: embudo, presupuesto: presupuesto, D0: D0, D1: D1, HOY: HOY };
  }

  g.BI = g.BI || {};
  g.BI.fecha = { idx: idx, iso: iso, dow: dow, mes: mes, anio: anio, DIA: DIA };
  g.BI.HOTEL = HOTEL;
  g.BI.tarifa = tarifa;
  g.BI.generar = generar;
})(typeof window !== 'undefined' ? window : globalThis);
