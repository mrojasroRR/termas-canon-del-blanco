/* Centro de Dirección · Exportación CSV y Excel (.xlsx) sin dependencias externas.
   CSV: UTF-8 con BOM y separador ";" (Excel en configuración regional es-CL lo abre en columnas).
   XLSX: Office Open XML mínimo (una hoja, encabezado en negrita, números como número) empaquetado en ZIP sin compresión. */
(function (g) {
  'use strict';
  var BI = g.BI;
  // Evita inyección de fórmulas al abrir el CSV en Excel (OWASP): texto que empieza con = + - @ se antepone con '.
  var celda = function (v) { if (v == null) return ''; var s = String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  // Columnas: [{ t: título, v: función(fila) → valor }]
  function csv(cols, filas) {
    var out = [cols.map(function (c) { return celda(c.t); }).join(';')];
    filas.forEach(function (f) { out.push(cols.map(function (c) { var v = c.v(f); return typeof v === 'number' ? String(v).replace('.', ',') : celda(v); }).join(';')); });
    return '﻿' + out.join('\r\n') + '\r\n';
  }

  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  var crc32 = function (b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(archivos) { // [{ n: nombre, d: Uint8Array }] → Uint8Array (método 0, sin compresión)
    var enc = new TextEncoder(), partes = [], central = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    archivos.forEach(function (a) {
      var nom = enc.encode(a.n), c = crc32(a.d), sz = a.d.length;
      var loc = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(sz), u32(sz), u16(nom.length), u16(0));
      partes.push(new Uint8Array(loc), nom, a.d);
      central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(sz), u32(sz), u16(nom.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nom);
      off += loc.length + nom.length + sz;
    });
    var tamCentral = central.reduce(function (s, p) { return s + p.length; }, 0);
    var fin = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(archivos.length), u16(archivos.length), u32(tamCentral), u32(off), u16(0)));
    var todo = partes.concat(central, [fin]), total = todo.reduce(function (s, p) { return s + p.length; }, 0), out = new Uint8Array(total), pos = 0;
    todo.forEach(function (p) { out.set(p, pos); pos += p.length; });
    return out;
  }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); };
  var col = function (i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  function xlsx(cols, filas, hoja) {
    var enc = new TextEncoder(), nombre = esc((hoja || 'Datos').slice(0, 31));
    var fila = function (vals, r, s) {
      return '<row r="' + r + '">' + vals.map(function (v, i) {
        var ref = col(i) + r, st = s ? ' s="1"' : '';
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + (Number.isInteger(v) && Math.abs(v) >= 1000 ? ' s="2"' : st) + '><v>' + v + '</v></c>';
        if (v == null || v === '') return '<c r="' + ref + '"' + st + '/>';
        return '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      }).join('') + '</row>';
    };
    var rows = [fila(cols.map(function (c) { return c.t; }), 1, true)];
    filas.forEach(function (f, i) { rows.push(fila(cols.map(function (c) { return c.v(f); }), i + 2)); });
    var anchos = '<cols>' + cols.map(function (c, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.min(48, Math.max(10, c.t.length + 4)) + '" customWidth="1"/>'; }).join('') + '</cols>';
    var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    var a = [
      { n: '[Content_Types].xml', s: X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { n: '_rels/.rels', s: X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { n: 'xl/workbook.xml', s: X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + nombre + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { n: 'xl/_rels/workbook.xml.rels', s: X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { n: 'xl/styles.xml', s: X + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
      { n: 'xl/worksheets/sheet1.xml', s: X + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + anchos + '<sheetData>' + rows.join('') + '</sheetData><autoFilter ref="A1:' + col(cols.length - 1) + (filas.length + 1) + '"/></worksheet>' }
    ];
    return zip(a.map(function (x) { return { n: x.n, d: enc.encode(x.s) }; }));
  }

  function descargar(nombre, datos, tipo) {
    var blob = new Blob([datos], { type: tipo });
    BI.ultimaDescarga = { nombre: nombre, blob: blob }; // usado por las pruebas e2e
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  BI.exportar = {
    csv: csv, xlsx: xlsx, zip: zip, crc32: crc32,
    descargar: function (formato, base, cols, filas, hoja) {
      var nombre = base + '-' + BI.HOTEL.hoy + (formato === 'csv' ? '.csv' : '.xlsx');
      if (formato === 'csv') descargar(nombre, csv(cols, filas), 'text/csv;charset=utf-8');
      else descargar(nombre, xlsx(cols, filas, hoja), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      return nombre;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
