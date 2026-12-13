/* Course topic revision report: one section model drives both the on-screen report and the Word file,
 * so the two cannot differ. All content comes from the change record (data/ee351_topic_revision_term_261.json);
 * the active curriculum is read only to say whether it has moved since the record was made. */
(function (global) {
  'use strict';

  const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const id = value => Number(value).toFixed(1);
  const sum = topics => topics.reduce((total, topic) => total + Number(topic.contact_hours), 0);
  const signed = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

  class ValidationError extends Error { constructor(message) { super(message); this.name = 'ValidationError'; } }

  function checkRecord(record) {
    if (!record || record.schema !== 'cip-course-topic-revision') throw new ValidationError('The revision record is unavailable or malformed');
    for (const key of ['original_topics', 'draft_topics', 'proposed_topics', 'clos', 'hour_groups', 'sources']) {
      if (!Array.isArray(record[key]) || !record[key].length) throw new ValidationError(`The revision record has no ${key}`);
    }
    return record;
  }

  function buildSections(input) {
    const record = checkRecord(input);
    const { original_topics: before, proposed_topics: after, clos } = record;
    const approved = record.status.approved;
    const revised = approved ? 'Revised' : 'Proposed';
    const rows = Math.max(before.length, after.length);
    const comparison = Array.from({ length: rows }, (_, i) => {
      const a = before[i], b = after[i];
      return [String(i + 1), a ? a.topic_title : '—', a ? String(a.contact_hours) : '—', b ? b.topic_title : '—', b ? String(b.contact_hours) : '—'];
    });
    comparison.push(['Total', `${before.length} topics`, String(sum(before)), `${after.length} topics`, String(sum(after))]);
    const hoursOf = (topics, numbers) => sum(topics.filter(t => numbers.includes(t.topic_number)));
    const numbered = numbers => (numbers.length ? numbers.join(', ') : 'none');
    const label = t => `${t.topic_number}. ${t.topic_title}`;
    const groups = record.hour_groups.map(g => {
      const a = hoursOf(before, g.original), b = hoursOf(after, g.proposed);
      return [g.area, numbered(g.original), String(a), numbered(g.proposed), String(b), signed(b - a)];
    });
    groups.push(['Total', '', String(sum(before)), '', String(sum(after)), signed(sum(after) - sum(before))]);
    const draft = record.draft_topics;
    const revisions = after.map((t, i) => [label(t), draft[i].topic_title === t.topic_title ? 'Same title' : draft[i].topic_title,
      String(draft[i].contact_hours), String(t.contact_hours), signed(t.contact_hours - draft[i].contact_hours), t.justification]);
    revisions.push(['Total', '', String(sum(draft)), String(sum(after)), signed(sum(after) - sum(draft)), '']);
    const coverage = after.map(t => [label(t), t.evidence.materials, t.evidence.assessed, t.evidence.laboratory, t.evidence.project]);
    const mark = (t, c) => (t.supported_clos.includes(id(c.clo_number)) ? '●' : t.suggested_clos.includes(id(c.clo_number)) ? '○' : '');
    const matrix = after.map(t => [label(t), ...clos.map(c => mark(t, c))]);
    matrix.push(['Topics per CLO', ...clos.map(c => String(after.filter(t => mark(t, c)).length))]);
    const topicsWith = (key, c) => numbered(after.filter(t => t[key].includes(id(c.clo_number))).map(t => t.topic_number));
    const reasons = clos.map(c => [id(c.clo_number), topicsWith('supported_clos', c), topicsWith('suggested_clos', c), record.clo_notes[id(c.clo_number)]]);
    const mapping = clos.map(c => [id(c.clo_number), c.nqf_domain, c.clo_text, c.mapped_sos.join(', '), c.pi_codes.join(', ')]);
    const total = sum(before) === sum(after)
      ? `The total is unchanged at ${sum(after)} contact hours; hours are redistributed among topics.`
      : `The total changes from ${sum(before)} to ${sum(after)} contact hours.`;

    return [
      { title: '1. Purpose and Rationale', blocks: [
        { p: `This report compares the ${record.course_code} ${record.course_title} course topics recorded in release ${record.source.release} with ${approved ? 'the approved' : 'a proposed'} restructuring that reflects the approved course CLOs and the teaching activities more closely.` },
        { list: record.rationale }] },
      { title: `2. Original and ${revised} Course Topics`, blocks: [
        { table: { kind: 'compare', head: ['No.', 'Original topic', 'Hours', `${revised} topic`, 'Hours'], rows: comparison, widths: [750, 3200, 900, 3650, 900] } }] },
      { title: '3. Contact-Hour Analysis', blocks: [
        { p: total },
        { table: { kind: 'hours', head: ['Area', 'Original topics', 'Hours', `${revised} topics`, 'Hours', 'Change'], rows: groups, widths: [3600, 1500, 900, 1500, 900, 1000] } },
        { p: 'The grouping into areas is a reading of the topic titles, used to show where hours move; it is not part of the curriculum record.' },
        { p: 'Changes from the instructor’s first draft, after reviewing the teaching evidence:' },
        { table: { kind: 'revisions', head: [`${revised} topic`, 'Draft title', 'Draft hours', `${revised} hours`, 'Change', 'Reason'], rows: revisions, widths: [2300, 1700, 900, 1200, 900, 2400] } }] },
      { title: '4. Teaching Evidence Coverage', blocks: [
        { table: { kind: 'coverage', head: [`${revised} topic`, 'Teaching materials', 'Exams and quizzes', 'Laboratory', 'Design project'], rows: coverage, widths: [2000, 2500, 1800, 1600, 1500] } },
        { list: record.sources }] },
      { title: '5. Topic–CLO Alignment', blocks: [
        { p: '● Supported by an assessment, the project brief or a course requirement. ○ Suggested by judgement only. Neither is an approved topic mapping, and instructors can edit the alignment in the syllabus.' },
        { table: { kind: 'matrix', head: [`${revised} topic`, ...clos.map(c => `CLO ${id(c.clo_number)}`)], rows: matrix, widths: [4500, ...clos.map(() => Math.floor(4900 / clos.length))] } },
        { table: { kind: 'reasons', head: ['CLO', 'Supported topics', 'Suggested topics', 'Basis'], rows: reasons, widths: [800, 1600, 1600, 5400] } }] },
      { title: '6. CLO–SO–PI Mapping', blocks: [
        { p: `Approved CLOs and SO/PI mappings as recorded in the curriculum of release ${record.source.release}. This revision does not change them.` },
        { table: { kind: 'mapping', head: ['CLO', 'Domain', 'Course Learning Outcome', 'SO', 'PI'], rows: mapping, widths: [700, 1200, 4900, 900, 1700] } },
        { list: Object.entries(record.performance_indicators).map(([code, pi]) => `${code} (${pi.so}): ${pi.statement}`) }] },
      { title: '7. Summary of Modifications', blocks: [
        { p: approved ? 'Fields changed by this revision:' : 'Fields that would change if the proposal is approved:' },
        { list: record.changed_fields.map(f => `${f.field}: ${f.change}.`) },
        { p: 'Fields that remain unchanged:' },
        { list: record.unchanged_fields }] },
      { title: '8. Related Academic Changes to Consider', blocks: [{ list: record.related_changes }] },
      { title: '9. Revision Status and Outstanding Questions', blocks: [
        { table: { kind: 'status', head: ['Item', 'Status'], rows: [
          ['Revision state', record.status.approved ? 'Approved' : `${record.status.state} — not approved`],
          ...(record.status.basis ? [['Basis', record.status.basis]] : []), ['College Curriculum Committee', ''], ['Committee approval date', '']], widths: [3800, 5600] } },
        { p: record.status.note },
        { list: record.outstanding_decisions }] }
    ];
  }

  /* Whether the live curriculum still holds the record's original topics, CLOs and mappings. */
  function curriculumState(record, curriculum) {
    const course = curriculum?.curriculum?.courses?.find(c => c.course_code === record.course_code);
    if (!course) return 'The active curriculum could not be compared with this record.';
    const topics = list => JSON.stringify((list || []).map(t => [t.topic_number, t.topic_title, Number(t.contact_hours)]));
    const outcomes = list => JSON.stringify((list || []).map(c => [id(c.clo_number), c.clo_text, c.mapped_sos, c.pi_codes]));
    const now = topics(course.course_topics);
    const state = now === topics(record.original_topics) ? 'The active curriculum still lists the original topics.'
      : now === topics(record.proposed_topics) ? (record.status.approved ? 'The active curriculum lists the approved topics.' : 'The active curriculum now lists the proposed topics; this record does not show whether that was formally approved.')
        : 'The active curriculum topics have changed since this record and match neither list.';
    return outcomes(course.clos) === outcomes(record.clos) ? state : `${state} Its CLOs or SO/PI mappings have also changed since this record.`;
  }

  const xml = value => String(value ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function wParagraph(text, { style, bold, color, size, align } = {}) {
    const props = `${style ? `<w:pStyle w:val="${style}"/>` : ''}${align ? `<w:jc w:val="${align}"/>` : ''}`;
    const run = `${bold ? '<w:b/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}${size ? `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>` : ''}`;
    return `<w:p><w:pPr>${props}</w:pPr><w:r><w:rPr>${run}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
  }
  function wTable({ head, rows, widths }) {
    const row = (cells, header) => `<w:tr><w:trPr>${header ? '<w:tblHeader/>' : ''}<w:cantSplit/></w:trPr>${cells.map((cell, i) =>
      `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/>${header ? '<w:shd w:val="clear" w:fill="E8EDF3"/>' : ''}</w:tcPr>${wParagraph(cell, { bold: header, size: 18 })}</w:tc>`).join('')}</w:tr>`;
    const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(e => `<w:${e} w:val="single" w:sz="5" w:color="A9B3BE"/>`).join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${row(head, true)}${rows.map(r => row(r, false)).join('')}</w:tbl>`;
  }

  function buildDocumentXml(record, templateXml) {
    const sect = templateXml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/);
    if (!sect) throw new ValidationError('The Word template is missing page-layout information');
    let body = wParagraph('UNDERGRADUATE ELECTRICAL ENGINEERING PROGRAM', { align: 'center', bold: true, color: '2E74B5' })
      + wParagraph(record.title, { align: 'center', bold: true, color: '17365D', size: 32 })
      + wParagraph(record.status.approved ? 'APPROVED' : `${record.status.state.toUpperCase()} — NOT APPROVED`, { align: 'center', bold: true, color: record.status.approved ? '1F6B32' : '9B1C1C' });
    for (const section of buildSections(record)) {
      body += wParagraph(section.title, { style: 'Heading1' });
      for (const block of section.blocks) {
        if (block.p) body += wParagraph(block.p);
        else if (block.list) body += block.list.map(item => wParagraph(item, { style: 'ListBullet' })).join('');
        else body += wTable(block.table) + wParagraph('');
      }
    }
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}${sect[0]}</w:body></w:document>`;
  }

  const filename = record => `${record.course_code.replace(/\s+/g, '')}_Topic_Revision_Term_${record.term}.docx`;

  async function generateDocx(record, templateBytes, JSZipImpl, outputType = 'blob') {
    if (!JSZipImpl) throw new ValidationError('The local DOCX ZIP library is unavailable');
    const zip = await JSZipImpl.loadAsync(templateBytes);
    const part = zip.file('word/document.xml');
    if (!part) throw new ValidationError('The Word template is missing word/document.xml');
    zip.file('word/document.xml', buildDocumentXml(record, await part.async('string')));
    const options = { type: outputType, compression: 'DEFLATE' };
    if (outputType === 'blob') options.mimeType = DOCX_MIME;
    return { file: await zip.generateAsync(options), filename: filename(record) };
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function htmlTable({ kind, head, rows }) {
    const wrap = element('div', undefined, 'table-scroll');
    const table = element('table', undefined, `rev-${kind}`);
    const header = table.createTHead().insertRow();
    head.forEach(text => header.appendChild(element('th', text)));
    const body = table.createTBody();
    rows.forEach(cells => {
      const tr = body.insertRow();
      if (cells[0] === 'Total' || cells[0] === 'Topics per CLO') tr.className = 'total';
      cells.forEach(text => tr.appendChild(element('td', text)));
    });
    wrap.appendChild(table);
    return wrap;
  }
  function render(record, root) {
    root.textContent = '';
    for (const section of buildSections(record)) {
      const node = element('section');
      node.appendChild(element('h2', section.title));
      for (const block of section.blocks) {
        if (block.p) node.appendChild(element('p', block.p));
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
    const root = document.getElementById('revisionReport');
    if (!root) return;
    const button = document.getElementById('downloadWord'), status = document.getElementById('reportStatus'), state = document.getElementById('curriculumState');
    const report = (text, kind) => { status.textContent = text; status.className = `report-generator-status ${kind}`; };
    document.getElementById('printReport').addEventListener('click', () => window.print());
    let record;
    try {
      record = await load(root.dataset.record, 'The revision record');
      render(record, root);
      document.getElementById('statusLabel').textContent = record.status.approved ? 'Approved.' : 'Proposed \u2014 not approved.';
      document.getElementById('statusText').textContent = record.status.note;
      button.disabled = false;
    } catch (error) {
      report(error.message || 'The report could not be shown.', 'error');
      return;
    }
    button.addEventListener('click', async () => {
      button.disabled = true;
      report('Generating Word report...', 'muted');
      try {
        const template = await load(root.dataset.template, 'The Word template', 'arrayBuffer');
        const result = await generateDocx(record, template, global.JSZip);
        const url = URL.createObjectURL(result.file), link = element('a');
        link.href = url; link.download = result.filename; link.hidden = true;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        report('Downloaded successfully.', 'success');
      } catch (error) {
        report(error.message || 'Could not generate the Word report.', 'error');
      } finally { button.disabled = false; }
    });
    try { state.textContent = curriculumState(record, await load(root.dataset.curriculum, 'The active curriculum')); }
    catch (error) { state.textContent = error.message; }
  }

  const api = { ValidationError, buildSections, curriculumState, buildDocumentXml, filename, generateDocx };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.topicRevisionReport = api;
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', initializePage);
}(typeof window !== 'undefined' ? window : globalThis));
