#!/usr/bin/env node
/* Builds the Chair's draft review: the standalone review tool with the Chair's draft decisions, comments and recommended
 * mappings pre-filled (data/chair_review_term_261.json). The blank original (QAC_CLO_Review_Term261.html) is never touched.
 * Usage: node scripts/build_chair_review.js [out.html] */
const fs = require('fs'), path = require('path');
const { buildDataset, buildHtml } = require('./build_qac_review_standalone.js');
const root = path.join(__dirname, '..');
const draft = JSON.parse(fs.readFileSync(path.join(root, 'data', 'chair_review_term_261.json'), 'utf8'));
const out = path.resolve(process.argv[2] || path.join(root, 'output', 'qac-clo-review', 'CC_Response_QAC_CLO_Review_Term261.html'));
const ds = buildDataset(draft);
fs.writeFileSync(out, buildHtml(ds), 'utf8');
const d = Object.values(ds.chair.decisions);
console.log(`${out}\ndataset ${ds.datasetId} · ${d.length} decisions: ${d.filter(x => x.decision === 'accept').length} accept, ${d.filter(x => x.decision === 'revision').length} revision, ${d.filter(x => x.decision === 'reject').length} reject · ${Object.keys(ds.chair.notes).length} clarification comments`);
