/* Consolidated Word (.docx) exporter for a Prepare Assessment package snapshot (browser and Node; no DOM, no network).
 *
 * Builds a clean, editable WordprocessingML package with JSZip. The document is organised around the student
 * assessment tasks; QAC rubric alignment is kept in a short appendix. It uses the snapshot's instructor-edited
 * wording, never the original suggestions, and marks unresolved instructor placeholders in draft previews.
 */
(function (root) {
  'use strict';

  const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PH_RE = /\[\[([A-Z0-9_]+):\s*(.*?)\]\]/gs;
  const TEXT_WIDTH = 9638;
  const STATUS_TEXT = { carried: 'Carried by the questions listed', edited_check: 'Carried by edited question(s); instructor to re-check', incomplete: 'Question still contains unfilled placeholders',
    instructor_confirmed: 'Instructor-confirmed (not independently verified)', missing: 'Not covered by any question', not_included_optional: 'Optional guidance not included' };

  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const uniq = arr => Array.from(new Set(arr));

  // ---------------------------------------------------------------- run / paragraph builders
  function run(text, o) {
    o = o || {};
    const pr = (o.bold ? '<w:b/>' : '') + (o.italic ? '<w:i/>' : '') + (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + (o.size ? '<w:sz w:val="' + o.size + '"/><w:szCs w:val="' + o.size + '"/>' : '') + (o.highlight ? '<w:highlight w:val="' + o.highlight + '"/>' : '');
    const parts = String(text).split('\n');
    return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + parts.map((p, i) => (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + esc(p) + '</w:t>').join('') + '</w:r>';
  }
  /** Text with unresolved [[PLACEHOLDER: ...]] highlighted (drafts) */
  function runs(text, o) {
    o = o || {};
    const out = [];
    let last = 0;
    String(text).replace(PH_RE, (m, id, desc, idx) => {
      if (idx > last) out.push(run(String(text).slice(last, idx), o));
      out.push(run('[' + id + ': ' + desc + ' – to be completed by the instructor]', Object.assign({}, o, { bold: true, highlight: 'yellow' })));
      last = idx + m.length;
      return m;
    });
    if (last < String(text).length || !out.length) out.push(run(String(text).slice(last), o));
    return out.join('');
  }
  function para(content, o) {
    o = o || {};
    const ppr = (o.style ? '<w:pStyle w:val="' + o.style + '"/>' : '') + (o.keepNext ? '<w:keepNext/>' : '') + (o.noBreak ? '<w:pageBreakBefore w:val="0"/>' : '') + (o.num ? '<w:numPr><w:ilvl w:val="' + (o.level || 0) + '"/><w:numId w:val="' + o.num + '"/></w:numPr>' : '') +
      (o.spacing ? '<w:spacing w:before="' + (o.spacing[0]) + '" w:after="' + o.spacing[1] + '"/>' : '') + (o.indent ? '<w:ind w:left="' + o.indent[0] + '" w:hanging="' + (o.indent[1] || 0) + '"/>' : '') + (o.align ? '<w:jc w:val="' + o.align + '"/>' : '');
    return '<w:p>' + (ppr ? '<w:pPr>' + ppr + '</w:pPr>' : '') + (typeof content === 'string' && content.indexOf('<w:r') === 0 ? content : runs(content, o.run)) + '</w:p>';
  }
  const h1 = t => para(t, { style: 'Heading1' }), h2 = t => para(t, { style: 'Heading2' }), h3 = t => para(t, { style: 'Heading3' });
  const body = (t, o) => para(t, o);
  const note = t => para(t, { style: 'Note' });
  const bullet = (t, level) => para(t, { style: 'ListBullet', num: 1, level: level || 0 });
  const labelled = (label, text) => para(run(label + ' ', { bold: true }) + runs(text));

  function cell(content, width, o) {
    o = o || {};
    const paras = (Array.isArray(content) ? content : [content]).map(c => (typeof c === 'string' && c.indexOf('<w:p>') === 0) ? c : para(c, { style: 'TableText', run: { bold: o.bold } })).join('');
    return '<w:tc><w:tcPr><w:tcW w:w="' + width + '" w:type="dxa"/>' + (o.shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>' : '') + '</w:tcPr>' + paras + '</w:tc>';
  }
  function table(header, rows, widths) {
    const scale = TEXT_WIDTH / widths.reduce((a, b) => a + b, 0);
    const w = widths.map(x => Math.round(x * scale));
    const grid = '<w:tblGrid>' + w.map(x => '<w:gridCol w:w="' + x + '"/>').join('') + '</w:tblGrid>';
    const hr = header ? '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + header.map((h, i) => cell(h, w[i], { bold: true, shade: 'D9E2F3' })).join('') + '</w:tr>' : '';
    const rs = rows.map(r => '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + r.map((c, i) => cell(c, w[i], i === 0 && !header ? { bold: true, shade: 'F2F2F2' } : {})).join('') + '</w:tr>').join('');
    return '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="' + TEXT_WIDTH + '" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr>' + grid + hr + rs + '</w:tbl>' + para('', { spacing: [0, 80] });
  }
  const kv = rows => table(null, rows, [2400, 7238]);
  const list = items => items.length ? items : ['–'];

  // ---------------------------------------------------------------- document body
  function overview(snap) {
    return table(['#', 'Assessment', 'Method', 'Participation', 'CLOs', 'SOs', 'PIs'], snap.assessments.filter(a => a.content).map(a => {
      const c = a.content;
      return [a.ref, c.title, c.method, c.classification, c.clos.map(x => x.clo_number).join(', '), c.sos.map(s => s.id).join(', '), c.pis.map(p => p.id).join(', ')];
    }), [550, 2500, 1900, 1400, 850, 800, 1500]);
  }
  function tasksSection(c) {
    const out = [h2('Assessment tasks')];
    c.parts.forEach(p => {
      if (c.parts.length > 1 || p.title) out.push(h3('Part ' + p.part_id + ' – ' + p.title));
      out.push(body(p.scenario));
      p.tasks.forEach(t => {
        if (!t.questions.length) return;
        out.push(para(run(t.task_id + '  ', { bold: true }) + runs(t.title, { bold: true }), { keepNext: true, spacing: [120, 40] }));
        t.questions.forEach(q => out.push(para(run(q.q_id + '  ', { bold: true, color: '1F3864' }) + runs(q.text), { indent: [720, 720], spacing: [20, 40] })));
      });
      const extra = c.added.filter(q => q.part_id === p.part_id);
      if (extra.length) {
        out.push(para(run('Additional questions (added by the instructor)', { bold: true }), { keepNext: true, spacing: [120, 40] }));
        extra.forEach(q => out.push(para(run(q.q_id + '  ', { bold: true, color: '1F3864' }) + runs(q.text), { indent: [720, 720], spacing: [20, 40] })));
      }
    });
    if (c.retained.length) {
      out.push(h3('Edited questions kept from an earlier version of this assessment'));
      out.push(note('These questions are no longer produced by the current selections. They were kept at the instructor’s request and are not part of the task list above.'));
      c.retained.forEach(r => out.push(bullet(r.text)));
    }
    return out;
  }
  function deliverablesSection(c) {
    const per = { team: 'one per team', student: 'one per student' };
    const out = [h2('Expected deliverables')];
    c.deliverables.forEach(d => {
      out.push(bullet(d.title + (per[d.per] ? ' (' + per[d.per] + ')' : '')));
      d.contents.filter(x => !/^I\d+$/.test(x)).forEach(x => out.push(bullet(x, 1)));
    });
    return out;
  }
  function individualSection(c) {
    if (!c.individual_evidence) return [];
    const ie = c.individual_evidence;
    const out = [h2('Group assessment: individual evidence')];
    if (c.shared_mark_warning) out.push(body(c.shared_mark_warning));
    out.push(labelled('Arrangement chosen by the instructor:', ie.mechanism.title + (ie.mechanism.description ? ' – ' + ie.mechanism.description : '') + (ie.mechanism.confirmed_by_instructor ? ' (confirmed by the instructor)' : ' (not yet confirmed)')));
    if (ie.activities.length) {
      out.push(para(run('Individual activities (each student answers in their own words)', { bold: true }), { keepNext: true, spacing: [80, 40] }));
      ie.activities.forEach(a => out.push(para(run(a.activity_id + '  ' + a.title + ': ', { bold: true }) + runs(a.prompt), { indent: [720, 720], spacing: [20, 40] })));
    }
    return out;
  }
  function specSection(c) {
    if (!c.placeholders.length) return [];
    return [h2('Instructor specifications and details'), table(['Item', 'What was asked for', 'Instructor’s specification'], c.placeholders.map(p => [p.id, p.description, p.value || '[not yet provided]']), [1800, 3600, 4238])];
  }
  function resourcesSection(c) {
    if (!c.resources.length) return [];
    return [h2('Standards, codes, design contexts and stakeholders'), note('Selected by the instructor as relevant to this assessment; none is a requirement of a CLO or performance indicator.'),
      table(['Type', 'Item', 'Relevance', 'Instructor note'], c.resources.map(r => [r.kind, r.label, r.detail || '–', r.note || '–']), [1700, 2600, 3600, 1700])];
  }
  function traceSection(c, snap) {
    const so = {};
    c.pis.forEach(p => { so[p.id] = p.so; });
    const rows = [];
    c.parts.forEach(p => p.tasks.forEach(t => t.questions.forEach(q => rows.push([q.q_id, q.clos.join(', ') || '–', uniq(q.pis.map(x => so[x] || '')).filter(Boolean).join(', ') || '–', q.pis.join(', ') || '–']))));
    c.added.forEach(q => rows.push([q.q_id + ' (instructor-added; links chosen by the instructor)', q.clos.join(', ') || '–', uniq(q.pis.map(x => so[x] || '')).filter(Boolean).join(', ') || '–', q.pis.join(', ') || '–']));
    return [h2('Traceability: question → CLO → SO → PI'), table(['Question', 'CLO', 'SO', 'PI'], rows, [4300, 1500, 1500, 2300])];
  }
  function assessmentSection(a, snap) {
    const c = a.content;
    const out = [h1('Assessment ' + a.number + ': ' + c.title)];
    out.push(kv([
      ['Method', [c.method]], ['Participation', [c.classification]],
      ['Course Learning Outcomes', c.clos.map(x => 'CLO ' + x.clo_number + ': ' + x.text)],
      ['Student Outcomes', c.sos.map(s => s.id + ': ' + s.statement)],
      ['Performance Indicators', c.pis.map(p => p.id + ': ' + p.statement)]
    ].map(r => [r[0], r[1]])));
    out.push(h2('Objective'), body(c.objective));
    if (c.description) out.push(h2('Description'), body(c.description));
    if (c.context) out.push(h2('Context'), body(c.context));
    if (c.justification) out.push(h2('Instructor justification of the assessment selection'), body(c.justification));
    out.push(...tasksSection(c), ...deliverablesSection(c));
    out.push(h2('Instructions'));
    c.instructions.forEach(t => out.push(bullet(t)));
    out.push(...individualSection(c), ...specSection(c), ...resourcesSection(c), ...traceSection(c, snap));
    return out;
  }
  function appendix(snap) {
    const out = [h1('Appendix A: QAC rubric alignment (summary)')];
    out.push(note('A structural summary. The official rubric descriptors and checklists are in the QAC workbooks and are not repeated here. The statuses show which questions carry each criterion; they are not a QAC or academic approval.'));
    snap.assessments.filter(a => a.content).forEach(a => {
      const c = a.content;
      out.push(h2('Assessment ' + a.number + ': ' + c.title));
      if (c.rubric_versions.length) out.push(note('Rubric version(s): ' + c.rubric_versions.map(r => r.workbook_version_label + ' (' + r.template_id + ')').join('; ')));
      const byCrit = new Map();
      c.evidence.forEach(e => { if (!byCrit.has(e.criterion_id)) byCrit.set(e.criterion_id, []); byCrit.get(e.criterion_id).push(e); });
      const rows = [];
      byCrit.forEach((items, id) => {
        const statuses = uniq(items.map(i => i.status));
        const required = items.some(i => i.requirement_status === 'required');
        rows.push([items[0].criterion_label, required ? 'Required' : 'Optional guidance', uniq([].concat(...items.map(i => i.carried_by))).join(', ') || '–', statuses.map(s => STATUS_TEXT[s] || s).join('; ')]);
      });
      out.push(table(['Criterion', 'Basis', 'Questions', 'Status'], rows, [3200, 1300, 1800, 3338]));
    });
    const open = new Map();
    snap.assessments.filter(a => a.content).forEach(a => a.content.open_qac_questions.forEach(q => open.set(q.id, q.text)));
    if (open.size) {
      out.push(h2('Open QAC interpretation questions'));
      open.forEach((text, id) => out.push(bullet(id + (text ? ': ' + text : ''))));
    }
    return out;
  }
  function documentXml(snap, opts) {
    const draft = !!opts.draft;
    const b = [];
    b.push(para('Assessment Descriptions', { style: 'Title' }));
    b.push(para(snap.course.code + ' ' + snap.course.title + ' – ' + snap.term, { style: 'Subtitle' }));
    if (draft) {
      b.push(para(run('DRAFT PREVIEW – not final.', { bold: true, color: 'C00000' }) + run(' Items highlighted in yellow still need the instructor’s input.', { bold: false }), { spacing: [0, 120] }));
      const need = uniq([].concat(...snap.assessments.filter(a => a.content).map(a => a.content.placeholders.filter(p => !p.value).map(p => a.ref + ' ' + p.id))));
      if (need.length) b.push(labelled('Unresolved instructor placeholders:', need.join(', ')));
      snap.gate.reasons.slice(0, 20).forEach(r => b.push(bullet(r)));
    }
    b.push(kv([['Course', [snap.course.code + ' ' + snap.course.title]], ['Instructor', [snap.instructor]], ['Term', [snap.term]], ['Assessments', [String(snap.assessments.length)]],
      ['Status', [snap.gate.label + (draft ? ' (draft preview)' : '')]], ['Package reference', [snap.id + ' (the QAC workbooks of this package were prepared from the same session)']]]));
    b.push(note(snap.gate.note));
    b.push(para('Assessments in this document', { style: 'Heading1', noBreak: true }), overview(snap));
    snap.assessments.filter(a => a.content).forEach(a => b.push(...assessmentSection(a, snap)));
    b.push(...appendix(snap));
    const sect = '<w:sectPr><w:headerReference w:type="default" r:id="rIdHdr"/><w:footerReference w:type="default" r:id="rIdFtr"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="' + W_NS + '" xmlns:r="' + R_NS + '"><w:body>' + b.join('') + sect + '</w:body></w:document>';
  }

  // ---------------------------------------------------------------- package parts
  const styleXml = (id, name, based, ppr, rpr, extra) => '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + name + '"/>' + (based ? '<w:basedOn w:val="' + based + '"/>' : '') + (extra || '') + '<w:qFormat/>' + (ppr ? '<w:pPr>' + ppr + '</w:pPr>' : '') + (rpr ? '<w:rPr>' + rpr + '</w:rPr>' : '') + '</w:style>';
  function stylesXml() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="' + W_NS + '"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      styleXml('Title', 'Title', 'Normal', '<w:spacing w:before="0" w:after="60"/>', '<w:b/><w:color w:val="1F3864"/><w:sz w:val="48"/><w:szCs w:val="48"/>') +
      styleXml('Subtitle', 'Subtitle', 'Normal', '<w:spacing w:after="200"/>', '<w:color w:val="595959"/><w:sz w:val="28"/><w:szCs w:val="28"/>') +
      styleXml('Heading1', 'heading 1', 'Normal', '<w:keepNext/><w:pageBreakBefore/><w:spacing w:before="0" w:after="160"/><w:outlineLvl w:val="0"/>', '<w:b/><w:color w:val="1F3864"/><w:sz w:val="34"/><w:szCs w:val="34"/>') +
      styleXml('Heading2', 'heading 2', 'Normal', '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/>', '<w:b/><w:color w:val="2F5496"/><w:sz w:val="26"/><w:szCs w:val="26"/>') +
      styleXml('Heading3', 'heading 3', 'Normal', '<w:keepNext/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="2"/>', '<w:b/><w:color w:val="404040"/><w:sz w:val="23"/><w:szCs w:val="23"/>') +
      styleXml('Note', 'Note', 'Normal', '<w:spacing w:before="40" w:after="100"/>', '<w:i/><w:color w:val="595959"/><w:sz w:val="20"/><w:szCs w:val="20"/>') +
      styleXml('ListBullet', 'List Bullet', 'Normal', '<w:spacing w:after="40"/>', '') +
      styleXml('TableText', 'Table Text', 'Normal', '<w:spacing w:before="20" w:after="20" w:line="240" w:lineRule="auto"/>', '<w:sz w:val="20"/><w:szCs w:val="20"/>') +
      '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>' +
      '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:left w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:right w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/></w:tblBorders><w:tblCellMar><w:top w:w="30" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="30" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>';
  }
  const numberingXml = () => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="' + W_NS + '"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>' +
    [0, 1].map(l => '<w:lvl w:ilvl="' + l + '"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="' + (l ? '–' : '•') + '"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="' + (360 + l * 360) + '" w:hanging="260"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr></w:lvl>').join('') +
    '</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
  const headerXml = (snap, draft) => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="' + W_NS + '" xmlns:r="' + R_NS + '">' + para(run(snap.course.code + ' · ' + snap.term + ' · Assessment descriptions' + (draft ? '  –  DRAFT PREVIEW' : ''), { size: 18, color: draft ? 'C00000' : '595959' }), { align: 'right' }) + '</w:hdr>';
  const footerXml = () => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="' + W_NS + '" xmlns:r="' + R_NS + '"><w:p><w:pPr><w:jc w:val="center"/></w:pPr>' + run('Page ', { size: 18, color: '595959' }) +
    '<w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>' +
    run('  ·  Structural readiness only; not academic review or QAC approval', { size: 18, color: '595959' }) + '</w:p></w:ftr>';

  /** snap: package snapshot. opts: { draft: bool, now: ISO string } -> Promise<Uint8Array> */
  async function build(JSZip, snap, opts) {
    opts = opts || {};
    const draft = !!opts.draft;
    const FIXED = new Date(Date.UTC(2000, 0, 1));
    const zip = new JSZip();
    const put = zip.file.bind(zip);
    zip.file = (name, content) => put(name, content, { date: FIXED, createFolders: false });
    zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>');
    zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>');
    zip.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdSt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rIdNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
    zip.file('word/document.xml', documentXml(snap, { draft }));
    zip.file('word/styles.xml', stylesXml());
    zip.file('word/numbering.xml', numberingXml());
    zip.file('word/header1.xml', headerXml(snap, draft));
    zip.file('word/footer1.xml', footerXml());
    zip.file('docProps/core.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' +
      esc('Assessment descriptions ' + snap.course.code + ' ' + snap.term + (draft ? ' (draft preview)' : '')) + '</dc:title><dc:creator>CIP Assessment Preparation Tool</dc:creator><dc:description>' + esc('Package reference ' + snap.id) + '</dc:description>' + (opts.now ? '<dcterms:created xsi:type="dcterms:W3CDTF">' + esc(opts.now) + '</dcterms:created>' : '') + '</cp:coreProperties>');
    zip.file('docProps/app.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>CIP Assessment Preparation Tool</Application></Properties>');
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: DOCX_MIME });
  }

  const api = { DOCX_MIME, build, documentXml, runs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AssessmentDocxExporter = api;
})(typeof window !== 'undefined' ? window : globalThis);
