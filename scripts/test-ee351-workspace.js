'use strict';
// Node tests: EE 351 in the Prepare Assessment workspace, draft course identity and the QAC / Word exports.
// Run: node scripts/test-ee351-workspace.js
const assert = require('assert');
const crypto = require('crypto');
const JSZip = require('../assets/vendor/jszip.min.js');
const F = require('./export_test_fixture.js');
const EM = require('../assets/assessment-export-model.js');
const XW = require('../assets/qac-workbook-exporter.js');
const DX = require('../assets/assessment-docx-exporter.js');
const { M } = F;

const data = F.loadData();
const engine = F.Engine.create(data);
const c351 = M.courseOf(data, 'EE 351');
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const sha = b => crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');
const loadTemplate = async e => F.templateBytes(e);
const sess = keys => F.session(data, engine, keys, null, 'EE 351');
const docText = xml => xml.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const mapOf = so => F.mapping.templates.find(t => t.so === so);

test('both courses are supported and EE 351 is retrieved from the approved curriculum', () => {
  assert.deepStrictEqual(M.SUPPORTED_COURSES, ['EE 322', 'EE 351']);
  assert.strictEqual(c351.course_title, 'Communication Systems');
  assert.strictEqual(c351.clos.length, 7);
  assert.strictEqual(M.createWorkspace('EE 351', c351.course_title).course_code, 'EE 351');
});

test('EE 351 methods are the intersection of the approved methods, with a reason for every excluded method', () => {
  for (const sub of [['1.1'], ['2.2', '2.3'], ['3.1', '3.2'], ['2.4', '3.1'], ['1.1', '3.1']]) {
    const sel = Object.assign(M.emptySelection(), { clos: sub });
    const opts = M.methodOptions(data, c351, sel);
    const sets = sub.map(n => new Set(c351.clos.find(c => String(c.clo_number) === n).assessment_methods));
    const want = Array.from(sets.reduce((a, b) => new Set(Array.from(a).filter(x => b.has(x)))));
    const enabled = opts.filter(o => o.enabled).map(o => o.method);
    assert.deepStrictEqual(enabled.slice().sort(), want.slice().sort(), sub.join('+'));
    opts.filter(o => !o.enabled).forEach(o => assert.ok(o.reason && /not an approved method/i.test(o.reason), o.method + ': ' + o.reason));
  }
  const none = M.methodOptions(data, c351, Object.assign(M.emptySelection(), { clos: ['1.1', '3.2'] }));
  assert.ok(none.every(o => !o.enabled));
});

test('SOs without an official QAC rubric are disabled with a reason; PIs follow CLO and SO mapping', () => {
  const sel = Object.assign(M.emptySelection(), { clos: ['3.1', '3.2'], method: 'Design Project Assignment', classification: 'Group' });
  const sos = M.soOptions(data, c351, sel);
  assert.deepStrictEqual(sos.filter(o => o.enabled).map(o => o.so), ['SO2', 'SO3']);
  sos.filter(o => !o.enabled).forEach(o => { assert.ok(['SO5', 'SO6'].includes(o.so)); assert.match(o.reason, /No official QAC rubric/); });
  sel.sos = ['SO2', 'SO3'];
  assert.deepStrictEqual(M.piOptions(data, c351, sel).filter(o => o.enabled).map(o => o.pi), ['PI21', 'PI31', 'PI32', 'PI33']);
  const only24 = Object.assign(M.emptySelection(), { clos: ['2.4'] });
  assert.ok(M.soOptions(data, c351, only24).every(o => !o.enabled), 'CLO 2.4 maps to SO6 only, which has no QAC rubric');
});

test('unsupported method families are reported by the workspace, not invented', () => {
  const s = M.createWorkspace('EE 351', c351.course_title);
  const a = M.addAssessment(s).assessment;
  a.selection = Object.assign(M.emptySelection(), { clos: ['2.2'], method: 'Oral Technical Presentation', classification: 'Individual', sos: ['SO1'], pis: ['PI13'] });
  const issues = M.validateSelection(data, c351, a.selection);
  const g = M.generate(data, engine, s, a.id);
  assert.ok(issues.length || !g.ok, 'oral presentation has no design rule');
  assert.strictEqual(a.generated, null);
});

test('three demonstration assessments generate from approved mappings and are structurally ready once completed', () => {
  for (const [keys, label] of [[['S1'], 'analysis'], [['S2'], 'computational'], [['S3'], 'SDR design + communication']]) {
    const state = sess(keys);
    const a = state.assessments[0];
    assert.ok(a.generated, label);
    const r = M.assessmentReadiness(data, state, a);
    assert.strictEqual(r.level, 'ready', label + JSON.stringify(r));
    const rec = a.generated.requirements_record;
    assert.strictEqual(rec.coverage.uncovered_required.length, 0);
    assert.ok(rec.selected.clos.every(c => c.profile_staleness === 'current'));
  }
});

test('draft files carry and validate course identity (EE 322 vs EE 351); a rejected open changes nothing', () => {
  const s351 = sess(['S1', 'S4']);
  const text = M.serialize(s351, { term: 'T261', instructor: 'Dr. Mourad Rizk', so_inputs: {}, package_ref: '' });
  const doc = JSON.parse(text);
  assert.deepStrictEqual(doc.course, { code: 'EE 351', title: 'Communication Systems' });
  const ok = M.prepareImport(text, { data, engine, course_code: 'EE 351' });
  assert.strictEqual(ok.status, 'compatible');
  assert.strictEqual(ok.state.course_code, 'EE 351');
  assert.strictEqual(ok.state.assessments.length, 2);
  const wrong = M.prepareImport(text, { data, engine, course_code: 'EE 322' });
  assert.strictEqual(wrong.status, 'rejected');
  assert.match(wrong.reasons.join(' '), /different course \(EE 351\).*EE 322/);
  assert.ok(!wrong.state);
  const s322 = F.session(data, engine, ['A']);
  const t322 = M.serialize(s322);
  assert.strictEqual(M.prepareImport(t322, { data, engine, course_code: 'EE 351' }).status, 'rejected');
  assert.strictEqual(M.prepareImport(t322, { data, engine }).status, 'compatible', 'the default course stays EE 322');
  const forged = JSON.parse(text);
  forged.course.code = 'EE 322';
  assert.strictEqual(M.prepareImport(JSON.stringify(forged), { data, engine, course_code: 'EE 351' }).status, 'rejected');
});

test('saved EE 351 draft reopens and regenerates byte-identical Excel and Word files', async () => {
  for (const keys of [['S1'], ['S2'], ['S3'], ['S1', 'S2', 'S3', 'S4', 'S5']]) {
    const state = sess(keys);
    const settings = F.settings({ instructor: 'Dr. Mourad Rizk', so_inputs: { SO1: { third_field: 'Several interacting sub-problems.', touched: true }, SO2: { third_field: 'Safety; Global.', touched: true }, SO3: { third_field: 'Fellow students; technical reviewers', touched: true } } });
    const build = async (st, cfg) => {
      const ctx = { data, state: st, settings: cfg, manifest: F.manifest, mapping: F.mapping };
      const snap = EM.buildWithDefaults(ctx);
      assert.ok(snap.gate.can_final, keys.join() + JSON.stringify(snap.gate.blocking_issues));
      const plan = await EM.planWorkbooks(ctx, snap, JSZip, loadTemplate);
      const out = {};
      for (const p of plan) {
        assert.ok(p.ok, p.so + JSON.stringify(p.issues));
        const r = await XW.populate(JSZip, p.bytes, p.entry, mapOf(p.so), p.texts);
        assert.ok(r.ok);
        out[p.file_name] = sha(r.bytes);
      }
      out.word = sha(await DX.build(JSZip, snap, { draft: false }));
      return { out, snap };
    };
    const a = await build(state, settings);
    const r = M.prepareImport(M.serialize(state, Object.assign({}, settings, { package_ref: a.snap.id })), { data, engine, course_code: 'EE 351' });
    assert.strictEqual(r.status, 'compatible');
    const b = await build(r.state, r.export_settings);
    assert.deepStrictEqual(b.out, a.out, keys.join());
    assert.strictEqual(b.snap.id, a.snap.id);
  }
});

test('QAC workbooks and the Word document identify EE 351; PIs stay inside their SO; Individual and Group are both represented', async () => {
  const state = sess(['S1', 'S2', 'S3', 'S4', 'S5']);
  const ctx = { data, state, settings: F.settings({ instructor: 'Dr. Mourad Rizk' }), manifest: F.manifest, mapping: F.mapping };
  const snap = EM.buildWithDefaults(ctx);
  assert.ok(snap.gate.can_final, JSON.stringify(snap.gate.blocking_issues));
  assert.deepStrictEqual(snap.sos, ['SO1', 'SO2', 'SO3']);
  const plan = await EM.planWorkbooks(ctx, snap, JSZip, loadTemplate);
  assert.deepStrictEqual(plan.map(p => p.file_name), ['PI-SO1 Assessment-EE351-T261 ver01.xlsx', 'PI-SO2 Assessment-EE351-T261 ver02 - Group.xlsx', 'PI-SO3 Assessment-EE351-T261 ver01.xlsx']);
  for (const p of plan) {
    assert.ok(p.ok, p.so + JSON.stringify(p.issues));
    assert.strictEqual(p.texts.course_code, 'EE 351');
    assert.strictEqual(p.texts.course_name, 'Communication Systems');
    assert.strictEqual(p.texts.instructor, 'Dr. Mourad Rizk');
    const w = snap.workbooks.find(x => x.so === p.so);
    w.pis.forEach(pi => assert.strictEqual(data.curriculum.abet.performance_indicators[pi].so, p.so));
    const r = await XW.populate(JSZip, p.bytes, p.entry, mapOf(p.so), p.texts);
    assert.ok(r.ok);
    const z = await JSZip.loadAsync(r.bytes);
    const main = await z.file(r.report.main_part).async('string');
    assert.ok(main.includes('Communication Systems') && main.includes('EE 351') && !/EE 322|Microprocessors/.test(main));
  }
  assert.ok(/Individual\)/.test(plan[0].texts.assessment_instruments), 'Individual assessments identified');
  assert.ok(/Group\)/.test(plan[1].texts.assessment_instruments + plan[2].texts.assessment_instruments), 'Group assessments identified');
  const word = await DX.build(JSZip, snap, { draft: false });
  const text = docText(await (await JSZip.loadAsync(word)).file('word/document.xml').async('string'));
  assert.ok(text.includes('EE 351 Communication Systems') && !/EE 322|Microprocessors/.test(text));
  c351.clos.forEach(c => {
    if (snap.assessments.some(a => a.content.clos.some(x => x.clo_number === String(c.clo_number)))) assert.ok(text.includes('CLO ' + c.clo_number + ': ' + c.clo_text), String(c.clo_number));
  });
});

test('EE 322 behaviour is unchanged by the multi-course workspace', () => {
  const s = F.session(data, engine, ['C', 'A']);
  assert.strictEqual(s.course_code, 'EE 322');
  assert.strictEqual(M.sessionSummary(data, s).planned_sos.join(), 'SO1,SO2,SO4,SO6');
  assert.strictEqual(M.sessionSummary(data, sess(['S1'])).planned_sos.join(), 'SO1,SO2,SO3,SO5,SO6');
  assert.strictEqual(EM.workbookFileName(F.manifest.templates[0], 'EE 322', 'T261'), 'PI-SO1 Assessment-EE322-T261 ver01.xlsx');
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); } catch (e) { failed += 1; console.error('FAIL: ' + name + '\n  ' + (e && e.stack || e)); }
  }
  if (failed) { console.error(failed + ' of ' + tests.length + ' EE 351 workspace tests failed'); process.exit(1); }
  console.log('EE 351 workspace tests passed (' + tests.length + ' tests).');
})();
