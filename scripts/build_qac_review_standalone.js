#!/usr/bin/env node
/* Build the offline, single-file QAC CLO review tool.
 * Usage: node scripts/build_qac_review_standalone.js [out.html]
 * Reads data/ee_curriculum_term261_approved_baseline.json (frozen), data/qac_clo_review_term_261.json (QAC submissions) and
 * data/additional_clo_review_term_261.json (EE 322 / EE 351), all read-only. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const E = require(path.join(root, 'assets', 'clo-review-dashboard-engine.js'));
const Q = require('./qac_review_standalone/core.js');
const { buildSummary } = require('./qac_review_standalone/summary.js');
const ACTION = { MODIFY: 'Modify', OMIT: 'Omit', NEW: 'New CLO', MERGE: 'Merge' };

/* An additional submission is a replacement CLO list; the extractor records which approved CLOs each row replaces. */
function additionalCourse(baseCourse, review) {
  const code = baseCourse.course_code, prefix = E.codeKey(code);
  const approved = new Map(E.buildCourse(baseCourse, { existing: [], new: [] }).items.map(i => [i.key, { key: i.key, nqf: i.nqf, ...i.base }]));
  const take = key => { if (!approved.has(key)) throw new Error(`${code}: unknown approved CLO ${key}`); return approved.get(key); };
  const union = (parts, f) => [...new Set(parts.flatMap(p => p[f]))];
  const items = [], context = [], used = [];
  const common = { source: 'additional', justification: '' };
  for (const row of review.proposed) {
    const parts = row.matches.map(take);
    used.push(...row.matches);
    const given = { text: row.text, so: row.so, pi: row.pi, ts: [], am: [] }; // the submission states no methods
    const extra = { ...common, nqf: row.domain, basis: row.basis || '', flag: row.flag || '', specified: { ts: false, am: false } };
    if (parts.length > 1) {
      const key = row.matches.join('+');
      items.push({ ...extra, id: `${prefix}-${key}`, key, label: `CLO ${row.matches.join(' + ')} → one CLO`, action: 'MERGE', actionLabel: 'Merge',
        parts, current: { text: parts.map(p => p.text).join(' '), so: union(parts, 'so'), pi: union(parts, 'pi'), ts: union(parts, 'ts'), am: union(parts, 'am') }, proposed: given });
    } else if (parts.length === 1) {
      const b = parts[0];
      if (E.norm(b.text) === E.norm(given.text) && b.nqf.toLowerCase() === row.domain.toLowerCase() && E.sameSet(b.so, given.so) && E.sameSet(b.pi, given.pi)) { context.push(b); continue; }
      items.push({ ...extra, id: `${prefix}-${b.key}`, key: b.key, label: `CLO ${b.key}`, action: 'MODIFY', actionLabel: 'Modify',
        currentNqf: b.nqf, current: { text: b.text, so: b.so, pi: b.pi, ts: b.ts, am: b.am }, proposed: { ...given, ts: b.ts, am: b.am } });
    } else if (row.basis) { // the recommendations introduce this CLO outright
      items.push({ ...extra, id: `${prefix}-N${row.row}`, key: `N${row.row}`, label: `Proposed CLO (row ${row.row})`, action: 'NEW',
        actionLabel: 'New CLO', current: null, proposed: given });
    }
  }
  // Comment-only entries: no correspondence is stated, so no decision about omission or addition is asked for.
  const confirm = (review.to_confirm || []).map(group => ({
    title: group.title, note: group.note,
    entries: [
      ...group.approved.map(key => { const b = take(key); used.push(key); return { id: `${prefix}-${b.key}`, label: `Approved CLO ${b.key}`, side: 'approved', ...b }; }),
      ...group.rows.map(n => {
        const row = review.proposed.find(r => r.row === n);
        return { id: `${prefix}-P${n}`, label: `Proposed table, row ${n}`, side: 'proposed', text: row.text, nqf: row.domain, so: row.so, pi: row.pi, ts: [], am: [], flag: row.flag };
      })
    ]
  }));
  if (used.length !== approved.size || new Set(used).size !== approved.size) throw new Error(`${code}: every approved CLO must be accounted for exactly once`);
  const so1Rows = (review.so1_rows || []).map(n => { const r = review.proposed.find(x => x.row === n); return { row: n, text: r.text, so: r.so, pi: r.pi }; });
  return { code, title: baseCourse.course_title, reviewer: review.reviewer, reviewDate: '', source: 'additional',
    recommendations: review.recommendations, notes: review.notes, items, context,
    ...(confirm.length ? { confirm } : {}), ...(so1Rows.length ? { so1Rows } : {}) };
}

/** Optional reviewer-prepared copy: validates a draft review (decisions, comments, recommended mappings) against the dataset. */
function chairSection(ds, draft) {
  const ids = new Set(Q.proposals(ds).map(p => p.item.id)), noted = new Set(Q.confirmEntries(ds).map(x => x.entry.id));
  const decisions = {}, recs = {};
  for (const id of ids) {
    const v = draft.items[id];
    if (!v || !Q.DECISIONS[v.decision]) throw new Error(`Draft review: no valid decision for ${id}`);
    if (!(v.comment || '').trim()) throw new Error(`Draft review: ${id} needs an explanation`);
    decisions[id] = { decision: v.decision, comment: v.comment || '' };
    if (v.rec) recs[id] = v.rec;
  }
  for (const id of Object.keys(draft.items)) if (!ids.has(id)) throw new Error(`Draft review: unknown item ${id}`);
  for (const id of Object.keys(draft.notes)) if (!noted.has(id)) throw new Error(`Draft review: unknown clarification item ${id}`);
  for (const id of noted) if (!(draft.notes[id] || '').trim()) throw new Error(`Draft review: clarification item ${id} needs a resolution comment`);
  for (const [code, r] of Object.entries(draft.resolution || {})) for (const f of r.final) if (f.so.length !== 1) throw new Error(`${code}: final CLO ${f.num} must map to exactly one SO`);
  return { reviewer: draft.reviewer, statement: draft.statement, position: draft.position, positionNote: draft.positionNote, observations: draft.observations || [], soRule: draft.soRule, decisions, notes: draft.notes, recs, resolution: draft.resolution || {} };
}

function buildDataset(draft) {
  const curriculum = JSON.parse(read('data/ee_curriculum_term261_approved_baseline.json')); // frozen approved baseline the QAC reviewed
  const qac = JSON.parse(read('data/qac_clo_review_term_261.json'));
  const byCode = new Map(curriculum.curriculum.courses.map(c => [c.course_code, c]));
  const courses = Object.entries(qac.courses).map(([code, review]) => {
    const course = E.buildCourse(byCode.get(code), review);
    // Every reviewed CLO must exist in the approved data; an unmatched id would silently drop a proposal.
    const keys = new Set(course.items.map(i => i.key));
    for (const r of [...review.existing, ...review.new]) if (!keys.has(r.id)) throw new Error(`${code}: QAC CLO ${r.id} not matched`);
    return {
      code, title: course.title, reviewer: review.reviewer, reviewDate: review.review_date,
      items: course.items.filter(E.needsDecision).map(i => ({
        id: `${E.codeKey(code)}-${i.key}`, key: i.key, label: i.kind === 'new' ? `New CLO ${i.key.slice(1)}` : `CLO ${i.key}`,
        action: i.action, actionLabel: ACTION[i.action], current: i.base, proposed: i.qac, specified: i.specified, justification: i.justification
      })),
      context: course.items.filter(i => !E.needsDecision(i)).map(i => ({ key: i.key, ...i.base }))
    };
  });
  const extra = JSON.parse(read('data/additional_clo_review_term_261.json'));
  for (const [code, review] of Object.entries(extra.courses)) {
    if (courses.some(c => c.code === code)) throw new Error(`${code} already has a QAC submission`);
    courses.push(additionalCourse(byCode.get(code), review));
  }
  courses.sort((a, b) => a.code.localeCompare(b.code));
  const datasetId = crypto.createHash('sha256').update(JSON.stringify(courses)).digest('hex').slice(0, 16);
  const outcomes = Object.entries(curriculum.abet.student_outcomes).map(([so, d]) => ({ so, statement: d.statement, pis: d.pis.map(pi => ({ pi, statement: curriculum.abet.performance_indicators[pi].statement })) }));
  // Presentation-only summary (CLO comparison tables, program alignment): kept outside `courses`, so it never affects datasetId.
  const recs = draft ? Object.fromEntries(Object.entries(draft.items).filter(([, v]) => v.rec).map(([k, v]) => [k, v.rec])) : null;
  const finals = draft ? Object.fromEntries(Object.entries(draft.resolution || {}).map(([code, r]) => [code, { clos: r.final.map(f => ({ so: f.so, pi: [...f.pi, ...f.cond] })), pending: [...new Set(r.final.flatMap(f => f.cond))] }])) : null;
  const summary = buildSummary(E, curriculum, qac, extra, { courses }, recs, finals, draft ? draft.levelAssignments : null);
  const ds = { term: '261', datasetId, courses, outcomes, summary };
  if (draft) ds.chair = chairSection(ds, draft);
  return ds;
}

function buildHtml(ds) {
  const css = read('scripts/qac_review_standalone/app.css') + (ds.chair ? '\n' + read('scripts/qac_review_standalone/chair.css') : '');
  const scripts = ['assets/clo-review-dashboard-engine.js', 'scripts/qac_review_standalone/core.js', 'scripts/qac_review_standalone/app.js'].map(read);
  for (const s of scripts) if (/<\/script|<!--/i.test(s)) throw new Error('A script contains a sequence that would break inlining.');
  const defs = ds.outcomes.map(o => `<p><strong>${o.so}</strong> ${Q.esc(o.statement)}</p><ul>${o.pis.map(p => `<li><strong>${p.pi}</strong> ${Q.esc(p.statement)}</li>`).join('')}</ul>`).join('');
  const total = Q.proposals(ds).length, toConfirm = Q.confirmEntries(ds).length;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${ds.chair ? 'Curriculum Committee Response to QAC CLO Review — Term ' + ds.term : 'QAC CLO Review — Term ' + ds.term}</title>
<style id="app-style">${css}</style>
</head>
<body>
<main>
<header class="no-print">
  <h1>${ds.chair ? 'Curriculum Committee Response to QAC CLO Review — Term ' + ds.term : 'CLO Proposals — Curriculum Committee Review, Term ' + ds.term}</h1>
  <p class="muted">Electrical Engineering · ${ds.courses.length} courses · ${total} proposed changes to decide · ${toConfirm} items to confirm (comment only) · dataset version ${ds.datasetId} · works offline</p>
  <p id="status" role="status" aria-live="polite"></p>
</header>
<noscript><div class="warn">JavaScript is required. Open this file in Chrome, Edge or Safari.</div></noscript>

<section id="reviewBar" class="no-print">
  ${ds.chair ? '<details class="tools"><summary>Reviewer, draft saving and export tools</summary>' : ''}<div class="bar">
    <div class="row"><label for="reviewer"><strong>Reviewer name</strong></label><input type="text" id="reviewer" autocomplete="off" placeholder="Your name"></div>
    <div class="row"><button type="button" class="primary" id="exportReport">Export My Review</button><button type="button" id="saveDraft">Save draft file</button><label class="filebtn">Load draft file<input type="file" id="loadDraft" accept=".json,application/json"></label><button type="button" id="fresh">${ds.chair ? 'Restore Chair’s draft' : 'Start fresh'}</button></div>
    <p class="muted" id="saveState"></p>
    <progress id="progressBar" value="0" max="${total}"></progress>
    <div id="progressText"></div>
    <details><summary id="openSummary"></summary><div id="openList"></div></details>
  </div>${ds.chair ? '</details>' : ''}
  <details><summary>SO and PI definitions</summary>${defs}</details>
</section>
<nav id="tabs" class="tabs no-print" role="tablist" aria-label="Overview, courses and comparison"></nav>

<section id="mine">
  <div id="panel" class="panel" role="tabpanel"></div>
  <div class="row no-print"><button type="button" id="prev">← Previous course</button><button type="button" id="next">Next course →</button></div>
</section>

<div id="printArea" class="print-only"></div>

<section id="compare" hidden>
  <div class="bar no-print">
    <p>Import the two reports produced by <em>Export My Review</em>. This does not change your own review.</p>
    <div class="row"><label class="filebtn">Reviewer A report<input type="file" id="file-a" accept=".html,text/html"></label><span id="info-a" aria-live="polite"></span></div>
    <div class="row"><label class="filebtn">Reviewer B report<input type="file" id="file-b" accept=".html,text/html"></label><span id="info-b" aria-live="polite"></span></div>
    <div class="row"><button type="button" class="primary" id="print" disabled>Print dispute summary</button></div>
  </div>
  <div id="result"></div>
</section>
</main>
<script type="application/json" id="dataset">${Q.jsonForHtml(ds)}</script>
${scripts.map(s => `<script>\n${s}</script>`).join('\n')}
</body>
</html>
`;
}

if (require.main === module) {
  const out = path.resolve(process.argv[2] || path.join(root, 'output', 'qac-clo-review', 'QAC_CLO_Review_Term261.html'));
  const ds = buildDataset();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buildHtml(ds), 'utf8');
  const all = Q.proposals(ds);
  console.log(`Built ${out}`);
  console.log(`dataset ${ds.datasetId} · ${ds.courses.length} courses · ${Q.confirmEntries(ds).length} to confirm · ${all.length} proposals (` +
    Object.keys(ACTION).map(a => `${all.filter(p => p.item.action === a).length} ${ACTION[a]}`).join(', ') + `) · ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
}
module.exports = { buildDataset, buildHtml };
