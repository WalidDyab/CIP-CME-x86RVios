// Validation of the CLO Review Dashboard engine against the real QAC review records.
// Run: node scripts/test-clo-review-dashboard.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const E = require('../assets/clo-review-dashboard-engine.js');

const root = path.join(__dirname, '..');
// The QAC proposals are modelled against the frozen approved baseline, not the live curriculum, so they can never be applied twice.
const currPath = path.join(root, 'data', 'ee_curriculum_term261_approved_baseline.json');
const FROZEN_SHA256 = '97307f7a3d75255e8e24917fad19535d49e6a55d4c5f454bf37d6f2e21696152';
const sha = () => crypto.createHash('sha256').update(fs.readFileSync(currPath)).digest('hex');
const before = sha();
const curr = JSON.parse(fs.readFileSync(currPath, 'utf8'));
const snapshot = JSON.stringify(curr);
const qac = JSON.parse(fs.readFileSync(path.join(root, 'data', 'qac_clo_review_term_261.json'), 'utf8'));
const byCode = Object.fromEntries(curr.curriculum.courses.map(c => [c.course_code, c]));
const courses = Object.fromEntries(Object.entries(qac.courses).map(([code, r]) => [code, E.buildCourse(byCode[code], r)]));
const soPIs = Object.fromEntries(Object.entries(curr.abet.student_outcomes).map(([so, d]) => [so, d.pis]));
const piList = Object.keys(curr.abet.performance_indicators);

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  -> ' + detail)); };
const canon = v => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v);
const eq = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const stats = (code, sc = 'qac', d = {}) => E.courseStats(courses[code], sc, d);
const alignDiff = (code, sc = 'qac', d = {}) => {
  const b = E.alignment(courses[code], 'baseline'), a = E.alignment(courses[code], sc, d), r = { gained: [], lost: [] };
  for (const pi of piList) { if (b[pi] && !a[pi]) r.lost.push(pi); if (!b[pi] && a[pi]) r.gained.push(pi + ':' + a[pi]); }
  return r;
};

// Baseline integrity: alignment('baseline') equals the approved pi_levels, and the model equals the source.
for (const [code, c] of Object.entries(courses)) check(`${code} baseline alignment == approved pi_levels`, eq(E.alignment(c, 'baseline'), byCode[code].pi_levels), '');

// EE 211: omit CLO 1.2 (SO3) and drop PI62 from CLO 2.2
let s = stats('EE 211');
check('EE211 existing 5, omitted 1, modified 1, unchanged 3, final 4', s.existing === 5 && s.omitted === 1 && s.modified === 1 && s.unchanged === 3 && s.final === 4, JSON.stringify(s));
check('EE211 SO3 removed from course coverage', s.soSet.removed === 1 && s.soSet.added === 0 && s.soSet.retained === 4, JSON.stringify(s.soSet));
let d = alignDiff('EE 211');
check('EE211 lost PI31-33 and PI62, nothing gained', eq(d.lost, ['PI31', 'PI32', 'PI33', 'PI62']) && !d.gained.length, JSON.stringify(d));
const so3 = E.soCell(E.alignment(courses['EE 211'], 'qac', {}), soPIs.SO3);
check('EE211 proposed SO3 heat-map cell is empty', so3.text === '', so3.text);

// EE 231: CLO 1.1 absorbs 1.2 (merger); SO6 removed from 2.1-2.3; SO7 moved from 2.4 to new CLO
s = stats('EE 231');
check('EE231 existing 6, omitted 1, new 1, final 6', s.existing === 6 && s.omitted === 1 && s.added === 1 && s.final === 6, JSON.stringify(s));
check('EE231 SO1/PI13 coverage not double counted (set-level retained, none added/removed)', s.soSet.removed === 0 && s.soSet.added === 0 && s.piSet.removed === 0 && s.piSet.added === 0, JSON.stringify([s.soSet, s.piSet]));
check('EE231 CLO-pair SO: removed 1.2/SO1, 2.1-2.3/SO6, 2.4/SO7 = 5; added N1/SO7 = 1', s.soPairs.removed === 5 && s.soPairs.added === 1, JSON.stringify(s.soPairs));
d = alignDiff('EE 231');
check('EE231 course alignment unchanged (PI71 retained through new CLO)', !d.lost.length && !d.gained.length, JSON.stringify(d));

// EE 305: redistribution of SO mappings
s = stats('EE 305');
check('EE305 existing 6, omitted 1, new 2, final 7', s.existing === 6 && s.omitted === 1 && s.added === 2 && s.final === 7, JSON.stringify(s));
d = alignDiff('EE 305');
const a305 = E.alignment(courses['EE 305'], 'qac', {});
check('EE305 SO1,2,3,5,6 supported; SO4 and SO7 coverage lost with CLO 3.1', ['SO1','SO2','SO3','SO5','SO6'].every(so => E.soCell(a305, soPIs[so]).text) && !E.soCell(a305, soPIs.SO4).text && !E.soCell(a305, soPIs.SO7).text, JSON.stringify(a305));
console.log('     EE305 alignment lost:', d.lost.join(',') || '-', '| gained:', d.gained.join(',') || '-');
check('EE305 SO4 coverage lost (only CLO 3.1 supported PI41/42)', d.lost.includes('PI41') && d.lost.includes('PI42'), JSON.stringify(d));

// EE 490: omit overlapping communication CLO 2.3; 2.4 keeps SO3/PI31-33
s = stats('EE 490');
check('EE490 omitted 1 (2.3), modified 1 (2.4), final 8', s.omitted === 1 && s.modified === 1 && s.final === 8, JSON.stringify(s));
d = alignDiff('EE 490');
check('EE490 alignment unchanged (SO3/PI31-33 retained by 2.4)', !d.lost.length && !d.gained.length, JSON.stringify(d));

// EE 492: two omissions and one new CLO
s = stats('EE 492');
check('EE492 omitted 2, new 1, existing 7, final 6', s.omitted === 2 && s.added === 1 && s.existing === 7 && s.final === 6, JSON.stringify(s));
d = alignDiff('EE 492');
console.log('     EE492 alignment lost:', d.lost.join(',') || '-', '| gained:', d.gained.join(',') || '-');
check('EE492 PI63/PI64 lost (SO6 no longer supported)', d.lost.includes('PI63') && d.lost.includes('PI64'), JSON.stringify(d));

// CC scenario: nothing decided -> approved baseline stays, nothing auto-accepted
for (const [code, c] of Object.entries(courses)) {
  const st = E.courseStats(c, 'cc', {});
  const ok = st.modified === 0 && st.omitted === 0 && st.added === 0 && eq(E.alignment(c, 'cc', {}), byCode[code].pi_levels);
  check(`${code} CC with no decisions == baseline (pending ${st.pending})`, ok && st.pending === st.needDecision, JSON.stringify(st));
}
// CC: accept EE211 CLO 1.2 omission only
const dec = { '1.2': { decision: 'accept' }, '2.2': { decision: 'reject' } };
s = stats('EE 211', 'cc', dec);
check('EE211 CC accept omit + reject modify: omitted 1, modified 0, pending 0', s.omitted === 1 && s.modified === 0 && s.pending === 0, JSON.stringify(s));
d = alignDiff('EE 211', 'cc', dec);
check('EE211 CC: only PI31-33 lost (PI62 kept because 2.2 rejected)', eq(d.lost, ['PI31', 'PI32', 'PI33']), JSON.stringify(d));
const rev = { '2.2': { decision: 'accept_revision', revised: { pi: ['PI62', 'PI63'] } } };
s = stats('EE 211', 'cc', rev);
check('EE211 CC accept-with-revision applies committee PIs', s.piPairs.removed === 1 && s.piPairs.added === 0, JSON.stringify(s.piPairs));
// unresolved level: EE 332 2.3 adds PI23 to a course lacking an approved level for it
d = alignDiff('EE 332');
console.log('     EE332 gained (level unresolved = ?):', d.gained.join(',') || '-');

// Program level: unreviewed courses unchanged; after != before only for reviewed courses
const over = {};
for (const [code, c] of Object.entries(courses)) over[code] = E.alignment(c, 'qac', {});
const P0 = E.program(curr.curriculum.courses), P1 = E.program(curr.curriculum.courses, over);
const diff = E.diffProgram(P0, P1, piList, soPIs);
const changedCourses = Object.keys(diff.pi).filter(c => Object.values(diff.pi[c]).some(v => v !== 'same'));
check('Program heat map covers all 32 courses', Object.keys(P1).length === 32, Object.keys(P1).length);
check('Unreviewed courses unchanged', curr.curriculum.courses.filter(c => !courses[c.course_code]).every(c => eq(P0[c.course_code], P1[c.course_code])), '');
console.log('     affected courses:', changedCourses.join(', '), '| PI cells', JSON.stringify(diff.counts.pi), '| SO cells', JSON.stringify(diff.counts.so));

// Group totals
const tot = E.sumStats(Object.values(courses).map(c => E.courseStats(c, 'qac', {})));
console.log('     ten-course QAC totals:', JSON.stringify({ existing: tot.existing, unchanged: tot.unchanged, modified: tot.modified, omitted: tot.omitted, added: tot.added, final: tot.final, soPairs: tot.soPairs, piPairs: tot.piPairs }));
check('Totals consistent: existing - omitted + added == final', tot.existing - tot.omitted + tot.added === tot.final, '');
check('Totals consistent: unchanged + modified + omitted == existing', tot.unchanged + tot.modified + tot.omitted === tot.existing, '');

// Baseline unchanged
check('Frozen approved baseline is intact (pinned SHA-256)', before === FROZEN_SHA256, before);
check('Approved baseline data file unchanged by the model', sha() === before && JSON.stringify(curr) === snapshot, '');

// Import validation
check('Import rejects wrong schema', E.validateDecisions({ schema: 'x' }, courses).length === 1, '');
check('Import rejects unknown CLO', E.validateDecisions({ schema: 'cip-clo-review-decisions', version: 1, decisions: { 'EE 211': { '9.9': { decision: 'accept' } } } }, courses).length === 1, '');

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
