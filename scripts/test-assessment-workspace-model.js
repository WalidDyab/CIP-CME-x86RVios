'use strict';
// Node tests for assets/assessment-workspace-model.js (workspace logic; no DOM).
// Run: node scripts/test-assessment-workspace-model.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Engine = require('../assets/assessment-engine.js');
const M = require('../assets/assessment-workspace-model.js');

const root = path.resolve(__dirname, '..');
const load = n => JSON.parse(fs.readFileSync(path.join(root, 'data', n), 'utf8'));
const fresh = () => ({
  curriculum: load('ee_curriculum.json'), rubrics: load('ee-qac-rubrics.json'), rules: load('ee-assessment-design-rules.json'), bank: load('ee-technical-component-bank.json'),
  profiles: load('ee-clo-semantic-profiles.json'), assessment: load('ee-assessment.json'), alignment: load('ee_alignment_evidence.json'),
  standards: load('ee-standards.json'), designContext: load('ee-design-context.json')
});
const data = fresh();
const engine = Engine.create(data);
const course = M.courseOf(data, 'EE 322');
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

function ready(state, selection) {
  const r = M.addAssessment(state);
  Object.assign(r.assessment.selection, selection);
  return r.assessment;
}
const A = { clos: ['1.3'], method: 'Simulation/Computational Assignments', classification: 'Individual', sos: ['SO1'], pis: ['PI11', 'PI12', 'PI13'], integration: 'recommended' };
const C = { clos: ['2.1', '2.2'], method: 'Design Project Assignment', classification: 'Group', sos: ['SO2'], pis: ['PI21'], integration: 'recommended' };

test('maximum of five assessment activities, in total', () => {
  const s = M.createWorkspace('EE 322');
  for (let i = 0; i < 5; i++) assert.ok(M.addAssessment(s).ok);
  const r = M.addAssessment(s);
  assert.strictEqual(r.ok, false);
  assert.match(r.reason, /at most 5/);
  assert.strictEqual(M.duplicateAssessment(s, s.assessments[0].id).ok, false);
  assert.strictEqual(s.assessments.length, 5);
  M.removeAssessment(s, s.assessments[2].id);
  assert.ok(M.addAssessment(s).ok);
});

test('add, duplicate, remove and reorder keep identities separate', () => {
  const s = M.createWorkspace('EE 322');
  const a = ready(s, A), b = ready(s, C);
  assert.notStrictEqual(a.id, b.id);
  const d = M.duplicateAssessment(s, a.id).assessment;
  assert.deepStrictEqual(s.assessments.map(x => x.id), [a.id, d.id, b.id]);
  d.selection.pis = ['PI11'];
  assert.deepStrictEqual(a.selection.pis, ['PI11', 'PI12', 'PI13']);
  assert.ok(M.moveAssessment(s, b.id, -1));
  assert.deepStrictEqual(s.assessments.map(x => x.id), [a.id, b.id, d.id]);
  assert.strictEqual(M.moveAssessment(s, a.id, -1), false);
  assert.ok(M.removeAssessment(s, d.id));
  assert.strictEqual(s.assessments.length, 2);
});

test('method options: only the intersection is enabled and the others explain why', () => {
  const sel = Object.assign(M.emptySelection(), { clos: ['1.1', '1.3'] });
  const opts = M.methodOptions(data, course, sel);
  const enabled = opts.filter(o => o.enabled).map(o => o.method);
  assert.deepStrictEqual(enabled, ['Design Project Assignment', 'Homework and Classwork Assignments']);
  const sim = opts.find(o => o.method === 'Simulation/Computational Assignments');
  assert.strictEqual(sim.enabled, false);
  assert.match(sim.reason, /CLO 1\.1/);
  assert.ok(M.methodOptions(data, course, M.emptySelection()).every(o => !o.enabled && /Select at least one CLO/.test(o.reason)));
});

test('empty intersection is explained and blocks generation', () => {
  const cur = fresh();
  const c = M.courseOf(cur, 'EE 322');
  c.clos[0].assessment_methods = ['Quizzes'];
  c.clos[2].assessment_methods = ['Major and Final Exams'];
  const sel = Object.assign(M.emptySelection(), { clos: ['1.1', '1.3'] });
  assert.deepStrictEqual(M.methodIntersection(c, sel), []);
  const issues = M.validateSelection(cur, c, sel);
  assert.ok(issues.some(i => i.code === 'no_method_intersection'));
});

test('SO options are the union through selected CLOs; SOs without a QAC rubric are unavailable with a reason', () => {
  const sel = Object.assign(M.emptySelection(), { clos: ['2.1'] });
  const opts = M.soOptions(data, course, sel);
  assert.deepStrictEqual(opts.map(o => o.so), ['SO2', 'SO4', 'SO5', 'SO6', 'SO7']);
  assert.deepStrictEqual(opts.filter(o => o.enabled).map(o => o.so), ['SO2', 'SO4']);
  assert.match(opts.find(o => o.so === 'SO6').reason, /No official QAC rubric/);
  const two = M.soOptions(data, course, Object.assign(M.emptySelection(), { clos: ['1.1', '3.1'] }));
  assert.deepStrictEqual(two.map(o => o.so), ['SO1', 'SO2', 'SO3', 'SO5', 'SO6', 'SO7']);
});

test('PI options show only PIs mapped through selected CLOs and selected SOs', () => {
  const sel = Object.assign(M.emptySelection(), { clos: ['1.3'], sos: ['SO1', 'SO2'], method: 'Quizzes', classification: 'Individual' });
  const pis = M.piOptions(data, course, sel);
  assert.deepStrictEqual(pis.map(p => p.pi), ['PI11', 'PI12', 'PI13', 'PI21']);
  assert.deepStrictEqual(pis.filter(p => p.enabled).map(p => p.pi), ['PI11', 'PI12', 'PI13']);
  assert.match(pis.find(p => p.pi === 'PI21').reason, /No design rule exists for PI21/);
  assert.deepStrictEqual(M.piOptions(data, course, Object.assign({}, sel, { sos: ['SO1'] })).map(p => p.pi), ['PI11', 'PI12', 'PI13']);
  assert.deepStrictEqual(M.piOptions(data, course, Object.assign({}, sel, { clos: ['1.2'], sos: ['SO2'] })), []);
});

test('Group is not allowed for exam formats and the reason is shown', () => {
  const sel = Object.assign(M.emptySelection(), { clos: ['1.2'], sos: ['SO1'], method: 'Quizzes', classification: 'Group' });
  const pis = M.piOptions(data, course, sel);
  assert.ok(pis.every(p => !p.enabled && /Individual/.test(p.reason)));
});

test('invalid selections are reported, never silently removed', () => {
  const s = M.createWorkspace('EE 322');
  const a = ready(s, C);
  assert.deepStrictEqual(M.validateSelection(data, course, a.selection), []);
  a.selection.clos = ['2.1'];
  a.selection.sos = ['SO2', 'SO4', 'SO6'];
  a.selection.pis = ['PI21', 'PI41', 'PI61'];
  a.selection.method = 'Laboratory Reports';
  const codes = M.validateSelection(data, course, a.selection).map(i => i.code);
  assert.ok(codes.includes('so_unavailable') && codes.includes('pi_not_valid') || codes.includes('pi_unavailable'));
  assert.deepStrictEqual(a.selection.pis, ['PI21', 'PI41', 'PI61']);
  a.selection.clos = ['2.1', '1.1'];
  assert.ok(M.validateSelection(data, course, a.selection).some(i => i.code === 'method_not_approved'));
  assert.strictEqual(a.selection.method, 'Laboratory Reports');
});

function generated(selection) {
  const s = M.createWorkspace('EE 322');
  const a = ready(s, selection);
  const r = M.generate(data, engine, s, a.id);
  assert.ok(r.ok, JSON.stringify(r.issues));
  return { s, a };
}

test('generation builds an editable document and records source references', () => {
  const { a } = generated(A);
  assert.strictEqual(a.generated.status, 'ok');
  assert.ok(a.doc.title.value.startsWith('Simulation/Computational Assignments'));
  assert.ok(a.source_refs.clos['1.3'].text_fingerprint.length === 64);
  assert.ok(Object.keys(a.source_refs.rubrics).length === 1);
  assert.ok(a.doc.parts[0].tasks.length >= 3);
  assert.strictEqual(M.isGenerationStale(a), false);
  a.selection.method = 'Quizzes';
  assert.strictEqual(M.isGenerationStale(a), true);
});

test('generation is refused for incomplete or invalid selections', () => {
  const s = M.createWorkspace('EE 322');
  const a = ready(s, { clos: ['1.1', '1.3'], method: 'Simulation/Computational Assignments', classification: 'Individual', sos: ['SO1'], pis: ['PI11'] });
  const r = M.generate(data, engine, s, a.id);
  assert.strictEqual(r.ok, false);
  assert.ok(r.issues.some(i => i.code === 'method_not_approved'));
  assert.strictEqual(a.generated, null);
});

test('editing then regenerating never overwrites instructor edits; changed suggestions become pending', () => {
  const { s, a } = generated(C);
  a.doc.title.value = 'My own title';
  const q0 = a.doc.parts[0].tasks[0].questions[0];
  q0.text.value = q0.text.generated + ' (my addition)';
  a.doc.justification.value = 'Chosen because ...';
  a.doc.placeholder_values.SPEC_1 = '8-bit ALU';
  const keyBefore = q0.key;
  // regenerate with no change: edits are kept, nothing is a conflict
  const r1 = M.generate(data, engine, s, a.id);
  assert.ok(r1.ok);
  assert.strictEqual(a.doc.title.value, 'My own title');
  assert.ok(a.doc.parts[0].tasks[0].questions.find(q => q.key === keyBefore).text.value.endsWith('(my addition)'));
  assert.deepStrictEqual(r1.report.conflicts, []);
  assert.ok(r1.report.kept_edits.length >= 2);
  assert.strictEqual(a.doc.justification.value, 'Chosen because ...');
  assert.strictEqual(a.doc.placeholder_values.SPEC_1, '8-bit ALU');
  // change the suggestion source: the edited question gets a pending suggestion
  a.doc.parts[0].tasks[0].questions.find(q => q.key === keyBefore).text.generated = 'older suggestion';
  const r2 = M.generate(data, engine, s, a.id);
  const q = a.doc.parts[0].tasks[0].questions.find(x => x.key === keyBefore);
  assert.ok(q.text.value.endsWith('(my addition)'));
  assert.ok(q.text.pending && q.text.pending.length > 10);
  assert.ok(r2.report.conflicts.length >= 1);
  M.keepMine(q.text);
  assert.strictEqual(q.text.pending, null);
  assert.ok(q.text.value.endsWith('(my addition)'));
  q.text.pending = 'x'; M.acceptPending(q.text);
  assert.strictEqual(q.text.value, 'x');
});

test('unedited suggestions refresh on regeneration and orphaned edited questions are retained', () => {
  const { s, a } = generated(C);
  const keys = a.doc.parts[0].tasks.flatMap(t => t.questions.map(q => q.key));
  const edited = a.doc.parts[0].tasks.flatMap(t => t.questions).find(q => q.key.startsWith('ds3@'));
  edited.text.value = 'Edited alternatives question';
  a.selection.integration = 'separate';
  const r = M.generate(data, engine, s, a.id);
  assert.ok(r.ok);
  assert.ok(a.doc.parts.length === 2);
  assert.ok(a.doc.retained.length >= 1 || r.report.kept_edits.length >= 1);
  const allText = JSON.stringify(a.doc);
  assert.ok(allText.includes('Edited alternatives question'));
  assert.ok(keys.length > 0);
});

test('integrated, separate and recommended structures', () => {
  for (const [mode, parts] of [['recommended', 1], ['integrated', 1], ['separate', 2]]) {
    const { a } = generated(Object.assign({}, C, { integration: mode }));
    assert.strictEqual(a.generated.instructor_framework.parts.length, parts, mode);
    assert.strictEqual(a.generated.requirements_record.coverage.uncovered_required.length, 0, mode);
  }
});

test('Group assessments need an individual-evidence decision; Individual ones do not', () => {
  const { s, a } = generated(C);
  a.doc.justification.value = 'x';
  let r = M.assessmentReadiness(data, s, a);
  assert.ok(r.blockers.some(b => b.code === 'group_individual_evidence'));
  a.individual = { mechanism: 'custom', custom_description: '', confirmed: true };
  assert.ok(M.assessmentReadiness(data, s, a).blockers.some(b => b.code === 'group_individual_evidence'));
  a.individual = { mechanism: 'individual_explanation', custom_description: '', confirmed: true };
  assert.ok(!M.assessmentReadiness(data, s, a).blockers.some(b => b.code === 'group_individual_evidence'));
  const ind = generated(A);
  assert.ok(!M.assessmentReadiness(data, ind.s, ind.a).blockers.some(b => b.code === 'group_individual_evidence'));
});

test('readiness levels: not ready, needs information, ready (never called approval)', () => {
  const { s, a } = generated(A);
  assert.strictEqual(M.assessmentReadiness(data, s, a).level, 'needs_information');
  M.placeholdersOf(a).forEach(p => { a.doc.placeholder_values[p.id] = 'value'; });
  a.doc.justification.value = 'Because ...';
  assert.strictEqual(M.assessmentReadiness(data, s, a).level, 'ready');
  assert.ok(!/approv/i.test(M.LEVEL_TEXT.ready) || /not/.test(M.sessionSummary(data, s).label));
  assert.match(M.sessionSummary(data, s).label, /not academic review or QAC approval/);
  a.selection.classification = '';
  assert.strictEqual(M.assessmentReadiness(data, s, a).level, 'not_ready');
});

test('removing a question that carries required evidence is detected', () => {
  const { s, a } = generated(A);
  const before = M.evidenceStatus(a).filter(e => e.requirement_status === 'required' && e.status === 'missing');
  assert.strictEqual(before.length, 0);
  const q = a.doc.parts[0].tasks.flatMap(t => t.questions).find(x => x.key.startsWith('an3@') || x.key.startsWith('c1@'));
  q.removed = true;
  const missing = M.evidenceStatus(a).filter(e => e.status === 'missing' && e.requirement_status === 'required');
  assert.ok(missing.length >= 1);
  assert.ok(M.assessmentReadiness(data, s, a).blockers.some(b => b.code === 'evidence_missing'));
  q.removed = false;
  q.text.value = q.text.generated + ' edited';
  assert.ok(M.evidenceStatus(a).some(e => e.status === 'edited_check'));
});

test('placeholders can be filled and substituted in a preview', () => {
  const { a } = generated(A);
  const ph = M.placeholdersOf(a);
  assert.ok(ph.length >= 3 && ph.every(p => p.value === ''));
  a.doc.placeholder_values.SPEC_1 = '  an 8-bit ALU  ';
  assert.strictEqual(M.placeholdersOf(a).find(p => p.id === 'SPEC_1').value, 'an 8-bit ALU');
  assert.ok(M.substitute('Meet [[SPEC_1: x]].', a.doc.placeholder_values).includes('an 8-bit ALU'));
  assert.ok(M.substitute('Meet [[OTHER_1: x]].', {}).includes('[[OTHER_1: x]]'));
});

const ctx = () => ({ data, engine });
const savedDraft = selection => { const g = generated(selection); g.a.doc.title.value = 'Saved title'; g.a.individual = { mechanism: 'individual_demonstration', custom_description: '', confirmed: true }; return g; };

test('draft round trip: validated import restores selections, edits, placeholders and source references', () => {
  const { s, a } = savedDraft(C);
  a.doc.placeholder_values.SPEC_1 = '8-bit ALU';
  a.doc.justification.value = 'Because.';
  const text = M.serialize(s);
  const r = M.prepareImport(text, ctx());
  assert.strictEqual(r.status, 'compatible', JSON.stringify(r.summary));
  const b = r.state.assessments[0];
  assert.strictEqual(b.doc.title.value, 'Saved title');
  assert.strictEqual(b.doc.placeholder_values.SPEC_1, '8-bit ALU');
  assert.deepStrictEqual(b.selection, a.selection);
  assert.deepStrictEqual(b.source_refs, a.source_refs);
  assert.strictEqual(b.individual.mechanism, 'individual_demonstration');
  assert.strictEqual(b.individual.confirmed, true);
  assert.strictEqual(b.revalidation.required, false);
  assert.ok(b.generated && b.generated.status === 'ok', 'generated results are rebuilt from current data, not trusted from the file');
  assert.ok(!JSON.parse(text).assessments[0].generated, 'engine snapshots are not stored in draft files');
});

test('draft files carry a format, version, course identity and an integrity checksum', () => {
  const { s } = savedDraft(A);
  const d = JSON.parse(M.serialize(s));
  assert.deepStrictEqual(d.format, { schema: 'cip-assessment-workspace-draft', version: 1 });
  assert.strictEqual(d.course.code, 'EE 322');
  assert.match(d.integrity.content_sha256, /^[0-9a-f]{64}$/);
  assert.ok(d.assessments.length === 1);
});

function rejected(text, pattern) {
  const r = M.prepareImport(text, ctx());
  assert.strictEqual(r.status, 'rejected', pattern);
  assert.match(r.reasons.join(' '), pattern);
  return r;
}
function mutated(mutate, { keepIntegrity = false } = {}) {
  const { s } = savedDraft(C);
  const d = JSON.parse(M.serialize(s));
  mutate(d);
  if (!keepIntegrity) d.integrity.content_sha256 = Engine.sha256Hex(JSON.stringify(d.assessments));
  return JSON.stringify(d);
}

test('invalid, unrelated, corrupted, wrong-course, wrong-version and oversized drafts are rejected', () => {
  rejected('not json', /not valid JSON/);
  rejected('{"schema":"other"}', /not a CIP assessment draft/);
  rejected('[1,2,3]', /not a CIP assessment draft/);
  rejected(JSON.stringify({ format: { schema: 'cip-assessment-workspace-draft', version: 2 } }), /newer version/);
  rejected(JSON.stringify({ format: { schema: 'cip-assessment-workspace-draft', version: 0 } }), /no longer supported/);
  rejected(JSON.stringify({ format: { schema: 'cip-assessment-workspace-draft', version: 'x' } }), /valid version/);
  rejected(mutated(d => { d.course.code = 'EE 312'; }), /different course \(EE 312\)/);
  rejected(mutated(d => { d.course = null; }), /different course/);
  rejected('{"format":{"schema":"cip-assessment-workspace-draft","version":1},"course":{"code":"EE 322"},"assessments":"x"}', /no list of assessments/);
  rejected(' '.repeat(M.MAX_DRAFT_CHARS + 1), /too large/);
  rejected(mutated(d => { d.assessments[0].doc.title.value = 'changed after saving'; }, { keepIntegrity: true }), /integrity check/);
  const truncated = M.serialize(savedDraft(A).s);
  rejected(truncated.slice(0, truncated.length - 40), /not valid JSON/);
  rejected(mutated(d => { d.assessments = []; d.integrity.content_sha256 = 'x'; }, { keepIntegrity: true }), /integrity/);
});

test('more than five assessments, duplicate ids and malformed fields are rejected', () => {
  rejected(mutated(d => { for (let i = 0; i < 5; i++) d.assessments.push(Object.assign({}, d.assessments[0], { id: 'A' + (50 + i) })); }), /at most 5/);
  rejected(mutated(d => { d.assessments.push(Object.assign({}, d.assessments[0])); }), /duplicate identifiers/);
  rejected(mutated(d => { d.assessments[0].selection.clos = ['1.1', { evil: 1 }]; }), /invalid value/);
  rejected(mutated(d => { d.assessments[0].selection.sos = ['SO1; drop']; }), /invalid value/);
  rejected(mutated(d => { d.assessments[0].selection.integration = 'merge'; }), /recommended, integrated or separate/);
  rejected(mutated(d => { d.assessments[0].id = '../x'; }), /invalid value/);
  rejected(mutated(d => { d.assessments[0].doc.title.value = 42; }), /must be text/);
  rejected(mutated(d => { d.assessments[0].doc.parts = 'x'; }), /must be a list/);
  rejected(mutated(d => { d.assessments[0].doc.title.value = 'x'.repeat(20001); }), /too long/);
  rejected(mutated(d => { d.assessments[0].doc.placeholder_values.__proto__x = 'x'; delete d.assessments[0].doc.placeholder_values.__proto__x; d.assessments[0].doc.placeholder_values['bad key'] = 'x'; }), /invalid name/);
  rejected(mutated(d => { d.assessments[0].source_refs = { clos: {}, rubrics: {}, engine_version: 'x', rules_sha256: 'zz', bank_sha256: 'zz' }; }), /invalid value/);
  rejected(mutated(d => { d.assessments[0].individual = 'x'; }), /must be an object/);
});

test('imported content is untrusted: markup stays text, polluting keys are ignored, nothing outside the schema is copied', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const r = M.prepareImport(mutated(d => {
    d.assessments[0].doc.title.value = evil;
    d.assessments[0].extra = { __proto__: { polluted: true } };
    d.assessments[0].doc.parts[0].tasks[0].questions[0].text.value = '<script>alert(1)</script>';
    d.assessments[0].doc.constructor = { prototype: { polluted: true } };
  }), ctx());
  assert.strictEqual(r.status, 'outdated' === r.status ? 'outdated' : 'compatible');
  const b = r.state.assessments[0];
  assert.strictEqual(b.doc.title.value, evil);
  assert.strictEqual(b.extra, undefined);
  assert.strictEqual({}.polluted, undefined);
  assert.ok(!Object.prototype.hasOwnProperty.call(b.doc, 'constructor'));
});

test('importing never modifies the current session; rejected and outdated results are separate objects', () => {
  const cur = M.createWorkspace('EE 322');
  const mine = ready(cur, A);
  M.generate(data, engine, cur, mine.id);
  mine.doc.title.value = 'My current work';
  const before = JSON.stringify(cur);
  rejected('not json', /not valid JSON/);
  rejected(mutated(d => { d.course.code = 'EE 312'; }), /different course/);
  const ok = M.prepareImport(M.serialize(savedDraft(C).s), ctx());
  assert.notStrictEqual(ok.state, cur);
  assert.strictEqual(JSON.stringify(cur), before, 'the live session object must be untouched by validation and preparation');
});

test('outdated drafts: wording preserved, academic information must be revalidated before readiness', () => {
  const { s } = savedDraft(C);
  s.assessments[0].doc.justification.value = 'Keep my justification';
  const q = s.assessments[0].doc.parts[0].tasks[0].questions[0];
  q.text.value = q.text.generated + ' (my addition)';
  const text = M.serialize(s);
  // 1. rubric version/content changed
  const d1 = fresh();
  d1.rubrics.rubrics.find(r => r.rubric_id.includes('pi21')).criteria[0].descriptors.meet.text += ' (new)';
  let r = M.prepareImport(text, { data: d1, engine: Engine.create(d1) });
  assert.strictEqual(r.status, 'outdated');
  let b = r.state.assessments[0];
  assert.ok(b.revalidation.required && !b.revalidation.confirmed);
  assert.match(b.revalidation.reasons.join(' '), /QAC rubric/);
  assert.strictEqual(b.doc.justification.value, 'Keep my justification');
  assert.ok(b.doc.parts[0].tasks[0].questions[0].text.value.endsWith('(my addition)'));
  assert.strictEqual(b.individual.confirmed, false, 'individual-evidence confirmation must be given again');
  const rd = M.assessmentReadiness(d1, r.state, b);
  assert.strictEqual(rd.level, 'not_ready');
  assert.ok(rd.blockers.some(x => x.code === 'revalidation_required'));
  M.confirmRevalidation(b);
  assert.ok(!M.assessmentReadiness(d1, r.state, b).blockers.some(x => x.code === 'revalidation_required'));
  // 2. a CLO mapping changed: selection invalid, wording preserved but not regenerable until fixed
  const d2 = fresh();
  const c2 = M.courseOf(d2, 'EE 322');
  c2.clos[3].assessment_methods = c2.clos[3].assessment_methods.filter(m => m !== 'Design Project Assignment');
  r = M.prepareImport(text, { data: d2, engine: Engine.create(d2) });
  assert.strictEqual(r.status, 'outdated');
  b = r.state.assessments[0];
  assert.strictEqual(b.generated, null);
  assert.ok(b.pending_import_doc && b.pending_import_doc.justification.value === 'Keep my justification');
  assert.match(b.revalidation.reasons.join(' '), /no longer valid|changed/);
  // 3. CLO wording changed: the semantic profile is stale, so suggestions cannot be regenerated, wording preserved
  const d3 = fresh();
  M.courseOf(d3, 'EE 322').clos[3].clo_text += ' under new conditions';
  r = M.prepareImport(text, { data: d3, engine: Engine.create(d3) });
  assert.strictEqual(r.status, 'outdated');
  b = r.state.assessments[0];
  assert.strictEqual(b.generated, null);
  assert.match(b.revalidation.reasons.join(' '), /wording of CLO 2\.1/);
  assert.match(b.revalidation.reasons.join(' '), /cannot be regenerated/);
  assert.strictEqual(r.summary[0].preserved_only, true);
  // preserved wording returns on regeneration once the data is valid again (here: the live data was never changed)
  const pend = M.prepareImport(text, { data: d3, engine: Engine.create(d3) }).state;
  const pb = pend.assessments[0];
  assert.ok(pb.pending_import_doc);
  const g = M.generate(data, engine, pend, pb.id);
  assert.ok(g.ok);
  assert.strictEqual(pb.doc.justification.value, 'Keep my justification');
  assert.strictEqual(pb.pending_import_doc, null);
  // saving a preserved-only assessment and opening it again against valid data restores it and still asks for revalidation
  const again = M.prepareImport(M.serialize(r.state), ctx());
  assert.strictEqual(again.status, 'outdated');
  assert.ok(again.state.assessments[0].generated);
  assert.strictEqual(again.state.assessments[0].doc.justification.value, 'Keep my justification');
  assert.ok(again.state.assessments[0].revalidation.required && !again.state.assessments[0].revalidation.confirmed);
});

test('a draft whose suggestions changed keeps edited wording and offers the new suggestion', () => {
  const { s } = savedDraft(C);
  const q = s.assessments[0].doc.parts[0].tasks[0].questions[0];
  q.text.value = 'My own rewrite';
  q.text.generated = 'An older suggestion that has since changed';
  const r = M.prepareImport(M.serialize(s), ctx());
  assert.strictEqual(r.status, 'outdated');
  const nq = r.state.assessments[0].doc.parts[0].tasks[0].questions[0];
  assert.strictEqual(nq.text.value, 'My own rewrite');
  assert.ok(nq.text.pending && nq.text.pending.length > 10);
  assert.ok(r.summary[0].conflicts >= 1);
});

test('selection saved after a change is restored as stale, not silently regenerated', () => {
  const { s, a } = savedDraft(A);
  a.selection.pis = ['PI11'];
  const r = M.prepareImport(M.serialize(s), ctx());
  const b = r.state.assessments[0];
  assert.deepStrictEqual(b.selection.pis, ['PI11']);
  assert.deepStrictEqual(b.selection_at_generation.pis, ['PI11', 'PI12', 'PI13']);
  assert.ok(M.isGenerationStale(b));
});

test('instructor-added questions: eligible CLO/PI links, no automatic evidence coverage, preserved on regeneration', () => {
  const { s, a } = generated(A);
  let q = M.addInstructorQuestion(a, 'A');
  q.text.value = 'Describe how you would test your register file model.';
  q.clos = ['1.3'];
  q.pis = ['PI12'];
  assert.deepStrictEqual(M.eligiblePisForClos(data, course, a, ['1.3']), ['PI11', 'PI12', 'PI13']);
  assert.deepStrictEqual(M.eligiblePisForClos(data, course, a, []), []);
  assert.deepStrictEqual(M.addedQuestionIssues(data, course, a), []);
  const before = JSON.stringify(M.evidenceStatus(a));
  // removing the generated carrier of PI12.C1.a leaves it missing: adding/mapping a question is not a coverage claim
  const carrier = a.doc.parts[0].tasks.flatMap(t => t.questions).find(x => x.key.startsWith('c1@'));
  carrier.removed = true;
  const ev = M.evidenceStatus(a).find(e => e.evidence_key === 'PI12.C1.a');
  assert.strictEqual(ev.status, 'missing');
  assert.ok(M.assessmentReadiness(data, s, a).blockers.some(b => b.code === 'evidence_missing'));
  assert.ok(M.assessmentReadiness(data, s, a).info.some(i => i.code === 'added_questions'));
  // an explicit instructor confirmation is recorded, labelled, and still not "verified"
  M.setEvidenceClaim(a, 'PI12.C1.a', q.key);
  assert.strictEqual(M.evidenceStatus(a).find(e => e.evidence_key === 'PI12.C1.a').status, 'instructor_confirmed');
  assert.ok(M.assessmentReadiness(data, s, a).info.some(i => i.code === 'evidence_instructor_confirmed'));
  q.removed = true;
  assert.strictEqual(M.evidenceStatus(a).find(e => e.evidence_key === 'PI12.C1.a').status, 'missing');
  q.removed = false;
  // regeneration keeps the added question and the confirmation
  const r = M.generate(data, engine, s, a.id);
  assert.ok(r.ok);
  q = a.doc.added[0];
  assert.strictEqual(a.doc.added.length, 1);
  assert.strictEqual(a.doc.added[0].text.value, 'Describe how you would test your register file model.');
  assert.strictEqual(a.evidence_claims['PI12.C1.a'], q.key);
  assert.ok(JSON.stringify(before).length > 0);
  // ineligible links are flagged, never silently dropped
  q.clos = ['1.1'];
  assert.ok(M.addedQuestionIssues(data, course, a).some(i => /CLO 1\.1/.test(i.message)));
  q.clos = ['1.3']; q.pis = ['PI21'];
  assert.ok(M.addedQuestionIssues(data, course, a).some(i => /PI21/.test(i.message)));
  q.text.value = '';
  assert.ok(M.addedQuestionIssues(data, course, a).some(i => /no text/.test(i.message)));
  assert.ok(M.deleteInstructorQuestion(a, q.key));
  assert.strictEqual(a.doc.added.length, 0);
  assert.strictEqual(a.evidence_claims['PI12.C1.a'], undefined);
});

test('added questions survive save and open', () => {
  const { s, a } = generated(A);
  const q = M.addInstructorQuestion(a, 'A');
  q.text.value = 'My own question';
  q.clos = ['1.3'];
  q.pis = ['PI13'];
  M.setEvidenceClaim(a, 'PI13.C1.a', q.key);
  const r = M.prepareImport(M.serialize(s), ctx());
  assert.strictEqual(r.status, 'compatible');
  const b = r.state.assessments[0];
  assert.deepStrictEqual(b.doc.added.map(x => [x.key, x.text.value, x.clos, x.pis]), [['added:U1', 'My own question', ['1.3'], ['PI13']]]);
  assert.strictEqual(b.evidence_claims['PI13.C1.a'], 'added:U1');
  assert.strictEqual(b.doc.next_added, 2);
});

test('group assessments: contribution record optional, individual evidence required, contribution-only rejected', () => {
  const { s, a } = generated(C);
  const d2 = a.doc.deliverables.find(x => x.id === 'D2');
  assert.strictEqual(d2.mandatory, false);
  assert.strictEqual(d2.include, false);
  assert.match(d2.title.value, /optional/i);
  assert.ok(a.doc.deliverables.find(x => x.id === 'D3').include);
  assert.strictEqual(a.generated.instructor_framework.classification_instructions.individual_evidence.contribution_record.recommended, false);
  a.doc.justification.value = 'x';
  M.placeholdersOf(a).forEach(p => { a.doc.placeholder_values[p.id] = 'v'; });
  a.individual = { mechanism: 'individual_explanation', custom_description: '', confirmed: true };
  assert.strictEqual(M.assessmentReadiness(data, s, a).level, 'ready', 'no contribution record is needed when individual evidence is chosen');
  a.individual = { mechanism: 'custom', custom_description: 'A contribution record', confirmed: true };
  const r = M.assessmentReadiness(data, s, a);
  assert.strictEqual(r.level, 'not_ready');
  assert.match(r.blockers.map(b => b.message).join(' '), /contribution record shows who did what/);
  a.individual = { mechanism: 'custom', custom_description: 'Each student gives a 5-minute oral walkthrough of their own part.', confirmed: true };
  assert.strictEqual(M.assessmentReadiness(data, s, a).level, 'ready');
  a.individual = { mechanism: '', custom_description: '', confirmed: false };
  assert.strictEqual(M.assessmentReadiness(data, s, a).level, 'not_ready');
});

test('readiness labels never claim approval', () => {
  assert.deepStrictEqual(M.LEVEL_TEXT, { ready: 'Structurally Ready', needs_information: 'Needs Instructor Information', not_ready: 'Not Ready' });
  assert.match(M.LEVEL_NOTE, /not academic review or QAC approval/);
  assert.ok(Object.values(M.LEVEL_TEXT).every(t => !/approv/i.test(t)));
});

test('changed CLO wording or rubric version warns instead of silently updating', () => {
  const { s, a } = generated(A);
  const snapshot = JSON.stringify(a.doc);
  assert.deepStrictEqual(M.driftItems(data, course, a), []);
  const cur = fresh();
  M.courseOf(cur, 'EE 322').clos[2].clo_text += ' with an extra condition';
  let items = M.driftItems(cur, M.courseOf(cur, 'EE 322'), a);
  assert.ok(items.some(i => i.code === 'clo_text_changed'));
  const cur2 = fresh();
  M.courseOf(cur2, 'EE 322').clos[2].pi_codes = M.courseOf(cur2, 'EE 322').clos[2].pi_codes.slice(1);
  assert.ok(M.driftItems(cur2, M.courseOf(cur2, 'EE 322'), a).some(i => i.code === 'clo_mapping_changed'));
  const cur3 = fresh();
  cur3.rubrics.rubrics[0].criteria[0].descriptors.meet.text += ' changed';
  assert.ok(M.driftItems(cur3, M.courseOf(cur3, 'EE 322'), a).some(i => i.code === 'rubric_changed'));
  cur3.rubrics.rubrics[0].source.workbook_version_label = 'ver99';
  M.checkDrift(cur3, s);
  assert.ok(a.drift.items.length >= 1);
  assert.ok(M.assessmentReadiness(cur3, s, a).blockers.some(b => b.code === 'source_changed'));
  assert.strictEqual(JSON.stringify(a.doc), snapshot, 'the assessment content must not change when sources change');
  a.drift.acknowledged = true;
  assert.ok(!M.assessmentReadiness(cur3, s, a).blockers.some(b => b.code === 'source_changed'));
});

test('stale semantic profile blocks generation with a clear error', () => {
  const cur = fresh();
  M.courseOf(cur, 'EE 322').clos[2].clo_text = M.courseOf(cur, 'EE 322').clos[2].clo_text.replace('RTL level', 'gate level');
  const eng = Engine.create(cur);
  const s = M.createWorkspace('EE 322');
  const a = ready(s, A);
  const r = M.generate(cur, eng, s, a.id);
  assert.strictEqual(r.ok, false);
  assert.ok(r.issues.some(i => i.code === 'stale_profile'));
  assert.strictEqual(a.generated, null);
});

test('session summary reports prepared assessments, CLO/SO/PI coverage and evidence coverage', () => {
  const s = M.createWorkspace('EE 322');
  const a = ready(s, A), c = ready(s, C);
  M.generate(data, engine, s, a.id);
  M.generate(data, engine, s, c.id);
  const sum = M.sessionSummary(data, s);
  assert.strictEqual(sum.prepared, 2);
  assert.deepStrictEqual(sum.covered_clos, ['1.3', '2.1', '2.2']);
  assert.deepStrictEqual(sum.uncovered_clos, ['1.1', '1.2', '3.1']);
  assert.deepStrictEqual(sum.planned_sos, ['SO1', 'SO2', 'SO4', 'SO6']);
  assert.deepStrictEqual(sum.uncovered_planned_sos, ['SO4', 'SO6']);
  assert.deepStrictEqual(sum.planned_sos_without_rubric, ['SO6']);
  assert.deepStrictEqual(sum.pi_coverage.PI21, [c.id]);
  assert.strictEqual(sum.required_evidence.total, sum.required_evidence.covered);
  assert.deepStrictEqual(sum.group_evidence_warnings, [c.id]);
  assert.strictEqual(sum.all_ready, false);
});

test('model never modifies approved data', () => {
  const before = JSON.stringify([data.curriculum, data.rubrics, data.rules, data.bank, data.profiles]);
  const s = M.createWorkspace('EE 322');
  const a = ready(s, C);
  M.generate(data, engine, s, a.id);
  M.sessionSummary(data, s);
  M.checkDrift(data, s);
  assert.strictEqual(JSON.stringify([data.curriculum, data.rubrics, data.rules, data.bank, data.profiles]), before);
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); } catch (e) { failed += 1; console.error('FAIL: ' + name + '\n  ' + (e && e.stack || e)); }
}
if (failed) { console.error(failed + ' of ' + tests.length + ' workspace-model tests failed.'); process.exit(1); }
console.log('Assessment workspace model tests passed (' + tests.length + ' tests).');
