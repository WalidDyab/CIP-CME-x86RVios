#!/usr/bin/env node
/* Faculty CLO comparison report, Term 261: a read-only, single-file HTML page that compares the approved curriculum
 * (data/ee_curriculum.json) with the proposed curriculum (data/ee_curriculum_term261_proposed.json) for the 12 reviewed courses.
 *
 * Every CLO wording, number, NQF domain, SO and PI shown is read from those two files. The only other input is the row
 * pairing (which approved CLO a proposed CLO continues), taken from the change log of the script that built the proposed
 * file; the build is re-run first and must reproduce the proposed file byte-for-byte, so the pairing describes that file.
 * One merge recorded only in the QAC record (an omission whose justification says "Merged with CLO x") is grouped too.
 * Usage: node scripts/build_faculty_clo_comparison.js [out.html] */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(root, 'output', 'qac-clo-review', 'EE_CLO_Comparison_Term261_Faculty.html'));
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const current = JSON.parse(read('data/ee_curriculum_term261_approved_baseline.json')); // the pre-revision curriculum
const proposedText = read('data/ee_curriculum_term261_proposed.json');
const proposed = JSON.parse(proposedText);
const qac = JSON.parse(read('data/qac_clo_review_term_261.json')).courses;

/* ---------- row pairing from the proposed file's own build log ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clo-compare-'));
execFileSync(process.execPath, [path.join(__dirname, 'build_term261_proposed_curriculum.js'), path.join(tmp, 'p.json'), path.join(tmp, 'log.json')], { stdio: 'ignore' });
if (fs.readFileSync(path.join(tmp, 'p.json'), 'utf8') !== proposedText) throw new Error('The proposed curriculum file does not match its sources; rebuild it before generating this report.');
const log = JSON.parse(fs.readFileSync(path.join(tmp, 'log.json'), 'utf8'));
fs.rmSync(tmp, { recursive: true, force: true });

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const key = n => Number(n).toFixed(1);
const norm = s => String(s).replace(/\s+/g, ' ').trim();
const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const REVIEWED = Object.keys(log.courses);
const byCode = (data, code) => data.curriculum.courses.find(c => c.course_code === code);

function groupsFor(code) {
  const cur = byCode(current, code), prop = byCode(proposed, code);
  const C = new Map(cur.clos.map(c => [key(c.clo_number), c])), P = new Map(prop.clos.map(c => [key(c.clo_number), c]));
  const entries = log.courses[code].new;
  const groups = [], used = new Set();
  for (const e of entries) {
    const p = P.get(e.n);
    if (!p) throw new Error(`${code}: proposed CLO ${e.n} missing`);
    const origin = String(e.origin);
    if (/split/.test(origin)) { groups.push({ kind: 'split', cur: [], prop: [p], from: origin.replace(/ \(split\)/, '').split('/') }); continue; }
    if (e.status === 'new') { groups.push({ kind: 'new', cur: [], prop: [p] }); continue; }
    const keys = origin.split('+');
    keys.forEach(k => { if (!C.has(k)) throw new Error(`${code}: approved CLO ${k} missing`); used.add(k); });
    groups.push({ kind: keys.length > 1 ? 'merged' : null, cur: keys.map(k => C.get(k)), prop: [p] });
  }
  // approved CLOs not continued by any proposed CLO: omitted, unless the QAC record says they were merged into another CLO
  for (const [k, c] of C) {
    if (used.has(k)) continue;
    const item = (qac[code] && qac[code].existing || []).find(x => x.id === k && x.action === 'OMIT');
    const m = item && /merged with clo ?(\d\.\d)/i.exec(item.justification || '');
    const target = m && groups.find(g => g.cur.length === 1 && key(g.cur[0].clo_number) === m[1]);
    if (target) { target.cur.push(c); target.kind = 'merged'; target.mergeNote = `QAC record: CLO ${k} "${norm(item.justification)}"`; }
    else groups.push({ kind: 'omitted', cur: [c], prop: [] });
    used.add(k);
  }
  for (const g of groups) {
    if (g.kind) continue;
    const c = g.cur[0], p = g.prop[0];
    const identical = norm(c.clo_text) === norm(p.clo_text) && c.nqf_domain === p.nqf_domain && same(c.mapped_sos, p.mapped_sos) && same(c.pi_codes, p.pi_codes);
    g.kind = identical ? (key(c.clo_number) === key(p.clo_number) ? 'unchanged' : 'renumbered') : 'modified';
  }
  // order: by proposed number; omitted rows follow the row that holds the approved CLO just before them
  const sortKey = g => (g.prop.length ? Number(g.prop[0].clo_number) : null);
  const ordered = groups.filter(g => g.prop.length).sort((a, b) => sortKey(a) - sortKey(b));
  for (const g of groups.filter(g => !g.prop.length).sort((a, b) => a.cur[0].clo_number - b.cur[0].clo_number)) {
    const before = [...ordered].reverse().find(x => x.cur.some(c => c.clo_number < g.cur[0].clo_number));
    ordered.splice(before ? ordered.indexOf(before) + 1 : 0, 0, g);
  }
  return { cur, prop, groups: ordered };
}

/* ---------- rendering ---------- */
const LABEL = { unchanged: 'Unchanged', renumbered: 'Renumbered', modified: 'Modified', merged: 'Merged', omitted: 'Omitted', new: 'New CLO', split: 'New (split)' };
const pill = (v, cls) => `<span class="mp${cls ? ' ' + cls : ''}">${cls === 'ad' ? '+ ' : ''}${esc(v)}</span>`;
const mapPlain = c => `<div class="map"><b>SO</b> ${c.mapped_sos.length ? c.mapped_sos.map(v => pill(v)).join(' ') : '<span class="muted">none</span>'}</div><div class="map"><b>PI</b> ${c.pi_codes.length ? c.pi_codes.map(v => pill(v)).join(' ') : '<span class="muted">none</span>'}</div>`;
function mapProposed(p, curs) {
  if (!curs.length) return mapPlain(p);
  const so = [...new Set(curs.flatMap(c => c.mapped_sos))], pi = [...new Set(curs.flatMap(c => c.pi_codes))];
  const line = (label, mine, theirs) => `<div class="map"><b>${label}</b> ${mine.length ? mine.map(v => pill(v, theirs.includes(v) ? '' : 'ad')).join(' ') : '<span class="muted">none</span>'}</div>`;
  const gone = [...so.filter(v => !p.mapped_sos.includes(v)), ...pi.filter(v => !p.pi_codes.includes(v))];
  return line('SO', p.mapped_sos, so) + line('PI', p.pi_codes, pi) + (gone.length ? `<div class="gone"><b>Removed</b> ${gone.map(v => pill(v, 'rm')).join(' ')}</div>` : '');
}
const cloCell = (c, side, code) => `<div class="clo" data-${side}="${esc(code)}|${key(c.clo_number)}"><div class="text">${esc(c.clo_text)}</div><div class="nqf">${esc(c.nqf_domain)}</div></div>`;
const tag = g => `<span class="tag t-${g.kind}">${LABEL[g.kind]}</span>`;

function courseTable(code) {
  const { groups } = groupsFor(code);
  let body = '';
  for (const g of groups) {
    const rows = Math.max(g.cur.length, 1);
    const p = g.prop[0];
    for (let i = 0; i < rows; i++) {
      const c = g.cur[i];
      const curNum = c ? `<b>${key(c.clo_number)}</b>` : '<span class="muted">—</span>';
      const curText = c ? cloCell(c, 'cur', code) : `<span class="muted">${g.kind === 'split' ? `No single current CLO: derived from current ${g.from.map(esc).join(' and ')}` : 'No current CLO (new)'}</span>`;
      const curMap = c ? mapPlain(c) : '<span class="muted">—</span>';
      let propCells = '';
      if (i === 0) {
        const span = rows > 1 ? ` rowspan="${rows}"` : '';
        propCells = p
          ? `<td class="num"${span}><b>${key(p.clo_number)}</b>${tag(g)}</td><td${span}>${cloCell(p, 'prop', code)}${g.kind === 'merged' ? `<div class="note">Merges current ${g.cur.map(x => key(x.clo_number)).join(' + ')}</div>` : ''}${g.kind === 'split' ? `<div class="note">Separated from current ${g.from.map(esc).join(' and ')}</div>` : ''}</td><td${span}>${mapProposed(p, g.cur)}</td>`
          : `<td class="num"><span class="muted">—</span>${tag(g)}</td><td><span class="removed">Omitted in the proposed curriculum</span></td><td>${c ? `<div class="gone"><b>Removed</b> ${[...c.mapped_sos, ...c.pi_codes].map(v => pill(v, 'rm')).join(' ')}</div>` : ''}</td>`;
      }
      body += `<tr class="r-${g.kind}${i ? ' cont' : ''}"><td class="num">${curNum}</td><td>${curText}</td><td>${curMap}</td>${propCells}</tr>`;
    }
  }
  return `<table class="cmp"><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"></colgroup>
    <thead><tr><th colspan="3" class="side cur">Current approved curriculum</th><th colspan="3" class="side prop">Proposed revised curriculum</th></tr>
    <tr><th>Current CLO</th><th>Current approved wording</th><th>Current SO / PI</th><th>Proposed CLO</th><th>Proposed wording</th><th>Proposed SO / PI</th></tr></thead><tbody>${body}</tbody></table>`;
}

const courses = REVIEWED.map(code => {
  const { cur, prop, groups } = groupsFor(code);
  const count = k => groups.filter(g => g.kind === k).length;
  return { code, title: cur.course_title, cur: cur.clos.length, prop: prop.clos.length, counts: Object.fromEntries(Object.keys(LABEL).map(k => [k, count(k)])) };
});
const tot = { cur: courses.reduce((a, c) => a + c.cur, 0), prop: courses.reduce((a, c) => a + c.prop, 0) };
const id = code => code.replace(/\s+/g, '');
const changes = c => Object.entries(c.counts).filter(([, n]) => n).map(([k, n]) => `<span class="tag t-${k}">${LABEL[k]} ${n}</span>`).join(' ');

const css = `
:root{--navy:#143d66;--orange:#f2a23a;--ink:#17202b;--muted:#5d6a78;--line:#d5dbe3;--bg:#f3f5f8;--card:#fff;--green:#16874a;--red:#a31f19}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
main{max-width:1380px;margin:0 auto;padding:18px}
h1{font-size:24px;color:var(--navy);margin:4px 0 6px;border-left:6px solid var(--orange);padding-left:10px}
h2{font-size:19px;color:var(--navy);margin:6px 0 4px}
.lead{font-size:15px;max-width:980px}
.notice{border:1px solid #d9a400;background:#fff8e1;border-radius:8px;padding:8px 12px;margin:10px 0;font-size:13.5px}
.muted{color:var(--muted)}
.kpis{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0}
.kpi{background:var(--card);border:1px solid var(--line);border-top:5px solid var(--navy);border-radius:10px;padding:8px 16px;min-width:170px}
.kpi b{display:block;font-size:30px;color:var(--navy);line-height:1.1}.kpi span{font-size:12.5px;color:var(--muted)}
.tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:2px solid var(--navy);margin:14px 0 0;position:sticky;top:0;background:var(--bg);padding-top:4px;z-index:5}
.tabs button{font:inherit;font-size:13px;font-weight:600;border:1px solid #8a97a6;border-bottom:0;border-radius:8px 8px 0 0;background:#fff;color:var(--ink);padding:6px 11px;cursor:pointer}
.tabs button[aria-selected=true]{background:var(--navy);border-color:var(--navy);color:#fff}
.tabs .print{margin-left:auto;background:var(--orange);border-color:#d4861f;color:#17202b}
.panel{background:var(--card);border:1px solid var(--line);border-top:0;border-radius:0 0 10px 10px;padding:14px 16px}
.panel[hidden]{display:none}
table{width:100%;border-collapse:collapse}
table.ov th,table.ov td{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:middle;font-size:13.5px}
table.ov th{background:#eef1f5}
table.ov td.n{text-align:center}
.linklike{border:0;background:none;color:var(--navy);text-decoration:underline;font:inherit;font-weight:700;padding:0;cursor:pointer}
table.cmp{table-layout:fixed;font-size:12.8px}
table.cmp col.c1,table.cmp col.c4{width:6.5%}table.cmp col.c2,table.cmp col.c5{width:28%}table.cmp col.c3,table.cmp col.c6{width:15.5%}
table.cmp th,table.cmp td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
table.cmp thead th{background:#eef1f5;font-size:12.5px}
table.cmp th.side{color:#fff;text-align:center;font-size:13px}th.side.cur{background:#5d6a78}th.side.prop{background:var(--navy)}
td.num{text-align:center}td.num b{display:block;font-size:13.5px}
.clo .text{margin-bottom:3px}.nqf{font-size:11.5px;color:var(--muted)}
.note{font-size:11.5px;color:#4b3590;margin-top:4px}
.map{margin:1px 0}.map b,.gone b{font-size:11px;color:var(--muted);margin-right:3px}
.mp{display:inline-block;font:11.5px ui-monospace,Consolas,monospace;border:1px solid #c3ccd6;border-radius:4px;padding:0 4px;margin:1px 2px 1px 0;background:#fff;white-space:nowrap}
.mp.ad{border-color:var(--green);color:#0a5f33;background:#eaf7ef}
.mp.rm{border-color:#c6372f;color:var(--red);text-decoration:line-through}
.gone{margin-top:3px}
.removed{color:var(--red);font-weight:700}
.tag{display:inline-block;font-size:10.5px;font-weight:700;border-radius:999px;padding:0 7px;margin-top:3px;border:1px solid #8a97a6;background:#fff;white-space:nowrap}
.t-modified{border-color:#d9a400;color:#7a5b00}.t-merged{border-color:#6a4fb3;color:#4b3590}.t-omitted{border-color:#c6372f;color:var(--red)}
.t-new,.t-split{border-color:var(--green);color:#0a5f33}.t-renumbered{border-color:#5b9bd5;color:#1b5fa8}.t-unchanged{color:var(--muted)}
tr.r-modified td{background:#fffaeb}tr.r-merged td{background:#f4f1fb}tr.r-omitted td{background:#fdf0ef}tr.r-new td,tr.r-split td{background:#eef9f2}tr.r-renumbered td{background:#f1f6fc}
.legend{font-size:12.5px;color:#41505f;margin:8px 0}
.legend .tag{margin-right:4px}
.course-head{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline;margin-bottom:6px}
.course-head .counts{font-size:12.5px;color:var(--muted)}
.print-only{display:none}
@page{size:A4 landscape;margin:9mm}
@media print{
  body{background:#fff;font-size:10.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  main{max-width:none;padding:0}
  .tabs,.no-print{display:none!important}
  .panel,.panel[hidden]{display:block!important;border:0;padding:0}
  .panel.course{break-before:page}
  .print-only{display:block}
  table.cmp{font-size:10px}
  table.cmp th,table.cmp td{padding:3px 5px}
  table.cmp thead th{font-size:9.5px}
  .mp{font-size:8.5px;padding:0 2px}
  .nqf,.note{font-size:8.5px}
  td.num b{font-size:10.5px}
  .tag{font-size:8px;padding:0 5px}
  .map b,.gone b{font-size:8px}
  table.cmp thead{display:table-header-group}
  tr{break-inside:avoid}
  h1{font-size:18px}h2{font-size:15px}
}
@media (max-width:900px){main{padding:10px}table.cmp{font-size:12px}}
`;

const overviewRows = courses.map(c => `<tr><td><button type="button" class="linklike" data-tab="${id(c.code)}">${esc(c.code)}</button></td><td>${esc(c.title)}</td><td class="n">${c.cur}</td><td class="n">${c.prop}</td><td>${changes(c)}</td></tr>`).join('');
const legend = `<p class="legend">${['unchanged', 'renumbered', 'modified', 'merged', 'omitted', 'new', 'split'].map(k => `<span class="tag t-${k}">${LABEL[k]}</span>`).join('')} · In the proposed SO / PI column, <span class="mp ad">+ added</span> mappings are green and <span class="mp rm">removed</span> mappings are listed in red. The current SO / PI column shows the approved mappings as they are.</p>`;
const panels = courses.map(c => `<section class="panel course" id="p-${id(c.code)}" role="tabpanel" aria-labelledby="t-${id(c.code)}" hidden>
  <div class="course-head"><h2>${esc(c.code)} — ${esc(c.title)}</h2><span class="counts">${c.cur} current CLOs · ${c.prop} proposed CLOs</span></div>
  ${courseTable(c.code)}</section>`).join('\n');
const tabs = `<button type="button" role="tab" id="t-overview" data-tab="overview" aria-selected="true">Overview</button>` + courses.map(c => `<button type="button" role="tab" id="t-${id(c.code)}" data-tab="${id(c.code)}" aria-selected="false" title="${esc(c.title)}">${esc(c.code)}</button>`).join('') + `<button type="button" class="print" id="printAll">Print Full Comparison</button>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Electrical Engineering Curriculum — CLO Comparison, Term 261</title>
<style>${css}</style>
</head>
<body>
<main>
<h1>Electrical Engineering Curriculum — CLO Comparison, Term 261</h1>
<p class="lead">This report presents the current approved Course Learning Outcomes (CLOs) alongside the proposed revised CLOs and their Student Outcome (SO) and Performance Indicator (PI) mappings for the 12 reviewed Electrical Engineering courses.</p>
<div class="notice"><strong>For information.</strong> The proposed curriculum is subject to formal approval and has not yet replaced the currently approved curriculum in CIP.</div>
<nav class="tabs no-print" role="tablist" aria-label="Overview and courses">${tabs}</nav>
<section class="panel overview" id="p-overview" role="tabpanel" aria-labelledby="t-overview">
  <h2>Overview</h2>
  <div class="kpis"><div class="kpi"><b>${courses.length}</b><span>Courses reviewed</span></div><div class="kpi"><b>${tot.cur}</b><span>Current approved CLOs</span></div><div class="kpi"><b>${tot.prop}</b><span>Proposed CLOs</span></div></div>
  <table class="ov"><thead><tr><th>Course</th><th>Title</th><th>Current CLOs</th><th>Proposed CLOs</th><th>Changes</th></tr></thead><tbody>${overviewRows}</tbody></table>
  ${legend}
  <p class="muted">CLO numbers follow the NQF domains: 1.x Knowledge, 2.x Skills, 3.x Values. The current side keeps the approved numbering; the proposed side shows the final numbering. Where CLOs are merged, the current CLOs are shown on separate rows beside the single proposed CLO; a CLO separated from two current CLOs is shown on its own row.</p>
</section>
${panels}
</main>
<script>
(function () {
  var tabs = document.querySelectorAll('.tabs [data-tab]');
  function show(name) {
    tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t.getAttribute('data-tab') === name)); });
    document.querySelectorAll('main > .panel').forEach(function (p) { p.hidden = p.id !== 'p-' + name; });
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab]');
    if (t) { show(t.getAttribute('data-tab')); return; }
    if (e.target.closest('#printAll')) window.print();
  });
})();
</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html, 'utf8');
console.log(`wrote ${OUT}\n${courses.length} courses · ${tot.cur} current CLOs · ${tot.prop} proposed CLOs`);
