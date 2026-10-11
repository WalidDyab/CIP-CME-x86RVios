/* QAC SO assessment workbook exporter (browser and Node; no DOM, no network).
 *
 * Copies an original QAC workbook and edits ONLY the intended Main-sheet cells by targeted XML string edits:
 *   - the header fields (course name, course code, term, instructor),
 *   - row 5 (the workbook's own SO, mapped PIs, mapped CLOs),
 *   - the three assessment cells of row 10,
 *   - and it clears row 6 (decision D2: A6:J6 contents and formulas) together with the matching calcChain entry.
 * Nothing is loaded into or re-saved through a spreadsheet library, so rubric sheets, formulas, data validation
 * (including x14 extensions), comments, external links, printer settings and every other part stay byte-identical.
 * Text is written as inline strings so xl/sharedStrings.xml is not touched.
 */
(function (root) {
  'use strict';

  const NS_NOTE = 'QAC workbook exporter';
  const escXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const unescXml = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&');
  // text as an XML parser would deliver it: line ends normalised, _x000D_ escapes decoded
  const xmlText = s => String(s).replace(/\r\n?/g, '\n').replace(/_x000D_/g, '\r');
  // XML 1.0 forbids most control characters; keep tab, newline; map CRLF to LF
  const cleanText = s => String(s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '');

  // ---------------------------------------------------------------- SHA-256 over bytes (synchronous)
  const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  function sha256Bytes(bytes) {
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const len = bytes.length;
    const total = ((len + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(total);
    buf.set(bytes);
    buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, Math.floor((len * 8) / 4294967296), false);
    dv.setUint32(total - 4, (len * 8) >>> 0, false);
    const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const w = new Uint32Array(64);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i += 1) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i += 1) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    return Array.from(h).map(x => x.toString(16).padStart(8, '0')).join('');
  }
  function sha256Text(text) { return sha256Bytes(new TextEncoder().encode(text)); }

  // ---------------------------------------------------------------- package helpers
  async function readText(zip, name) {
    const f = zip.file(name);
    return f ? f.async('string') : null;
  }
  async function locateMain(zip, sheetName) {
    const wb = await readText(zip, 'xl/workbook.xml');
    const rels = await readText(zip, 'xl/_rels/workbook.xml.rels');
    if (!wb || !rels) return null;
    const sheet = (wb.match(/<sheet\b[^>]*>/g) || []).find(t => new RegExp('\\bname="' + sheetName + '"').test(t));
    if (!sheet) return null;
    const rid = (sheet.match(/\br:id="([^"]+)"/) || [])[1];
    const sheetId = (sheet.match(/\bsheetId="(\d+)"/) || [])[1];
    const rel = (rels.match(/<Relationship\b[^>]*>/g) || []).find(t => new RegExp('\\bId="' + rid + '"').test(t));
    const target = rel && (rel.match(/\bTarget="([^"]+)"/) || [])[1];
    if (!target) return null;
    const path = target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target;
    return { path, sheetId };
  }
  async function sharedStrings(zip) {
    const x = await readText(zip, 'xl/sharedStrings.xml');
    if (!x) return [];
    return (x.match(/<si\b[\s\S]*?<\/si>/g) || []).map(si => xmlText(unescXml((si.match(/<t\b[^>]*>[\s\S]*?<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''))));
  }

  const CELL_RE = ref => new RegExp('<c r="' + ref + '"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)');
  function findCell(xml, ref) {
    const m = CELL_RE(ref).exec(xml);
    if (!m) return null;
    const attrs = m[1] || '';
    return { whole: m[0], attrs, inner: m[2] || '', style: (attrs.match(/\bs="(\d+)"/) || [])[1] || null, type: (attrs.match(/\bt="(\w+)"/) || [])[1] || null,
      formula: ((m[2] || '').match(/<f\b[^>]*>([\s\S]*?)<\/f>/) || [])[1] || null, value: ((m[2] || '').match(/<v>([\s\S]*?)<\/v>/) || [])[1] };
  }
  function cellText(cell, strings) {
    if (!cell) return '';
    if (cell.type === 's') return strings[+cell.value] || '';
    if (cell.type === 'inlineStr') return xmlText(unescXml((cell.inner.match(/<t\b[^>]*>([\s\S]*?)<\/t>/) || [])[1] || ''));
    return cell.value === undefined ? '' : xmlText(unescXml(cell.value));
  }
  function inlineCell(ref, style, text) {
    return '<c r="' + ref + '"' + (style ? ' s="' + style + '"' : '') + ' t="inlineStr"><is><t xml:space="preserve">' + escXml(cleanText(text)) + '</t></is></c>';
  }
  const emptyCell = (ref, style) => '<c r="' + ref + '"' + (style ? ' s="' + style + '"' : '') + '/>';
  function replaceCell(xml, ref, text) {
    const c = findCell(xml, ref);
    if (!c) throw new Error('Cell ' + ref + ' is not present in the template');
    return xml.replace(c.whole, () => inlineCell(ref, c.style, text));
  }

  // ---------------------------------------------------------------- layout and fit estimation
  const colNum = ref => ref.replace(/\d+/g, '').split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
  function parseCols(xml) {
    const cols = {};
    ((xml.match(/<cols>[\s\S]*?<\/cols>/) || [''])[0].match(/<col\b[^>]*>/g) || []).forEach(t => {
      const min = +(t.match(/\bmin="(\d+)"/) || [])[1], max = +(t.match(/\bmax="(\d+)"/) || [])[1], width = parseFloat((t.match(/\bwidth="([\d.]+)"/) || [])[1]);
      for (let c = min; c <= max; c += 1) cols[c] = width;
    });
    const dflt = parseFloat((xml.match(/<sheetFormatPr\b[^>]*\bdefaultColWidth="([\d.]+)"/) || [])[1]) || 8.43;
    return { widthOf: c => (cols[c] !== undefined ? cols[c] : dflt) };
  }
  async function styleInfo(zip) {
    const st = await readText(zip, 'xl/styles.xml');
    const fonts = ((st.match(/<fonts\b[\s\S]*?<\/fonts>/) || [''])[0].match(/<font\b[\s\S]*?<\/font>|<font\/>/g)) || [];
    const xfs = ((st.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/) || [''])[0].match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)) || [];
    return idx => {
      const xf = xfs[+idx];
      if (!xf) return { size: 11, wrap: false };
      const fid = +(xf.match(/\bfontId="(\d+)"/) || [])[1];
      const size = parseFloat(((fonts[fid] || '').match(/<sz val="([\d.]+)"/) || [])[1]) || 11;
      return { size, wrap: /\bwrapText="(1|true)"/.test(xf) };
    };
  }
  function rowHeight(xml, row) {
    const m = new RegExp('<row r="' + row + '"[^>]*>').exec(xml);
    return m ? parseFloat((m[0].match(/\bht="([\d.]+)"/) || [])[1]) || null : null;
  }
  // Calibrated against Microsoft Excel row autofit (Calibri, wrapped text): point height of one wrapped line
  function lineHeight(size) {
    if (size <= 8) return 11.4;
    if (size <= 9) return 12.2;
    if (size <= 10) return 12.9;
    if (size <= 11) return 15;
    if (size <= 12) return 15.8;
    return size * 1.38;
  }
  function charsPerLine(widthChars, size) {
    return Math.max(1, Math.floor((widthChars * 7 - 8) / (6.4 * size / 11)));
  }
  /** Lines needed when `text` is wrapped at `cpl` characters (word wrap; over-long words are split). */
  function wrapLines(text, cpl) {
    let lines = 0;
    String(text).split('\n').forEach(par => {
      if (!par.trim()) { lines += 1; return; }
      let cur = 0, count = 1;
      par.split(/ +/).forEach(word => {
        let w = word.length;
        if (!w) return;
        while (w > cpl) { if (cur > 0) { count += 1; cur = 0; } count += Math.floor((w - 1) / cpl); w = ((w - 1) % cpl) + 1; }
        if (cur === 0) cur = w; else if (cur + 1 + w <= cpl) cur += 1 + w; else { count += 1; cur = w; }
      });
      lines += count;
    });
    return lines;
  }
  function rangeCols(range) {
    const parts = range.split(':');
    const a = colNum(parts[0]), b = colNum(parts[parts.length - 1]);
    return { first: a, last: b };
  }
  /** { lines, capacity, fits } for text in a (merged) target cell. */
  function fitOf(text, range, size, heightPt, cols) {
    const { first, last } = rangeCols(range);
    let width = 0;
    for (let c = first; c <= last; c += 1) width += cols.widthOf(c);
    const cpl = charsPerLine(width, size);
    // one line is kept in reserve: printed and on-screen wrapping differ slightly
    const capacity = Math.floor(heightPt / lineHeight(size)) - 1;
    const lines = wrapLines(text, cpl);
    return { lines, capacity, cpl, fits: lines <= capacity };
  }

  // ---------------------------------------------------------------- template verification
  /**
   * Checks the stored template against its manifest entry and the structure assumptions of the Main-sheet mapping.
   * Returns { ok, issues: [{code, message}], main, layout }.
   */
  async function inspect(JSZip, bytes, entry, mapping) {
    const issues = [];
    const fail = (code, message) => issues.push({ code, message });
    if (sha256Bytes(bytes) !== entry.sha256) fail('template_changed', 'The stored QAC template for ' + entry.so + ' does not match its recorded checksum; it was not used.');
    let zip;
    try { zip = await JSZip.loadAsync(bytes); } catch (e) { fail('template_unreadable', 'The QAC template for ' + entry.so + ' could not be opened.'); return { ok: false, issues }; }
    const main = await locateMain(zip, entry.main_sheet || 'Main');
    if (!main) { fail('main_sheet_missing', 'The Main worksheet of the ' + entry.so + ' template could not be found.'); return { ok: false, issues }; }
    const xml = await readText(zip, main.path);
    const strings = await sharedStrings(zip);
    const need = [];
    mapping.header_fields.forEach(f => need.push(f.target.anchor));
    mapping.so_rows[0].fields.forEach(f => need.push(f.target.anchor));
    mapping.assessment_block.fields.forEach(f => need.push(f.target.anchor));
    need.forEach(ref => { if (!findCell(xml, ref)) fail('cell_missing', 'Cell ' + ref + ' expected by the ' + entry.so + ' workbook layout is missing.'); });
    const soCell = findCell(xml, 'A5');
    if (!soCell || cellText(soCell, strings).trim() !== entry.so) fail('so_row_mismatch', 'Row 5 of the ' + entry.so + ' template does not hold ' + entry.so + '; the workbook layout is not as expected.');
    (mapping.cleared_rows || []).forEach(cr => {
      cr.cells_with_template_content.forEach(c => {
        const cell = findCell(xml, c.cell);
        if (!cell) { fail('row6_structure', 'Cell ' + c.cell + ' of the template row to be cleared is missing.'); return; }
        const tc = c.template_content;
        if (tc.kind === 'formula') { if (!cell.formula || unescXml(cell.formula) !== tc.formula) fail('row6_structure', 'Cell ' + c.cell + ' no longer holds the expected lookup formula.'); }
        else if (sha256Text(cellText(cell, strings)) !== tc.text_sha256) fail('row6_structure', 'Cell ' + c.cell + ' no longer holds the expected template text.');
      });
      const row = new RegExp('<row r="' + cr.row + '"[^>]*>([\\s\\S]*?)</row>').exec(xml);
      const present = row ? (row[1].match(/<c r="[A-Z]+\d+"/g) || []).length : 0;
      if (present !== 10) fail('row6_structure', 'Row ' + cr.row + ' of the template does not have the expected ten cells.');
    });
    const cols = parseCols(xml), styles = await styleInfo(zip);
    const layout = { cols, styles, heightRow5: rowHeight(xml, 5), heightRow10: rowHeight(xml, 10), cellStyles: {}, original: {} };
    mapping.so_rows[0].fields.forEach(f => { const c = findCell(xml, f.target.anchor); if (c) layout.original[f.field_id] = cellText(c, strings); });
    need.forEach(ref => { const c = findCell(xml, ref); if (c) layout.cellStyles[ref] = styles(c.style); });
    return { ok: issues.length === 0, issues, main, layout };
  }

  /** Predicts whether the planned texts fit their cells. Returns [{code, field, message, ...}] for any that do not. */
  function fitIssues(layout, mapping, texts, so) {
    const out = [];
    const check = (fieldId, target, text, height, label) => {
      if (text === undefined || text === null) return;
      const st = layout.cellStyles[target.anchor] || { size: 11, wrap: false };
      const multiline = /\n/.test(text) || true;
      if (multiline && !st.wrap && height > 30) { out.push({ code: 'cell_not_wrapped', field: fieldId, message: label + ' cell ' + target.range + ' of the ' + so + ' workbook does not wrap text, so a multi-line entry cannot be shown faithfully.' }); return; }
      const f = fitOf(text, target.range, st.size, height, layout.cols);
      if (!f.fits) out.push({ code: 'cell_overflow', field: fieldId, cell: target.range, lines: f.lines, capacity: f.capacity,
        message: label + ' for the ' + so + ' workbook needs about ' + f.lines + ' lines but cell ' + target.range + ' holds about ' + f.capacity + ' (fixed row height ' + height + ' pt). Nothing was truncated, and it cannot be shortened further without losing essential information (CLO, SO, PI, method, Individual/Group or evidence). Shorten the instructor text or prepare fewer assessments for ' + so + '.' });
    };
    const byId = {};
    mapping.header_fields.forEach(f => { byId[f.field_id] = f; });
    mapping.so_rows[0].fields.forEach(f => { byId[f.field_id] = f; });
    mapping.assessment_block.fields.forEach(f => { byId[f.field_id] = f; });
    ['course_name', 'course_code', 'semester', 'instructor'].forEach(id => {
      const f = byId[id], text = texts[id];
      if (!f || text === undefined) return;
      const st = layout.cellStyles[f.target.anchor] || { size: 12 };
      const cp = fitOf(text, f.target.range, st.size, 14.25, layout.cols);
      if (cp.lines > 1) out.push({ code: 'cell_overflow', field: id, cell: f.target.range, message: 'The ' + id.replace('_', ' ') + ' "' + text + '" is too long for cell ' + f.target.range + ' of the ' + so + ' workbook (single-line cell).' });
    });
    // The template's own PI list (every PI of the SO) is known to fit; any subset of its lines fits too.
    const norm = t => String(t).replace(/[^A-Za-z0-9]+/g, ' ').trim().toLowerCase();
    const origLines = String(layout.original.mapped_pis_row5 || '').split(String.fromCharCode(10)).map(norm).filter(Boolean);
    const ourLines = String(texts.mapped_pis_row5 || '').split(String.fromCharCode(10)).map(norm).filter(Boolean);
    const subsetOfTemplate = ourLines.length > 0 && ourLines.every(l => origLines.includes(l));
    if (!subsetOfTemplate) check('mapped_pis_row5', byId.mapped_pis_row5.target, texts.mapped_pis_row5, layout.heightRow5 || 106.5, 'The mapped PIs');
    check('mapped_clos_row5', byId.mapped_clos_row5.target, texts.mapped_clos_row5, layout.heightRow5 || 106.5, 'The mapped CLOs');
    const block = mapping.assessment_block.fields;
    check(block[0].field_id, block[0].target, texts.assessment_instruments, layout.heightRow10 || 409.5, 'The assessment instruments');
    check(block[1].field_id, block[1].target, texts.third_field, layout.heightRow10 || 409.5, 'The "' + (block[1].label && block[1].label.text || block[1].description) + '" entry');
    check(block[2].field_id, block[2].target, texts.pi_assessment_justification, layout.heightRow10 || 409.5, 'The PI justification');
    return out;
  }

  // ---------------------------------------------------------------- population
  /**
   * texts: { course_name, course_code, semester, instructor, mapped_pis_row5, mapped_clos_row5, assessment_instruments, third_field, pi_assessment_justification }
   * Returns { ok, bytes, issues, report }.
   */
  async function populate(JSZip, bytes, entry, mapping, texts) {
    const info = await inspect(JSZip, bytes, entry, mapping);
    if (!info.ok) return { ok: false, issues: info.issues };
    const fits = fitIssues(info.layout, mapping, texts, entry.so);
    if (fits.length) return { ok: false, issues: fits };
    const zip = await JSZip.loadAsync(bytes);
    let xml = await readText(zip, info.main.path);
    const strings = await sharedStrings(zip);
    const written = [];
    const put = (fieldId, target, text) => {
      xml = replaceCell(xml, target.anchor, text);
      written.push({ field_id: fieldId, cell: target.anchor, range: target.range });
    };
    const fields = {};
    mapping.header_fields.forEach(f => { fields[f.field_id] = f; });
    mapping.so_rows[0].fields.forEach(f => { fields[f.field_id] = f; });
    mapping.assessment_block.fields.forEach(f => { fields[f.field_id] = f; });
    put('course_name', fields.course_name.target, texts.course_name);
    put('course_code', fields.course_code.target, texts.course_code);
    put('semester', fields.semester.target, texts.semester);
    put('instructor', fields.instructor.target, texts.instructor);
    // row 5: the SO selector stays as supplied (verified to equal the workbook SO); B5 stays a workbook formula
    put('mapped_pis_row5', fields.mapped_pis_row5.target, texts.mapped_pis_row5);
    put('mapped_clos_row5', fields.mapped_clos_row5.target, texts.mapped_clos_row5);
    const block = mapping.assessment_block.fields;
    put(block[0].field_id, block[0].target, texts.assessment_instruments);
    put(block[1].field_id, block[1].target, texts.third_field);
    put(block[2].field_id, block[2].target, texts.pi_assessment_justification);
    // row 6 (decision D2): clear every cell, keep styles, merged ranges, row attributes
    const cleared = [];
    (mapping.cleared_rows || []).forEach(cr => {
      const rowRe = new RegExp('(<row r="' + cr.row + '"[^>]*>)([\\s\\S]*?)(</row>)');
      xml = xml.replace(rowRe, (all, open, body, close) => open + body.replace(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g, (m, ref, attrs) => {
        cleared.push(ref);
        return emptyCell(ref, (attrs.match(/\bs="(\d+)"/) || [])[1]);
      }) + close);
    });
    zip.file(info.main.path, xml, { createFolders: false, date: zip.file(info.main.path).date });
    // calc chain: drop the cleared B6 formula so Excel does not report a corrupt chain
    let calcRemoved = 0;
    const chain = await readText(zip, 'xl/calcChain.xml');
    if (chain) {
      const re = new RegExp('<c r="B6"(?=[^>]*\\bi="' + info.main.sheetId + '")[^>]*/>', 'g');
      const updated = chain.replace(re, m => { calcRemoved += 1; if (/\b[ls]="1"/.test(m)) throw new Error('calcChain entry carries dependency markers'); return ''; });
      if (calcRemoved) zip.file('xl/calcChain.xml', updated, { createFolders: false, date: zip.file('xl/calcChain.xml').date });
    }
    const out = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    return { ok: true, bytes: out, issues: [], report: { main_part: info.main.path, written, cleared, calc_chain_entries_removed: calcRemoved, shared_strings_unchanged: true } };
  }

  const api = { populate, inspect, fitIssues, fitOf, wrapLines, charsPerLine, sha256Bytes, sha256Text, findCell, cellText, sharedStrings, locateMain, escXml, cleanText, NS_NOTE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QacWorkbookExporter = api;
})(typeof window !== 'undefined' ? window : globalThis);
