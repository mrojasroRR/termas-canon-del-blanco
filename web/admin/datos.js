/* Centro de Dirección · Datos de Termas Cañón del Blanco.
   REAL (desde web/config.js, la misma fuente del sitio público): nombre, catálogo, unidades, capacidades, turnos de termas
   y tarifas del catálogo 2025 (cotizadas con web/precios.js).
   SINTÉTICO (generado con semilla fija, porque aún no existe base de reservas): reservas, huéspedes, demanda no atendida,
   embudo web, inversión publicitaria, presupuesto y supuestos de costos. Ninguna persona es real.
   En producción esta capa se reemplaza por la API del motor; motor.js y la interfaz no cambian. */
(function (g) {
  'use strict';
  var C = g.CDB_CONFIG, P = g.Precios;
  var DIA = 86400000;
  var idx = function (iso) { return Math.round(Date.parse(iso + 'T00:00:00Z') / DIA); };
  var iso = function (i) { return new Date(i * DIA).toISOString().slice(0, 10); };
  var dow = function (i) { return new Date(i * DIA).getUTCDay(); };
  var mes = function (i) { return new Date(i * DIA).getUTCMonth(); };
  var anio = function (i) { return new Date(i * DIA).getUTCFullYear(); };
  var prod = function (id) { return C.productos[id]; };
  var cot = function (id, pax, noches) { var q = P.cotizar(prod(id), pax, noches || 1, 0); return q ? q.monto : null; };

  // Unidades: alojamiento por noche, termas por turno (3 al día). Camping no tiene cupo en config.js: 6 sitios es un SUPUESTO.
  var TURNOS = (C.horariosTermas || []).length || 3;
  var tipos = [
    { id: 'LODGE', clase: 'noche', unidades: prod('LODGE').unidades, max: 3, refPax: 2 },
    { id: 'CAB2', clase: 'noche', unidades: prod('CAB2').unidades, max: 2, refPax: 2 },
    { id: 'CAB4', clase: 'noche', unidades: prod('CAB4').unidades, max: 4, refPax: 4 },
    { id: 'CAMPING', clase: 'noche', unidades: 6, max: 6, refPax: 2, supuesto: 'Cupo de camping no definido en el catálogo: 6 sitios supuestos' },
    { id: 'VACA_FUDRE', clase: 'turno', unidades: prod('VACA_FUDRE').unidades, max: 6, refPax: 2, sector: 'La Vaca' },
    { id: 'VACA_CAJON', clase: 'turno', unidades: prod('VACA_CAJON').unidades, max: 2, refPax: 2, sector: 'La Vaca' },
    { id: 'TORO_FUDRE', clase: 'turno', unidades: prod('TORO_FUDRE').unidades, max: 6, refPax: 2, sector: 'El Toro' },
    { id: 'PILETA', clase: 'turno', unidades: prod('PILETA').unidades, max: 6, refPax: 2, sector: 'Piletas' }
  ];
  tipos.forEach(function (t) { t.nombre = prod(t.id).nombre; t.grupo = prod(t.id).grupo; t.capDia = t.clase === 'turno' ? t.unidades * TURNOS : t.unidades; t.base = cot(t.id, t.refPax, 1); });

  var HOTEL = {
    nombre: C.nombre,
    corto: 'Cañón del Blanco',
    aviso: 'Catálogo y tarifas reales · reservas, clientes y marketing sintéticos',
    zona: 'Curacautín, Araucanía',
    moneda: 'CLP',
    semilla: 20261201,
    hoy: '2026-12-01', // fecha de corte fija: la demo se ve igual cualquier día
    desde: '2025-01-01',
    hasta: '2027-07-01',
    turnos: C.horariosTermas,
    nTurnos: TURNOS,
    fuentePrecios: C.fuentePrecios,
    tipos: tipos,
    canales: [
      { id: 'WSP', nombre: 'WhatsApp', comision: 0, peso: 0.34, cancel: 0.08, directo: true },
      { id: 'IG', nombre: 'Instagram', comision: 0, peso: 0.1, cancel: 0.09, directo: true },
      { id: 'WEB', nombre: 'Web directa', comision: 0.025, peso: 0.16, cancel: 0.06, directo: true },
      { id: 'REC', nombre: 'Recepción (llegada directa)', comision: 0, peso: 0.14, cancel: 0, directo: true },
      { id: 'BKG', nombre: 'Booking.com', comision: 0.17, peso: 0.16, cancel: 0.18, directo: false },
      { id: 'AGE', nombre: 'Agencias y tour operadores', comision: 0.12, peso: 0.1, cancel: 0.05, directo: false }
    ],
    segmentos: [
      { id: 'PAR', nombre: 'Pareja', ad: [2, 2], ni: [0, 0] },
      { id: 'FAM', nombre: 'Familia', ad: [2, 2], ni: [1, 2] },
      { id: 'AMI', nombre: 'Grupo de amigos', ad: [3, 6], ni: [0, 0] },
      { id: 'IND', nombre: 'Individual', ad: [1, 1], ni: [0, 0] }
    ],
    afinidad: { LODGE: { PAR: 5, IND: 1, AMI: 1 }, CAB2: { PAR: 9, IND: 1 }, CAB4: { FAM: 6, AMI: 3 }, CAMPING: { AMI: 4, FAM: 3, PAR: 2, IND: 1 },
      VACA_FUDRE: { PAR: 5, AMI: 3, FAM: 2 }, VACA_CAJON: { PAR: 7, IND: 2 }, TORO_FUDRE: { PAR: 5, AMI: 3, FAM: 2 }, PILETA: { PAR: 4, AMI: 3, FAM: 3 } },
    // Extras reales del catálogo: cabalgatas (precio según personas)
    extras: ['CAB_DESCAMPADA', 'CAB_SENALADA', 'CAB_CAMPEADA'].map(function (id, i) { return { id: id, nombre: prod(id).nombre, costo: 0.45, prob: [0.12, 0.08, 0.04][i] }; }),
    // Supuestos económicos SINTÉTICOS hasta tener contabilidad del cliente
    costos: { porNocheOcupada: 22000, porTurno: 7000, fijosMes: 24000000 },
    fuentes: [
      { id: 'ORG', nombre: 'Búsqueda orgánica', peso: 0.28, interes: 0.26, cpc: 0 },
      { id: 'GADS', nombre: 'Google Ads', peso: 0.2, interes: 0.3, cpc: 650 },
      { id: 'META', nombre: 'Meta Ads (Instagram)', peso: 0.2, interes: 0.14, cpc: 380 },
      { id: 'DIR', nombre: 'Directo', peso: 0.2, interes: 0.38, cpc: 0 },
      { id: 'MAIL', nombre: 'Email', peso: 0.06, interes: 0.4, cpc: 0 },
      { id: 'REF', nombre: 'Referidos', peso: 0.06, interes: 0.3, cpc: 0 }
    ],
    // Estacionalidad sintética de destino termal cordillerano (verano, invierno con nieve, Fiestas Patrias)
    demandaMes: [0.92, 0.95, 0.66, 0.5, 0.4, 0.5, 0.86, 0.66, 0.6, 0.48, 0.52, 0.72],
    llegadaDia: [0.95, 0.55, 0.55, 0.6, 0.85, 1.5, 2.0], // dom..sáb
    crecimiento: { 2025: 1, 2026: 1.06, 2027: 1.1 }
  };

  // Tarifa publicada de referencia (catálogo real, sin precio dinámico porque config.dinamica está inactiva)
  function tarifa(tipo) { var t = typeof tipo === 'string' ? tipos.filter(function (x) { return x.id === tipo; })[0] : tipo; return t.base; }

  function generar(semilla) {
    var s = (semilla || HOTEL.semilla) >>> 0;
    var r = function () { s = (s + 0x6d2b79f5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    var pick = function (pares) { var tot = 0, k; for (k in pares) tot += pares[k]; var x = r() * tot; for (k in pares) { x -= pares[k]; if (x <= 0) return k; } return k; };
    var entre = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };
    var rd = function (x) { return Math.floor(x + r()); }; // redondeo estocástico: conserva el valor esperado
    var poisson = function (l) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };

    var D0 = idx(HOTEL.desde), D1 = idx(HOTEL.hasta), HOY = idx(HOTEL.hoy), N = D1 - D0;
    var ocup = {}; tipos.forEach(function (t) { ocup[t.id] = new Uint8Array((N + 20) * (t.clase === 'turno' ? TURNOS : 1)); });
    var reservas = [], perdidas = [], huespedes = [];
    var canal = {}; HOTEL.canales.forEach(function (c) { canal[c.id] = c; });
    var seg = {}; HOTEL.segmentos.forEach(function (x) { seg[x.id] = x; });
    var fuentePesos = {}; HOTEL.fuentes.forEach(function (f) { fuentePesos[f.id] = f.peso; });
    var pesosCanal = function (t, lead) {
      var o = {}; HOTEL.canales.forEach(function (c) { o[c.id] = c.peso; });
      if (t.clase === 'turno') { o.REC *= lead === 0 ? 4 : 0.2; o.BKG = 0; o.AGE *= 0.6; } else { o.REC = 0.02; }
      if (t.id === 'CAMPING') o.BKG *= 0.3;
      return o;
    };

    var NOM = ['Camila', 'Valentina', 'Sofía', 'Isidora', 'Antonia', 'Martina', 'Josefa', 'Catalina', 'Fernanda', 'Javiera', 'Constanza', 'Daniela', 'Francisca', 'Paula', 'Carolina', 'Benjamín', 'Vicente', 'Martín', 'Matías', 'Joaquín', 'Agustín', 'Tomás', 'Cristóbal', 'Sebastián', 'Diego', 'Felipe', 'Nicolás', 'Ignacio', 'Rodrigo', 'Andrés', 'Lucas', 'Emma', 'Julia', 'Pedro', 'Gabriel'];
    var APE = ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva', 'Martínez', 'Sepúlveda', 'Morales', 'Rodríguez', 'López', 'Fuentes', 'Hernández', 'Torres', 'Araya', 'Flores', 'Espinoza', 'Valenzuela', 'Castillo', 'Tapia', 'Reyes', 'Gutiérrez', 'Castro', 'Pizarro', 'Álvarez', 'Vásquez', 'Sánchez', 'Fernández'];
    var PAIS_DIR = { CL: 92, AR: 5, BR: 1, US: 1, OT: 1 }, PAIS_OTA = { CL: 66, AR: 12, BR: 9, US: 6, DE: 4, OT: 3 };
    var CIUD = ['Temuco', 'Santiago', 'Concepción', 'Curacautín', 'Victoria', 'Los Ángeles', 'Valdivia', 'Puerto Montt', 'Chillán', 'Angol', 'Lonquimay', 'Pucón'];
    var sinTilde = function (x) { return x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
    function nuevoHuesped(alta, otaa) {
      var n = NOM[entre(0, NOM.length - 1)], a = APE[entre(0, APE.length - 1)], pais = pick(otaa ? PAIS_OTA : PAIS_DIR);
      var h = { id: 'H' + String(huespedes.length + 1).padStart(5, '0'), nombre: n + ' ' + a, email: sinTilde(n) + '.' + sinTilde(a) + (huespedes.length + 1) + '@ejemplo.test',
        telefono: '+56 9 0000 ' + String(entre(0, 9999)).padStart(4, '0'), pais: pais, ciudad: pais === 'CL' ? CIUD[entre(0, CIUD.length - 1)] : '',
        consentimiento: r() < (otaa ? 0.35 : 0.7), alta: alta };
      huespedes.push(h); return h;
    }
    // Reparte un total entero en partes enteras que suman exactamente el total (precio por noche)
    var repartir = function (tot, n) { var b = Math.floor(tot / n / 1000) * 1000, out = []; for (var i = 0; i < n; i++) out.push(b); out[0] += tot - b * n; return out; };

    var nRes = 0;
    for (var d = D0; d < D1; d++) {
      var m = mes(d), y = anio(d), lleg = HOTEL.llegadaDia[dow(d)];
      for (var ti = 0; ti < tipos.length; ti++) {
        var tp = tipos[ti], turno = tp.clase === 'turno';
        var lambda = turno ? tp.capDia * HOTEL.demandaMes[m] * lleg * 0.46 * (HOTEL.crecimiento[y] || 1)
          : (tp.unidades * HOTEL.demandaMes[m] * lleg * (HOTEL.crecimiento[y] || 1) * 1.02) / 1.9;
        var k = poisson(lambda);
        for (var j = 0; j < k; j++) {
          var noches = turno ? 1 : +pick({ 1: 36, 2: 40, 3: 14, 4: 6, 5: 3, 7: 1 });
          var segId = pick(HOTEL.afinidad[tp.id]), sg = seg[segId];
          var ad = entre(sg.ad[0], sg.ad[1]), ni = entre(sg.ni[0], sg.ni[1]);
          while (ad + ni > tp.max) { if (ni > 0) ni--; else ad--; }
          if (tp.id === 'CAB4' && ad + ni < 2) ad = 2;
          var verano = m <= 1 || m === 11 || m === 6;
          var lead = turno ? (r() < 0.35 ? 0 : Math.floor(-Math.log(1 - r()) * (verano ? 9 : 4))) : Math.floor(-Math.log(1 - r()) * (verano ? 34 : 15) * (y >= 2026 ? 0.88 : 1));
          var creada = d - lead;
          if (creada > HOY || creada < D0 - 200) continue;
          var ch = pick(pesosCanal(tp, lead));
          var cancela = r() < canal[ch].cancel;
          var fCancel = cancela ? creada + Math.floor(r() * Math.max(1, d - creada)) : null;
          if (fCancel !== null && fCancel > HOY) { cancela = false; fCancel = null; }
          var tr = turno ? +(dow(d) === 0 || dow(d) === 6 ? pick({ 0: 4, 1: 4, 2: 2 }) : pick({ 0: 3, 1: 4, 2: 3 })) : null;
          var libre = true, pos = function (q) { return turno ? (d - D0) * TURNOS + tr : d + q - D0; };
          if (!cancela) for (var q = 0; q < noches; q++) if (d + q - D0 >= N || ocup[tp.id][pos(q)] >= tp.unidades) { libre = false; break; }
          if (!libre) { perdidas.push({ fecha: d, tipo: tp.id, noches: noches, canal: ch, segmento: segId }); continue; }
          if (!cancela) for (q = 0; q < noches; q++) ocup[tp.id][pos(q)]++;

          var pax = ad + ni, monto = cot(tp.id, pax, noches) || cot(tp.id, Math.max(2, pax), noches);
          var precioNoche = repartir(monto, noches), extras = [], otaa = !canal[ch].directo;
          HOTEL.extras.forEach(function (e) { if (r() < e.prob * (turno ? 0.35 : 1) * (otaa ? 0.6 : 1)) { var v = cot(e.id, Math.max(1, ad)); if (v) extras.push({ id: e.id, monto: v }); } });
          var extrasTot = extras.reduce(function (a2, e) { return a2 + e.monto; }, 0);

          var h = null;
          if (huespedes.length > 40 && r() < (turno ? 0.28 : otaa ? 0.08 : 0.2)) { var cand = huespedes[entre(0, huespedes.length - 1)]; if (cand.alta < creada) h = cand; }
          if (!h) h = nuevoHuesped(creada, otaa);
          var estado = cancela ? 'cancelada' : d + noches <= HOY ? 'finalizada' : d <= HOY ? 'en_casa' : 'confirmada';
          if (estado === 'finalizada' && r() < 0.02) estado = 'no_show';
          var pago = otaa ? (ch === 'AGE' ? 'Factura agencia' : 'Cobro OTA') : ch === 'WEB' ? 'Pagado en línea' : ch === 'REC' ? 'Pagado en recepción' : estado === 'confirmada' && r() < 0.5 ? 'Abono por transferencia' : 'Pagado';
          nRes++;
          reservas.push({
            id: 'R' + String(nRes).padStart(6, '0'), creada: creada, llegada: d, salida: d + noches, noches: noches, tipo: tp.id, clase: tp.clase, turno: tr, canal: ch, segmento: segId,
            huesped: h.id, pais: h.pais, adultos: ad, ninos: ni, precioNoche: precioNoche, alojamiento: monto, extras: extras, extrasTotal: extrasTot,
            total: monto + extrasTot, comision: Math.round((monto + extrasTot) * canal[ch].comision), estado: estado, cancelada: fCancel, pago: pago,
            fuente: ch === 'WEB' ? pick(fuentePesos) : null, dispositivo: ch === 'WEB' ? (r() < 0.55 ? 'movil' : 'escritorio') : null
          });
        }
      }
    }

    // Embudo web diario: los pagos son exactamente las reservas WEB creadas ese día (misma fuente).
    var pagosDia = {};
    reservas.forEach(function (x) { if (x.canal === 'WEB' && x.creada >= D0 && x.creada <= HOY) { var kk = x.creada + '|' + x.fuente + '|' + x.dispositivo; pagosDia[kk] = (pagosDia[kk] || 0) + 1; } });
    var webTot = 0; for (var kk in pagosDia) webTot += pagosDia[kk];
    var esperado = webTot / (HOY - D0 + 1);
    var tasas = { movil: { pago: 0.36, checkout: 0.24 }, escritorio: { pago: 0.6, checkout: 0.33 } };
    var embudo = [];
    for (d = D0; d <= HOY; d++) {
      var est = (HOTEL.demandaMes[mes(d)] / 0.65) * HOTEL.llegadaDia[dow(d)];
      HOTEL.fuentes.forEach(function (f) {
        ['movil', 'escritorio'].forEach(function (dv) {
          var pg = pagosDia[d + '|' + f.id + '|' + dv] || 0, tz = tasas[dv];
          var E = esperado * f.peso * (dv === 'movil' ? 0.55 : 0.45) * est;
          var co = pg + rd((E * (1 - tz.pago)) / tz.pago * (0.7 + 0.6 * r()));
          var Eco = E / tz.pago;
          var cotz = co + rd((Eco * (1 - tz.checkout)) / tz.checkout * (0.75 + 0.5 * r()));
          var Ecot = Eco / tz.checkout;
          var bus = cotz + rd(Ecot * 0.47 * (0.8 + 0.4 * r()));
          var ses = bus + rd((Ecot * 1.47 * (1 - f.interes)) / f.interes * (dv === 'movil' ? 1.25 : 0.9) * (0.8 + 0.4 * r()));
          embudo.push({ fecha: d, fuente: f.id, dispositivo: dv, sesiones: ses, busquedas: bus, cotizaciones: cotz, checkouts: co, pagos: pg, inversion: Math.round(ses * f.cpc) });
        });
      });
    }

    // Presupuesto mensual SINTÉTICO: 2025 ≈ real ±4 %, 2026 = real 2025 × 1,10, 2027 = × 1,08 adicional.
    var realMes = {};
    reservas.forEach(function (x) {
      if (x.estado === 'cancelada') return;
      x.precioNoche.forEach(function (p, q) { var k2 = iso(x.llegada + q).slice(0, 7); realMes[k2] = (realMes[k2] || 0) + p; });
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
