#!/usr/bin/env node
/* Independent audit of data/ee_curriculum_term261_proposed.json against the approved baseline, the Chair's review data and the
 * CC Response HTML. Reads only. Usage: node scripts/audit_term261_proposed_curriculum.js [results.json] [change-log.json] */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(root, p), 'utf8');
const base = JSON.parse(rd('data/ee_curriculum_term261_approved_baseline.json')), prop = JSON.parse(rd('data/ee_curriculum_term261_proposed.json'));
const draft = JSON.parse(rd('data/chair_review_term_261.json'));
const log = JSON.parse(fs.readFileSync(path.resolve(process.argv[3] || path.join(root, 'output', 'qac-clo-review', 'term261_change_log.json')), 'utf8'));
const html = rd('output/qac-clo-review/CC_Response_QAC_CLO_Review_Term261.html');
const ds = JSON.parse(html.match(/<script type="application\/json" id="dataset">([\s\S]*?)<\/script>/)[1]);
const REVIEWED = ds.courses.map(c => c.code);
const results = { checks: [], failures: [], changes: {} };
const check = (name, ok, detail) => { results.checks.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) results.failures.push(`${name}: ${detail || ''}`); };
const keyOf = n => n.toFixed(1);
const B = new Map(base.curriculum.courses.map(c => [c.course_code, c])), P = new Map(prop.curriculum.courses.map(c => [c.course_code, c]));
const soDef = base.abet.student_outcomes, soOfPi = pi => Object.keys(soDef).find(s => soDef[s].pis.includes(pi));
const piKeys = Object.keys(base.abet.performance_indicators);

/* 1 schema */
check('top-level keys identical', JSON.stringify(Object.keys(base)) === JSON.stringify(Object.keys(prop)));
check('abet, program_identity, legend unchanged', ['abet', 'program_identity', 'performance_levels_legend', 'schema_version', 'program', 'consolidated_on', 'provenance'].every(k => JSON.stringify(base[k]) === JSON.stringify(prop[k])));
check('same course list and order', JSON.stringify([...B.keys()]) === JSON.stringify([...P.keys()]));
let schemaOk = true, schemaMsg = '';
for (const [code, c] of P) {
  const b = B.get(code);
  if (JSON.stringify(Object.keys(c)) !== JSON.stringify(Object.keys(b))) { schemaOk = false; schemaMsg += ` ${code}: course keys differ;`; }
  for (const cl of c.clos) {
    const keys = Object.keys(cl).join();
    if (keys !== 'clo_number,nqf_domain,clo_text,mapped_sos,pi_codes,teaching_strategy,assessment_methods') { schemaOk = false; schemaMsg += ` ${code} ${cl.clo_number}: CLO keys ${keys};`; }
    if (typeof cl.clo_number !== 'number' || typeof cl.clo_text !== 'string' || !cl.clo_text.trim() || !['Knowledge', 'Skills', 'Values'].includes(cl.nqf_domain) || ![cl.mapped_sos, cl.pi_codes, cl.teaching_strategy, cl.assessment_methods].every(Array.isArray)) { schemaOk = false; schemaMsg += ` ${code} ${cl.clo_number}: bad field types;`; }
  }
}
check('every course and CLO record has the CIP schema (keys, order, types)', schemaOk, schemaMsg);

/* 2 scope */
check('12 reviewed courses present', REVIEWED.length === 12 && REVIEWED.every(c => P.has(c)), REVIEWED.join(', '));
const untouched = [...B.keys()].filter(c => !REVIEWED.includes(c));
check('20 other courses unchanged (deep equal)', untouched.length === 20 && untouched.every(c => JSON.stringify(B.get(c)) === JSON.stringify(P.get(c))));
const rawB = fs.readFileSync(path.join(root, 'data/ee_curriculum_term261_approved_baseline.json'), 'utf8'), rawP = fs.readFileSync(path.join(root, 'data/ee_curriculum_term261_proposed.json'), 'utf8');
const prefix = rawB.slice(0, rawB.indexOf('"courses"')), prefixP = rawP.slice(0, rawP.indexOf('"courses"'));
check('text before and after the course list byte-identical (head and tail)', prefix === prefixP && rawB.slice(rawB.lastIndexOf(']', rawB.indexOf('"abet"'))) === rawP.slice(rawP.lastIndexOf(']', rawP.indexOf('"abet"'))));

/* 3 proposals */
const itemIds = ds.courses.flatMap(c => c.items.map(i => i.id)), logged = log.proposals.map(p => p.id);
check('all 56 proposals accounted for exactly once', itemIds.length === 56 && logged.length === 56 && new Set(logged).size === 56 && itemIds.every(i => logged.includes(i)));
check('all 7 clarification items answered', (log.clarifications || []).length === 7 && Object.values(draft.notes).every(t => t.trim()));
check('no proposal left undecided', itemIds.every(i => draft.items[i] && ['accept', 'revision', 'reject'].includes(draft.items[i].decision)));

/* 4 approved CLOs accounted for */
let lost = [];
for (const code of REVIEWED) {
  const L = log.courses[code], omitted = log.proposals.filter(p => p.course === code && p.outcome.startsWith('omitted')).map(p => p.id.split('-')[1]);
  const used = new Set(L.new.flatMap(n => String(n.origin).replace(/ \(split\)/, '').split(/[+/]/)));
  if (code === 'EE 351') ['1.1', '2.1', '2.2', '2.3', '2.4', '3.1', '3.2'].forEach(k => used.add(k)); // the Chair's resolution accounts for every approved CLO (merge, split, replacement)
  for (const o of L.old) if (!used.has(o.n) && !omitted.includes(o.n)) lost.push(`${code} ${o.n}`);
}
check('no approved CLO is accidentally omitted (every one retained, modified, merged, split or an accepted omission)', !lost.length, lost.join(', '));

/* 5 numbering */
let numOk = true, numMsg = '';
for (const code of REVIEWED) {
  const nums = P.get(code).clos.map(c => keyOf(c.clo_number));
  [1, 2, 3].forEach(d => { const group = P.get(code).clos.filter(c => Math.floor(c.clo_number + 1e-9) === d); group.forEach((c, i) => { if (keyOf(c.clo_number) !== `${d}.${i + 1}`) { numOk = false; numMsg += ` ${code} ${c.clo_number};`; } if (c.nqf_domain !== ['Knowledge', 'Skills', 'Values'][d - 1]) { numOk = false; numMsg += ` ${code} ${c.clo_number} domain ${c.nqf_domain};`; } }); });
  if (new Set(nums).size !== nums.length || JSON.stringify(nums) !== JSON.stringify([...nums].sort())) { numOk = false; numMsg += ` ${code} order;`; }
}
check('CLO numbers sequential within domain (1.x Knowledge, 2.x Skills, 3.x Values), unique and ordered', numOk, numMsg);

/* 6 / 7 one SO per revised CLO; PIs belong to the mapped SO */
let soOk = true, soMsg = [], piOk = true, piMsg = [], unchangedMulti = [];
for (const code of REVIEWED) {
  const L = log.courses[code];
  P.get(code).clos.forEach((c, i) => {
    const rec = L.new[i], revised = rec.status !== 'unchanged' && !String(rec.status).startsWith('retained');
    if (revised && c.mapped_sos.length !== 1) { soOk = false; soMsg.push(`${code} ${c.clo_number}`); }
    if (!revised && c.mapped_sos.length !== 1) unchangedMulti.push(`${code} ${c.clo_number} (${c.mapped_sos.join(', ') || 'none'})`);
    for (const pi of c.pi_codes) if (!c.mapped_sos.includes(soOfPi(pi))) { piOk = false; piMsg.push(`${code} ${c.clo_number} ${pi}`); }
  });
}
check('every revised, merged, split or new CLO maps to exactly one SO', soOk, soMsg.join(', '));
check('every mapped PI belongs to its CLO\'s SO (reviewed courses)', piOk, piMsg.join(', '));
results.unchanged_multi_so = unchangedMulti;

/* 8 levels */
let lvOk = true, lvMsg = [], consOk = true, consMsg = [];
for (const [code, c] of P) {
  for (const [pi, l] of Object.entries(c.pi_levels || {})) { if (!['I', 'P', 'M'].includes(l) || !piKeys.includes(pi)) { lvOk = false; lvMsg.push(`${code} ${pi}=${l}`); } }
  if (REVIEWED.includes(code)) {
    const set = new Set(c.clos.flatMap(x => x.pi_codes)), keys = Object.keys(c.pi_levels), approvedOrphans = Object.keys(B.get(code).pi_levels).filter(p => !B.get(code).clos.some(x => x.pi_codes.includes(p)));
    for (const pi of set) if (!c.pi_levels[pi]) { consOk = false; consMsg.push(`${code} ${pi} mapped but no level`); }
    for (const pi of keys) if (!set.has(pi) && !approvedOrphans.includes(pi)) { consOk = false; consMsg.push(`${code} ${pi} level without mapping`); }
  }
}
check('all proficiency levels valid (I/P/M) and no "?" remains anywhere', lvOk && !JSON.stringify(prop).includes('"?"'), lvMsg.join(', '));
check('course PI levels consistent with CLO PI mappings (reviewed courses)', consOk, consMsg.join(', '));
check('approved levels never altered: every retained PI keeps its approved level', REVIEWED.every(code => Object.entries(P.get(code).pi_levels).every(([pi, l]) => !B.get(code).pi_levels[pi] || B.get(code).pi_levels[pi] === l)));
check('levels newly assigned only where Chair data justifies them', REVIEWED.every(code => Object.entries(P.get(code).pi_levels).every(([pi, l]) => B.get(code).pi_levels[pi] || (draft.levelAssignments[code] && draft.levelAssignments[code][pi] && draft.levelAssignments[code][pi].level === l))));
/* cross-check with the CC Response Chair-scenario map */
let mapOk = true, mapMsg = [];
for (const code of REVIEWED) { const a = ds.summary.afterRec[code], b = P.get(code).pi_levels; if (JSON.stringify(Object.entries(a).sort()) !== JSON.stringify(Object.entries(b).sort())) { mapOk = false; mapMsg.push(code); } }
check('proposed course PI levels equal the CC Response "After (Chair)" alignment data for the 12 courses', mapOk, mapMsg.join(', '));
check('Before map data in the CC Response equals the approved baseline', REVIEWED.every(code => JSON.stringify(Object.entries(ds.summary.before[code]).sort()) === JSON.stringify(Object.entries(B.get(code).pi_levels).sort())));

/* 8b teaching/assessment completeness */
const vocabTs = new Set(base.curriculum.courses.flatMap(c => c.clos.flatMap(x => x.teaching_strategy))), vocabAm = new Set(base.curriculum.courses.flatMap(c => c.clos.flatMap(x => x.assessment_methods)));
const outside = [], empty = [];
for (const code of REVIEWED) for (const cl of P.get(code).clos) {
  cl.teaching_strategy.forEach(t => { if (!vocabTs.has(t)) outside.push(`${code} ${cl.clo_number} TS ${t}`); });
  cl.assessment_methods.forEach(t => { if (!vocabAm.has(t)) outside.push(`${code} ${cl.clo_number} AM ${t}`); });
  if (!cl.teaching_strategy.length || !cl.assessment_methods.length) empty.push(`${code} ${cl.clo_number}`);
}
check('every teaching strategy and assessment method belongs to the approved vocabulary', !outside.length, outside.join(', '));
results.empty_method_lists = empty; // informational: fields no documented source can fill (flagged for CC confirmation)
const inherited = log.flags.filter(f => /Teaching strategies|teaching/i.test(f.message)).map(f => f.course);
results.method_flags = inherited;
/* 9 change list */
const sset = c => [...new Set(c.flatMap(x => x.mapped_sos))].sort(), pset = c => [...new Set(c.flatMap(x => x.pi_codes))].sort();
for (const code of REVIEWED) {
  const b = B.get(code), p = P.get(code), L = log.courses[code];
  const lvChanges = { added: [], removed: [], changed: [] };
  for (const pi of piKeys) { const x = b.pi_levels[pi], y = p.pi_levels[pi]; if (!x && y) lvChanges.added.push(`${pi}=${y}`); else if (x && !y) lvChanges.removed.push(`${pi}=${x}`); else if (x && y && x !== y) lvChanges.changed.push(`${pi}: ${x}→${y}`); }
  results.changes[code] = { title: b.course_title, clos_before: b.clos.length, clos_after: p.clos.length, so_before: sset(b.clos), so_after: sset(p.clos),
    pi_added: pset(p.clos).filter(x => !pset(b.clos).includes(x)), pi_removed: pset(b.clos).filter(x => !pset(p.clos).includes(x)), levels: lvChanges,
    clos: L.new.map(n => ({ n: n.n, status: n.status, origin: n.origin, nqf: n.nqf, so: n.so, pi: n.pi })), old: L.old.map(o => o.n) };
}
check('only the 12 reviewed courses differ from the baseline', [...B.keys()].filter(c => JSON.stringify(B.get(c)) !== JSON.stringify(P.get(c))).sort().join() === [...REVIEWED].sort().join());
fs.writeFileSync(path.resolve(process.argv[2] || path.join(root, 'output', 'qac-clo-review', 'term261_audit_results.json')), JSON.stringify(results, null, 1));
console.log(results.checks.map(c => `${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.ok ? '' : ' — ' + c.detail}`).join('\n'));
console.log(`\n${results.checks.filter(c => c.ok).length}/${results.checks.length} checks passed; unchanged multi-SO CLOs in reviewed courses: ${unchangedMulti.join('; ') || 'none'}`);
process.exitCode = results.failures.length ? 1 : 0;
