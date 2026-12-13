#!/usr/bin/env node
/* Builds data/ee_curriculum_term261_proposed.json: the approved curriculum with the Curriculum Committee's proposed
 * CLO modifications (Chair's resolution) applied to the 12 reviewed courses. The approved data/ee_curriculum.json and the
 * QAC source files are only read. All other courses are copied byte-for-byte (the output is spliced into the original
 * text; only the 12 reviewed course objects are re-serialised).
 * Usage: node scripts/build_term261_proposed_curriculum.js [out.json] [change-log.json] */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const E = require(path.join(root, 'assets', 'clo-review-dashboard-engine.js'));
const { buildDataset } = require('./build_qac_review_standalone.js');

const OUT = path.resolve(process.argv[2] || path.join(root, 'data', 'ee_curriculum_term261_proposed.json'));
const LOG = path.resolve(process.argv[3] || path.join(root, 'output', 'qac-clo-review', 'term261_change_log.json'));
const DOMAINS = ['Knowledge', 'Skills', 'Values'];
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '');
const uniq = a => [...new Set(a)];
const keyOf = n => (typeof n === 'number' ? n.toFixed(1) : String(n));

const rawText = read('data/ee_curriculum_term261_approved_baseline.json'); // identical to data/ee_curriculum.json until promotion
const curriculum = JSON.parse(rawText);
const draft = JSON.parse(read('data/chair_review_term_261.json'));
const additional = JSON.parse(read('data/additional_clo_review_term_261.json')).courses;
const qacSource = JSON.parse(read('data/qac_clo_review_term_261.json')).courses;
const ds = buildDataset(draft);
const piDef = curriculum.abet.performance_indicators, soDef = curriculum.abet.student_outcomes;
const piList = Object.keys(piDef);
const soOfPi = pi => Object.keys(soDef).find(so => soDef[so].pis.includes(pi));
const baseByCode = new Map(curriculum.curriculum.courses.map(c => [c.course_code, c]));

/* Decisions that are not simply "apply the QAC proposal" (all documented in the report). */
const DOMAIN_OVERRIDE = { 'EE403-3.2': 'Skills' }; // QAC justification "should be under skills, not values"; Chair: reclassification accepted, to be confirmed
const TEXT_FIX = { 'EE312-2.3': t => t.replace('Tranmsission', 'Transmission') }; // Chair comment: correct the typo
const newDomain = so => (so === 'SO4' ? 'Values' : 'Skills'); // Chair's NQF principle: only ethics/responsibility outcomes are Values

/* How the approved program classifies single-SO CLOs, per SO (evidence for NQF domains the QAC did not state). */
const conventions = {};
for (const c of curriculum.curriculum.courses) for (const cl of c.clos) if (cl.mapped_sos.length === 1) { const t = (conventions[cl.mapped_sos[0]] = conventions[cl.mapped_sos[0]] || {}); t[cl.nqf_domain] = (t[cl.nqf_domain] || 0) + 1; }
const conventionText = so => `approved program CLOs mapped only to ${so}: ${Object.entries(conventions[so] || {}).map(([d, n]) => `${n} ${d}`).join(', ')}`;

const log = { generated_by: 'scripts/build_term261_proposed_curriculum.js', courses: {}, proposals: [], flags: [], assumptions: [] };
const flag = (code, msg) => log.flags.push({ course: code, message: msg });

const shape = (c, origin) => ({ origin, nqf: c.nqf_domain, text: c.clo_text, so: [...c.mapped_sos], pi: [...c.pi_codes], ts: [...c.teaching_strategy], am: [...c.assessment_methods] });
const finalRecord = (rec, out) => ({ nqf_domain: rec.nqf, clo_text: rec.text, mapped_sos: rec.so, pi_codes: rec.pi, teaching_strategy: rec.ts, assessment_methods: rec.am, ...(out || {}) });

function proposalLog(id, course, outcome, detail) { log.proposals.push({ id, course, outcome, detail }); }

/* ---------- courses reviewed by the QAC with per-CLO items (10 courses) ---------- */
function applyQacCourse(dsCourse) {
  const code = dsCourse.code, base = baseByCode.get(code), prefix = E.codeKey(code);
  const byKey = new Map(dsCourse.items.map(i => [i.key, i]));
  const out = [];
  for (const c of base.clos) {
    const key = keyOf(c.clo_number), item = byKey.get(key), id = `${prefix}-${key}`;
    const rec = shape(c, key);
    if (!item) { out.push({ ...rec, status: 'unchanged' }); continue; }
    const dec = draft.items[id], chairRec = dec.rec || null;
    if (!['accept', 'revision', 'reject'].includes(dec.decision)) throw new Error(`${id}: no decision`);
    if (dec.decision === 'reject') { out.push({ ...rec, status: 'unchanged' }); proposalLog(id, code, 'rejected: approved CLO retained', dec.comment); continue; }
    if (item.action === 'OMIT') {
      if (dec.decision === 'accept') { proposalLog(id, code, 'omitted (accepted)', dec.comment); continue; }
      out.push({ ...rec, status: 'retained (Chair revision: omission not accepted)' });
      proposalLog(id, code, 'retained: Chair requested revision of the omission', dec.comment);
      continue;
    }
    const p = item.proposed, r = { ...rec, status: 'modified' };
    r.text = p.text; r.so = [...p.so]; r.pi = [...p.pi];
    if (item.specified.ts) r.ts = [...p.ts];
    if (item.specified.am) r.am = [...p.am];
    let outcome = 'applied as proposed by QAC';
    if (dec.decision === 'revision') {
      outcome = 'applied with the Chair\'s recommended alternative';
      if (chairRec && chairRec.text) r.text = chairRec.text;
      if (chairRec && chairRec.so) { r.so = [...chairRec.so]; r.pi = [...chairRec.pi]; }
    }
    if (TEXT_FIX[id]) { const t = TEXT_FIX[id](r.text); if (t !== r.text) { r.text = t; outcome += '; spelling corrected per Chair comment'; } }
    if (DOMAIN_OVERRIDE[id]) { r.nqf = DOMAIN_OVERRIDE[id]; outcome += `; NQF domain ${c.nqf_domain} → ${r.nqf} (per QAC justification, Chair to confirm)`; flag(code, `CLO ${key}: NQF domain changed ${c.nqf_domain} → ${r.nqf} on the basis of the QAC justification only ("should be under skills, not values"); no other change is stated. Conflicting evidence: ${conventionText('SO7')}, and the NQF alignment data lists self-development/lifelong learning under Values. CC to confirm; if not confirmed, revert this CLO to Values (it would then be CLO 3.2 again).`); }
    out.push(r);
    proposalLog(id, code, outcome, dec.comment);
  }
  for (const item of dsCourse.items.filter(i => i.action === 'NEW')) {
    const dec = draft.items[item.id], p = item.proposed;
    if (dec.decision === 'reject') { proposalLog(item.id, code, 'rejected: CLO not added', dec.comment); continue; }
    // The review engine drops the teaching/assessment lists of NEW CLOs, so they are read from the QAC source record itself.
    const src = qacSource[code].new.find(n => n.id === item.key);
    const so = p.so[0], r = { origin: item.key, nqf: newDomain(so), text: p.text, so: [...p.so], pi: [...p.pi], ts: [...(src.teaching || [])], am: [...(src.assessment || [])], status: 'new' };
    out.push(r);
    proposalLog(item.id, code, `added as proposed by QAC; NQF domain ${r.nqf} assigned (not stated in the QAC record)`, dec.comment);
    flag(code, `New CLO ${item.key} (${so}): the QAC record states no NQF domain. "${r.nqf}" was assigned from the CLO wording under the Chair's principle (SO4 ethics = Values; competencies such as applying, collaborating and investigating = Skills). Conflicting evidence: ${conventionText(so)}. CC to confirm.`);
  }
  return out;
}

/* ---------- EE 322: submission is a replacement list; correspondence only where stated ---------- */
function applyEE322() {
  const code = 'EE 322', base = baseByCode.get(code), prefix = 'EE322', review = additional[code];
  const approved = new Map(base.clos.map(c => [keyOf(c.clo_number), c]));
  const out = [];
  for (const row of review.proposed) {
    const parts = row.matches.map(k => approved.get(k)), pid = row.matches.length > 1 ? row.matches.join('+') : row.matches.length ? row.matches[0] : `N${row.row}`;
    const id = `${prefix}-${pid}`, dec = draft.items[id];
    if (!dec) throw new Error(`${id}: not a decision item`);
    const r = { origin: row.matches.join('+') || `N${row.row}`, nqf: cap(row.domain), text: row.text, so: [...row.so], pi: [...row.pi], status: row.matches.length > 1 ? 'merged' : row.matches.length ? 'modified' : 'new' };
    if (parts.length) { r.ts = uniq(parts.flatMap(c => c.teaching_strategy)); r.am = uniq(parts.flatMap(c => c.assessment_methods)); }
    else if (id === 'EE322-N6') {
      // PROPOSED, for instructor confirmation. The submission states no methods. Taken from documented records only: the approved
      // design CLOs 2.1/2.2 carried SO4 (PI41, PI42) with case-based discussion and were assessed through the design project,
      // homework and major/final exams; the alignment evidence layer names report, exam and design-project evidence for SO4.
      // Laboratory assessments are not carried over: they evidence the technical outcomes, not ethical judgement.
      r.ts = ['Case-Based Learning and Technical Discussion'];
      r.am = ['Design Project Assignment', 'Homework and Classwork Assignments', 'Major and Final Exams'];
    } else { r.ts = []; r.am = []; }
    out.push(r);
    const outcome = r.status === 'merged' ? `merged (approved ${row.matches.join(' + ')}); applied as submitted` : r.status === 'new' ? 'added as submitted; NQF domain from the submission' : 'applied as submitted';
    proposalLog(id, code, outcome + (r.nqf !== (parts[0] && parts[0].nqf_domain) && parts.length ? `; NQF domain ${parts[0].nqf_domain} → ${r.nqf} (stated in the submission)` : ''), dec.comment);
  }
  flag(code, 'Teaching strategies and assessment methods are not stated by the submission. Modified CLOs keep their approved lists; the merged CLO 1.1 takes the union of its two parents. New SO4 CLO 3.1: PROPOSED lists (Case-Based Learning and Technical Discussion; Design Project Assignment, Homework and Classwork Assignments, Major and Final Exams), derived from how the approved design CLOs 2.1/2.2 evidenced SO4 until now. EE 322 is an SO4 assessment course, so the instructor must confirm these, including an explicit ethics case and criterion in the design project or exam.');
  return out;
}

/* ---------- EE 351: Chair's reconciled seven-CLO structure ---------- */
function applyEE351() {
  const code = 'EE 351', base = baseByCode.get(code), res = draft.resolution[code];
  const A = new Map(base.clos.map(c => [keyOf(c.clo_number), c]));
  const union = (...ks) => ({ ts: uniq(ks.flatMap(k => A.get(k).teaching_strategy)), am: uniq(ks.flatMap(k => A.get(k).assessment_methods)) });
  const inter = (a, b) => ({ ts: A.get(a).teaching_strategy.filter(x => A.get(b).teaching_strategy.includes(x)), am: A.get(a).assessment_methods.filter(x => A.get(b).assessment_methods.includes(x)) });
  const lineage = { '1.1': union('1.1'), '2.1': union('2.1', '2.3'), '2.2': union('2.2'), '2.3': union('2.4'), '2.4': union('3.1'), '2.5': inter('3.1', '3.2'), '2.6': union('3.2') };
  const origin = { '1.1': '1.1', '2.1': '2.1+2.3', '2.2': '2.2', '2.3': '2.4', '2.4': '3.1', '2.5': '3.1/3.2 (split)', '2.6': '3.2' };
  const status = { '1.1': 'modified', '2.1': 'merged', '2.2': 'modified', '2.3': 'modified', '2.4': 'modified', '2.5': 'new (split)', '2.6': 'modified' };
  const out = res.final.map(f => {
    if (f.so.length !== 1) throw new Error('EE 351 final CLO must map to one SO');
    return { origin: origin[f.num], fixedNumber: f.num, nqf: f.nqf, text: f.text, so: [...f.so], pi: [...f.pi, ...f.cond], ts: lineage[f.num].ts, am: lineage[f.num].am, status: status[f.num] };
  });
  // the three decision items and the seven clarification entries
  for (const [id, o] of [['EE351-1.1', 'applied with the Chair\'s alternative (final CLO 1.1: QAC wording, SO1 PI11 instead of PI13)'], ['EE351-2.4', 'applied with the Chair\'s alternative (final CLO 2.3: simulation and laboratory/SDR measurements, SO6 PI61–64)'], ['EE351-3.1', 'applied as proposed by QAC: SO2 PI21–PI24 (final CLO 2.4; Chair\'s wording refinement adopted)']]) proposalLog(id, code, o, draft.items[id].comment);
  log.clarifications = Object.entries(draft.notes).map(([id, text]) => ({ id, resolution: text }));
  flag(code, 'Teaching strategies and assessment methods: CLOs 1.1, 2.2, 2.3, 2.4 and 2.6 keep the lists of the approved CLOs they continue (1.1, 2.2, 2.4, 3.1, 3.2). Two lists are constructed, not approved: CLO 2.1 = union of approved 2.1 and 2.3; CLO 2.5 (teamwork, split from 3.1/3.2) = methods common to approved 3.1 and 3.2. CC to confirm both, and to add an individual-contribution assessment for CLO 2.5.');
  flag(code, 'PI52 (SO5), PI61 (SO6) and the PI11/PI13 mapping of CLO 2.2 are carried as the Chair proposed and remain to be confirmed (see the Chair\'s review).');
  return out;
}

/* ---------- assemble ---------- */
function numberClos(code, recs) {
  const fixed = recs.every(r => r.fixedNumber);
  const out = [];
  if (fixed) { for (const r of recs) out.push({ ...r, number: Number(r.fixedNumber) }); return out; }
  for (let d = 0; d < 3; d++) {
    const group = recs.filter(r => DOMAINS.indexOf(r.nqf) === d);
    const rank = r => (r.status === 'new' ? 2 : (r.baseNqf ? 0 : 0));
    // approved CLOs staying in their domain first (original order), then CLOs moved in from another domain, then new CLOs
    const stay = group.filter(r => r.status !== 'new' && r.fromNqf === r.nqf), moved = group.filter(r => r.status !== 'new' && r.fromNqf !== r.nqf), fresh = group.filter(r => r.status === 'new');
    [...stay, ...moved, ...fresh].forEach((r, i) => { if (i >= 9) throw new Error(`${code}: more than nine CLOs in a domain`); out.push({ ...r, number: Number(`${d + 1}.${i + 1}`) }); });
  }
  return out;
}

const changed = new Map();
for (const dsCourse of ds.courses) {
  const code = dsCourse.code, base = baseByCode.get(code);
  const recs = code === 'EE 351' ? applyEE351() : code === 'EE 322' ? applyEE322() : applyQacCourse(dsCourse);
  // remember the domain each surviving CLO came from (for stable numbering)
  const baseDomain = new Map(base.clos.map(c => [keyOf(c.clo_number), c.nqf_domain]));
  for (const r of recs) r.fromNqf = baseDomain.get(String(r.origin).split(/[+/ ]/)[0]) || r.nqf;
  const numbered = numberClos(code, recs);
  const newClos = numbered.map(r => ({ clo_number: r.number, nqf_domain: r.nqf, clo_text: r.text, mapped_sos: r.so, pi_codes: r.pi, teaching_strategy: r.ts, assessment_methods: r.am }));

  // course-level PI levels: approved level kept for every PI that stays supported; assigned level for newly supported PIs
  const approvedLv = base.pi_levels || {}, assigned = (draft.levelAssignments || {})[code] || {};
  const supported = new Set(newClos.flatMap(c => c.pi_codes)), baseSupported = new Set(base.clos.flatMap(c => c.pi_codes));
  const lv = {}, newlyAssigned = {};
  for (const pi of piList) {
    if (supported.has(pi)) {
      if (approvedLv[pi]) lv[pi] = approvedLv[pi];
      else if (assigned[pi]) { lv[pi] = assigned[pi].level; newlyAssigned[pi] = assigned[pi]; }
      else throw new Error(`${code} ${pi}: newly mapped PI without an approved or assigned level`);
    } else if (approvedLv[pi] && !baseSupported.has(pi)) lv[pi] = approvedLv[pi]; // approved level not tied to any approved CLO: carried through unchanged
  }
  const course = JSON.parse(JSON.stringify(base));
  course.clos = newClos;
  course.pi_levels = lv;
  changed.set(code, course);

  const oldClos = base.clos.map(c => ({ n: keyOf(c.clo_number), nqf: c.nqf_domain, so: c.mapped_sos, pi: c.pi_codes, text: c.clo_text }));
  log.courses[code] = { ...(log.courses[code] || {}), title: base.course_title, old: oldClos, new: numbered.map(r => ({ n: r.number.toFixed(1), origin: r.origin, status: r.status, nqf: r.nqf, so: r.so, pi: r.pi, text: r.text, ts: r.ts, am: r.am })),
    levels: { before: approvedLv, after: lv, assigned: newlyAssigned } };
}

/* ---------- splice into the original text so that untouched courses stay byte-identical ---------- */
function objectRange(text, from) { // from: index of '{'
  let depth = 0, inStr = false;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return [from, i + 1];
  }
  throw new Error('unbalanced JSON');
}
let result = rawText;
const edits = [];
for (const [code, course] of changed) {
  const m = new RegExp(`"course_code":\\s*"${code}"`).exec(rawText);
  if (!m) throw new Error(`course ${code} not found`);
  const start = rawText.lastIndexOf('{', m.index);
  const [s, e] = objectRange(rawText, start);
  const lineStart = rawText.lastIndexOf('\n', s) + 1, indent = rawText.slice(lineStart, s);
  const body = JSON.stringify(course, null, 2).split('\n').map((l, i) => (i ? indent + l : l)).join('\r\n');
  edits.push([s, e, body]);
}
edits.sort((a, b) => b[0] - a[0]).forEach(([s, e, body]) => { result = result.slice(0, s) + body + result.slice(e); });

fs.writeFileSync(OUT, result, 'utf8');
fs.mkdirSync(path.dirname(LOG), { recursive: true });
fs.writeFileSync(LOG, JSON.stringify(log, null, 1), 'utf8');
console.log(`wrote ${OUT}\n${log.proposals.length} proposal records · ${log.flags.length} flags · ${changed.size} courses re-serialised`);
