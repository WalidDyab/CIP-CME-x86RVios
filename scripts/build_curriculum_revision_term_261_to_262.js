#!/usr/bin/env node
/* Build data/curriculum_revision_term_261_to_262.json, the record behind the Term 261 to Term 262 revision report.
 *
 * Term 261 side: the frozen snapshot data/ee_curriculum_term261_approved_baseline.json.
 * Term 262 side: data/ee_curriculum.json as committed in SOURCE_COMMIT, so later releases do not move the comparison.
 * Row pairing comes from the change log of build_term261_proposed_curriculum.js; justifications are the Curriculum
 * Committee review comments in that log. EDITED rewrites the few that were phrased as instructions or working notes.
 * Usage: node scripts/build_curriculum_revision_term_261_to_262.js [--check] */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const OUT = path.join(root, 'data', 'curriculum_revision_term_261_to_262.json');
const SOURCE_COMMIT = '768bed8';
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const before = read('data/ee_curriculum_term261_approved_baseline.json');
const after = JSON.parse(execFileSync('git', ['show', `${SOURCE_COMMIT}:data/ee_curriculum.json`], { cwd: root, maxBuffer: 1 << 26 }).toString('utf8'));
const qac = read('data/qac_clo_review_term_261.json').courses;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'revision-'));
execFileSync(process.execPath, [path.join(__dirname, 'build_term261_proposed_curriculum.js'), path.join(tmp, 'p.json'), path.join(tmp, 'log.json')], { stdio: 'ignore' });
const log = JSON.parse(fs.readFileSync(path.join(tmp, 'log.json'), 'utf8'));
fs.rmSync(tmp, { recursive: true, force: true });

const EDITED = {
  'EE304-1.2': 'Removed because transformers and machine operation are carried by the revised CLO 2.1.',
  'EE304-2.1': 'Reworded to one measurable verb, with transformers added so that they keep CLO coverage after CLO 1.2 is removed.',
  'EE312-1.1': 'SO1 is retained with PI13, assessed through exam items that apply circuit principles.',
  'EE312-2.3': 'The SO2 design outcome is unchanged apart from a minor assessment adjustment.',
  'EE322-1.3': 'HDL and RTL modelling is stated as a single-SO1 skills outcome.',
  'EE332-3.1': 'Analyzing stability and time- and frequency-domain performance is measurable.',
  'EE351-1.1': 'Explains communication-system principles; mapped to PI11, since a Knowledge outcome explains rather than solves.',
  'EE351-2.4': 'States simulation and laboratory (including SDR) measurements, which SO6 (PI61-64) needs as experimental evidence.',
  'EE351-3.1': 'SO2 (PI21-24) rests on the major design project, which addresses design constraints and applicable standards.',
  'EE351-2.1': 'Merged with the former CLO 2.3 into one signal-transmission outcome (SO1: PI12, PI13).',
  'EE351-2.2': 'Replaced by an outcome on AM and FM system analysis, the radio-systems content of the course.',
  'EE351-P7': 'Teamwork, previously combined with design and communication, is now its own SO5 outcome.',
  'EE351-P8': 'Communication is now its own SO3 outcome, covering design and experimental results.',
  'EE403-1.1': 'Retained, so that fundamental power-system concepts keep Knowledge-domain coverage.',
  'EE403-3.2': 'Wording and SO7 mapping are unchanged; the outcome is reclassified from Values to Skills.',
  'EE492-2.3': 'Removed because teamwork is carried by the revised CLO 3.1 (SO5).'
};
// EE 351 rows that the committee reconciled outside the item-by-item log, by Term 262 CLO number.
const EE351_ROWS = { '2.1': 'EE351-2.1', '2.2': 'EE351-2.2', '2.5': 'EE351-P7', '2.6': 'EE351-P8' };
const AWAITING = [
  'EE 322 CLO 3.1: teaching strategy and assessment methods were proposed from earlier records; instructor confirmation is needed, including an explicit ethics case.',
  'EE 403 CLO 3.2: the domain moves from Values to Skills.',
  'EE 231, EE 305 and EE 492: NQF domain of the new CLOs.',
  'EE 351 CLOs 2.1 and 2.5: assembled teaching and assessment method lists, and an individual-contribution assessment for 2.5.',
  'EE 351: PI52, PI61 and PI11/PI13 on CLO 2.2 are choices for the Curriculum Committee to confirm.',
  'EE 305 CLO 1.1 still maps to two SOs.'
];

const key = n => Number(n).toFixed(1);
const norm = s => String(s).replace(/\s+/g, ' ').trim();
const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const courseOf = (data, code) => data.curriculum.courses.find(c => c.course_code === code);
const clo = c => ({ number: key(c.clo_number), domain: c.nqf_domain, text: norm(c.clo_text), so: c.mapped_sos, pi: c.pi_codes });
const comments = new Map(log.proposals.map(p => [p.id, p.detail]));
const commentFor = id => EDITED[id] || comments.get(id) || '';

function rowsFor(code) {
  const C = new Map(courseOf(before, code).clos.map(c => [key(c.clo_number), c]));
  const P = new Map(courseOf(after, code).clos.map(c => [key(c.clo_number), c]));
  const prefix = code.replace(/\s+/g, '');
  const groups = [], used = new Set();
  for (const e of log.courses[code].new) {
    const p = P.get(e.n);
    if (!p) throw new Error(`${code}: CLO ${e.n} missing from the Term 262 curriculum`);
    const origin = String(e.origin);
    if (/split/.test(origin)) { groups.push({ kind: 'split', cur: [], next: [p], ids: [EE351_ROWS[e.n]], from: origin.replace(/ \(split\)/, '').split('/') }); continue; }
    if (e.status === 'new') { groups.push({ kind: 'new', cur: [], next: [p], ids: [`${prefix}-${origin}`] }); continue; }
    const keys = origin.split('+');
    keys.forEach(k => { if (!C.has(k)) throw new Error(`${code}: Term 261 CLO ${k} missing`); used.add(k); });
    const ids = code === 'EE 351' && EE351_ROWS[e.n] ? [EE351_ROWS[e.n]] : code === 'EE 322' && keys.length > 1 ? [`${prefix}-${origin}`] : keys.map(k => `${prefix}-${k}`);
    groups.push({ kind: keys.length > 1 ? 'merged' : null, cur: keys.map(k => C.get(k)), next: [p], ids });
  }
  for (const [k, c] of C) {
    if (used.has(k)) continue;
    const item = ((qac[code] && qac[code].existing) || []).find(x => x.id === k && x.action === 'OMIT');
    const merged = item && /merged with clo ?(\d\.\d)/i.exec(item.justification || '');
    const target = merged && groups.find(g => g.cur.length === 1 && key(g.cur[0].clo_number) === merged[1]);
    if (target) { target.cur.push(c); target.kind = 'merged'; target.ids.push(`${prefix}-${k}`); } else groups.push({ kind: 'omitted', cur: [c], next: [], ids: [`${prefix}-${k}`] });
  }
  for (const g of groups) {
    if (g.kind) continue;
    const c = g.cur[0], p = g.next[0];
    const identical = norm(c.clo_text) === norm(p.clo_text) && c.nqf_domain === p.nqf_domain && same(c.mapped_sos, p.mapped_sos) && same(c.pi_codes, p.pi_codes);
    g.kind = identical ? (key(c.clo_number) === key(p.clo_number) ? 'unchanged' : 'renumbered') : 'modified';
  }
  const ordered = groups.filter(g => g.next.length).sort((a, b) => a.next[0].clo_number - b.next[0].clo_number);
  for (const g of groups.filter(g => !g.next.length).sort((a, b) => a.cur[0].clo_number - b.cur[0].clo_number)) {
    const prior = [...ordered].reverse().find(x => x.cur.some(c => c.clo_number < g.cur[0].clo_number));
    ordered.splice(prior ? ordered.indexOf(prior) + 1 : 0, 0, g);
  }
  return ordered.map(g => {
    let comment = [...new Set(g.ids.map(commentFor).filter(Boolean))].join(' ');
    if (!comment && g.kind === 'renumbered') comment = 'Renumbered; content unchanged.';
    if (!comment && g.kind !== 'unchanged') throw new Error(`${code}: no justification on record for ${g.ids.join(', ')} (${g.kind})`);
    return { kind: g.kind, before: g.cur.map(clo), after: g.next.map(clo), from: g.from || [], comment };
  });
}

function build() {
  const outcomes = c => JSON.stringify(c.clos.map(clo));
  const revised = after.curriculum.courses.filter(c => outcomes(c) !== outcomes(courseOf(before, c.course_code)));
  const codes = revised.map(c => c.course_code);
  if (!same(codes, Object.keys(log.courses))) throw new Error(`changed courses differ from the reviewed courses: ${codes.join(', ')}`);
  const perSo = data => {
    const out = {};
    for (const c of data.curriculum.courses) for (const o of c.clos) for (const so of o.mapped_sos) out[so] = (out[so] || 0) + 1;
    return out;
  };
  const was = perSo(before), now = perSo(after);
  let methods = 0;
  for (const code of codes) {
    const old = new Map(courseOf(before, code).clos.map(c => [norm(c.clo_text), c]));
    for (const c of courseOf(after, code).clos) {
      const o = old.get(norm(c.clo_text));
      if (o && (!same(o.teaching_strategy || [], c.teaching_strategy || []) || !same(o.assessment_methods || [], c.assessment_methods || []))) methods += 1;
    }
  }
  const count = data => data.curriculum.courses.reduce((n, c) => n + c.clos.length, 0);
  return {
    schema: 'cip-curriculum-revision', schema_version: 1, from_term: '261', to_term: '262',
    status: { review: 'Approved', basis: 'Direction of 13 December 2026', note: 'Treated as approved by direction of 13 December 2026 and recorded in the CIP curriculum. No committee minute or committee approval date is recorded here.' },
    source: { from: 'data/ee_curriculum_term261_approved_baseline.json', to_commit: SOURCE_COMMIT },
    totals: { courses: after.curriculum.courses.length, clos_before: count(before), clos_after: count(after), methods_changed_same_wording: methods },
    courses: codes.map(code => ({ code, title: courseOf(after, code).course_title, clos_before: courseOf(before, code).clos.length, clos_after: courseOf(after, code).clos.length, rows: rowsFor(code) })),
    unchanged_courses: after.curriculum.courses.filter(c => !codes.includes(c.course_code)).map(c => ({ code: c.course_code, title: c.course_title })),
    so_coverage: Object.keys({ ...was, ...now }).sort().map(so => ({ so, before: was[so] || 0, after: now[so] || 0 })),
    awaiting_confirmation: AWAITING
  };
}

const text = JSON.stringify(build(), null, 1) + '\n';
if (process.argv.includes('--check')) {
  if (fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') !== text) throw new Error(`${path.basename(OUT)} is out of date`);
  console.log('record is up to date');
} else {
  fs.writeFileSync(OUT, text);
  console.log(`wrote ${path.relative(root, OUT)}`);
}
