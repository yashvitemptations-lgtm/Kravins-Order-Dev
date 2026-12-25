/* Tiny .xlsx writer: no libraries, works offline. Builds a real Excel workbook (several sheets, bold header, coloured status cells, frozen panes) and downloads it.
   makeXlsx([{name, rows:[[...]], widths:[..], freeze:{cols,rows}, styleFor:(value,r,c)=>styleName}]) -> Uint8Array
   Styles: head, ok, bad, leave, hol, off, warn, num2 */
(function(root){
  var STY = { head:1, ok:2, bad:3, leave:4, hol:5, off:6, warn:7, num2:8 };
  var enc = (typeof TextEncoder !== 'undefined') ? new TextEncoder() : null;
  function utf8(s){ if (enc) return enc.encode(s); return Uint8Array.from(Buffer.from(s, 'utf8')); }
  function esc(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function colName(i){ var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  var CRC = (function(){ var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
  function crc32(b){ var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files){   // store-only zip (no compression): fine for a few hundred KB
    var parts = [], central = [], offset = 0;
    function u16(n){ return [n & 255, (n >>> 8) & 255]; } function u32(n){ return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(function(f){
      var name = utf8(f.name), data = f.data, crc = crc32(data);
      var local = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(Uint8Array.from(local), name, data);
      central.push({ name:name, crc:crc, size:data.length, offset:offset });
      offset += local.length + name.length + data.length;
    });
    var cdStart = offset, cd = [];
    central.forEach(function(c){
      var h = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c.crc), u32(c.size), u32(c.size), u16(c.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.offset));
      cd.push(Uint8Array.from(h), c.name); offset += h.length + c.name.length;
    });
    var end = Uint8Array.from([].concat(u32(0x06054b50), u16(0), u16(0), u16(central.length), u16(central.length), u32(offset - cdStart), u32(cdStart), u16(0)));
    var all = parts.concat(cd, [end]), len = 0; all.forEach(function(p){ len += p.length; });
    var out = new Uint8Array(len), pos = 0; all.forEach(function(p){ out.set(p, pos); pos += p.length; }); return out;
  }
  function safeName(n, used){ var s = String(n || 'Sheet').replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31) || 'Sheet', base = s, k = 2; while (used[s.toLowerCase()]) { s = base.slice(0, 28) + ' ' + k++; } used[s.toLowerCase()] = 1; return s; }
  function sheetXml(sh){
    var rows = sh.rows || [], x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    var fr = sh.freeze || { cols:0, rows:1 };
    if (fr.cols || fr.rows) { var tl = colName(fr.cols) + (fr.rows + 1); x += '<sheetViews><sheetView workbookViewId="0"><pane ' + (fr.cols ? 'xSplit="' + fr.cols + '" ' : '') + (fr.rows ? 'ySplit="' + fr.rows + '" ' : '') + 'topLeftCell="' + tl + '" activePane="' + (fr.cols && fr.rows ? 'bottomRight' : fr.rows ? 'bottomLeft' : 'topRight') + '" state="frozen"/></sheetView></sheetViews>'; }
    if (sh.widths && sh.widths.length) { x += '<cols>' + sh.widths.map(function(w, i){ return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>'; }
    x += '<sheetData>';
    rows.forEach(function(row, r){
      x += '<row r="' + (r + 1) + '">';
      row.forEach(function(v, c){
        var ref = colName(c) + (r + 1), st = r === 0 && sh.header !== false ? 'head' : (sh.styleFor ? sh.styleFor(v, r, c) : ''), s = st && STY[st] ? ' s="' + STY[st] + '"' : '';
        if (v === null || v === undefined || v === '') { if (s) x += '<c r="' + ref + '"' + s + '/>'; }
        else if (typeof v === 'number' && isFinite(v)) x += '<c r="' + ref + '"' + s + '><v>' + v + '</v></c>';
        else x += '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      });
      x += '</row>';
    });
    return x + '</sheetData></worksheet>';
  }
  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>'
    + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
    + '<fills count="9"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
    + ['FFD9E2F3', 'FFC6EFCE', 'FFFFC7CE', 'FFBDD7EE', 'FFE4D2F0', 'FFD9D9D9', 'FFFFEB9C'].map(function(c){ return '<fill><patternFill patternType="solid"><fgColor rgb="' + c + '"/><bgColor indexed="64"/></patternFill></fill>'; }).join('') + '</fills>'
    + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
    + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
    + [3, 4, 5, 6, 7, 8].map(function(f){ return '<xf numFmtId="0" fontId="0" fillId="' + f + '" borderId="0" xfId="0" applyFill="1"><alignment horizontal="center"/></xf>'; }).join('')
    + '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  function makeXlsx(sheets){
    var used = {}, names = sheets.map(function(s){ return safeName(s.name, used); }), files = [];
    function add(n, t){ files.push({ name:n, data:utf8(t) }); }
    add('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + sheets.map(function(s, i){ return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>');
    add('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    add('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
      + names.map(function(n, i){ return '<sheet name="' + esc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>');
    add('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + sheets.map(function(s, i){ return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('')
      + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    add('xl/styles.xml', STYLES);
    sheets.forEach(function(s, i){ add('xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s)); });
    return zip(files);
  }
  function downloadXlsx(filename, sheets){
    var bytes = makeXlsx(sheets), blob = new Blob([bytes], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
  }
  var api = { makeXlsx:makeXlsx, downloadXlsx:downloadXlsx };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XlsxMini = api;
})(typeof window !== 'undefined' ? window : this);
