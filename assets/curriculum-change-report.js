/* Term-to-term curriculum revision report. One section model drives the page and the Word file; all content comes from the
 * record (data/curriculum_revision_term_261_to_262.json). A table cell is a string or a list of lines {text, bold, muted}. */
(function (global) {
  'use strict';

  const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const LABELS = { unchanged: 'Unchanged', renumbered: 'Renumbered', modified: 'Modified', merged: 'Merged', omitted: 'Omitted', new: 'New', split: 'New (split)' };
  class ValidationError extends Error { constructor(message) { super(message); this.name = 'ValidationError'; } }

  function checkRecord(record) {
    if (!record || record.schema !== 'cip-curriculum-revision' || !Array.isArray(record.courses)) throw new ValidationError('The revision record is unavailable or malformed');
    return record;
  }

  const countKinds = courses => Object.keys(LABELS).map(kind => [kind, courses.reduce((n, c) => n + c.rows.filter(r => r.kind === kind).length, 0)]);
  const number = (n, text) => `${n} ${text}${n === 1 ? '' : 's'}`;

  function cloCell(items, fallback) {
    if (!items.length) return [{ text: fallback, muted: true }];
    return items.flatMap(c => [
      { text: `CLO ${c.number}`, bold: true },
      { text: `${c.domain} · SO: ${c.so.join(', ') || 'none'} · PI: ${c.pi.join(', ') || 'none'}`, muted: true },
      { text: c.text }
    ]);
  }

  function courseTable(record, course) {
    const rows = course.rows.map(r => [
      LABELS[r.kind],
      cloCell(r.before, r.kind === 'split' ? `Separated from CLO ${r.from.join(' and ')}` : 'No CLO (new)'),
      cloCell(r.after, `Not in Term ${record.to_term}`),
      r.comment || '—'
    ]);
    return { kind: 'clos', head: ['Change', `Term ${record.from_term} CLO`, `Term ${record.to_term} CLO`, 'Brief justification'], rows, widths: [1250, 2800, 2800, 2550] };
  }

  function buildSections(input, scope = 'all') {
    const record = checkRecord(input);
    const courses = scope === 'all' ? record.courses : record.courses.filter(c => c.code === scope);
    if (!courses.length) throw new ValidationError(`${scope} has no revisions in this record`);
    const { from_term: from, to_term: to, totals } = record;
    const counts = countKinds(courses);
    const before = courses.reduce((n, c) => n + c.clos_before, 0), after = courses.reduce((n, c) => n + c.clos_after, 0);
    const one = scope === 'all' ? null : courses[0];
    const sections = [];
    const add = (title, blocks) => sections.push({ title, blocks });

    add('Purpose', [{ p: one
      ? `This report records the revisions to ${one.code} ${one.title} from the Term ${from} curriculum to the Term ${to} curriculum of the Undergraduate Electrical Engineering Program.`
      : `This report records the revisions from the Term ${from} curriculum to the Term ${to} curriculum of the Undergraduate Electrical Engineering Program: the Course Learning Outcomes (CLOs), their Student Outcome (SO) and Performance Indicator (PI) mappings.` }]);
    if (!one) {
      add('Background', [{ p: `The Term ${from} CLOs were reviewed course by course by the Quality Assurance Committee. The Department Curriculum Committee reviewed each proposal and approved the resulting CLOs.` }]);
      add('Rationale', [{ p: "The curriculum revision was guided by the principle that Course Learning Outcomes (CLOs) should be clearly formulated, measurable, and directly aligned with Student Outcomes (SOs) and Performance Indicators (PIs). The Quality Assurance Committee's review emphasized the use of a single measurable action verb, the consolidation of overlapping outcomes, and the adoption of a one-to-one CLO–SO mapping approach. These revisions aim to simplify assessment, improve the traceability of evidence, and strengthen the consistency between course outcomes and program-level assessment. While one-to-one mapping improves clarity and accountability, it may also limit flexibility in using individual CLOs to assess multiple Student Outcomes across different assessment cycles." }]);
      add('Scope', [{ p: `${courses.length} of ${totals.courses} courses were revised. The other courses have no CLO changes.` },
        { table: { kind: 'scope', head: ['Course', 'Title', `Term ${from} CLOs`, `Term ${to} CLOs`], rows: courses.map(c => [c.code, c.title, String(c.clos_before), String(c.clos_after)]), widths: [1400, 5000, 1500, 1500] } }]);
    }
    add('Summary of CLO Changes', [
      { table: { kind: 'summary', head: ['Category', 'Count'], rows: [[`Term ${from} CLOs ${one ? 'in this course' : 'in revised courses'}`, String(before)], [`Term ${to} CLOs ${one ? 'in this course' : 'in revised courses'}`, String(after)], ...counts.map(([kind, n]) => [LABELS[kind], String(n)])], widths: [7000, 2400] } },
      { p: `${one ? '' : `Across all ${totals.courses} courses the program goes from ${totals.clos_before} to ${totals.clos_after} CLOs. `}Counts are of comparison rows: a merged or split relationship is counted once. A CLO counts as modified when its wording, NQF domain, SO or PI mapping differs; teaching strategies and assessment methods are not compared.` }]);
    add('Detailed CLO Comparison', courses.flatMap(c => [{ h3: `${c.code} — ${c.title}` }, { table: courseTable(record, c) }]));
    if (!one) {
      add('Courses with No Changes', [{ table: { kind: 'unchanged', head: ['Course', 'Title'], rows: record.unchanged_courses.map(c => [c.code, c.title]), widths: [2200, 7200] } }]);
      add('Impact on ABET Assessment', [
        { p: 'Mapping each CLO to fewer Student Outcomes allows assessment evidence to be attributed more directly. The table counts CLOs mapped to each Student Outcome across all courses; a CLO mapped to several outcomes counts once under each.' },
        { table: { kind: 'coverage', head: ['Student Outcome', `Term ${from}`, `Term ${to}`, 'Change'], rows: record.so_coverage.map(s => [s.so, String(s.before), String(s.after), s.after - s.before > 0 ? `+${s.after - s.before}` : String(s.after - s.before).replace('-', '−')]), widths: [3400, 2000, 2000, 2000] } }]);
      add('Follow-up Items for Course Instructors', [
        { p: 'The following are implementation and verification matters for course instructors. They are not conditions on, and do not invalidate, the approval of the Department Curriculum Committee.' },
        { list: record.follow_up }]);
    }
    const altered = record.not_as_proposed.filter(x => courses.some(c => c.code === x.course));
    if (altered.length) {
      add('QAC Proposals Not Implemented Exactly as Proposed', [
        { p: 'These were not adopted, or were adopted with changes. Other QAC proposals were implemented exactly as proposed, apart from a spelling correction in EE 312 and two indicators later added to EE 403 CLO 2.2 on the instructor’s confirmation.' },
        { table: { kind: 'proposals', head: ['Course', 'QAC proposal', 'Decision', 'Reason'], rows: altered.map(x => [x.course, x.proposal, [{ text: x.decision, bold: true }, { text: x.result }], x.reason]), widths: [900, 2900, 2300, 3300] } }]);
    }
    add('Approval Status', [
      { table: { kind: 'approval', head: ['Item', 'Status'], rows: [['Program', 'B.Sc. Electrical Engineering'], ['Curriculum term', to], ['Review status', record.status.review], ['College Curriculum Committee', ''], ['Approval date', ''], ['Institutional Curriculum Committee, if required', ''], ['Approval date', '']], widths: [3800, 5600] } },
      { p: record.status.note }]);
    if (!one) add('Conclusion', [{ p: `The program moves from ${totals.clos_before} CLOs in Term ${from} to ${totals.clos_after} in Term ${to}, with ${number(courses.length, 'revised course')}, as approved by the Department Curriculum Committee. The revised set is intended to improve measurability and traceability between CLOs, Student Outcomes and assessment evidence.` }]);
    return sections.map((s, i) => ({ title: `${i + 1}. ${s.title}`, blocks: s.blocks }));
  }

  const linesOf = cell => (Array.isArray(cell) ? cell : [{ text: cell }]);

  const xml = value => String(value ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function wParagraph(text, { style, bold, italic, color, size, align, keep, spacing } = {}) {
    const props = `${style ? `<w:pStyle w:val="${style}"/>` : ''}${keep ? '<w:keepNext/>' : ''}${spacing ? `<w:spacing w:before="${spacing[0]}" w:after="${spacing[1]}" w:line="240" w:lineRule="auto"/>` : ''}${align ? `<w:jc w:val="${align}"/>` : ''}`;
    const run = `${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}${size ? `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>` : ''}`;
    return `<w:p><w:pPr>${props}</w:pPr><w:r><w:rPr>${run}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
  }
  /* Pagination: the header repeats and stays with the first row; course tables flow across pages but never leave a single
   * last row behind; other short tables stay on one page, and the approval table stays with the note after it. */
  function wTable({ kind, head, rows, widths }) {
    const keepRow = i => {
      if (kind === 'approval') return true;
      if (kind === 'clos') return i === rows.length - 2;
      return rows.length <= 12 && i < rows.length - 1;
    };
    const row = (cells, header, keep) => `<w:tr><w:trPr>${header ? '<w:tblHeader/>' : ''}<w:cantSplit/></w:trPr>${cells.map((cell, i) =>
      `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/>${header ? '<w:shd w:val="clear" w:fill="E8EDF3"/>' : ''}</w:tcPr>${linesOf(cell).map((l, n) => wParagraph(l.text, { bold: header || l.bold, italic: l.muted, color: l.muted ? '59636E' : undefined, size: 17, keep, spacing: [l.bold && n ? 100 : 20, 20] })).join('')}</w:tc>`).join('')}</w:tr>`;
    const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(e => `<w:${e} w:val="single" w:sz="5" w:color="A9B3BE"/>`).join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${row(head, true, true)}${rows.map((r, i) => row(r, false, keepRow(i))).join('')}</w:tbl>`;
  }

  function buildDocumentXml(record, templateXml, scope = 'all') {
    const sect = templateXml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/);
    if (!sect) throw new ValidationError('The Word template is missing page-layout information');
    const sections = buildSections(record, scope);
    const course = scope === 'all' ? null : record.courses.find(c => c.code === scope);
    let body = wParagraph('UNDERGRADUATE ELECTRICAL ENGINEERING PROGRAM', { align: 'center', bold: true, color: '2E74B5' })
      + wParagraph('Curriculum Revision Report', { align: 'center', bold: true, color: '17365D', size: 40 })
      + (course ? wParagraph(`${course.code} — ${course.title}`, { align: 'center', bold: true, color: '17365D', size: 26 }) : '')
      + wParagraph(`Term ${record.from_term} Curriculum vs Term ${record.to_term} Curriculum`, { align: 'center', bold: true, color: '59636E', size: 26 });
    for (const section of sections) {
      body += wParagraph(section.title, { style: 'Heading1', keep: true });
      for (const block of section.blocks) {
        if (block.p) body += wParagraph(block.p, { keep: section.blocks[section.blocks.indexOf(block) + 1] !== undefined });
        else if (block.h3) body += wParagraph(block.h3, { style: 'Heading2', keep: true });
        else if (block.list) body += block.list.map((item, i) => wParagraph(item, { style: 'ListBullet', keep: i < block.list.length - 1 })).join('');
        else body += wTable(block.table) + wParagraph('', { keep: block.table.kind === 'approval', spacing: [0, 60] });
      }
    }
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}${sect[0]}</w:body></w:document>`;
  }

  const filename = (record, scope = 'all') => `${scope === 'all' ? '' : `${scope.replace(/\s+/g, '')}_`}Curriculum_Revision_Report_Term_${record.from_term}_to_${record.to_term}.docx`;

  async function generateDocx(record, templateBytes, JSZipImpl, scope = 'all', outputType = 'blob') {
    if (!JSZipImpl) throw new ValidationError('The local DOCX ZIP library is unavailable');
    const zip = await JSZipImpl.loadAsync(templateBytes);
    const part = zip.file('word/document.xml');
    if (!part) throw new ValidationError('The Word template is missing word/document.xml');
    zip.file('word/document.xml', buildDocumentXml(record, await part.async('string'), scope));
    const options = { type: outputType, compression: 'DEFLATE' };
    if (outputType === 'blob') options.mimeType = DOCX_MIME;
    return { file: await zip.generateAsync(options), filename: filename(record, scope) };
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function htmlTable({ kind, head, rows }) {
    const wrap = element('div', undefined, 'table-scroll');
    const table = element('table', undefined, `chg-${kind}`);
    const header = table.createTHead().insertRow();
    head.forEach(text => header.appendChild(element('th', text)));
    const body = table.createTBody();
    rows.forEach(cells => {
      const tr = body.insertRow();
      if (cells[0] === 'Total') tr.className = 'total';
      cells.forEach(cell => {
        const td = tr.insertCell();
        linesOf(cell).forEach(line => td.appendChild(element('div', line.text, line.bold ? 'line-head' : line.muted ? 'line-note' : undefined)));
      });
    });
    wrap.appendChild(table);
    return wrap;
  }
  function render(record, root, scope) {
    root.textContent = '';
    for (const section of buildSections(record, scope)) {
      const node = element('section');
      node.appendChild(element('h2', section.title));
      for (const block of section.blocks) {
        if (block.p) node.appendChild(element('p', block.p));
        else if (block.h3) node.appendChild(element('h3', block.h3));
        else if (block.list) {
          const list = node.appendChild(element('ul'));
          block.list.forEach(item => list.appendChild(element('li', item)));
        } else node.appendChild(htmlTable(block.table));
      }
      root.appendChild(node);
    }
  }

  async function load(url, label, as = 'json') {
    let response;
    try { response = await fetch(url, { credentials: 'same-origin' }); } catch { throw new ValidationError(`${label} could not be loaded`); }
    if (!response.ok) throw new ValidationError(`${label} could not be loaded (${response.status})`);
    return response[as]();
  }

  async function initializePage() {
    const root = document.getElementById('changeReport');
    if (!root) return;
    const select = document.getElementById('reportScope'), button = document.getElementById('downloadWord'), status = document.getElementById('reportStatus');
    const report = (text, kind) => { status.textContent = text; status.className = `report-generator-status ${kind}`; };
    /* Keeps the chosen course in the address and in the link back to the charts. */
    function showScope(scope) {
      const link = document.getElementById('summaryLink'), query = scope === 'all' ? '' : `?course=${encodeURIComponent(scope)}`;
      history.replaceState(null, '', `${location.pathname}${query}`);
      link.href = `${link.href.split('?')[0]}${query}`;
      link.textContent = query ? 'Back to Summary and Charts' : 'View Summary and Charts';
    }
    document.getElementById('printReport').addEventListener('click', () => window.print());
    let record;
    try {
      record = await load(root.dataset.record, 'The revision record');
      checkRecord(record).courses.forEach(c => select.appendChild(new Option(`${c.code} — ${c.title}`, c.code)));
      const asked = new URLSearchParams(location.search).get('course');
      if (record.courses.some(c => c.code === asked)) select.value = asked;
      render(record, root, select.value);
      showScope(select.value);
      button.disabled = select.disabled = false;
      if (select.value !== 'all') [...root.querySelectorAll('h2')].find(h => h.textContent.includes('Detailed CLO Comparison'))?.scrollIntoView();
    } catch (error) {
      report(error.message || 'The report could not be shown.', 'error');
      return;
    }
    select.addEventListener('change', () => { render(record, root, select.value); showScope(select.value); report('', ''); });
    button.addEventListener('click', async () => {
      button.disabled = true;
      report('Generating Word report...', 'muted');
      try {
        const template = await load(root.dataset.template, 'The Word template', 'arrayBuffer');
        const result = await generateDocx(record, template, global.JSZip, select.value);
        const url = URL.createObjectURL(result.file), link = element('a');
        link.href = url; link.download = result.filename; link.hidden = true;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        report('Downloaded successfully.', 'success');
      } catch (error) {
        report(error.message || 'Could not generate the Word report.', 'error');
      } finally { button.disabled = false; }
    });
  }

  const api = { ValidationError, LABELS, buildSections, buildDocumentXml, filename, generateDocx };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.curriculumChangeReport = api;
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', initializePage);
}(typeof window !== 'undefined' ? window : globalThis));
