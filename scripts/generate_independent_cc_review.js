#!/usr/bin/env node
/* Generates a completed reviewer report ("Independent CC Academic Review") in the exact format produced by the
 * standalone tool's "Export My Review", so it imports into Compare Reviews. It never edits the standalone HTML.
 * Usage: node scripts/generate_independent_cc_review.js [out.html] */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const E = require(path.join(root, 'assets', 'clo-review-dashboard-engine.js'));
const Q = require('./qac_review_standalone/core.js');
const { buildDataset } = require('./build_qac_review_standalone.js');

const REVIEWER = 'Independent CC Academic Review';
const revise = {
  'EE304-1.2': 'Transformers and machine construction/operation are not covered by the updated CLOs (2.1 omits transformers); add transformers to CLO 2.1 or retain this CLO.',
  'EE403-1.1': 'With 1.1 and 1.2 both omitted, no Knowledge-domain CLO remains in the course; retain 1.1 or recast one remaining CLO as Knowledge.'
};
const comment = {
  'EE231-2.2': 'Z-transform and Fourier content swap between CLOs 2.2 and 2.3; acceptable provided assessment records follow the new numbering.',
  'EE403-3.2': 'Only the domain changes (values to skills); confirm it in the approved CLO table, as this record shows no wording or mapping change.',
  'EE492-2.3': 'Justification cites SO4, but teamwork is SO5 and is covered by revised CLO 3.1; omission is fine.'
};
const notes = {
  'EE351-P2': 'The recommendation says reduce SO1 CLOs to two, yet rows 1, 2 and 4 are all mapped to SO1; QAC to state which two remain.',
  'EE351-P3': 'Row 3 (AM/FM) has no SO/PI mapping; a mapping is needed before it can be adopted.',
  'EE351-3.2': 'State explicitly whether approved CLO 3.2 is replaced by rows 7 and 8.',
  'EE351-2.1': 'State whether approved CLOs 2.1 and 2.2 are retained, merged into rows 2–3, or dropped.'
};

const ds = buildDataset();
const ids = Q.proposals(ds).map(p => p.item.id);
const decisions = {};
for (const id of ids) decisions[id] = { decision: revise[id] ? 'revision' : 'accept', comment: revise[id] || comment[id] || '' };
const out = path.resolve(process.argv[2] || path.join(root, 'output', 'qac-clo-review', 'QAC_CLO_Review_Independent_CC_Academic_Review_2026-12-09.html'));
const html = Q.reportHtml(E, ds, { reviewer: REVIEWER, reviewDate: '2026-12-09', exportedAt: new Date().toISOString(), decisions, notes }, fs.readFileSync(path.join(__dirname, 'qac_review_standalone', 'app.css'), 'utf8'));
const back = Q.parseReport(ds, html);
if (back.error) throw new Error(back.error);
fs.writeFileSync(out, html, 'utf8');
const t = Q.tally(ds, back.record.decisions);
console.log(`${out}\n${ids.length} decisions: ${t.accept} accept, ${t.reject} reject, ${t.revision} revision, ${t.undecided} undecided; ${Object.keys(back.record.notes).length} clarification comments; dataset ${ds.datasetId}`);
