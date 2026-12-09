/* Standalone QAC review — pure logic (no DOM). Inlined into the HTML by the build script; also used by tests.
   Note: this file is placed inside an inline script element, so closing tags are written as <\/tag>. */
(function (root) {
  const DECISIONS = { accept: 'Accept', reject: 'Reject', revision: 'Request Revision' };
  const REPORT_TYPE = 'qac-clo-review-report';
  const DRAFT_TYPE = 'qac-clo-review-draft';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const jsonForHtml = o => JSON.stringify(o).replace(/</g, '\\u003c');
  const proposals = ds => ds.courses.flatMap(c => c.items.map(item => ({ course: c, item })));
  const label = d => (d ? DECISIONS[d] : 'Undecided');
  const CONFIRM_TAG = 'Mapping/Disposition to Confirm';
  const confirmEntries = ds => ds.courses.flatMap(c => (c.confirm || []).flatMap(g => g.entries.map(entry => ({ course: c, entry }))));

  /** Comments on comment-only entries. They never carry a decision and are not counted as proposals. */
  function cleanNotes(ds, raw) {
    const out = {};
    for (const { entry } of confirmEntries(ds)) if (raw && typeof raw[entry.id] === 'string' && raw[entry.id]) out[entry.id] = raw[entry.id];
    return out;
  }

  function tally(ds, decisions) {
    const t = { total: 0, accept: 0, reject: 0, revision: 0, undecided: 0 };
    for (const { item } of proposals(ds)) {
      t.total++;
      const d = decisions[item.id] && decisions[item.id].decision;
      t[d || 'undecided']++;
    }
    return t;
  }

  /** Keep only known proposal ids and well-formed values. */
  function cleanDecisions(ds, raw) {
    const known = new Set(proposals(ds).map(p => p.item.id)), out = {};
    for (const [id, v] of Object.entries(raw || {})) {
      if (!known.has(id) || !v) continue;
      out[id] = { decision: Object.prototype.hasOwnProperty.call(DECISIONS, v.decision) ? v.decision : null, comment: typeof v.comment === 'string' ? v.comment : '' };
    }
    return out;
  }

  /** Returns '' when the record is usable with this dataset, otherwise an explanation. */
  function checkRecord(ds, rec, type) {
    if (!rec || rec.type !== type) return type === REPORT_TYPE ? 'This is not a reviewer report exported from this tool.' : 'This is not a draft file exported from this tool.';
    if (rec.formatVersion !== 1) return 'Unsupported file format version.';
    if (rec.datasetId !== ds.datasetId) return `Incompatible dataset: this file was produced from QAC proposal data version ${rec.datasetId || '(unknown)'}, but this review file uses version ${ds.datasetId}. Both reviewers must use the same copy of QAC_CLO_Review_Term261.html.`;
    if (typeof rec.reviewer !== 'string' || !rec.decisions || typeof rec.decisions !== 'object') return 'The file is damaged: reviewer or decisions are missing.';
    const known = new Set(proposals(ds).map(p => p.item.id));
    for (const [id, v] of Object.entries(rec.decisions)) {
      if (!known.has(id)) return `The file is damaged: unknown proposal identifier ${id}.`;
      if (v && v.decision != null && !Object.prototype.hasOwnProperty.call(DECISIONS, v.decision)) return `The file is damaged: invalid decision for ${id}.`;
    }
    const noted = new Set(confirmEntries(ds).map(x => x.entry.id));
    for (const id of Object.keys(rec.notes || {})) if (!noted.has(id)) return `The file is damaged: unknown item to confirm ${id}.`;
    return '';
  }

  function parseReport(ds, text) {
    const m = String(text).match(/<script type="application\/json" id="qac-review-data">([\s\S]*?)<\/script>/);
    if (!m) return { error: 'No reviewer data found. Choose the HTML report produced by “Export My Review”.' };
    let rec;
    try { rec = JSON.parse(m[1]); } catch (e) { return { error: 'The reviewer data in this report is damaged.' }; }
    const error = checkRecord(ds, rec, REPORT_TYPE);
    return error ? { error } : { record: { ...rec, decisions: cleanDecisions(ds, rec.decisions), notes: cleanNotes(ds, rec.notes) } };
  }

  function compare(ds, a, b) {
    const out = { agree: [], disagree: [], incomplete: [] };
    for (const p of proposals(ds)) {
      const x = a.decisions[p.item.id] || {}, y = b.decisions[p.item.id] || {};
      const row = { ...p, a: { decision: x.decision || null, comment: x.comment || '' }, b: { decision: y.decision || null, comment: y.comment || '' } };
      out[!row.a.decision || !row.b.decision ? 'incomplete' : row.a.decision === row.b.decision ? 'agree' : 'disagree'].push(row);
    }
    return out;
  }

  const list = a => (a && a.length ? a.map(esc).join(', ') : '—');
  function wording(E, cur, prop, side) {
    return E.wordDiff(cur, prop).filter(w => w.t === 'same' || w.t === side).map(w => (w.t === 'same' ? esc(w.w) : `<${side}>${esc(w.w)}<\/${side}>`)).join(' ');
  }

  /** Course-level context for additional submissions: the reviewer's general recommendations, verbatim. */
  function courseContextHtml(course) {
    if (course.source !== 'additional') return '';
    const notes = course.notes && course.notes.length ? `<div class="flag"><strong>Check:<\/strong> ${course.notes.map(esc).join(' ')}<\/div>` : '';
    const so1 = course.so1Rows ? `<div class="flag"><strong>The three SO1-mapped rows, as submitted:<\/strong>${course.so1Rows.map(r => `<div>Row ${r.row} (${list(r.so)}; ${list(r.pi)}): ${esc(r.text)}<\/div>`).join('')}<\/div>` : '';
    return `<div class="recs"><strong>General recommendations — ${esc(course.reviewer)} (apply to the whole course)<\/strong>${course.recommendations.map(line => `<div>${esc(line)}<\/div>`).join('')}<\/div>${notes}${so1}`;
  }
  const byline = c => (c.source === 'additional' ? `Additional submission: ${esc(c.reviewer)}` : `QAC reviewer: ${esc(c.reviewer)}, ${esc(c.reviewDate)}`);
  const actionTag = item => `${item.source === 'additional' ? 'Proposal' : 'QAC'}: ${esc(item.actionLabel)}`;

  /** The original proposal: current approved versus proposed, plus justification. */
  function proposalHtml(E, item) {
    const c = item.current, p = item.proposed, extra = item.source === 'additional';
    const both = item.action === 'MODIFY';
    const head = extra ? 'Proposed' : 'QAC proposal';
    const row = (name, curCell, propCell, changed) => `<tr class="${changed ? 'changed' : ''}"><th>${name}<\/th><td data-h="Current approved">${curCell}<\/td><td data-h="${head}">${propCell}<\/td><\/tr>`;
    const perPart = f => item.parts.map(part => `<div><b>CLO ${esc(part.key)}:<\/b> ${f(part)}<\/div>`).join('');
    const gone = `<span class="removed">${extra ? 'Not in the proposed list' : 'Removed'}<\/span>`;
    const field = (name, key) => {
      const changed = both ? !E.sameSet(c[key], p[key]) : true;
      const methods = key === 'ts' || key === 'am';
      const curCell = item.parts ? perPart(part => list(part[key])) : c ? list(c[key]) : '—';
      let propCell;
      if (!p) propCell = gone;
      else if (extra && !p[key].length) propCell = `<span class="muted">${methods ? 'Not specified in submission' : 'Not specified'}<\/span>`;
      else {
        const note = both && methods && !item.specified[key] ? ` <span class="muted">(not specified ${extra ? 'in submission' : 'by QAC'}; current retained)<\/span>` : '';
        propCell = list(p[key]) + note;
      }
      return row(name, curCell, propCell, changed);
    };
    const none = extra ? '— (no approved CLO assigned)' : '— (new CLO)';
    const curText = item.parts ? perPart(part => esc(part.text)) : !c ? `<span class="muted">${none}<\/span>` : both ? wording(E, c.text, p.text, 'del') : esc(c.text);
    const propText = !p ? (extra ? gone : '<span class="removed">Proposed removal of this CLO<\/span>') : both ? wording(E, c.text, p.text, 'ins') : esc(p.text);
    let domain = '';
    if (extra) {
      const now = item.parts ? perPart(part => esc(part.nqf)) : item.currentNqf ? esc(item.currentNqf) : '—';
      const was = item.parts ? item.parts.map(part => part.nqf) : [item.currentNqf || ''];
      domain = row('NQF domain', now, p ? esc(item.nqf) : gone, !p || was.some(d => d.toLowerCase() !== item.nqf.toLowerCase()));
    }
    const why = extra
      ? `${item.basis ? `<p class="basis"><strong>${c ? 'Match basis' : 'Basis'}:<\/strong> ${esc(item.basis)}<\/p>` : ''}${item.flag ? `<p class="flag"><strong>Flagged for review:<\/strong> ${esc(item.flag)}<\/p>` : ''}<p class="just"><strong>Reviewer justification:<\/strong> <span class="muted">none given for this CLO; see the general recommendations for the course.<\/span><\/p>`
      : `<p class="just"><strong>QAC justification:<\/strong> ${item.justification ? esc(item.justification) : '<span class="muted">none recorded<\/span>'}<\/p>`;
    return `<table class="cmp"><thead><tr><th>Field<\/th><th>Current approved<\/th><th>${head}<\/th><\/tr><\/thead><tbody>
      ${row('CLO wording', curText, propText, !both || E.norm(c.text) !== E.norm(p.text))}
      ${domain}${field('SO', 'so')}${field('PI', 'pi')}${field('Teaching', 'ts')}${field('Assessment', 'am')}<\/tbody><\/table>
      ${why}`;
  }

  /** Comment-only groups. `tail(entry)` supplies what goes under each entry (a text box, a comment, or two). */
  function confirmHtml(course, tail) {
    if (!course.confirm) return '';
    const named = (v, e) => (v.length ? list(v) : e.side === 'proposed' ? 'Not specified' : '—');
    const entry = e => `<div class="entry ${e.side}" id="confirm-${esc(e.id)}" data-confirm="${esc(e.id)}"><h4>${esc(e.label)} <span class="id">${esc(e.id)}<\/span><\/h4>
      <p class="wording">${esc(e.text)}<\/p>
      <p class="meta">NQF domain: ${esc(e.nqf)} · SO: ${named(e.so, e)} · PI: ${named(e.pi, e)}<br>Teaching: ${e.ts.length ? list(e.ts) : 'Not specified in submission'}<br>Assessment: ${e.am.length ? list(e.am) : 'Not specified in submission'}<\/p>
      ${e.flag ? `<p class="flag"><strong>Flagged for review:<\/strong> ${esc(e.flag)}<\/p>` : ''}${tail(e)}<\/div>`;
    const side = (g, s, title) => { const rows = g.entries.filter(e => e.side === s); return rows.length ? `<h4 class="side-title">${title}<\/h4>${rows.map(entry).join('')}` : ''; };
    return course.confirm.map(g => `<article class="card confirm"><h3><span>${esc(g.title)}<\/span><span class="badge">${CONFIRM_TAG}<\/span><\/h3><p class="flag">${esc(g.note)}<\/p>
      ${side(g, 'approved', 'Existing approved wording')}${side(g, 'proposed', 'Proposed wording (as submitted)')}<\/article>`).join('');
  }


  /* ---------- course-level comparison of ALL approved and proposed CLOs ---------- */
  const ACTION_LABEL = { unchanged: 'Unchanged', modify: 'Modified', omit: 'Omitted', merge: 'Merged', new: 'New CLO', confirm: 'Comment only' };
  const chip = (v, cls, mark) => `<span class="mp${cls ? ' ' + cls : ''}">${mark || ''}${esc(v)}<\/span>`;
  const union = (a, f) => [...new Set(a.flatMap(x => x[f] || []))];
  /** SO and PI lines for one side. cls marks tokens that differ from the other side. */
  function mappingHtml(own, other, side) {
    const line = (label, f) => {
      const mine = union(own, f), theirs = other ? union(other, f) : null;
      // The current column is a plain reference; only the proposed column marks differences (added in green, removed listed separately).
      const toks = mine.map(v => (side === 'prop' && theirs && !theirs.includes(v) ? chip(v, 'ad', '+ ') : chip(v)));
      return `<div><b>${label}<\/b> ${toks.length ? toks.join(' ') : '<span class="muted">none stated<\/span>'}<\/div>`;
    };
    let html = line('SO', 'so') + line('PI', 'pi');
    if (side === 'prop' && other) {
      const gone = ['so', 'pi'].flatMap(f => union(other, f).filter(v => !union(own, f).includes(v)));
      html += gone.length ? `<div class="gone"><b>Removed:<\/b> ${gone.map(v => chip(v, 'rm')).join(' ')}<\/div>` : '';
    }
    return html;
  }
  /** Reviewer-recommended mapping, visually separate from the QAC proposal (only present in a reviewer-prepared copy). */
  const recHtml = (rec, cls, label) => `<div class="chairrec ${cls || ''}"><b>${label || 'Chair recommends:'}<\/b> ${(rec.so || []).map(v => chip(v, 'rc')).join(' ')} ${(rec.pi || []).map(v => chip(v, 'rc')).join(' ')}${rec.text ? `<div><b>Suggested wording:<\/b> ${esc(rec.text)}<\/div>` : ''}${rec.note ? `<div>${esc(rec.note)}<\/div>` : ''}<\/div>`;
  function comparisonHtml(E, course, rows, decisionOf) {
    const extra = course.source === 'additional';
    const head = extra ? 'Proposed CLO (as submitted)' : 'QAC-proposed CLO';
    const nq = x => (x.nqf ? `<div class="nqf">NQF domain: ${esc(x.nqf)}<\/div>` : '');
    const body = rows.map(r => {
      const c1 = r.cur.length === 1 ? r.cur[0] : null, p = r.prop;
      const showDiff = r.action === 'modify' && c1 && p;
      const curText = r.cur.length ? r.cur.map(c => `<div class="clo"><b>${esc(c.key)}<\/b> ${showDiff ? wording(E, c.text, p.text, 'del') : esc(c.text)}${nq(c)}<\/div>`).join('') : `<span class="muted">${extra ? '— no approved CLO matched (none stated)' : '— (new CLO)'}<\/span>`;
      let propCell;
      if (!p) propCell = r.action === 'omit' ? '<span class="removed">Proposed for omission<\/span>' : '<span class="muted">The submission states no disposition for this approved CLO.<\/span>';
      else propCell = `<div class="clo">${showDiff ? wording(E, c1.text, p.text, 'ins') : esc(p.text)}${nq(p)}<\/div>`;
      const curMap = r.cur.length ? mappingHtml(r.cur, p ? [p] : [], 'cur') : '<span class="muted">—<\/span>';
      let propMap;
      if (!p) propMap = r.action === 'omit' ? `<div class="gone"><b>All mappings removed:<\/b> ${[...union(r.cur, 'so'), ...union(r.cur, 'pi')].map(v => chip(v, 'rm')).join(' ')}<\/div>` : '<span class="muted">—<\/span>';
      else if (!p.so.length && !p.pi.length && extra) propMap = '<span class="muted">Not specified in submission<\/span>';
      else propMap = mappingHtml([p], r.cur.length ? r.cur : null, 'prop');
      if (r.rec) propMap += recHtml(r.rec);
      const d = r.jump && r.action !== 'confirm' ? decisionOf(r.jump) : null;
      const decBadge = r.jump && r.action !== 'confirm' ? `<span class="dec ${d || 'undecided'}">${esc(label(d))}<\/span>` : '';
      const go = r.jump ? `<button type="button" class="go" data-go="${esc(r.action === 'confirm' ? 'confirm-' + r.confirmId : 'item-' + r.jump)}">${r.action === 'confirm' ? 'Comment ↓' : 'Review ↓'}<\/button>` : '';
      const num = p && p.num ? `<div class="pnum" title="${esc(p.numNote || '')}">${p.num !== (c1 && c1.key) ? '→ ' + esc(p.num) : ''}<\/div>` : '';
      const first = r.cur.length ? r.cur.map(c => esc(c.key)).join(' + ') : '—';
      return `<tr class="r-${r.action}"${r.jump ? ` data-go="${esc(r.action === 'confirm' ? 'confirm-' + r.confirmId : 'item-' + r.jump)}"` : ''}>
        <td data-h="CLO"><b>${first}<\/b>${num}<\/td>
        <td data-h="Current approved CLO">${curText}<\/td><td data-h="SO / PI (current)">${curMap}<\/td>
        <td data-h="${head}">${propCell}<\/td><td data-h="SO / PI (proposed)">${propMap}<\/td>
        <td data-h="Action"><span class="act ${r.action}">${ACTION_LABEL[r.action]}<\/span>${r.tags.length ? `<div class="tags">${esc(r.tags.join(' · '))}<\/div>` : ''}${decBadge}${go}<\/td><\/tr>`;
    }).join('');
    return `<div class="tablewrap"><table class="clotable"><thead><tr><th>CLO<\/th><th>Current approved CLO<\/th><th>SO / PI<\/th><th>${head}<\/th><th>SO / PI<\/th><th>Action<\/th><\/tr><\/thead><tbody>${body}<\/tbody><\/table><\/div>`;
  }

  /** Self-contained, script-free report for one reviewer, with machine-readable data embedded. */
  function reportHtml(E, ds, review, css) {
    const statement = review.statement ? `<div class="recs"><strong>Opening statement<\/strong><div>${esc(review.statement)}<\/div><\/div>` : '';
    const t = tally(ds, review.decisions);
    const record = { type: REPORT_TYPE, formatVersion: 1, term: ds.term, datasetId: ds.datasetId, reviewer: review.reviewer, reviewDate: review.reviewDate, exportedAt: review.exportedAt,
      decisions: Object.fromEntries(proposals(ds).map(({ item }) => { const v = review.decisions[item.id] || {}; return [item.id, { decision: v.decision || null, comment: v.comment || '' }]; })),
      notes: cleanNotes(ds, review.notes) };
    const noted = confirmEntries(ds);
    const open = proposals(ds).filter(({ item }) => !record.decisions[item.id].decision);
    const stat = (v, l) => `<div class="tile"><b>${v}<\/b><span>${l}<\/span><\/div>`;
    const body = ds.courses.map(c => `<section><h2>${esc(c.code)} — ${esc(c.title)}<\/h2><p class="muted">${byline(c)}<\/p>${courseContextHtml(c)}${c.items.map(item => {
      const v = record.decisions[item.id];
      return `<article class="card"><h3>${esc(item.id)} · ${esc(item.label)} · ${actionTag(item)}<\/h3>${proposalHtml(E, item)}<p class="verdict ${v.decision || 'undecided'}"><strong>Decision:<\/strong> ${v.decision ? DECISIONS[v.decision] : 'INCOMPLETE — undecided'}<\/p><p class="comment"><strong>Comment:<\/strong> ${v.comment ? esc(v.comment) : '—'}<\/p><\/article>`;
    }).join('')}${confirmHtml(c, e => `<p class="comment"><strong>Comment:<\/strong> ${record.notes[e.id] ? esc(record.notes[e.id]) : '—'}<\/p>`)}<\/section>`).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QAC CLO Review — ${esc(review.reviewer)}<\/title><style>${css}<\/style><\/head><body><main>
<h1>CLO Proposals — Independent Review, Term ${esc(ds.term)}<\/h1>
<p><strong>Reviewer:<\/strong> ${esc(review.reviewer)} &nbsp; <strong>Date:<\/strong> ${esc(review.reviewDate)} &nbsp; <strong>Dataset version:<\/strong> ${esc(ds.datasetId)}<\/p>
${statement}<div class="tiles">${stat(t.total, 'Proposals')}${stat(t.accept, 'Accepted')}${stat(t.reject, 'Rejected')}${stat(t.revision, 'Revision requested')}${stat(t.undecided, 'Undecided')}<\/div>
${open.length ? `<div class="warn"><strong>INCOMPLETE REVIEW — ${open.length} item(s) undecided:<\/strong> ${open.map(p => esc(p.item.id)).join(', ')}<\/div>` : '<div class="ok">Review complete: every proposal has a decision.<\/div>'}
<p><strong>Courses covered:<\/strong> ${ds.courses.map(c => esc(c.code)).join(', ')}<\/p>
${noted.length ? `<p><strong>${CONFIRM_TAG}:<\/strong> ${noted.length} item(s), comment only (not counted above); ${Object.keys(record.notes).length} with a comment.<\/p>` : ''}
${body}
<\/main><script type="application/json" id="qac-review-data">${jsonForHtml(record)}<\/script><\/body><\/html>`;
  }

  const api = { DECISIONS, REPORT_TYPE, DRAFT_TYPE, esc, jsonForHtml, proposals, label, tally, cleanDecisions, checkRecord, parseReport, compare, proposalHtml, comparisonHtml, recHtml, courseContextHtml, byline, actionTag, reportHtml, CONFIRM_TAG, confirmEntries, cleanNotes, confirmHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QACCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
