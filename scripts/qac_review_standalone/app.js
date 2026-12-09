/* Standalone QAC review — user interface. Inlined into the HTML by the build script. */
(function () {
  const E = window.CLOReviewEngine, Q = window.QACCore, esc = Q.esc;
  const $ = id => document.getElementById(id);
  const DS = JSON.parse($('dataset').textContent);
  const CSS = $('app-style').textContent;
  const CH = DS.chair || null; // present only in a reviewer-prepared copy (e.g. the Chair's draft)
  const KEY = 'qacCloReview.' + (CH ? 'chair.' : '') + DS.datasetId;
  const SUM = DS.summary;
  const state = { reviewer: '', decisions: {}, notes: {}, view: 'overview', basis: CH ? 'chair' : 'qac' };
  const clone = o => JSON.parse(JSON.stringify(o));
  const loadDefaults = () => { if (CH) { state.reviewer = CH.reviewer; state.decisions = Q.cleanDecisions(DS, clone(CH.decisions)); state.notes = Q.cleanNotes(DS, clone(CH.notes)); } };
  const tabId = c => c.replace(/\s+/g, '');
  const courseOf = code => DS.courses.find(c => c.code === code);
  const imported = { a: null, b: null };

  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const hasWork = () => !!state.reviewer || Object.values(state.decisions).some(v => v.decision || v.comment) || Object.values(state.notes).some(Boolean);
  const say = msg => { $('status').textContent = msg; };

  /* ---------- local saving ---------- */
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ reviewer: state.reviewer, decisions: state.decisions, notes: state.notes }));
      $('saveState').textContent = 'Saved automatically in this browser. Export a draft file for a backup.';
    } catch (e) {
      $('saveState').textContent = 'Automatic saving is NOT available in this browser — use “Save draft file” before closing.';
    }
  }
  function restore() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      localStorage.setItem(KEY + '.probe', '1'); localStorage.removeItem(KEY + '.probe');
      if (!v) loadDefaults();
      if (v) {
        state.reviewer = typeof v.reviewer === 'string' ? v.reviewer : '';
        state.decisions = Q.cleanDecisions(DS, v.decisions);
        state.notes = Q.cleanNotes(DS, v.notes);
        if (hasWork()) say(`Restored a saved draft${state.reviewer ? ' for ' + state.reviewer : ''}. If this is not your review, choose “Start fresh”.`);
      }
      $('saveState').textContent = 'Automatic saving is on. Export a draft file for a backup.';
    } catch (e) {
      $('saveState').textContent = 'Automatic saving is NOT available in this browser — use “Save draft file” before closing.';
    }
  }

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const readFile = (file, done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => say('The file could not be read.'); r.readAsText(file); };
  const slug = s => s.trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'Reviewer';

  /* ---------- my review ---------- */
  const decisionOf = id => (state.decisions[id] && state.decisions[id].decision) || null;
  const doneIn = c => c.items.filter(i => decisionOf(i.id)).length;

  function renderProgress() {
    const t = Q.tally(DS, state.decisions), done = t.total - t.undecided;
    $('progressBar').max = t.total; $('progressBar').value = done;
    $('progressText').textContent = `${done} of ${t.total} completed · ${t.undecided} undecided (Accept ${t.accept} · Reject ${t.reject} · Request Revision ${t.revision}) · ${Q.confirmEntries(DS).length} further items to confirm are comment only`;
    renderTabs();
    const open = Q.proposals(DS).filter(p => !decisionOf(p.item.id));
    $('openSummary').textContent = open.length ? `Show undecided items (${open.length})` : 'All items decided';
    $('openList').innerHTML = open.map(p => `<button type="button" class="chip" data-jump="${esc(p.item.id)}" data-course="${esc(p.course.code)}">${esc(p.item.id)}</button>`).join('');
  }

  const decisionById = id => decisionOf(id);
  function renderTable(c) {
    const el = $('cloTable'); if (el) el.innerHTML = Q.comparisonHtml(E, c, SUM.rows[c.code], decisionById);
  }
  function renderCourse(c) {
    const cards = c.items.map(item => {
      const v = state.decisions[item.id] || {};
      return `<article class="card ${item.action.toLowerCase()}" id="item-${esc(item.id)}" data-id="${esc(item.id)}">
        <h3><span>${esc(item.label)}</span><span class="badge">${esc(item.actionLabel)}</span><span class="id">${esc(item.id)}</span></h3>
        ${Q.proposalHtml(E, item)}${CH && CH.recs[item.id] ? Q.recHtml(CH.recs[item.id], 'card-rec', 'Chair recommends (not part of the QAC proposal):') : ''}
        <div class="choices" role="group" aria-label="Decision for ${esc(item.id)}">${Object.entries(Q.DECISIONS).map(([k, l]) => `<button type="button" data-d="${k}" aria-pressed="${v.decision === k}">${l}</button>`).join('')}<span class="state">${v.decision ? '' : 'Undecided'}</span></div>
        <label class="comment-label">Comment (optional)<textarea rows="2" autocomplete="off">${esc(v.comment || '')}</textarea></label>
      </article>`;
    }).join('');
    const toConfirm = Q.confirmHtml(c, e => `<label class="comment-label">Comment (optional)<textarea rows="2" autocomplete="off" data-note="${esc(e.id)}">${esc(state.notes[e.id] || '')}</textarea></label>`);
    const n = c.confirm ? c.confirm.flatMap(g => g.entries).length : 0;
    return `<h2>${esc(c.code)} — ${esc(c.title)}</h2><p class="muted">${Q.byline(c)} · ${c.items.length} proposed change(s) to decide${n ? ` · ${n} comment-only items` : ''}</p>${Q.courseContextHtml(c)}
      <h3 class="sec">CLO comparison — all approved CLOs and the complete proposed structure</h3>
      <p class="legend">SO/PI: the current column is the approved reference; in the proposed column <span class="mp ad">+ added</span> mappings are green and <span class="mp rm">removed</span> mappings are listed separately. Select a row (or “Review ↓”) to jump to its detailed card.${c.confirm ? ' Comment-only rows carry no decision: the submission states no correspondence, omission or addition for them.' : ''}</p>
      <div id="cloTable">${Q.comparisonHtml(E, c, SUM.rows[c.code], decisionById)}</div>
      ${resolutionHtml(c)}<h3 class="sec">Detailed proposals</h3>${cards}${toConfirm}`;
  }

  /** Chair-only: the reviewer's recommended final CLO set for a course, shown apart from the QAC proposal. */
  function resolutionHtml(c) {
    const r = CH && CH.resolution && CH.resolution[c.code]; if (!r) return '';
    const chips = (a, cls) => a.map(v => `<span class="mp ${cls || ''}">${esc(v)}</span>`).join(' ');
    const rows = r.final.map(f => `<tr><td data-h="Final CLO"><b>${esc(f.num)}</b></td><td data-h="Recommended wording">${esc(f.text)}<div class="nqf">NQF domain: ${esc(f.nqf)}</div></td><td data-h="SO">${chips(f.so, 'rc')}</td><td data-h="PI">${chips(f.pi, 'rc')} ${f.cond.map(v => `<span class="mp cond" title="Conditional: level not established; needs rubric confirmation">${esc(v)}?</span>`).join(' ')}</td><td data-h="Status"><span class="act merge">${esc(f.status)}</span><div class="tags">${esc(f.source)}</div></td><td data-h="Assessment evidence">${esc(f.evidence)}</td></tr>`).join('');
    return `<h3 class="sec">${esc(r.title)} <span class="scen after">Chair’s draft</span></h3><div class="flag">${esc(r.intro)}</div>
      <div class="tablewrap"><table class="restable"><thead><tr><th>Final CLO</th><th>Recommended wording</th><th>SO</th><th>PI</th><th>Status and source</th><th>Assessment evidence</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="legend"><span class="mp cond">PI?</span> conditional PI, shown as unresolved (?) on the maps until the evidence is confirmed.</p>
      <div class="chairrec"><b>Still to confirm:</b><ul>${r.flags.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }

  /* ---------- overview ---------- */
  let mapLevel = 'so';
  const LV = ['I', 'P', 'M'];
  /** SO cell. Default: the Program Overview rule (all distinct levels). Chair's copy: the lowest mapped PI level, never averaged. */
  function soCellOf(lv, pis) {
    if (!CH || CH.soRule !== 'lowest') return E.soCell(lv, pis);
    const m = pis.filter(p => lv[p]).map(p => [p, lv[p]]);
    if (!m.length) return { text: '', mixed: false, details: '' };
    const known = m.filter(([, l]) => LV.includes(l)).map(([, l]) => LV.indexOf(l)), unres = m.filter(([, l]) => !LV.includes(l)).map(([p]) => p);
    const details = m.map(([p, l]) => `${p}=${l}`).join(', ');
    return known.length ? { text: LV[Math.min(...known)], mixed: false, details: `lowest of ${details}`, unres } : { text: '?', mixed: false, details, unres };
  }
  const afterLv = () => (CH && state.basis === 'chair' ? SUM.afterRec : SUM.after);
  const pendOf = () => (CH && state.basis === 'chair' ? SUM.pendingRec : SUM.pending);
  function programDiff() {
    const after = afterLv(), d = E.diffProgram(SUM.before, after, SUM.piList, SUM.soPIs), c = { gained: 0, lost: 0, modified: 0 };
    for (const k of Object.keys(SUM.before)) for (const so of SUM.soList) {
      const b = soCellOf(SUM.before[k], SUM.soPIs[so]).text, a = soCellOf(after[k], SUM.soPIs[so]).text;
      const m = b === a ? 'same' : !b ? 'gained' : !a ? 'lost' : 'modified';
      d.so[k][so] = m; if (m !== 'same') c[m]++;
    }
    d.counts.so = c; return d;
  }
  const cnt = a => Q.proposals(DS).filter(p => p.item.action === a).length;
  function mapTable(levels, kind, diff) {
    const so = SUM.soList, pis = SUM.piList;
    const piHead = `<tr class="so-group-row"><th class="course-column" rowspan="2">Course</th>${so.map(x => `<th class="so-${x.toLowerCase()}" colspan="${SUM.soPIs[x].length}">${x}</th>`).join('')}</tr><tr>${pis.map(p => `<th class="pi-${p.toLowerCase()}">${p}</th>`).join('')}</tr>`;
    const soHead = `<tr><th class="course-column">Course</th>${so.map(x => `<th class="so-${x.toLowerCase()}">${x}</th>`).join('')}</tr>`;
    let html = `<div class="heatmap-wrap"><table class="heatmap-table ${mapLevel}" data-map="${kind}"><thead>${mapLevel === 'pi' ? piHead : soHead}</thead><tbody>`;
    for (const cr of SUM.courses.filter(c => !c.elective)) {
      const k = cr.code, d = kind === 'after' ? diff[mapLevel][k] : null, pend = new Set(pendOf()[k] || []);
      html += `<tr${cr.reviewed ? ' class="rev"' : ''}><td class="course-column" title="${esc(cr.title)}">${cr.reviewed ? `<button type="button" class="linklike" data-tab="${esc(k)}">${esc(k)}</button>` : `<strong>${esc(k)}</strong>`}</td>`;
      const lv = levels[k];
      if (mapLevel === 'pi') for (const pi of pis) {
        const m = d && d[pi] !== 'same' ? d[pi] : '', p = pend.has(pi) ? ' cell-pending' : '', cls = (m ? ' cell-' + m : '') + p;
        const asg = (SUM.assigned && SUM.assigned[k] && SUM.assigned[k][pi] && kind === 'after') ? `Level ${SUM.assigned[k][pi].level} assigned by the CC Chair: ${SUM.assigned[k][pi].reason}` : '';
        const tip = [asg, m === 'lost' ? `Mapping lost (was ${S_before(k, pi)})` : m === 'gained' ? 'Mapping gained' : '', p ? 'Unresolved: depends on EE 351 items with no stated correspondence' : '', lv[pi] === '?' ? 'Proficiency level not established' : ''].filter(Boolean).join(' · ');
        html += lv[pi] ? `<td class="pi-${pi.toLowerCase()}${cls}" title="${esc(tip)}">${esc(lv[pi])}</td>` : `<td class="cell-unmapped${cls}" title="${esc(tip)}"></td>`;
      } else for (const x of so) {
        const c = soCellOf(lv, SUM.soPIs[x]), m = d && d[x] !== 'same' ? d[x] : '', p = SUM.soPIs[x].some(pi => pend.has(pi) && lv[pi]) ? ' cell-pending' : '', cls = (m ? ' cell-' + m : '') + p + (c.unres && c.unres.length ? ' cell-unres' : '');
        const asgS = SUM.assigned && SUM.assigned[k] && kind === 'after' ? SUM.soPIs[x].filter(pi => SUM.assigned[k][pi] && lv[pi]).map(pi => `${pi} level ${SUM.assigned[k][pi].level} assigned by the CC Chair`).join('; ') : '';
        const tip = [c.details, asgS, c.unres && c.unres.length ? `Level not established for ${c.unres.join(', ')}` : '', m ? ({ gained: 'SO coverage gained', lost: 'SO coverage lost', modified: 'SO levels changed' })[m] : '', p ? 'Unresolved: depends on EE 351 items with no stated correspondence' : ''].filter(Boolean).join(' · ');
        html += c.text ? `<td class="so-${x.toLowerCase()}${c.mixed ? ' cell-mixed' : ''}${cls}" title="${esc(tip)}">${esc(c.text)}</td>` : `<td class="cell-unmapped${cls}" title="${esc(tip)}"></td>`;
      }
      html += '</tr>';
    }
    return html + '</tbody></table></div>';
  }
  const S_before = (k, pi) => SUM.before[k][pi] || '';
  const decOfItem = id => decisionOf(id) || 'undecided';
  const segs = items => items.map(i => `<i class="seg ${decOfItem(i.id)}" title="${esc(i.id)}: ${esc(Q.label(decisionOf(i.id)))}"></i>`).join('');
  const mapsSection = (diff, n, unres, pendCount, chairAfter) => {
    const lvl = b => `<button type="button" data-level="${b}" aria-pressed="${mapLevel === b}">${b.toUpperCase()} level</button>`;
    return `<h2>SO / PI alignment — before and after</h2>
      <div class="notice"><strong>The “After” map is a ${chairAfter ? 'proposed scenario — the QAC proposal with the CC Chair’s recommended resolution applied —' : 'QAC proposal scenario'}, not an approved curriculum revision.</strong> It assumes every ${chairAfter ? 'submitted change and recommendation is' : 'submitted change is'} adopted.${CH ? ' Each SO cell shows the lowest mapped PI level (I → P → M, never averaged); individual PI levels are unchanged underneath.' : ''} Only the core (required) courses are shown; core courses without a QAC submission (${SUM.courses.filter(c => !c.elective && !c.reviewed).length}) are unchanged, and electives are unchanged and omitted. Approved proficiency levels are kept; a newly supported PI whose level is not established is shown as “?”. Nothing is inferred for the EE 351 items that have no stated correspondence${pendCount ? ' (dashed outline = unresolved)' : ''}.</div>
      <div class="mapbar no-print"><span><strong>View:</strong> ${lvl('so')} ${lvl('pi')}</span>${CH ? `<span><strong>After shows:</strong> <button type="button" data-basis="chair" aria-pressed="${state.basis === 'chair'}">CC Chair’s resolution</button> <button type="button" data-basis="qac" aria-pressed="${state.basis === 'qac'}">QAC proposal</button></span>` : ''}</div>
      <p class="legend"><span class="lg lg-g">+</span>added <span class="lg lg-l">−</span>removed <span class="lg lg-m">Δ</span>level changed <span class="lg lg-p">&nbsp;</span>unresolved <span class="lg">?</span>level not established · I Introduced, P Practiced, M Mastered${CH ? ' · SO cell = lowest mapped PI level' : ''}</p>
      <div class="mapgrid ${mapLevel}"><div><h3 class="sec">Before — current approved alignment <span class="scen before">approved</span></h3>${mapTable(SUM.before, 'before', diff)}</div>
      <div><h3 class="sec">After — ${chairAfter ? 'CC Chair’s recommended resolution' : 'QAC-proposed alignment'} <span class="scen after">${chairAfter ? 'proposed scenario' : 'proposal scenario'}</span></h3>${mapTable(afterLv(), 'after', diff)}</div></div>
      ${SUM.assigned ? `<div class="assigned"><strong>Levels assigned to newly mapped PIs</strong> (no approved level exists; approved levels are unchanged in the Before map). Each takes the Practiced/Introduced level already established for its SO in the course:<ul>${Object.entries(SUM.assigned).flatMap(([code, pis]) => Object.entries(pis).map(([pi, a]) => `<li><b>${esc(code)} ${esc(pi)} = ${esc(a.level)}</b> — ${esc(a.reason)}</li>`)).join('')}</ul></div>` : ''}
      <p><strong>${mapLevel.toUpperCase()}-level cells:</strong> ${n.gained} added, ${n.lost} removed${mapLevel === 'so' ? `, ${n.modified} with changed levels` : ''}. ${unres} PI mapping(s) newly supported without an established level (“?”)${pendCount ? `; ${pendCount} EE 351 PI cell(s) unresolved` : ''}.</p>`;
  };
  /** Chair's executive dashboard: presentation view of the CC response (counts follow the decisions on screen). */
  function dashboardHtml(t, diff, n, unres, pendCount) {
    const total = t.total, pct = v => (total ? Math.round(v * 100 / total) : 0);
    const kpi = (v, l, cls) => `<div class="kpi ${cls}"><b>${v}</b><span>${l}</span></div>`;
    const revs = Q.proposals(DS).filter(p => decisionOf(p.item.id) === 'revision');
    const byCourse = DS.courses.map(c => ({ c, list: revs.filter(p => p.course.code === c.code) })).filter(g => g.list.length);
    const revHtml = byCourse.length ? byCourse.map(g => `<div class="revcourse"><h4><button type="button" class="linklike" data-tab="${esc(g.c.code)}">${esc(g.c.code)}</button> ${esc(g.c.title)} <span class="muted">(${g.list.length})</span></h4><ul>${g.list.map(p => `<li><b>${esc(p.item.label)}</b> <span class="muted">${esc(p.item.actionLabel)}</span> — ${esc((state.decisions[p.item.id] || {}).comment || '')} <button type="button" class="go" data-jump-item="${esc(p.item.id)}" data-course="${esc(g.c.code)}">Open ↓</button></li>`).join('')}</ul></div>`).join('') : '<p class="muted">No revisions are currently requested.</p>';
    const rows = DS.courses.map(c => {
      const by = a => c.items.filter(i => i.action === a).length, cl = c.confirm ? c.confirm.flatMap(g => g.entries).length : 0;
      return `<tr><td><button type="button" class="linklike" data-tab="${esc(c.code)}">${esc(c.code)}</button></td><td>${esc(c.title)}</td><td>${by('MODIFY') + by('MERGE')}</td><td>${by('OMIT')}</td><td>${by('NEW')}</td><td>${cl || '—'}</td><td class="strip">${segs(c.items)}</td></tr>`;
    }).join('');
    return `<section class="hero"><h2 class="print-only">Curriculum Committee Response to QAC CLO Review — Term ${esc(DS.term)}</h2>
      <div class="proposed-banner"><b>Proposed CC response — draft for discussion.</b> This is not an officially approved curriculum change: the approved curriculum and the QAC submissions are unchanged, and nothing here takes effect until formally approved.</div>
      <p class="exec">The Curriculum Committee thanks the QAC for its careful work to sharpen CLO wording, simplify SO mappings and reduce assessment workload, and supports these aims. Of the ${total} proposals across ${DS.courses.length} courses, the CC proposes to accept ${t.accept} and to request specific revisions to ${t.revision}${t.reject ? `, and to reject ${t.reject}` : ', with none rejected'}${t.undecided ? `; ${t.undecided} not yet decided` : ''}.</p>
      <div class="kpis">${kpi(t.accept, 'Accepted', 'k-acc')}${kpi(t.revision, 'Request Revision', 'k-rev')}${kpi(t.reject, 'Rejected', 'k-rej')}${kpi(DS.courses.length, 'Courses reviewed', 'k-crs')}${t.undecided ? kpi(t.undecided, 'Undecided', 'k-und') : ''}</div>
      <div class="dist" role="img" aria-label="Distribution of decisions"><div class="distbar">${[['accept', t.accept, 'Accept'], ['revision', t.revision, 'Revision'], ['reject', t.reject, 'Reject'], ['undecided', t.undecided, 'Undecided']].filter(x => x[1]).map(x => `<span class="d-${x[0]}" style="flex:${x[1]}">${x[2]} ${x[1]} · ${pct(x[1])}%</span>`).join('')}</div></div></section>
      <div class="twocol"><section class="panelbox"><h3>Requested revisions (${revs.length})</h3>${revHtml}</section>
      <section class="panelbox"><h3>CC position on one-to-one CLO–SO mapping</h3><p>${esc(CH.position)}</p><p class="muted">${esc(CH.positionNote)}</p>
      <h3>Other points for discussion</h3><ul class="obs">${CH.observations.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section></div>
      <h2>Course summary</h2><div class="tablewrap"><table class="ov plain"><thead><tr><th>Course</th><th>Title</th><th>Modified</th><th>Omitted</th><th>Added</th><th>EE351 clarifications</th><th>Decisions (one block per proposal)</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="legend"><i class="seg accept"></i>Accept <i class="seg revision"></i>Request Revision <i class="seg reject"></i>Reject <i class="seg undecided"></i>Undecided · ${total} decision items; ${Q.confirmEntries(DS).length} EE351 clarification items are answered by comment and take no decision.</p>
      <div class="row no-print printbar"><button type="button" class="primary" data-print="summary">Print executive summary</button><button type="button" data-print="full">Print full detailed review</button></div>
      ${mapsSection(diff, n, unres, pendCount, CH && state.basis === 'chair')}`;
  }
  function renderOverview() {
    const t = Q.tally(DS, state.decisions), mods = cnt('MODIFY') + cnt('MERGE'), conf = Q.confirmEntries(DS).length;
    const diff = programDiff(), n = diff.counts[mapLevel], chairAfter = CH && state.basis === 'chair';
    const unres = Object.values(afterLv()).reduce((a, lv) => a + Object.values(lv).filter(v => v === '?').length, 0);
    const pendCount = Object.values(pendOf()).reduce((a, l) => a + l.length, 0);
    if (CH) return dashboardHtml(t, diff, n, unres, pendCount);
    const tile = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
    const rows = DS.courses.map(c => {
      const by = a => c.items.filter(i => i.action === a).length, r = SUM.rows[c.code];
      const cl = c.confirm ? c.confirm.flatMap(g => g.entries).length : 0;
      return `<tr><td><button type="button" class="linklike" data-tab="${esc(c.code)}">${esc(c.code)}</button></td><td>${esc(c.title)}</td><td>${r.reduce((a, x) => a + x.cur.length, 0)}</td><td>${by('MODIFY')}${by('MERGE') ? ` + ${by('MERGE')} merge` : ''}</td><td>${by('OMIT')}</td><td>${by('NEW')}</td><td>${cl || '—'}</td><td>${doneIn(c)}/${c.items.length}</td></tr>`;
    }).join('');
    return `<h2>Program overview — QAC proposal, Term ${esc(DS.term)}</h2>
      <div class="tiles">${tile(DS.courses.length, 'Courses reviewed')}${tile(mods, `Modifications${cnt('MERGE') ? ` (incl. ${cnt('MERGE')} merge)` : ''}`)}${tile(cnt('OMIT'), 'Omissions')}${tile(cnt('NEW'), 'Additions')}${tile(conf, 'Clarification items (comment only)')}${tile(`${t.total - t.undecided}/${t.total}`, 'Decisions made')}</div>
      <p class="muted">${t.total} decision items in all${conf ? ` plus ${conf} comment-only clarification items, which take no decision` : ''}. Nothing is pre-decided: every decision starts blank.</p>
      <div class="tablewrap"><table class="ov plain"><thead><tr><th>Course</th><th>Title</th><th>Approved CLOs</th><th>Modified</th><th>Omitted</th><th>Added</th><th>Comment only</th><th>Decided</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${mapsSection(diff, n, unres, pendCount, chairAfter)}`;
  }

  /* ---------- tabs ---------- */
  function renderTabs() {
    const t = Q.tally(DS, state.decisions), tab = (id, label, sub, extra) => `<button type="button" role="tab" id="tab-${tabId(id)}" data-view="${esc(id)}" aria-selected="${state.view === id}" class="${extra || ''}"><span>${esc(label)}</span><small>${esc(sub)}</small></button>`;
    $('tabs').innerHTML = tab('overview', 'Overview', `${t.total - t.undecided}/${t.total}`, t.undecided ? '' : 'done')
      + DS.courses.map(c => tab(c.code, tabId(c.code), `${doneIn(c)}/${c.items.length}`, doneIn(c) === c.items.length ? 'done' : '')).join('')
      + '<span class="sep"></span>' + tab('compare', 'Compare Reviews', 'two reviewers', 'cmp-tab');
  }
  function renderPanel() {
    const c = courseOf(state.view);
    $('panel').innerHTML = state.view === 'overview' ? renderOverview() : renderCourse(c);
    $('panel').setAttribute('aria-labelledby', 'tab-' + tabId(state.view));
    const idx = DS.courses.findIndex(x => x.code === state.view);
    $('prev').disabled = state.view === 'overview';
    $('next').disabled = idx === DS.courses.length - 1;
    $('prev').textContent = idx <= 0 ? '← Overview' : '← Previous course';
  }
  const renderMine = () => { $('reviewer').value = state.reviewer; renderPanel(); renderProgress(); };
  function go(view) {
    state.view = view;
    $('mine').hidden = view === 'compare'; $('compare').hidden = view !== 'compare'; $('reviewBar').hidden = view === 'compare';
    if (view !== 'compare') renderMine(); else renderTabs();
    say(''); window.scrollTo(0, 0);
  }
  $('tabs').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) go(b.dataset.view); });
  $('tabs').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const all = [...$('tabs').querySelectorAll('[data-view]')], i = all.indexOf(document.activeElement); if (i < 0) return;
    const n = all[(i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]; const v = n.dataset.view; go(v); [...$('tabs').querySelectorAll('[data-view]')].find(x => x.dataset.view === v).focus(); e.preventDefault();
  });
  $('panel').addEventListener('click', e => {
    const tb = e.target.closest('[data-tab]'); if (tb) { go(tb.dataset.tab); return; }
    const bs = e.target.closest('[data-basis]'); if (bs) { state.basis = bs.dataset.basis; const y = window.scrollY; renderPanel(); window.scrollTo(0, y); return; }
    const lv = e.target.closest('[data-level]'); if (lv) { mapLevel = lv.dataset.level; const y = window.scrollY; renderPanel(); window.scrollTo(0, y); return; }
    const ji = e.target.closest('[data-jump-item]'); if (ji) { go(ji.dataset.course); jumpTo('item-' + ji.dataset.jumpItem); return; }
    const pr = e.target.closest('[data-print]'); if (pr) { printView(pr.dataset.print); return; }
    const g = e.target.closest('[data-go]');
    if (g && !e.target.closest('button[data-d]')) jumpTo(g.dataset.go);
  });
  /* ---------- printing (executive summary = Overview tab; full review = overview + every course) ---------- */
  function fullPrintHtml() {
    const lab = { accept: 'Accept', reject: 'Reject', revision: 'Request Revision' };
    const courses = DS.courses.map(c => {
      const rows = c.items.map(i => { const v = state.decisions[i.id] || {}, rec = CH && CH.recs[i.id];
        return `<tr><td><b>${esc(i.label)}</b><div class="muted">${esc(i.id)} · ${esc(i.actionLabel)}</div></td><td class="pd ${v.decision || 'undecided'}">${esc(Q.label(v.decision))}</td><td>${esc(v.comment || '')}${rec ? Q.recHtml(rec) : ''}</td></tr>`; }).join('');
      const res = resolutionHtml(c);
      return `<section class="pcourse"><h2>${esc(c.code)} — ${esc(c.title)}</h2><p class="muted">${Q.byline(c)}</p>${Q.courseContextHtml(c)}
        <h3 class="sec">CLO comparison</h3>${Q.comparisonHtml(E, c, SUM.rows[c.code], decisionById)}${res}
        <h3 class="sec">CC decisions and explanations</h3><table class="plain pdec"><thead><tr><th>Proposal</th><th>CC decision</th><th>Explanation and Chair’s alternative</th></tr></thead><tbody>${rows}</tbody></table>
        ${Q.confirmHtml(c, e => `<p class="comment"><strong>CC comment:<\/strong> ${state.notes[e.id] ? esc(state.notes[e.id]) : '—'}<\/p>`)}</section>`;
    }).join('');
    return `<section class="pcourse first">${renderOverview()}</section>${courses}`;
  }
  function printView(kind) {
    if (kind === 'full') { $('printArea').innerHTML = fullPrintHtml(); document.body.classList.add('print-full'); }
    window.print();
  }
  window.addEventListener('afterprint', () => { document.body.classList.remove('print-full'); $('printArea').innerHTML = ''; });

  function jumpTo(elId) {
    const el = document.getElementById(elId); if (!el) return;
    el.scrollIntoView({ block: 'start' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    const f = el.querySelector('button[data-d],textarea'); if (f) f.focus({ preventScroll: true });
  }

  $('reviewer').addEventListener('input', e => { state.reviewer = e.target.value; save(); });
  $('panel').addEventListener('click', e => {
    const b = e.target.closest('button[data-d]'); if (!b) return;
    const card = b.closest('[data-id]'), id = card.dataset.id;
    const v = state.decisions[id] = state.decisions[id] || { decision: null, comment: '' };
    v.decision = v.decision === b.dataset.d ? null : b.dataset.d; // pressing the active choice again clears it
    card.querySelectorAll('button[data-d]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.d === v.decision)));
    card.querySelector('.state').textContent = v.decision ? '' : 'Undecided';
    save(); renderProgress(); renderTable(courseOf(state.view));
  });
  $('panel').addEventListener('input', e => {
    if (e.target.tagName !== 'TEXTAREA') return;
    if (e.target.dataset.note) { state.notes[e.target.dataset.note] = e.target.value; save(); return; }
    const id = e.target.closest('[data-id]').dataset.id;
    const v = state.decisions[id] = state.decisions[id] || { decision: null, comment: '' };
    v.comment = e.target.value; save();
  });
  $('openList').addEventListener('click', e => {
    const b = e.target.closest('[data-jump]'); if (!b) return;
    go(b.dataset.course); jumpTo('item-' + b.dataset.jump);
  });
  $('prev').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  function step(n) {
    const i = DS.courses.findIndex(c => c.code === state.view) + n;
    go(i < 0 ? 'overview' : DS.courses[Math.min(i, DS.courses.length - 1)].code);
  }

  $('exportReport').addEventListener('click', () => {
    const name = state.reviewer.trim();
    if (!name) { say('Enter your name before exporting your review.'); $('reviewer').focus(); return; }
    const t = Q.tally(DS, state.decisions);
    const html = Q.reportHtml(E, DS, { reviewer: name, reviewDate: today(), exportedAt: new Date().toISOString(), decisions: state.decisions, notes: state.notes, statement: CH ? CH.statement : '' }, CSS);
    download(`QAC_CLO_Review_${slug(name)}_${today()}.html`, html, 'text/html');
    say(t.undecided ? `Report exported. It is marked INCOMPLETE: ${t.undecided} item(s) are undecided.` : 'Report exported. All items are decided.');
  });
  $('saveDraft').addEventListener('click', () => {
    download(`QAC_CLO_Draft_${slug(state.reviewer)}_${today()}.json`, JSON.stringify({ type: Q.DRAFT_TYPE, formatVersion: 1, datasetId: DS.datasetId, reviewer: state.reviewer, savedAt: new Date().toISOString(), decisions: state.decisions, notes: state.notes }, null, 2), 'application/json');
    say('Draft file saved.');
  });
  $('loadDraft').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    readFile(f, text => {
      e.target.value = '';
      let rec; try { rec = JSON.parse(text); } catch (x) { say('Draft rejected: the file is not a draft saved by this tool.'); return; }
      const err = Q.checkRecord(DS, rec, Q.DRAFT_TYPE);
      if (err) { say('Draft rejected. ' + err); return; }
      if (hasWork() && !confirm('Replace the review currently on screen with the draft file?')) return;
      state.reviewer = rec.reviewer; state.decisions = Q.cleanDecisions(DS, rec.decisions); state.notes = Q.cleanNotes(DS, rec.notes);
      save(); renderMine(); say('Draft loaded.');
    });
  });
  $('fresh').addEventListener('click', () => {
    if (hasWork() && !confirm('Erase the name, all decisions and all comments in this browser? Save a draft file first if you need them.')) return;
    state.reviewer = ''; state.decisions = {}; state.notes = {};
    loadDefaults();
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    if (CH) save();
    renderMine(); say(CH ? 'Restored the Chair’s draft.' : 'Started a fresh review.');
  });

  /* ---------- compare ---------- */
  ['a', 'b'].forEach(side => $('file-' + side).addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    readFile(f, text => {
      const r = Q.parseReport(DS, text);
      imported[side] = r.record || null;
      const t = r.record && Q.tally(DS, r.record.decisions);
      $('info-' + side).textContent = r.error ? `Rejected “${f.name}”. ${r.error}` : `Loaded: ${r.record.reviewer} (${r.record.reviewDate}) — ${t.total - t.undecided} of ${t.total} decided.`;
      $('info-' + side).className = r.error ? 'warn' : 'ok';
      renderCompare();
    });
  }));

  function renderCompare() {
    const { a, b } = imported;
    $('print').disabled = !(a && b);
    if (!a || !b) { $('result').innerHTML = '<p class="muted">Import both reviewer reports to see the comparison.</p>'; return; }
    const r = Q.compare(DS, a, b);
    const same = a.reviewer.trim().toLowerCase() === b.reviewer.trim().toLowerCase();
    const stat = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
    const side = (who, v) => `<div class="side"><h4>${esc(who)}</h4><p class="verdict ${v.decision || 'undecided'}">${esc(Q.label(v.decision))}</p><p class="comment">${v.comment ? esc(v.comment) : '<span class="muted">No comment</span>'}</p></div>`;
    const names = [a.reviewer || 'Reviewer A', b.reviewer || 'Reviewer B'];
    const disputes = DS.courses.map(c => {
      const rows = r.disagree.filter(x => x.course.code === c.code);
      return rows.length ? `<section class="dispute-course"><h2>${esc(c.code)} — ${esc(c.title)} <span class="muted">(${rows.length} disputed)</span></h2>${Q.courseContextHtml(c)}${rows.map(x => `<article class="card dispute" data-id="${esc(x.item.id)}"><h3><span>${esc(x.item.label)}</span><span class="badge">${Q.actionTag(x.item)}</span><span class="id">${esc(x.item.id)}</span></h3><div class="sides">${side(names[0], x.a)}${side(names[1], x.b)}</div>${Q.proposalHtml(E, x.item)}</article>`).join('')}</section>` : '';
    }).join('');
    const inc = r.incomplete.length ? `<h2>Incomplete items — not counted as disagreements</h2><table class="plain"><thead><tr><th>Item</th><th>Proposal</th><th>${esc(names[0])}</th><th>${esc(names[1])}</th></tr></thead><tbody>${r.incomplete.map(x => `<tr data-incomplete="${esc(x.item.id)}"><td>${esc(x.item.id)}</td><td>${esc(x.item.actionLabel)}</td>${[x.a, x.b].map(v => `<td>${esc(Q.label(v.decision))}${v.comment ? `<br><span class="muted">${esc(v.comment)}</span>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
    const confirmSections = DS.courses.filter(c => c.confirm).map(c => `<section class="confirm-course"><h2>${esc(c.code)} — items to confirm <span class="muted">(comment only, not counted)</span></h2>${Q.courseContextHtml(c)}${Q.confirmHtml(c, e => `<div class="sides">${[a, b].map((rec, i) => `<div class="side"><h4>${esc(names[i])}</h4><p class="comment">${rec.notes[e.id] ? esc(rec.notes[e.id]) : '<span class="muted">No comment</span>'}</p></div>`).join('')}</div>`)}</section>`).join('');
    $('result').innerHTML = `<h1 class="print-only">CLO Review — Dispute Summary, Term ${esc(DS.term)}</h1>
      <p><strong>${esc(names[0])}</strong> (${esc(a.reviewDate)}) and <strong>${esc(names[1])}</strong> (${esc(b.reviewDate)}) · dataset version ${esc(DS.datasetId)} · for discussion only</p>
      ${same ? '<div class="warn">Both reports carry the same reviewer name. Check that two different reviewers’ files were imported.</div>' : ''}
      <div class="tiles">${stat(Q.proposals(DS).length, 'Proposals')}<span data-count="agree">${stat(r.agree.length, 'Agreements')}</span><span data-count="disagree">${stat(r.disagree.length, 'Disagreements')}</span><span data-count="incomplete">${stat(r.incomplete.length, 'Incomplete')}</span></div>
      ${disputes || '<div class="ok">No disagreements among the items both reviewers decided.</div>'}${confirmSections}${inc}`;
  }
  $('print').addEventListener('click', () => window.print());

  restore(); renderCompare(); go('overview');
})();
