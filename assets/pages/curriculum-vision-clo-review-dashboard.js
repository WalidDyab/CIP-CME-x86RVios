/* CLO Review Dashboard — UI. Calculations live in assets/clo-review-dashboard-engine.js. */
/* The approved baseline is the frozen Term 261 snapshot (data/ee_curriculum_term261_approved_baseline.json), not the live curriculum:
   the QAC proposals are modelled against the curriculum they reviewed, so they can never be applied to data that already contains them. */
document.addEventListener('DOMContentLoaded', async () => {
  const E = window.CLOReviewEngine;
  const esc = portal.esc;
  const $ = id => document.getElementById(id);
  const STORE = 'cip.cloReview.t261.v1';
  const DEC_LABEL = { accept: 'Accept', accept_revision: 'Accept with revision', return: 'Return for justification', reject: 'Reject' };
  const ACTION_LABEL = { NO_CHANGE: 'No change', MODIFY: 'Modify', OMIT: 'Proposed removal', NEW: 'New CLO' };
  const FIELD_LABEL = { so: 'SO mapping', pi: 'PI mapping', ts: 'Teaching strategies', am: 'Assessment methods' };

  let data, qac, courses = {}, order = [], soPIs, piList, soList;
  let code = null;
  let decisions = {};

  try {
    [data, qac] = await Promise.all([portal.loadJSON('../data/ee_curriculum_term261_approved_baseline.json'), portal.loadJSON('../data/qac_clo_review_term_261.json')]);
  } catch (e) {
    $('loadError').textContent = 'The review data could not be loaded: ' + e.message;
    $('loadError').classList.remove('hidden');
    return;
  }
  const allCourses = data.curriculum.courses;
  const baseByCode = new Map(allCourses.map(c => [c.course_code, c]));
  soPIs = Object.fromEntries(Object.entries(data.abet.student_outcomes).map(([so, d]) => [so, d.pis || []]));
  soList = Object.keys(soPIs);
  piList = Object.keys(data.abet.performance_indicators);
  const REQUESTED = ['EE 101', 'EE 211', 'EE 231', 'EE 304', 'EE 305', 'EE 312', 'EE 332', 'EE 403', 'EE 490', 'EE 492'];
  const missing = REQUESTED.filter(c => !qac.courses[c]);
  REQUESTED.filter(c => qac.courses[c]).forEach(c => { courses[c] = E.buildCourse(baseByCode.get(c), qac.courses[c]); order.push(c); });
  code = order[0];

  const load = () => { try { const v = JSON.parse(localStorage.getItem(STORE) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(decisions)); return true; } catch (e) { return false; } };
  decisions = load();
  const decOf = c => (decisions[c] = decisions[c] || {});

  $('courseSelect').innerHTML = order.map(c => `<option value="${esc(c)}">${esc(c.replace(' ', ''))} — ${esc(courses[c].title)}</option>`).join('');
  $('courseSelect').addEventListener('change', e => { code = e.target.value; renderAll(); });
  ['proposedBasis'].forEach(id => $(id).addEventListener('change', renderAlign));
  ['heatLevel', 'heatBasis', 'heatScope'].forEach(id => $(id).addEventListener('change', () => { renderHeat(); renderStats(); }));

  /* ---------- helpers ---------- */
  const cc = () => decisions;
  const chips = (list, other, cls) => (list.length ? list.map(v => `<span class="chip${other && !other.includes(v) ? ' ' + cls : ''}">${esc(v)}</span>`).join('') : '<span class="muted">—</span>');
  const diffText = (a, b, show) => E.wordDiff(a, b).filter(w => w.t === 'same' || w.t === show).map(w => w.t === 'same' ? esc(w.w) : `<${show === 'ins' ? 'ins' : 'del'}>${esc(w.w)}</${show === 'ins' ? 'ins' : 'del'}>`).join(' ');
  const same = (a, b) => E.sameSet(a, b);
  const levelsFor = (course, sc) => E.alignment(course, sc, decOf(course.code));
  const status = (item, d) => {
    if (!E.needsDecision(item)) return ['No decision needed', 'st-none'];
    const x = d && d.decision;
    if (!x) return ['Pending — approved version retained', 'st-pending'];
    if (x === 'accept') return [item.action === 'OMIT' ? 'Accepted — CLO removed' : item.action === 'NEW' ? 'Accepted — CLO added' : 'Accepted — QAC wording and mapping adopted', 'st-done'];
    if (x === 'accept_revision') return ['Accepted with CC revision', 'st-done'];
    if (x === 'return') return ['Returned for justification — approved version retained', 'st-pending'];
    return [item.action === 'NEW' ? 'Rejected — CLO not added' : 'Rejected — approved version retained', 'st-done'];
  };
  const splitCodes = s => String(s).toUpperCase().split(/[,;\s]+/).filter(Boolean);
  const splitMethods = s => String(s).split(/[;\n]/).map(x => x.trim()).filter(Boolean);

  /* ---------- 1. overview ---------- */
  function renderOverview() {
    const c = courses[code], b = c.base;
    const cnt = a => c.items.filter(i => i.action === a).length;
    const need = c.items.filter(E.needsDecision), done = need.filter(i => { const d = decOf(code)[i.key]; return d && d.decision && d.decision !== 'return'; });
    const all = order.flatMap(k => courses[k].items.filter(E.needsDecision).map(i => [k, i]));
    const allDone = all.filter(([k, i]) => { const d = decOf(k)[i.key]; return d && d.decision && d.decision !== 'return'; });
    const tile = (v, l) => `<div class="tile"><div class="tile-v">${esc(v)}</div><div class="tile-l">${esc(l)}</div></div>`;
    $('overview').innerHTML = `<p><strong>${esc(c.code)} — ${esc(c.title)}</strong> · ${esc(b.required_or_elective)} · Year ${esc(b.year)} / Level ${esc(b.level)} · ${esc(b.credit_hours)} cr · QAC reviewer: ${esc(c.reviewer)} (${esc(c.reviewDate)})</p>
      <div class="tiles">${tile(b.clos.length, 'Approved CLOs')}${tile(cnt('NO_CHANGE'), 'No change')}${tile(cnt('MODIFY'), 'Modify')}${tile(cnt('OMIT'), 'Omit')}${tile(cnt('NEW'), 'New')}${tile(done.length + ' / ' + need.length, 'CC decisions recorded')}${tile(allDone.length + ' / ' + all.length, 'All ten courses')}</div>`;
    const notes = [];
    if (missing.length) notes.push(`QAC review files missing for: ${missing.join(', ')}.`);
    const chk = qac.courses[code].source_check || [];
    notes.push(chk.length ? `Source check: ${chk.length} difference(s) between the QAC PDF's “current” text and the approved data — ${chk.join('; ')}` : 'Source check: the “current approved” text, SO and PI mappings in the QAC PDF match the approved curriculum data.');
    $('sourceNotes').innerHTML = `<p class="muted small">${notes.map(esc).join('<br>')}</p>`;
  }

  /* ---------- 2. CLO cards ---------- */
  function listCells(item, f, d) {
    const base = item.base ? item.base[f] : null, prop = item.qac ? item.qac[f] : null;
    const eff = E.effective(item, 'cc', d);
    const baseCell = base ? chips(base, prop || [], 'chip-del') : '<span class="muted">— (new CLO)</span>';
    let qacCell;
    if (item.action === 'OMIT') qacCell = '<span class="removal">Removed</span>';
    else if (item.action === 'NO_CHANGE') qacCell = '<span class="muted">No change proposed</span>';
    else qacCell = chips(prop, base || [], 'chip-add') + ((f === 'ts' || f === 'am') && item.action === 'MODIFY' && !item.specified[f] ? ' <span class="muted small">(not specified — current retained)</span>' : '');
    let ccCell;
    if (d && d.decision === 'accept_revision') {
      const r = d.revised || {};
      const v = (f === 'ts' || f === 'am') ? (r[f] || []).join('; ') : (r[f] || []).join(', ');
      ccCell = `<input class="input rev-in" data-field="${f}" data-key="${esc(item.key)}" value="${esc(v)}" aria-label="Revised ${esc(FIELD_LABEL[f])} for CLO ${esc(item.key)}" placeholder="${f === 'ts' || f === 'am' ? 'separate with ;' : 'e.g. SO1, PI11'}">`;
    } else ccCell = eff ? chips(eff[f], base || [], 'chip-add') + (base ? removedChips(base, eff[f]) : '') : '<span class="removal">Removed</span>';
    const differs = item.qac && base ? !same(base[f], prop) : item.action === 'OMIT' || item.action === 'NEW';
    return { baseCell, qacCell, ccCell, differs };
  }
  const removedChips = (base, now) => base.filter(v => !now.includes(v)).map(v => `<span class="chip chip-del">${esc(v)}</span>`).join('');

  function cloCard(item, c) {
    const d = decOf(code)[item.key] || null;
    const [stLabel, stCls] = status(item, d);
    const base = item.base, q = item.qac;
    const eff = E.effective(item, 'cc', d);
    const needs = E.needsDecision(item);
    // statement row
    let baseTxt = base ? esc(base.text) : '<span class="muted">— (new CLO)</span>';
    let qacTxt, ccTxt;
    if (item.action === 'OMIT') { qacTxt = '<span class="removal">Proposed removal of this CLO</span>'; baseTxt = esc(base.text); }
    else if (item.action === 'NO_CHANGE') qacTxt = '<span class="muted">No change proposed</span>';
    else if (item.action === 'NEW') qacTxt = esc(q.text);
    else { baseTxt = diffText(base.text, q.text, 'del'); qacTxt = diffText(base.text, q.text, 'ins'); }
    if (d && d.decision === 'accept_revision') ccTxt = `<textarea class="input rev-in" rows="3" data-field="text" data-key="${esc(item.key)}" aria-label="Revised wording for CLO ${esc(item.key)}">${esc((d.revised && d.revised.text) || '')}</textarea>`;
    else ccTxt = eff ? (base && eff.text !== base.text ? diffText(base.text, eff.text, 'ins') : esc(eff.text)) : '<span class="removal">Removed</span>';
    const textDiff = item.action === 'MODIFY' && E.norm(base.text) !== E.norm(q.text) || item.action === 'NEW' || item.action === 'OMIT';
    const rows = [`<tr class="${textDiff ? 'diff' : ''}"><th scope="row">CLO statement</th><td>${baseTxt}</td><td>${qacTxt}</td><td>${ccTxt}</td></tr>`];
    for (const f of ['so', 'pi', 'ts', 'am']) {
      const x = listCells(item, f, d);
      rows.push(`<tr class="${x.differs ? 'diff' : ''}"><th scope="row">${esc(FIELD_LABEL[f])}</th><td>${x.baseCell}</td><td>${x.qacCell}</td><td>${x.ccCell}</td></tr>`);
    }
    const btns = needs ? `<div class="dec-row" role="group" aria-label="Decision for CLO ${esc(item.key)}">${E.DECISIONS.map(k => `<button type="button" class="dec-btn${d && d.decision === k ? ' on' : ''}" data-act="decide" data-key="${esc(item.key)}" data-d="${k}" aria-pressed="${d && d.decision === k}">${DEC_LABEL[k]}</button>`).join('')}${d && d.decision ? `<button type="button" class="dec-clear" data-act="clear" data-key="${esc(item.key)}">Clear decision</button>` : ''}</div>
      <label class="small muted" for="cm-${esc(item.key)}">Review comments${d && (d.decision === 'return' || d.decision === 'reject') ? ' (expected for this decision)' : ''}</label>
      <textarea id="cm-${esc(item.key)}" class="input" rows="2" data-field="comment" data-key="${esc(item.key)}">${esc((d && d.comment) || '')}</textarea>` : '<p class="muted small">QAC proposes no change; no committee decision required.</p>';
    const label = item.kind === 'new' ? `New CLO ${item.key.replace('N', '')}` : `CLO ${item.key}`;
    return `<article class="clo-card act-${item.action.toLowerCase()}" data-key="${esc(item.key)}">
      <header><h4>${esc(label)}</h4>${item.nqf ? `<span class="pill">${esc(item.nqf)}</span>` : ''}<span class="state-chip action-chip">${esc(ACTION_LABEL[item.action])}</span><span class="state-chip ${stCls}">${esc(stLabel)}</span></header>
      <div class="table-wrap"><table class="cmp"><thead><tr><th>Field</th><th>Current approved</th><th>QAC proposal</th><th>CC decision</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      ${item.justification ? `<p class="just"><strong>QAC justification:</strong> ${esc(item.justification)}</p>` : (needs ? '<p class="just muted">No QAC justification recorded.</p>' : '')}
      ${btns}</article>`;
  }
  function renderClos() {
    const c = courses[code]; $('cloList').innerHTML = c.items.map(i => cloCard(i, c)).join('');
    $('cloList').querySelectorAll('table.cmp tbody tr').forEach(tr => [...tr.querySelectorAll('td')].forEach((td, n) => td.setAttribute('data-h', ['Current approved', 'QAC proposal', 'CC decision'][n])));
  }

  $('cloList').addEventListener('click', ev => {
    const b = ev.target.closest('[data-act]'); if (!b) return;
    const key = b.dataset.key, item = courses[code].items.find(i => i.key === key), ds = decOf(code);
    if (b.dataset.act === 'clear') delete ds[key];
    else {
      const prev = ds[key] || {};
      ds[key] = { ...prev, decision: b.dataset.d };
      if (b.dataset.d === 'accept_revision' && !prev.revised) { const s = item.qac || item.base; ds[key].revised = { text: s.text, so: [...s.so], pi: [...s.pi], ts: [...s.ts], am: [...s.am] }; }
    }
    persist(); renderAll(true);
  });
  $('cloList').addEventListener('change', ev => {
    const el = ev.target.closest('[data-field]'); if (!el) return;
    const key = el.dataset.key, f = el.dataset.field, d = (decOf(code)[key] = decOf(code)[key] || {});
    if (f === 'comment') d.comment = el.value.trim();
    else {
      d.revised = d.revised || {};
      if (f === 'text') d.revised.text = el.value.trim();
      else if (f === 'so' || f === 'pi') {
        const codes = splitCodes(el.value), valid = f === 'so' ? soList : piList, bad = codes.filter(x => !valid.includes(x));
        d.revised[f] = codes.filter(x => valid.includes(x));
        $('ioStatus').textContent = bad.length ? `Ignored unknown ${f.toUpperCase()} code(s): ${bad.join(', ')}.` : '';
      } else d.revised[f] = splitMethods(el.value);
    }
    persist(); renderAll(true);
  });
  function persist() { if (!save()) $('ioStatus').textContent = 'Decisions could not be stored in this browser; use Export to keep them.'; }

  /* ---------- tables in the existing heat-map style ---------- */
  const piHead = group => `<tr class="so-group-row"><th class="course-column" rowspan="2">${group}</th>${soList.map(so => `<th class="so-${so.toLowerCase()}" colspan="${soPIs[so].length}">${so}</th>`).join('')}</tr><tr>${piList.map(pi => `<th class="pi-${pi.toLowerCase()}">${pi}</th>`).join('')}</tr>`;
  const piCell = (level, mark, tip) => {
    const m = mark && mark !== 'same' ? ' cell-' + mark : '';
    return level ? `<td class="pi-pi-x${m}" data-lv="${esc(level)}" title="${esc(tip || '')}">${esc(level)}</td>` : `<td class="cell-unmapped${m}" title="${esc(tip || '')}"></td>`;
  };
  const mkPi = (pi, level, mark, tip) => piCell(level, mark, tip).replace('pi-pi-x', 'pi-' + pi.toLowerCase());
  const mkSo = (so, levels, mark, tip) => {
    const c = E.soCell(levels, soPIs[so]), m = mark && mark !== 'same' ? ' cell-' + mark : '';
    if (!c.text) return `<td class="cell-unmapped${m}" title="${esc(tip || '')}"></td>`;
    return `<td class="so-${so.toLowerCase()}${c.mixed ? ' cell-mixed' : ''}${m}" title="${esc(c.details + (tip ? ' · ' + tip : ''))}">${esc(c.text)}</td>`;
  };

  /* ---------- 3. course alignment rows ---------- */
  function renderAlign() {
    const c = courses[code], basis = $('proposedBasis').value;
    const b = levelsFor(c, 'baseline'), p = levelsFor(c, basis);
    const mark = pi => (b[pi] && !p[pi] ? 'lost' : !b[pi] && p[pi] ? 'gained' : 'same');
    const row = (label, lv, proposed) => `<tr><th scope="row" class="course-column">${label}</th>${piList.map(pi => mkPi(pi, lv[pi] || '', proposed ? mark(pi) : '', proposed ? ({ lost: 'Mapping removed', gained: 'Mapping added — level to be resolved', same: '' })[mark(pi)] : '')).join('')}</tr>`;
    $('alignRows').innerHTML = `<div class="heatmap-wrap"><table class="heatmap-table align-table"><thead>${piHead('Version')}</thead><tbody>${row('Current approved', b, false)}${row(basis === 'qac' ? 'Proposed (QAC)' : 'Proposed (CC working)', p, true)}</tbody></table></div>`;
    const lost = piList.filter(pi => mark(pi) === 'lost'), gained = piList.filter(pi => mark(pi) === 'gained');
    const unres = piList.filter(pi => p[pi] === E.UNRESOLVED);
    $('alignLegend').innerHTML = `<p class="legend-line"><span class="lg lg-gained">+</span> mapping added &nbsp; <span class="lg lg-lost">−</span> mapping removed &nbsp; <span class="lg">?</span> level not specified by the review — to be resolved &nbsp; Levels: I Introduced, P Practiced, M Mastered. Existing levels are preserved; none are inferred.</p>
      <p class="small">${lost.length ? `<strong>Removed:</strong> ${esc(lost.join(', '))}. ` : ''}${gained.length ? `<strong>Added:</strong> ${esc(gained.join(', '))}. ` : ''}${!lost.length && !gained.length ? 'Course-level PI coverage is unchanged. ' : ''}${unres.length ? `<strong>Level to resolve:</strong> ${esc(unres.join(', '))}.` : ''}</p>`;
  }

  /* ---------- 4. program heat maps ---------- */
  function programStates() {
    const basis = $('heatBasis').value, scope = $('heatScope').value;
    const codes = scope === 'selected' ? [code] : order;
    const over = Object.fromEntries(codes.map(k => [k, E.alignment(courses[k], basis, decOf(k))]));
    const before = E.program(allCourses), after = E.program(allCourses, over);
    return { before, after, diff: E.diffProgram(before, after, piList, soPIs) };
  }
  function heatTable(levels, mode, diff, kind) {
    let html = `<div class="heatmap-wrap"><table class="heatmap-table prog-table"><thead>${mode === 'pi' ? piHead('Course') : `<tr><th class="course-column">Course</th>${soList.map(so => `<th class="so-${so.toLowerCase()}">${so}</th>`).join('')}</tr>`}</thead><tbody>`;
    let sep = false;
    allCourses.forEach(cr => {
      const k = cr.course_code;
      const d = diff && diff[mode][k];
      const anyChange = d && Object.values(d).some(v => v !== 'same');
      if (kind === 'diff' && !anyChange) return;
      if (!sep && cr.required_or_elective === 'Elective' && kind !== 'diff') { html += `<tr class="elective-separator"><td colspan="${(mode === 'pi' ? piList : soList).length + 1}">PROGRAM ELECTIVE COURSES</td></tr>`; sep = true; }
      html += `<tr${k === code ? ' class="sel-row"' : ''}><td class="course-column" title="${esc(cr.course_title)}"><strong>${esc(k)}</strong></td>`;
      if (mode === 'pi') piList.forEach(pi => { html += kind === 'diff' ? diffCellPi(pi, levels, d[pi], k) : mkPi(pi, levels[k][pi] || '', d && d[pi], d && d[pi] !== 'same' ? d[pi] : ''); });
      else soList.forEach(so => { html += kind === 'diff' ? diffCellSo(so, levels, d[so], k) : mkSo(so, levels[k], d && d[so], d && d[so] !== 'same' ? d[so] : ''); });
      html += '</tr>';
    });
    return html + '</tbody></table></div>';
  }
  let beforeRef;
  const diffCellPi = (pi, after, m, k) => m === 'same' ? `<td class="cell-dim"></td>` : m === 'lost' ? `<td class="cell-unmapped cell-lost" title="Lost (was ${esc(beforeRef[k][pi])})"></td>` : mkPi(pi, after[k][pi], m, m);
  const diffCellSo = (so, after, m, k) => m === 'same' ? `<td class="cell-dim"></td>` : m === 'lost' ? `<td class="cell-unmapped cell-lost" title="Lost"></td>` : mkSo(so, after[k], m, m);
  function renderHeat() {
    const mode = $('heatLevel').value, { before, after, diff } = programStates();
    beforeRef = before;
    $('heatBefore').innerHTML = heatTable(before, mode, null, 'before');
    $('heatAfter').innerHTML = heatTable(after, mode, diff, 'after');
    const affected = Object.keys(diff[mode]).filter(k => Object.values(diff[mode][k]).some(v => v !== 'same'));
    $('heatDiff').innerHTML = affected.length ? heatTable(after, mode, diff, 'diff') : '<p class="muted">No change at this level under the selected settings.</p>';
    const n = diff.counts[mode];
    $('heatSummary').innerHTML = `<p class="small"><strong>${mode.toUpperCase()}-level cells:</strong> ${n.gained} gained, ${n.lost} lost, ${n.modified} modified · <strong>Affected courses:</strong> ${affected.length ? esc(affected.join(', ')) : 'none'}. All ${allCourses.length} program courses are shown; courses without a QAC proposal are unchanged.</p>`;
    $('heatLegend').innerHTML = `<p class="legend-line"><span class="lg lg-gained">+</span> coverage gained &nbsp; <span class="lg lg-lost">−</span> coverage lost &nbsp; <span class="lg lg-mod">Δ</span> SO cell modified (levels differ) &nbsp; Same colours, scale and order as the Program Overview heat maps; in the difference view unchanged cells are greyed. “?” = level to be resolved.</p>`;
  }

  /* ---------- 5. statistics ---------- */
  const ROWS = [
    ['Total existing CLOs', s => s.existing], ['Unchanged CLOs', s => s.unchanged], ['Modified CLOs', s => s.modified], ['Omitted CLOs', s => s.omitted],
    ['Newly proposed CLOs (included)', s => s.added], ['Final proposed CLO count', s => s.final],
    ['— CLOs with wording changes', s => s.wording], ['— CLOs with SO/PI mapping changes', s => s.mapping], ['— CLOs with teaching-strategy changes', s => s.teaching], ['— CLOs with assessment-method changes', s => s.assessment],
    ['CLO–SO mappings added / removed / retained', s => `${s.soPairs.added} / ${s.soPairs.removed} / ${s.soPairs.retained}`],
    ['CLO–PI mappings added / removed / retained', s => `${s.piPairs.added} / ${s.piPairs.removed} / ${s.piPairs.retained}`],
    ['Course SO coverage added / removed / retained (unique)', s => `${s.soSet.added} / ${s.soSet.removed} / ${s.soSet.retained}`],
    ['Course PI coverage added / removed / retained (unique)', s => `${s.piSet.added} / ${s.piSet.removed} / ${s.piSet.retained}`],
    ['Unresolved review decisions', s => s.pending], ['PI levels to resolve', s => s.unresolvedLevels]
  ];
  function renderStats() {
    const sel = k => ({ qac: E.courseStats(courses[k], 'qac', {}), cc: E.courseStats(courses[k], 'cc', decOf(k)) });
    const mine = sel(code), all = order.map(sel);
    const tot = { qac: E.sumStats(all.map(a => a.qac)), cc: E.sumStats(all.map(a => a.cc)) };
    // QAC "unresolved" is every item awaiting a CC decision; the CC column counts undecided + returned.
    mine.qac.pending = mine.qac.needDecision; tot.qac.pending = tot.qac.needDecision;
    const body = ROWS.map(([l, f]) => `<tr><th scope="row">${esc(l)}</th><td>${esc(f(mine.qac))}</td><td>${esc(f(mine.cc))}</td><td>${esc(f(tot.qac))}</td><td>${esc(f(tot.cc))}</td></tr>`).join('');
    // charts
    const maxCl = Math.max(...all.map(a => a.qac.existing + a.qac.added));
    const bars = order.map((k, i) => { const s = all[i].qac; const seg = (v, cls) => v ? `<span class="seg ${cls}" data-w="${(v / maxCl * 100).toFixed(1)}" title="${v}"></span>` : ''; return `<div class="bar-row"><span class="bar-l">${esc(k)}</span><span class="bar-track">${seg(s.unchanged, 'seg-same')}${seg(s.modified, 'seg-mod')}${seg(s.omitted, 'seg-omit')}${seg(s.added, 'seg-new')}</span><span class="bar-n">${s.existing}→${s.final}</span></div>`; }).join('');
    const { before, after, diff } = programStates();
    const cover = so => allCourses.filter(cr => E.soCell(before[cr.course_code], soPIs[so]).text).length;
    const coverA = so => allCourses.filter(cr => E.soCell(after[cr.course_code], soPIs[so]).text).length;
    const soRows = soList.map(so => { const a = cover(so), b = coverA(so); return `<div class="bar-row"><span class="bar-l">${so}</span><span class="bar-track two"><span class="seg seg-base" data-w="${(a / allCourses.length * 100).toFixed(1)}"></span><span class="seg seg-after" data-w="${(b / allCourses.length * 100).toFixed(1)}"></span></span><span class="bar-n">${a} → ${b}${b !== a ? ` (${b > a ? '+' : ''}${b - a})` : ''}</span></div>`; }).join('');
    const piCover = piList.map(pi => [pi, allCourses.filter(cr => before[cr.course_code][pi]).length, allCourses.filter(cr => after[cr.course_code][pi]).length]).filter(x => x[1] !== x[2]).map(x => `${x[0]} ${x[1]}→${x[2]}`);
    const mode = $('heatLevel').value;
    $('stats').innerHTML = `<div class="table-wrap"><table class="stats-table"><thead><tr><th>Metric</th><th>${esc(code)} · QAC</th><th>${esc(code)} · CC working</th><th>Ten courses · QAC</th><th>Ten courses · CC working</th></tr></thead><tbody>${body}</tbody></table></div>
      <p class="muted small">Mapping counts compare unique CLO×SO (or CLO×PI) pairs, so each mapping is counted once; unique course-level coverage shows whether an SO/PI is still supported anywhere in the course. A merged or moved mapping therefore changes the CLO-level counts but not the course-level coverage. The CC column equals the approved baseline until decisions are recorded.</p>
      <div class="chart-grid"><div><h4>CLO outcome per course (QAC proposal)</h4><div class="bars">${bars}</div><p class="legend-line"><span class="sw seg-same"></span>unchanged <span class="sw seg-mod"></span>modified <span class="sw seg-omit"></span>omitted <span class="sw seg-new"></span>new</p></div>
      <div><h4>Courses covering each SO — before vs after</h4><div class="bars">${soRows}</div><p class="legend-line"><span class="sw seg-base"></span>approved <span class="sw seg-after"></span>after (${esc($('heatBasis').selectedOptions[0].text)}, ${esc($('heatScope').selectedOptions[0].text.toLowerCase())})</p></div></div>
      <p class="small"><strong>Program-level coverage change</strong> (${esc($('heatScope').selectedOptions[0].text.toLowerCase())}): PI cells +${diff.counts.pi.gained} / −${diff.counts.pi.lost}; SO cells +${diff.counts.so.gained} / −${diff.counts.so.lost} / Δ${diff.counts.so.modified}.${piCover.length ? ' PI course counts: ' + esc(piCover.join(', ')) + '.' : ''}</p>`;
    document.querySelectorAll('#stats [data-w]').forEach(el => { el.style.width = el.dataset.w + '%'; });
  }

  /* ---------- 6. summary ---------- */
  function buildSummary() {
    const L = [];
    const all = order.flatMap(k => courses[k].items.filter(E.needsDecision).map(i => [k, i]));
    const decided = all.filter(([k, i]) => { const d = decOf(k)[i.key]; return d && d.decision; });
    const tot = E.sumStats(order.map(k => E.courseStats(courses[k], 'cc', decOf(k))));
    L.push('CURRICULUM COMMITTEE RESPONSE TO QAC CLO REVIEW — TERM 261 (DRAFT WORKING REVISION)');
    L.push(`Generated ${new Date().toISOString().slice(0, 10)} from the CIP CLO Review Dashboard. The approved baseline is unchanged.`);
    L.push(`Decisions recorded: ${decided.length} of ${all.length} items requiring a decision; unresolved (pending or returned): ${tot.pending}.`);
    L.push(`CC working revision (ten courses): ${tot.existing} approved CLOs → ${tot.final} (omitted ${tot.omitted}, new ${tot.added}, modified ${tot.modified}, unchanged ${tot.unchanged}).`, '');
    order.forEach(k => {
      const c = courses[k], s = E.courseStats(c, 'cc', decOf(k)), q = E.courseStats(c, 'qac', {});
      L.push(`${k} — ${c.title}  [QAC reviewer: ${c.reviewer}, ${c.reviewDate}]`);
      L.push(`  QAC proposes: ${q.omitted} omitted, ${q.added} new, ${q.modified} modified, ${q.unchanged} unchanged. CC working: ${s.final} CLOs; ${s.pending} unresolved.`);
      c.items.filter(E.needsDecision).forEach(i => {
        const d = decOf(k)[i.key], lab = i.kind === 'new' ? 'New CLO ' + i.key.slice(1) : 'CLO ' + i.key;
        let line = `  - ${lab} [QAC: ${ACTION_LABEL[i.action]}] → ${d && d.decision ? DEC_LABEL[d.decision] : 'PENDING'}`;
        if (d && d.decision === 'accept_revision' && d.revised) line += ` | revised: "${d.revised.text}" (${(d.revised.so || []).join(', ')}; ${(d.revised.pi || []).join(', ')})`;
        if (d && d.comment) line += ` | CC comment: ${d.comment}`;
        L.push(line);
      });
      const b = levelsFor(c, 'baseline'), p = levelsFor(c, 'cc');
      const lost = piList.filter(x => b[x] && !p[x]), gained = piList.filter(x => !b[x] && p[x]);
      L.push(`  Alignment effect (CC working): ${lost.length ? 'PI removed ' + lost.join(', ') + '. ' : ''}${gained.length ? 'PI added ' + gained.join(', ') + ' (level to be resolved). ' : ''}${!lost.length && !gained.length ? 'no change in PI coverage.' : ''}`, '');
    });
    return L.join('\n');
  }
  function renderSummary() { $('summaryText').value = buildSummary(); }

  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('exportJson').addEventListener('click', () => {
    download('CIP_CLO_Review_Decisions_T261.json', JSON.stringify({ schema: 'cip-clo-review-decisions', version: 1, term: '261', exported_at: new Date().toISOString(), source: 'data/qac_clo_review_term_261.json', decisions }, null, 2), 'application/json');
    $('ioStatus').textContent = 'Decisions exported.';
  });
  $('importJson').addEventListener('change', ev => {
    const f = ev.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const obj = JSON.parse(r.result), errs = E.validateDecisions(obj, courses);
        if (errs.length) { $('ioStatus').textContent = 'Import rejected: ' + errs.slice(0, 4).join(' '); return; }
        let n = 0; for (const [k, ds] of Object.entries(obj.decisions)) { decisions[k] = ds; n += Object.keys(ds).length; }
        persist(); renderAll(); $('ioStatus').textContent = `Imported ${n} decision record(s) from ${f.name}.`;
      } catch (e) { $('ioStatus').textContent = 'Import rejected: the file is not valid JSON.'; }
      ev.target.value = '';
    };
    r.readAsText(f);
  });
  $('copySummary').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('summaryText').value); $('ioStatus').textContent = 'Summary copied.'; } catch (e) { $('summaryText').select(); $('ioStatus').textContent = 'Select the text and copy it manually.'; } });
  $('downloadSummary').addEventListener('click', () => download('CIP_CLO_Review_Summary_T261.txt', $('summaryText').value, 'text/plain'));
  $('resetCourse').addEventListener('click', () => { if (confirm(`Clear all working decisions for ${code}?`)) { delete decisions[code]; persist(); renderAll(); } });
  $('resetAll').addEventListener('click', () => { if (confirm('Clear all working decisions for all courses?')) { decisions = {}; persist(); renderAll(); } });

  function renderAll(keepClos) {
    renderOverview(); if (!keepClos) renderClos(); else { const y = window.scrollY; renderClos(); window.scrollTo(0, y); }
    renderAlign(); renderHeat(); renderStats(); renderSummary();
  }
  renderAll();
});
