'use strict';
// Node tests for the Phase 5 assessment-package export (snapshot, gate, QAC workbook exporter, Word exporter).
// Run: node scripts/test-assessment-export.js
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const JSZip = require('../assets/vendor/jszip.min.js');
const F = require('./export_test_fixture.js');
const EM = require('../assets/assessment-export-model.js');
const XW = require('../assets/qac-workbook-exporter.js');
const DX = require('../assets/assessment-docx-exporter.js');
const { M } = F;

const data = F.loadData();
const engine = F.Engine.create(data);
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const uniqSorted = arr => Array.from(new Set(arr)).sort();
const sha = bytes => crypto.createHash('sha256').update(Buffer.from(bytes)).digest('hex');
const loadTemplate = async e => F.templateBytes(e);
const tplOf = so => F.manifest.templates.find(t => t.so === so);
const mapOf = so => F.mapping.templates.find(t => t.so === so);

async function packageOf(keys, opts, settingsExtra) {
  const state = F.session(data, engine, keys, opts);
  const ctx = { data, state, settings: F.settings(settingsExtra), manifest: F.manifest, mapping: F.mapping };
  const snap = EM.buildWithDefaults(ctx);
  const plan = await EM.planWorkbooks(ctx, snap, JSZip, loadTemplate);
  return { state, ctx, snap, plan };
}
async function files(pkg) {
  const out = {};
  for (const p of pkg.plan) {
    if (!p.ok) continue;
    const r = await XW.populate(JSZip, p.bytes, p.entry, mapOf(p.so), p.texts);
    assert.ok(r.ok, JSON.stringify(r.issues));
    out[p.so] = { bytes: r.bytes, name: p.file_name, report: r.report, texts: p.texts };
  }
  return out;
}
const cellsOf = xml => {
  const cells = {};
  (xml.match(/<c r="[A-Z]+\d+"[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) || []).forEach(c => { cells[c.match(/r="([A-Z]+\d+)"/)[1]] = c; });
  return cells;
};
const docText = xml => xml.replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const CHANGED_MAIN = ['C1', 'C2', 'H1', 'H2', 'F5', 'J5', 'A10', 'C10', 'F10'];
const ROW6 = ['A6', 'B6', 'C6', 'D6', 'E6', 'F6', 'G6', 'H6', 'I6', 'J6'];

test('original QAC templates are byte-identical to the recorded manifest and are never rewritten', () => {
  F.manifest.templates.forEach(t => {
    const bytes = fs.readFileSync(path.join(F.root, t.asset_path));
    assert.strictEqual(bytes.length, t.size_bytes, t.template_id);
    assert.strictEqual(sha(bytes), t.sha256, t.template_id);
    assert.strictEqual(XW.sha256Bytes(new Uint8Array(bytes)), t.sha256, 'in-browser SHA-256 agrees');
  });
});

test('every template: only the intended Main cells and row 6 change; the rest of the package is untouched', async () => {
  for (const entry of F.manifest.templates) {
    const map = mapOf(entry.so);
    const original = F.templateBytes(entry);
    const texts = { course_name: 'Microprocessors Design', course_code: 'EE 322', semester: 'T261', instructor: 'Dr. Test', mapped_pis_row5: entry.so === 'SO1' ? 'PI11 – Identify' : 'PI' + entry.so.slice(2) + '1 – Test PI',
      mapped_clos_row5: 'CLO 1.1', assessment_instruments: 'A1 - Test (Design Project Assignment; Group)\nTeam-based: report', third_field: 'Entry', pi_assessment_justification: 'Because <b> & "quotes" matter.' };
    const r = await XW.populate(JSZip, original, entry, map, texts);
    assert.ok(r.ok, entry.so + JSON.stringify(r.issues));
    const a = await JSZip.loadAsync(original), b = await JSZip.loadAsync(r.bytes);
    assert.deepStrictEqual(Object.keys(b.files), Object.keys(a.files), 'same parts in the same order: ' + entry.so);
    const mainPath = r.report.main_part;
    for (const name of Object.keys(a.files)) {
      if (a.files[name].dir) continue;
      const x = await a.file(name).async('uint8array'), y = await b.file(name).async('uint8array');
      const same = Buffer.compare(Buffer.from(x), Buffer.from(y)) === 0;
      if (name === mainPath || name === 'xl/calcChain.xml') continue;
      assert.ok(same, entry.so + ': part changed ' + name);
    }
    // Main sheet: identical outside the touched cells and outside sheetData
    const ax = await a.file(mainPath).async('string'), bx = await b.file(mainPath).async('string');
    assert.strictEqual(ax.replace(/<sheetData>[\s\S]*<\/sheetData>/, ''), bx.replace(/<sheetData>[\s\S]*<\/sheetData>/, ''), 'merges, validations, extensions, columns unchanged');
    const rowTags = x => (x.match(/<row [^>]*>/g) || []);
    assert.deepStrictEqual(rowTags(bx), rowTags(ax), 'row attributes (including the hidden row 6) unchanged');
    const ac = cellsOf(ax), bc = cellsOf(bx);
    assert.deepStrictEqual(Object.keys(bc), Object.keys(ac));
    const touched = new Set(CHANGED_MAIN.concat(ROW6));
    Object.keys(ac).forEach(ref => { if (!touched.has(ref)) assert.strictEqual(bc[ref], ac[ref], entry.so + ' unexpected change in ' + ref); });
    CHANGED_MAIN.forEach(ref => assert.notStrictEqual(bc[ref], ac[ref], ref + ' should be filled'));
    ROW6.forEach(ref => { assert.ok(/^<c r="[A-Z]+6"( s="\d+")?\/>$/.test(bc[ref]), entry.so + ' ' + ref + ' not cleared: ' + bc[ref]); });
    // A5 (the workbook SO) and B5 (lookup formula) are untouched
    assert.strictEqual(bc.A5, ac.A5);
    assert.strictEqual(bc.B5, ac.B5);
    assert.ok(/<f>VLOOKUP\(A5/.test(bc.B5));
    // calcChain: only the cleared B6 entry of the Main sheet disappears
    if (a.file('xl/calcChain.xml')) {
      const cc0 = await a.file('xl/calcChain.xml').async('string'), cc1 = await b.file('xl/calcChain.xml').async('string');
      const sheetId = (await a.file('xl/workbook.xml').async('string')).match(/<sheet [^>]*name="Main"[^>]*sheetId="(\d+)"|<sheet [^>]*sheetId="(\d+)"[^>]*name="Main"/);
      const entries0 = cc0.match(/<c [^>]*\/>/g), entries1 = cc1.match(/<c [^>]*\/>/g);
      assert.strictEqual(entries0.length - entries1.length, 1);
      assert.ok(sheetId, 'Main sheet id found');
      assert.strictEqual(entries0.filter(e => !entries1.includes(e)).length, 1);
      assert.ok(/r="B6"/.test(entries0.find(e => !entries1.includes(e))));
    }
    // special characters survive and nothing from the old row 6 remains on the Main sheet
    assert.ok(bc.F10.includes('&lt;b&gt; &amp; &quot;quotes&quot;'));
    assert.ok(!/PI4[12]|ethical and professional responsibilities/.test(Object.keys(bc).filter(k => !k.endsWith('5') || true).map(k => bc[k]).join('') .replace(/<c r="A5"[^]*?<\/c>/, '')) || entry.so === 'SO4');
  }
});

test('workbook texts follow the decisions: selected, validly mapped PIs only; one SO per workbook; no SO4 row-6 content', async () => {
  const pkg = await packageOf(['E', 'C', 'A']);
  assert.deepStrictEqual(pkg.snap.sos, ['SO1', 'SO2', 'SO3']);
  const out = await files(pkg);
  assert.deepStrictEqual(Object.keys(out).sort(), ['SO1', 'SO2', 'SO3']);
  const w = so => pkg.snap.workbooks.find(x => x.so === so);
  assert.deepStrictEqual(w('SO1').pis, ['PI11', 'PI12', 'PI13']);
  assert.deepStrictEqual(w('SO3').pis, ['PI31', 'PI32', 'PI33']);
  assert.deepStrictEqual(w('SO2').pis, ['PI21']);
  assert.deepStrictEqual(w('SO1').assessments, ['A1', 'A3']);
  assert.ok(!/PI3\d/.test(out.SO1.texts.mapped_pis_row5 + out.SO1.texts.pi_assessment_justification), 'an SO3 PI never appears in the SO1 workbook');
  assert.ok(!/PI1\d/.test(out.SO3.texts.mapped_pis_row5 + out.SO3.texts.pi_assessment_justification));
  for (const so of Object.keys(out)) {
    const z = await JSZip.loadAsync(out[so].bytes);
    const main = await z.file(out[so].report.main_part).async('string');
    const cells = cellsOf(main);
    assert.ok(!/PI4[12]|SO4/.test(['A5', 'F5', 'J5', 'A10', 'C10', 'F10'].map(r => cells[r]).join('')), so + ' must not inherit SO4 content');
    ROW6.forEach(r => assert.ok(!/<v>|<is>|<f>/.test(cells[r]), so + ' ' + r));
  }
});

test('multiple assessments for one SO are consolidated with method and Individual/Group, justification and PI trace', async () => {
  const pkg = await packageOf(['A', 'B'], { A: { justification: 'Justification for the simulation task.' }, B: { justification: 'Justification for the design project.' } });
  const t = pkg.plan[0].texts;
  assert.ok(/A1 - .*\(Simulation\/Computational Assignments; Individual\)/.test(t.assessment_instruments));
  assert.ok(/A2 - .*\(Design Project Assignment; Group\)/.test(t.assessment_instruments));
  const compact = pkg.plan[0].notices.some(n => /Deliverable titles do not fit/.test(n));
  assert.ok(compact || (/Team-based: /.test(t.assessment_instruments) && /Individual: /.test(t.assessment_instruments)), 'deliverables are listed unless the narrow cell cannot hold them (then a notice says so)');
  assert.ok(t.pi_assessment_justification.includes('Justification for the simulation task.') && t.pi_assessment_justification.includes('Justification for the design project.'));
  assert.ok(/CLO 1\.1/.test(t.mapped_clos_row5) && /CLO 1\.3/.test(t.mapped_clos_row5));
  assert.ok(/Part B/.test(t.pi_assessment_justification), 'repeated task titles are told apart by part');
});

test('five assessments: all included in Word; each workbook is generated or blocked with an explanation, never truncated', async () => {
  const pkg = await packageOf(['A', 'B', 'C', 'D', 'E']);
  assert.strictEqual(pkg.snap.assessments.length, 5);
  const word = await DX.build(JSZip, pkg.snap, { draft: false });
  const text = docText(await (await JSZip.loadAsync(word)).file('word/document.xml').async('string'));
  pkg.snap.assessments.forEach(a => assert.ok(text.includes('Assessment ' + a.number + ': ' + a.content.title)));
  pkg.plan.forEach(p => {
    if (p.ok) {
      // whatever was written is complete: every assessment is named with its classification
      pkg.snap.workbooks.find(w => w.so === p.so).assessments.forEach(ref => assert.ok(p.texts.assessment_instruments.includes(ref + ' - ')));
    } else assert.ok(p.issues.every(i => i.message.length > 40), 'explained: ' + JSON.stringify(p.issues));
  });
});

test('fit limitation is reported explicitly instead of truncating', async () => {
  const long = 'Very long justification. '.repeat(300);
  const pkg = await packageOf(['A'], { A: { justification: long } });
  const p = pkg.plan[0];
  assert.strictEqual(p.ok, false);
  assert.ok(/needs about \d+ lines but cell F10:J10 holds about \d+/.test(p.issues[0].message), p.issues[0].message);
  assert.strictEqual(pkg.snap.gate.can_final, false);
  assert.ok(pkg.snap.gate.blocking_issues.some(m => /Nothing was truncated/.test(m)));
});

test('gate: Not Ready, Needs Instructor Information, Revalidation Needed and Structurally Ready', async () => {
  // nothing prepared
  let state = M.createWorkspace('EE 322');
  M.addAssessment(state);
  let snap = EM.buildWithDefaults({ data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping });
  assert.strictEqual(snap.gate.level, 'not_ready');
  assert.ok(!snap.gate.can_final && !snap.gate.can_preview && !snap.gate.can_draft);
  // selections made but nothing generated
  const a0 = M.addAssessment(state).assessment;
  a0.selection = Object.assign(M.emptySelection(), JSON.parse(JSON.stringify(F.SELECTIONS.A)));
  snap = EM.buildWithDefaults({ data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping });
  assert.strictEqual(snap.gate.level, 'not_ready');
  assert.ok(!snap.gate.can_final);
  // missing placeholders -> needs information: preview and draft yes, final no
  let pkg = await packageOf(['C'], { C: { leavePlaceholders: true } });
  assert.strictEqual(pkg.snap.gate.level, 'needs_information');
  assert.ok(pkg.snap.gate.can_preview && pkg.snap.gate.can_draft && !pkg.snap.gate.can_final);
  // a not-ready assessment (group mechanism unconfirmed) blocks everything
  state = F.session(data, engine, ['C']);
  state.assessments[0].individual.confirmed = false;
  snap = EM.buildWithDefaults({ data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping });
  assert.strictEqual(snap.gate.level, 'not_ready');
  assert.ok(!snap.gate.can_final && !snap.gate.can_draft);
  // revalidation needed after importing an outdated draft
  state = F.session(data, engine, ['C']);
  state.assessments[0].revalidation = { required: true, reasons: ['The wording of CLO 2.1 has changed.'], confirmed: false };
  snap = EM.buildWithDefaults({ data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping });
  assert.strictEqual(snap.gate.level, 'revalidation');
  assert.strictEqual(snap.gate.label, 'Revalidation Needed');
  assert.ok(!snap.gate.can_final);
  state.assessments[0].revalidation.confirmed = true;
  snap = EM.buildWithDefaults({ data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping });
  assert.strictEqual(snap.gate.level, 'ready');
  // structurally ready
  pkg = await packageOf(['C', 'A']);
  assert.strictEqual(pkg.snap.gate.level, 'ready');
  assert.ok(pkg.snap.gate.can_final);
  assert.ok(/not academic review or QAC approval/.test(pkg.snap.gate.note));
});

test('export details are validated: term, instructor and the workbook entries the portal cannot derive', async () => {
  let pkg = await packageOf(['A'], null, { term: '' });
  assert.ok(!pkg.snap.gate.can_final && pkg.snap.issues.some(i => i.code === 'term_missing'));
  pkg = await packageOf(['A'], null, { term: 'Fall 2026' });
  assert.ok(pkg.snap.issues.some(i => i.code === 'term_missing'), 'a term must look like T261');
  pkg = await packageOf(['A'], null, { instructor: '  ' });
  assert.ok(pkg.snap.issues.some(i => i.code === 'instructor_missing'));
  pkg = await packageOf(['A'], null, { so_inputs: {} });
  assert.ok(pkg.snap.issues.some(i => i.code === 'workbook_input_missing' && /complex engineering problem/i.test(i.message)), 'SO1 asks for complex-problem characteristics');
  // SO2 design factors are suggested only from the design contexts the instructor included
  pkg = await packageOf(['C'], null, { so_inputs: {} });
  const sug = pkg.snap.so_inputs.SO2;
  assert.ok(!sug || /^A1: /.test(sug.third_field) || pkg.snap.issues.some(i => i.code === 'workbook_input_missing'));
});

test('file names follow the QAC convention with validated course and term; no invented identifiers', () => {
  assert.strictEqual(EM.workbookFileName(tplOf('SO1'), 'EE 322', 'T261'), 'PI-SO1 Assessment-EE322-T261 ver01.xlsx');
  assert.strictEqual(EM.workbookFileName(tplOf('SO2'), 'EE 322', 'T261'), 'PI-SO2 Assessment-EE322-T261 ver02 - Group.xlsx');
  assert.strictEqual(EM.workbookFileName(tplOf('SO3'), 'EE 322', 'T261'), 'PI-SO3 Assessment-EE322-T261 ver01.xlsx');
  assert.strictEqual(EM.workbookFileName(tplOf('SO4'), 'EE 322', 'T261'), 'PI-SO4 Assessment-EE322-T261 ver02.xlsx');
  assert.strictEqual(EM.wordFileName('EE 322', 'T261', false), 'Assessment Descriptions-EE322-T261.docx');
  assert.strictEqual(EM.wordFileName('EE 322', 'T261', true), 'Assessment Descriptions-EE322-T261 DRAFT preview.docx');
  assert.strictEqual(EM.sanitizeFileName('a/b\\c:d*e?f"g<h>i|j'), 'abcdefghij');
  assert.ok(!EM.TERM_RE.test('T2xx') && EM.TERM_RE.test('T261'));
});

test('tampered or unexpected template is refused with an explanation', async () => {
  const entry = tplOf('SO1');
  const bytes = F.templateBytes(entry).slice();
  bytes[bytes.length - 30] ^= 0xff;
  let info = await XW.inspect(JSZip, bytes, entry, mapOf('SO1'));
  assert.ok(!info.ok && info.issues.some(i => i.code === 'template_changed'));
  const r = await XW.populate(JSZip, bytes, entry, mapOf('SO1'), { course_name: 'x' });
  assert.ok(!r.ok);
  // a template whose row 6 is not as expected is refused (structure check before clearing)
  const z = await JSZip.loadAsync(F.templateBytes(entry));
  const main = (await z.file('xl/worksheets/sheet1.xml').async('string')).replace('<c r="A6" s="3" t="s"><v>5</v></c>', '<c r="A6" s="3"/>');
  z.file('xl/worksheets/sheet1.xml', main);
  const altered = await z.generateAsync({ type: 'uint8array' });
  const e2 = Object.assign({}, entry, { sha256: sha(altered) });
  info = await XW.inspect(JSZip, altered, e2, mapOf('SO1'));
  assert.ok(info.issues.some(i => i.code === 'row6_structure'));
});

test('an assessment whose PIs are not mapped to a selected SO cannot be exported to that SO’s workbook', async () => {
  const state = F.session(data, engine, ['A']);
  state.assessments[0].selection.sos = ['SO1', 'SO3'];
  const ctx = { data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping };
  const snap = EM.buildWithDefaults(ctx);
  assert.ok(snap.issues.some(i => i.code === 'no_valid_pi' && i.scope === 'SO3'));
  assert.ok(!snap.gate.can_final);
});

test('Word document: all instructor-edited content, exact CLO wording, traceability, deliverables, instructions, and evidence wording', async () => {
  const pkg = await packageOf(['C', 'A', 'E'], { C: { title: 'Edited design project title', values: { SPEC_1: 'an 8-bit ALU with a zero flag' } } });
  const state = pkg.state;
  const a = state.assessments[0];
  a.doc.parts[0].tasks[0].questions[0].text.value = 'EDITED: Define the need for the temperature controller and list its requirements.';
  a.doc.deliverables.find(d => d.id === 'D1').title.value = 'EDITED deliverable: the team design report';
  const q = M.addInstructorQuestion(a, a.doc.parts[0].part_id);
  q.text.value = 'ADDED: Explain how you verified the timing of your design.';
  q.clos = ['2.1'];
  q.pis = ['PI21'];
  const target = a.doc.parts[0].tasks[3].questions[0];
  const ev = M.evidenceStatus(a).find(e => e.carried_by.length === 1 && e.carried_by[0] === target.q_id);
  assert.ok(ev, 'a criterion carried only by the question that will be removed');
  target.removed = true;
  M.setEvidenceClaim(a, ev.evidence_key, q.key);
  assert.strictEqual(M.evidenceStatus(a).find(e => e.evidence_key === ev.evidence_key).status, 'instructor_confirmed');
  a.doc.resources.find(r => r.kind === 'Standard').note = 'RESOURCE NOTE from the instructor';
  a.doc.context.value = 'CONTEXT: delivered in week 12.';
  const snap = EM.buildWithDefaults({ data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping });
  const bytes = await DX.build(JSZip, snap, { draft: false, now: '2026-10-11T00:00:00Z' });
  const z = await JSZip.loadAsync(bytes);
  const text = docText(await z.file('word/document.xml').async('string'));
  ['Edited design project title', 'EDITED: Define the need', 'EDITED deliverable: the team design report', 'ADDED: Explain how you verified the timing', 'an 8-bit ALU with a zero flag', 'RESOURCE NOTE from the instructor', 'CONTEXT: delivered in week 12.',
    'Course', 'Instructor', 'Dr. Walid Dyab', 'T261', 'Traceability', 'Appendix A'].forEach(t => assert.ok(text.includes(t), 'missing in Word: ' + t));
  // exact approved CLO wording and PI/SO text
  const course = M.courseOf(data, 'EE 322');
  course.clos.filter(c => ['2.1', '2.2', '1.3', '1.1'].includes(String(c.clo_number))).forEach(c => assert.ok(text.includes('CLO ' + c.clo_number + ': ' + c.clo_text), 'CLO ' + c.clo_number));
  assert.ok(text.includes(data.curriculum.abet.performance_indicators.PI21.statement));
  // all deliverable titles and all (non-removed) questions of every assessment
  snap.assessments.forEach(x => {
    x.content.deliverables.forEach(d => assert.ok(text.includes(d.title)));
    x.content.parts.forEach(p => p.tasks.forEach(t => t.questions.forEach(qq => assert.ok(text.includes(qq.text.slice(0, 60)), qq.q_id))));
    x.content.added.forEach(qq => assert.ok(text.includes(qq.text)));
  });
  assert.ok(/Group assessment: individual evidence/.test(text) && /Individual explanation/.test(text));
  assert.ok(/Instructor-confirmed \(not independently verified\)/.test(text), 'instructor confirmations stay labelled');
  assert.ok(/instructor-added; links chosen by the instructor/.test(text));
  assert.ok(text.includes('Package reference ' + snap.id) || text.includes(snap.id));
  assert.ok(!/\[\[/.test(text), 'a final document has no unresolved placeholders');
  assert.ok(!/approved by QAC|QAC approved|academically approved/i.test(text));
  assert.ok(/not academic review or QAC approval/.test(text));
  // student-facing task text does not use accreditation vocabulary
  const tasksOnly = snap.assessments.map(x => x.content.parts.map(p => p.tasks.map(t => t.questions.map(qq => qq.text).join('\n')).join('\n')).join('\n')).join('\n');
  assert.ok(!/\bPI\d\d\b|rubric|QAC|criterion/i.test(tasksOnly));
});

test('draft preview marks unresolved placeholders and lists what is missing; final export refuses them', async () => {
  const pkg = await packageOf(['C'], { C: { leavePlaceholders: true } });
  assert.ok(pkg.snap.gate.can_draft && !pkg.snap.gate.can_final);
  const z = await JSZip.loadAsync(await DX.build(JSZip, pkg.snap, { draft: true }));
  const xml = await z.file('word/document.xml').async('string');
  assert.ok(/DRAFT PREVIEW/.test(xml) && /w:highlight w:val="yellow"/.test(xml));
  const text = docText(xml);
  assert.ok(/to be completed by the instructor/.test(text) && /Unresolved instructor placeholders/.test(text));
  assert.ok(/DRAFT PREVIEW/.test(await z.file('word/header1.xml').async('string')));
});

test('one snapshot feeds both outputs: Word and every workbook agree on assessments, SOs, PIs, CLOs and methods', async () => {
  const pkg = await packageOf(['E', 'C', 'A']);
  const out = await files(pkg);
  const z = await JSZip.loadAsync(await DX.build(JSZip, pkg.snap, { draft: false }));
  const text = docText(await z.file('word/document.xml').async('string'));
  assert.ok(text.includes(pkg.snap.id));
  for (const w of pkg.snap.workbooks) {
    const t = out[w.so].texts;
    w.assessments.forEach(ref => {
      const a = pkg.snap.assessments.find(x => x.ref === ref);
      assert.ok(t.assessment_instruments.includes(ref + ' - ' + a.content.title + ' (' + a.content.method + '; ' + a.content.classification + ')'), w.so + ' ' + ref);
      assert.ok(text.includes('Assessment ' + a.number + ': ' + a.content.title));
      assert.ok(a.content.sos.some(s => s.id === w.so));
    });
    w.pis.forEach(pi => { assert.ok(t.mapped_pis_row5.includes(pi + ' ')); assert.ok(text.includes(data.curriculum.abet.performance_indicators[pi].statement)); });
    w.clos.forEach(c => assert.ok(text.includes('CLO ' + c + ': ')));
    assert.strictEqual(t.semester, pkg.snap.term);
    assert.strictEqual(t.instructor, pkg.snap.instructor);
  }
});

test('the export never changes the workspace or the approved data', async () => {
  const state = F.session(data, engine, ['C', 'A']);
  const before = JSON.stringify(state), dataBefore = JSON.stringify(data);
  const ctx = { data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping };
  const snap = EM.buildWithDefaults(ctx);
  await EM.planWorkbooks(ctx, snap, JSZip, loadTemplate);
  await DX.build(JSZip, snap, { draft: false });
  assert.strictEqual(JSON.stringify(state), before);
  assert.strictEqual(JSON.stringify(data), dataBefore);
  F.manifest.templates.forEach(t => assert.strictEqual(sha(fs.readFileSync(path.join(F.root, t.asset_path))), t.sha256));
});

async function outputs(pkg, draft) {
  const out = {};
  for (const [so, f] of Object.entries(await files(pkg))) out[f.name] = sha(f.bytes);
  out['word'] = sha(await DX.build(JSZip, pkg.snap, { draft: !!draft }));
  return out;
}
const SESSIONS = {
  'one assessment (Group)': { keys: ['C'] },
  'one assessment (Individual)': { keys: ['A'] },
  'two assessments for one SO (Individual + Group)': { keys: ['A', 'B'] },
  'multiple SOs incl. one assessment covering two SOs': { keys: ['E', 'C', 'A'] },
  'five assessments': { keys: ['A', 'B', 'C', 'D', 'E'] }
};

test('draft save and reopen restores everything entered and regenerates byte-identical Excel and Word files', async () => {
  for (const [label, sc] of Object.entries(SESSIONS)) {
    const settings = F.settings({ term: 'T262', instructor: 'Dr. Round Trip', so_inputs: { SO1: { third_field: 'Wide-ranging technical issues.', touched: true }, SO2: { third_field: 'Safety; Economic.', touched: true }, SO3: { third_field: 'Peers', touched: true } } });
    const original = await packageOf(sc.keys, sc.opts, settings);
    assert.ok(original.snap.gate.can_final, label + ': ' + JSON.stringify(original.snap.gate.blocking_issues));
    const before = await outputs(original);
    const text = M.serialize(original.state, Object.assign({}, settings, { package_ref: original.snap.id }));
    const r = M.prepareImport(text, { data, engine });
    assert.strictEqual(r.status, 'compatible', label);
    assert.deepStrictEqual(r.export_settings.so_inputs.SO1, { third_field: 'Wide-ranging technical issues.', touched: true });
    assert.strictEqual(r.export_settings.term, 'T262');
    assert.strictEqual(r.export_settings.instructor, 'Dr. Round Trip');
    assert.strictEqual(r.export_settings.package_ref, original.snap.id);
    const ctx = { data, state: r.state, settings: r.export_settings, manifest: F.manifest, mapping: F.mapping };
    const snap = EM.buildWithDefaults(ctx);
    const plan = await EM.planWorkbooks(ctx, snap, JSZip, loadTemplate);
    assert.strictEqual(snap.id, original.snap.id, label + ': same package reference');
    assert.strictEqual(JSON.stringify(snap.assessments), JSON.stringify(original.snap.assessments), label + ': same assessment content');
    const after = await outputs({ snap, plan, ctx });
    assert.deepStrictEqual(after, before, label + ': regenerated files differ');
    assert.ok(Object.keys(before).length >= 2);
  }
});

test('draft export details: suggested entries regenerate; older drafts without them still open; damaged or invalid details are rejected', async () => {
  const pkg = await packageOf(['C'], null, { so_inputs: {} });
  const text = M.serialize(pkg.state, { term: 'T261', instructor: 'Dr. Walid Dyab', so_inputs: {}, package_ref: pkg.snap.id });
  const ok = M.prepareImport(text, { data, engine });
  assert.strictEqual(ok.status, 'compatible');
  const regen = EM.buildWithDefaults({ data, state: ok.state, settings: ok.export_settings, manifest: F.manifest, mapping: F.mapping });
  assert.strictEqual(regen.id, pkg.snap.id, 'suggestions are deterministic');
  const legacy = M.prepareImport(M.serialize(pkg.state), { data, engine });
  assert.strictEqual(legacy.status, 'compatible');
  assert.strictEqual(legacy.export_settings, null);
  const doc = JSON.parse(text);
  const bad = mutate => { const d = JSON.parse(text); mutate(d); return M.prepareImport(JSON.stringify(d), { data, engine }); };
  assert.strictEqual(bad(d => { d.export.instructor = 'Someone else'; }).status, 'rejected');
  assert.strictEqual(bad(d => { delete d.integrity.export_sha256; }).status, 'rejected');
  const forged = mutate => {
    const d = JSON.parse(text);
    mutate(d.export);
    d.integrity.export_sha256 = F.Engine.sha256Hex(JSON.stringify(d.export));
    return M.prepareImport(JSON.stringify(d), { data, engine });
  };
  assert.strictEqual(forged(e => { e.term = 'x'.repeat(40); }).status, 'rejected');
  assert.strictEqual(forged(e => { e.so_inputs = { 'SO1<script>': { third_field: 'a', touched: true } }; }).status, 'rejected');
  assert.strictEqual(forged(e => { e.so_inputs = { SO1: { third_field: 5, touched: true } }; }).status, 'rejected');
  assert.strictEqual(forged(e => { e.package_ref = 'zzz'; }).status, 'rejected');
  assert.ok(doc.export && doc.integrity.export_sha256);
  assert.ok(!bad(d => { d.export.term = 'T999'; }).state, 'a rejected import carries no state');
});

test('Excel keeps the essential academic information: CLOs, SO, PIs, method, Individual/Group, evidence arrangement, justifications', async () => {
  for (const [label, sc] of Object.entries(SESSIONS)) {
    const pkg = await packageOf(sc.keys);
    assert.ok(pkg.snap.gate.can_final, label + JSON.stringify(pkg.snap.gate.blocking_issues));
    for (const p of pkg.plan) {
      assert.ok(p.ok, label + ' ' + p.so);
      const w = pkg.snap.workbooks.find(x => x.so === p.so);
      const t = p.texts;
      w.clos.forEach(c => assert.ok(t.mapped_clos_row5.includes('CLO ' + c), label + ' CLO ' + c));
      w.pis.forEach(pi => {
        assert.ok(t.mapped_pis_row5.includes(pi + ' '), label + ' ' + pi);
        assert.ok(t.pi_assessment_justification.includes(pi + ':'), label + ' justification ' + pi);
      });
      assert.deepStrictEqual(uniqSorted(t.mapped_pis_row5.match(/PI\d\d/g)), w.pis, 'no PI beyond the selected, mapped ones');
      w.assessments.forEach(ref => {
        const a = pkg.snap.assessments.find(x => x.ref === ref);
        assert.ok(t.assessment_instruments.includes(ref + ' - ' + a.content.title + ' (' + a.content.method + '; ' + a.content.classification + ')'), label + ' identification of ' + ref);
        assert.ok(t.pi_assessment_justification.includes(a.content.justification), label + ' full instructor justification of ' + ref);
        if (a.content.individual_evidence) {
          const block = t.assessment_instruments.split('\n\n').find(b => b.startsWith(ref + ' - '));
          assert.ok(/[Ii]ndividual/.test(block.split('\n').slice(1).join(' ')), label + ': a Group assessment must show its individual evidence in ' + ref);
        }
      });
      w.pis.forEach(pi => {
        const part = t.pi_assessment_justification.split(pi + ':')[1].split('\n\n')[0];
        assert.ok(/(students show|criteria): .{20,}/.test(part) && /tasks T\d/.test(part), label + ' ' + pi + ': ' + part);
      });
    }
  }
});

test('when essential information cannot fit the template, final export is blocked and explained (nothing silently dropped)', async () => {
  const longTitle = 'An extremely long assessment title that keeps going '.repeat(8);
  const pkg = await packageOf(['A', 'B', 'C', 'D', 'E'], { A: { title: longTitle }, B: { title: longTitle }, E: { title: longTitle } });
  assert.ok(!pkg.snap.gate.can_final);
  const msgs = pkg.snap.gate.blocking_issues.join('\n');
  assert.ok(/assessment instruments for the SO1 workbook needs about \d+ lines but cell A10:B10 holds about \d+/.test(msgs), msgs);
  assert.ok(/essential information/.test(msgs));
  assert.strictEqual(pkg.plan.find(p => p.so === 'SO1').ok, false);
  const word = docText(await (await JSZip.loadAsync(await DX.build(JSZip, pkg.snap, { draft: true }))).file('word/document.xml').async('string'));
  assert.ok(word.includes(longTitle.trim()), 'the Word document keeps the complete title');
});

test('generation is deterministic: the same session always produces byte-identical files', async () => {
  const a = await outputs(await packageOf(['E', 'C', 'A']));
  const b = await outputs(await packageOf(['E', 'C', 'A']));
  assert.deepStrictEqual(a, b);
});

test('exporter code is CSP-safe and dependency-free (no network, eval or inline handlers)', () => {
  ['qac-workbook-exporter.js', 'assessment-export-model.js', 'assessment-docx-exporter.js'].forEach(f => {
    const src = fs.readFileSync(path.join(F.root, 'assets', f), 'utf8');
    assert.ok(!/\b(eval|new Function|XMLHttpRequest|fetch\s*\(|import\s*\(|document\.write)\b/.test(src), f);
    assert.ok(!/\.innerHTML|setAttribute\('style'|\.cssText/.test(src), f);
  });
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); } catch (e) { failed += 1; console.error('FAIL: ' + name + '\n  ' + (e && e.stack || e)); }
  }
  if (failed) { console.error(failed + ' of ' + tests.length + ' export tests failed'); process.exit(1); }
  console.log('Assessment export tests passed (' + tests.length + ' tests).');
})();
