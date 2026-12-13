#!/usr/bin/env node
/* Build data/curriculum_revision_term_261_to_262.json, the record behind the Term 261 to Term 262 revision report.
 *
 * Term 261 side: the frozen snapshot data/ee_curriculum_term261_approved_baseline.json.
 * Term 262 side: the frozen snapshot data/ee_curriculum_term262_approved.json, so later releases do not move the comparison.
 * Row pairing comes from the change log of build_term261_proposed_curriculum.js; justifications are below.
 * Usage: node scripts/build_curriculum_revision_term_261_to_262.js [--check] */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const OUT = path.join(root, 'data', 'curriculum_revision_term_261_to_262.json');
const TERM_262 = 'data/ee_curriculum_term262_approved.json';
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const before = read('data/ee_curriculum_term261_approved_baseline.json');
const after = read(TERM_262);
const qac = read('data/qac_clo_review_term_261.json').courses;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'revision-'));
execFileSync(process.execPath, [path.join(__dirname, 'build_term261_proposed_curriculum.js'), path.join(tmp, 'p.json'), path.join(tmp, 'log.json')], { stdio: 'ignore' });
const log = JSON.parse(fs.readFileSync(path.join(tmp, 'log.json'), 'utf8'));
fs.rmSync(tmp, { recursive: true, force: true });

// Justification of each row, keyed by course and Term 262 CLO number ('-n' for an omitted Term 261 CLO). They restate the
// Curriculum Committee review comments in formal wording, using final CLO numbers; "Term 261 CLO" marks an earlier number.
const JUSTIFICATIONS = {
  'EE 101': {
    '2.1': 'Makes the communication element (SO3) explicit; PI33 is added to match the presentation and demonstration assessments, which require adaptation to an audience.',
    '2.2': 'Wording and mapping (SO1, PI12) are retained. The updated simulation, laboratory and examination assessments provide measurable evidence of program development.',
    '2.3': '"Identify" is measurable and corresponds more directly to PI11 (identifying technical issues) than "examine".'
  },
  'EE 211': {
    '-1.2': 'SO3 was addressed only at introductory level in a course not selected for SO3 assessment. Device operation remains covered by CLOs 1.1 and 2.1.',
    '2.2': 'States a single measurable action and retains SO6. PI62 is removed because the outcome now focuses on verification and data analysis (PI63, PI64).'
  },
  'EE 231': {
    '1.1': 'Integrates sampling principles (Term 261 CLO 1.2) into the signals and systems outcome. Sampling remains assessed and SO1 (PI13) coverage is retained.',
    '2.1': 'Specifies time-domain methods, giving a measurable scope. SO6 is removed because the examination and homework assessments provide no laboratory evidence.',
    '2.2': 'Addresses Fourier-transform analysis as a distinct measurable outcome, separate from z-transform analysis (CLO 2.3). SO6 is addressed by CLO 2.4.',
    '2.3': 'Addresses z-transform analysis as a distinct measurable outcome. Its content is exchanged with CLO 2.2, so assessment records should follow the new numbering.',
    '2.4': 'Simulation-based investigation with engineering judgment aligns with SO6 (PI63, PI64). Independent learning (SO7) is addressed separately by CLO 2.5.',
    '2.5': 'Provides independently assessable SO7 evidence of independent learning, previously combined with the MATLAB programming outcome.'
  },
  'EE 312': {
    '1.1': 'SO1 is retained with PI13, assessed through examination items that apply circuit principles.',
    '2.1': 'Combines the analysis of BJT, FET and MOSFET amplifiers in one outcome consistent with course content. SO6 is addressed by CLO 2.2.',
    '2.2': 'Simulation-based performance evaluation provides a dedicated measurable outcome for SO6 (PI63, PI64).',
    '2.3': 'Corrects a typographical error. The SO2 design outcome is unchanged, with a minor assessment adjustment.'
  },
  'EE 322': {
    '1.1': 'Combines the architecture and memory outcomes to remove overlap. SO3 and SO7 are removed, as SO1 is the principal evidence and neither is selected for assessment in EE 322.',
    '2.1': 'A single SO2 mapping reflects the design nature of the outcome; other Student Outcomes are addressed by dedicated CLOs.',
    '2.2': 'Finite-state-machine control design is a design outcome under SO2. The mapping is reduced to the indicators supported by evidence (PI21 to PI24).',
    '2.3': 'HDL and RTL modelling is stated as a Skills outcome mapped to SO1 only.',
    '2.4': 'FPGA implementation and experimental testing align with SO6 (PI61 to PI64). SO2 remains addressed by CLOs 2.1 and 2.2.',
    '3.1': 'Provides dedicated SO4 assessment evidence on ethical and professional responsibility, previously dispersed across the design outcomes.'
  },
  'EE 332': {
    '1.1': '"Explain" replaces "recognize", making the knowledge outcome measurable. The SO1 mapping (PI11, PI12) is unchanged.',
    '2.1': 'Names the modelling methods assessed (transfer functions and block diagrams) and retains SO1 (PI13).',
    '2.2': 'Specifies numerical simulation as the source of SO6 evidence, making the outcome measurable.',
    '2.3': 'States stability and performance requirements, making the SO2 design outcome measurable and supporting the addition of PI23 (constraints).',
    '3.1': 'States a measurable analysis of stability and of time- and frequency-domain performance.'
  },
  'EE 351': {
    '1.1': 'Broadens the outcome to communication-system principles. It is mapped to PI11, consistent with a Knowledge outcome that requires explanation rather than problem solving.',
    '2.1': 'Combines Term 261 CLOs 2.1 and 2.3 into one signal-transmission outcome (SO1: PI12, PI13).',
    '2.2': 'Replaces the general problem-solving statement with analysis of AM and FM systems, reflecting the radio-system content of the course.',
    '2.3': 'Specifies simulation and laboratory (including SDR) measurements, which provide the experimental evidence required for SO6 (PI61 to PI64).',
    '2.4': 'SO2 (PI21 to PI24) is supported by the major design project, which addresses design constraints and applicable standards.',
    '2.5': 'Establishes teamwork, previously combined with design and communication, as a separate SO5 outcome.',
    '2.6': 'Establishes communication as a separate SO3 outcome covering both design and experimental results.'
  },
  'EE 305': {
    '2.1': 'Analysis of converter performance under operating conditions is more measurable than listing configurations; SO1 reflects its analytical nature.',
    '2.2': 'Groups DC-AC and AC-AC converter analysis to reduce repetition. SO1 replaces SO2 because the outcome requires analysis rather than design.',
    '2.3': 'Provides a dedicated, assessable design outcome under SO2, evidenced through the design project.',
    '2.4': 'Provides dedicated SO3 evidence through oral presentation and laboratory reports.',
    '-3.1': 'Its broad five-outcome mapping is replaced by focused CLOs for SO3 (CLO 2.4), SO5 (CLO 2.5) and SO6 (CLO 2.6). SO4 and SO7 are no longer mapped, as no supporting evidence was identified.',
    '2.5': 'Provides independently assessable laboratory evidence of teamwork (SO5).',
    '2.6': 'Retains the experimental core of Term 261 CLO 3.1 as a single-outcome CLO for SO6.'
  },
  'EE 304': {
    '-1.2': 'Transformers and machine operation are covered by the revised CLO 2.1.',
    '2.1': 'Uses a single measurable verb and includes transformers, preserving their coverage after removal of Term 261 CLO 1.2.',
    '2.2': 'Speed-control design is a measurable SO2 outcome and remains the only design outcome of the course.',
    '3.1': 'Uses a single measurable verb, assessed through application of new knowledge to engineering problems (SO7: PI71, PI72).'
  },
  'EE 403': {
    '1.1': 'Retained to preserve Knowledge-domain coverage of fundamental power-system concepts.',
    '-1.2': 'Equivalent-circuit modelling of transformers and transmission lines is assessed in CLOs 2.1 and 2.3.',
    '2.2': 'PI23 and PI24 are added, the course instructor having confirmed that the assessment covers design constraints and engineering standards.',
    '2.1': 'A single SO1 mapping reflects the analytical nature of per-phase and per-unit analysis; design is addressed by CLO 2.2.',
    '2.3': 'Line-performance evaluation is analytical and aligns with SO1 (PI11 to PI13); SO2 is addressed by CLO 2.2.',
    '3.1': 'Replaces technical communication with ethical and professional responsibility, consistent with the SO4 mapping (PI41, PI42).'
  },
  'EE 490': {
    '-2.3': 'Removes duplication with the broader communication outcome (CLO 2.3). SO3 (PI31, PI32) remains assessed through reports and presentations.',
    '2.3': 'Provides one communication outcome covering written, visual and oral methods, retaining SO3 (PI31 to PI33).',
    '2.4': 'Renumbered; content unchanged.'
  },
  'EE 492': {
    '1.1': 'Limited to SO1, consistent with a statement of academic understanding. Self-directed learning is addressed by CLO 2.2.',
    '1.2': '"Solve engineering problems in the workplace" is more measurable than the former statement and aligns with SO1.',
    '-2.2': 'Overlapped with CLO 1.2, and SO6 cannot be consistently demonstrated in every cooperative training placement.',
    '-2.3': 'Teamwork is addressed by the revised CLO 3.1 (SO5).',
    '2.2': 'Provides dedicated SO7 evidence (PI71, PI72) of self-directed learning during the placement.',
    '3.1': 'Maps the previously unmapped teamwork outcome to SO5 (PI51, PI52), assessed through employer evaluation.',
    '3.2': 'Wording is effectively unchanged; the SO4 mapping (PI41, PI42) is confirmed and assessed through employer evaluation.'
  }
};
// QAC proposals that were not implemented exactly as proposed, with the reason. CLO numbers are Term 262 unless marked.
const NOT_AS_PROPOSED = [
  { course: 'EE 403', proposal: 'Omit CLO 1.1.', decision: 'Not adopted', result: 'CLO 1.1 is retained.',
    reason: 'Without it, fundamental power-system concepts would lose all Knowledge-domain coverage.' },
  { course: 'EE 403', proposal: 'Move the independent-learning outcome (Term 261 CLO 3.2) from Values to Skills.', decision: 'Not adopted', result: 'It remains in Values as CLO 3.2.',
    reason: 'The outcome assesses independent, self-directed learning, which belongs to the Values, autonomy and responsibility domain.' },
  { course: 'EE 351', proposal: 'Reduce the SO1 outcomes to two.', decision: 'Not adopted', result: 'Three outcomes map to SO1 (CLOs 1.1, 2.1 and 2.2).',
    reason: 'Communication principles, signal and channel analysis, and AM and FM system analysis are distinct competencies.' },
  { course: 'EE 351', proposal: 'Map the teamwork outcome to PI51 and PI52.', decision: 'Not adopted (PI52)', result: 'CLO 2.5 maps to PI51 only.',
    reason: 'PI52 applies only if the project rubric assesses planning or leadership roles.' },
  { course: 'EE 304', proposal: 'CLO 2.1: "Analyze the parameters of various DC and AC machines."', decision: 'Adopted with changes', result: 'Transformers are added to the wording.',
    reason: 'Transformers would otherwise lose all coverage once Term 261 CLO 1.2 was omitted.' },
  { course: 'EE 351', proposal: 'Map the communication-principles outcome (CLO 1.1) to PI13.', decision: 'Adopted with changes', result: 'It is mapped to PI11.',
    reason: 'A Knowledge outcome explains rather than solves; PI13 is carried by CLOs 2.1 and 2.2.' },
  { course: 'EE 351', proposal: 'Keep two separate outcomes for signal analysis and for channel effects.', decision: 'Adopted with changes', result: 'They are combined into CLO 2.1.',
    reason: 'Both describe the same competency.' },
  { course: 'EE 351', proposal: 'Evaluate modulation techniques by "analytical, simulation, or laboratory methods".', decision: 'Adopted with changes', result: 'CLO 2.3 specifies simulation and laboratory (including SDR) measurements.',
    reason: 'SO6 requires experimental evidence; analytical evaluation belongs to the SO1 outcomes.' },
  { course: 'EE 351', proposal: 'The wording of the design and communication outcomes.', decision: 'Adopted with changes', result: 'CLOs 2.4 and 2.6 are expanded, with the proposed mappings.',
    reason: 'The design outcome now states requirements, constraints and standards; the communication outcome covers design and experimental results.' }
];
// Follow-up items for course instructors, in final CLO numbers.
const FOLLOW_UP = [
  'EE 322, CLO 3.1: confirm the teaching strategy and assessment methods, proposed from earlier records, including an explicit ethics case.',
  'EE 231 (CLO 2.5), EE 305 (CLOs 2.5 and 2.6) and EE 492 (CLO 2.2): verify the NQF domain of each new CLO.',
  'EE 351, CLOs 2.1 and 2.5: confirm the combined teaching and assessment methods, and apply an individual-contribution assessment for CLO 2.5.',
  'EE 351: verify the performance-indicator selections during implementation (PI61; PI11 and PI13 for CLO 2.2; and PI52, to be added only if planning or leadership roles are assessed).',
  'EE 305, CLO 1.1: the outcome still maps to two Student Outcomes; review the mapping in the next assessment cycle.'
];

// EE 403: the SO7 outcome stays in the Values domain (number 3.2), not Skills (2.4) as first recorded in the change log.
for (const e of log.courses['EE 403'].new) if (e.n === '2.4') e.n = '3.2';
const key = n => Number(n).toFixed(1);
const norm = s => String(s).replace(/\s+/g, ' ').trim();
const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const courseOf = (data, code) => data.curriculum.courses.find(c => c.course_code === code);
if (JSON.stringify(before.abet.student_outcomes) !== JSON.stringify(after.abet.student_outcomes)) throw new Error('the two terms define different Student Outcomes');
const clo = c => ({ number: key(c.clo_number), domain: c.nqf_domain, text: norm(c.clo_text), so: c.mapped_sos, pi: c.pi_codes });
function rowsFor(code) {
  const C = new Map(courseOf(before, code).clos.map(c => [key(c.clo_number), c]));
  const P = new Map(courseOf(after, code).clos.map(c => [key(c.clo_number), c]));
  const groups = [], used = new Set();
  for (const e of log.courses[code].new) {
    const p = P.get(e.n);
    if (!p) throw new Error(`${code}: CLO ${e.n} missing from the Term 262 curriculum`);
    const origin = String(e.origin);
    if (/split/.test(origin)) { groups.push({ kind: 'split', cur: [], next: [p], from: origin.replace(/ \(split\)/, '').split('/') }); continue; }
    if (e.status === 'new') { groups.push({ kind: 'new', cur: [], next: [p] }); continue; }
    const keys = origin.split('+');
    keys.forEach(k => { if (!C.has(k)) throw new Error(`${code}: Term 261 CLO ${k} missing`); used.add(k); });
    groups.push({ kind: keys.length > 1 ? 'merged' : null, cur: keys.map(k => C.get(k)), next: [p] });
  }
  for (const [k, c] of C) {
    if (used.has(k)) continue;
    const item = ((qac[code] && qac[code].existing) || []).find(x => x.id === k && x.action === 'OMIT');
    const merged = item && /merged with clo ?(\d\.\d)/i.exec(item.justification || '');
    const target = merged && groups.find(g => g.cur.length === 1 && key(g.cur[0].clo_number) === merged[1]);
    if (target) { target.cur.push(c); target.kind = 'merged'; } else groups.push({ kind: 'omitted', cur: [c], next: [] });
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
    const at = g.next.length ? key(g.next[0].clo_number) : `-${key(g.cur[0].clo_number)}`;
    const comment = (JUSTIFICATIONS[code] || {})[at] || '';
    if (!comment && g.kind !== 'unchanged') throw new Error(`${code}: no justification for ${at} (${g.kind})`);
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
    status: { review: 'Approved by the Department Curriculum Committee', note: 'These revisions are approved by the Department Curriculum Committee. Institutional approval fields are left blank where no formal record exists.' },
    source: { from: 'data/ee_curriculum_term261_approved_baseline.json', to: TERM_262 },
    totals: { courses: after.curriculum.courses.length, clos_before: count(before), clos_after: count(after), methods_changed_same_wording: methods },
    courses: codes.map(code => ({ code, title: courseOf(after, code).course_title, clos_before: courseOf(before, code).clos.length, clos_after: courseOf(after, code).clos.length, rows: rowsFor(code) })),
    unchanged_courses: after.curriculum.courses.filter(c => !codes.includes(c.course_code)).map(c => ({ code: c.course_code, title: c.course_title })),
    so_coverage: Object.keys({ ...was, ...now }).sort().map(so => ({ so, before: was[so] || 0, after: now[so] || 0 })),
    follow_up: FOLLOW_UP,
    not_as_proposed: NOT_AS_PROPOSED,
    // approved course-level PI proficiency levels of both terms, for the program heatmaps
    program_mapping: {
      student_outcomes: Object.fromEntries(Object.entries(after.abet.student_outcomes).map(([so, v]) => [so, v.pis])),
      courses: after.curriculum.courses.map(c => ({ code: c.course_code, title: c.course_title, required_or_elective: c.required_or_elective,
        before: courseOf(before, c.course_code).pi_levels || {}, after: c.pi_levels || {} }))
    }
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
