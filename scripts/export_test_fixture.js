'use strict';
// Shared fixture for the Phase 5 export tests: loads approved data and builds realistic EE 322 sessions through the real model.
const fs = require('fs');
const path = require('path');
const Engine = require('../assets/assessment-engine.js');
const M = require('../assets/assessment-workspace-model.js');

const root = path.resolve(__dirname, '..');
const load = n => JSON.parse(fs.readFileSync(path.join(root, 'data', n), 'utf8'));
const loadData = () => ({
  curriculum: load('ee_curriculum.json'), rubrics: load('ee-qac-rubrics.json'), rules: load('ee-assessment-design-rules.json'), bank: load('ee-technical-component-bank.json'),
  profiles: load('ee-clo-semantic-profiles.json'), assessment: load('ee-assessment.json'), alignment: load('ee_alignment_evidence.json'),
  standards: load('ee-standards.json'), designContext: load('ee-design-context.json')
});
const manifest = load('ee-qac-templates.json');
const mapping = load('ee-qac-main-sheet-mapping.json');
const templateBytes = entry => new Uint8Array(fs.readFileSync(path.join(root, entry.asset_path)));

const SELECTIONS = {
  A: { clos: ['1.3'], method: 'Simulation/Computational Assignments', classification: 'Individual', sos: ['SO1'], pis: ['PI11', 'PI12', 'PI13'], integration: 'recommended' },
  C: { clos: ['2.1', '2.2'], method: 'Design Project Assignment', classification: 'Group', sos: ['SO2'], pis: ['PI21'], integration: 'recommended' },
  B: { clos: ['1.1', '1.3'], method: 'Design Project Assignment', classification: 'Group', sos: ['SO1'], pis: ['PI11', 'PI12', 'PI13'], integration: 'separate' },
  E: { clos: ['1.1'], method: 'Design Project Assignment', classification: 'Individual', sos: ['SO1', 'SO3'], pis: ['PI11', 'PI12', 'PI13', 'PI31', 'PI32', 'PI33'], integration: 'recommended' },
  // EE 351 (Communication Systems)
  S1: { clos: ['2.2', '2.3'], method: 'Homework and Classwork Assignments', classification: 'Individual', sos: ['SO1'], pis: ['PI11', 'PI12', 'PI13'], integration: 'recommended' },
  S2: { clos: ['2.1', '2.2'], method: 'Simulation/Computational Assignments', classification: 'Individual', sos: ['SO1'], pis: ['PI12', 'PI13'], integration: 'recommended' },
  S3: { clos: ['3.1', '3.2'], method: 'Design Project Assignment', classification: 'Group', sos: ['SO2', 'SO3'], pis: ['PI21', 'PI31', 'PI32', 'PI33'], integration: 'recommended' },
  S4: { clos: ['1.1'], method: 'Quizzes', classification: 'Individual', sos: ['SO1'], pis: ['PI11'], integration: 'recommended' },
  S5: { clos: ['3.2'], method: 'Laboratory Reports', classification: 'Group', sos: ['SO3'], pis: ['PI31', 'PI32', 'PI33'], integration: 'recommended' },
  D: { clos: ['2.1', '2.2'], method: 'Design Project Assignment', classification: 'Group', sos: ['SO2'], pis: ['PI21', 'PI22', 'PI23'], integration: 'recommended' }
};

/** Generates an assessment and completes everything the instructor would: placeholders, justification, individual evidence. */
function prepare(data, engine, state, key, opts) {
  opts = opts || {};
  const added = M.addAssessment(state);
  if (!added.ok) throw new Error(added.reason);
  const a = added.assessment;
  a.selection = Object.assign(M.emptySelection(), JSON.parse(JSON.stringify(SELECTIONS[key])), opts.selection || {});
  const g = M.generate(data, engine, state, a.id);
  if (!g.ok) throw new Error('generate failed: ' + JSON.stringify(g.issues));
  if (opts.label) a.label = opts.label;
  a.doc.title.value = opts.title || (state.course_code + ' ' + key + ' assessment');
  a.doc.justification.value = opts.justification || ('Chosen so that students demonstrate the selected performance indicators through ' + a.selection.method.toLowerCase() + '.');
  if (!opts.leavePlaceholders) M.placeholdersOf(a).forEach(p => { a.doc.placeholder_values[p.id] = opts.values && opts.values[p.id] || ('instructor value for ' + p.id.toLowerCase()); });
  if (a.selection.classification === 'Group') { a.individual.mechanism = 'individual_explanation'; a.individual.confirmed = true; }
  return a;
}
function session(data, engine, keys, opts, courseCode) {
  const state = M.createWorkspace(courseCode || 'EE 322', M.courseOf(data, courseCode || 'EE 322').course_title);
  keys.forEach(k => prepare(data, engine, state, k, opts && opts[k]));
  return state;
}
const settings = (extra) => Object.assign({ term: 'T261', instructor: 'Dr. Walid Dyab', so_inputs: {
  SO1: { third_field: 'Many component parts or sub-problems; no obvious solution.' }, SO2: { third_field: 'Safety; Welfare; Economic.' },
  SO3: { third_field: 'Electrical engineering classmates / peers' }, SO4: { third_field: 'global; societal' } } }, extra || {});

module.exports = { Engine, M, loadData, manifest, mapping, templateBytes, SELECTIONS, prepare, session, settings, root };
