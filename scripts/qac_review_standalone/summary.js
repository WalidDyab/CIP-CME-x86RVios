/* Standalone QAC review — read-only presentation summary (Node only, used by the build script).
 * Derives, from the same sources as the review data, (1) the complete approved-vs-proposed CLO table of each course and
 * (2) the program SO/PI alignment before and after the QAC scenario. Nothing here changes a proposal or the approved data;
 * the result is stored beside (not inside) `courses`, so it does not affect the dataset version. */

const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '');

function buildSummary(E, curriculum, qac, extra, ds, recs, finals, assign) {
  assign = assign || null; // optional reviewer-assigned levels for newly mapped PIs that have no approved level: { code: { PI: { level, reason } } }
  finals = finals || {}; // optional reviewer-proposed final CLO sets for a course: { code: { clos: [{so, pi}], pending: [pi] } }
  recs = recs || null; // optional reviewer recommendations: item id -> { so, pi, note }; yields a second "after" scenario
  const allCourses = curriculum.curriculum.courses;
  const byCode = new Map(allCourses.map(c => [c.course_code, c]));
  const soPIs = Object.fromEntries(Object.entries(curriculum.abet.student_outcomes).map(([so, d]) => [so, d.pis || []]));
  const piList = Object.keys(curriculum.abet.performance_indicators);
  const ref = (key, x) => ({ key, text: x.text, nqf: x.nqf || '', so: x.so, pi: x.pi });
  const tagsOf = (cur, prop, nqfChanged) => {
    const t = [];
    if (E.norm(cur.text) !== E.norm(prop.text)) t.push('wording');
    if (nqfChanged) t.push('domain');
    if (!(E.sameSet(cur.so, prop.so) && E.sameSet(cur.pi, prop.pi))) t.push('SO/PI');
    if (!(E.sameSet(cur.ts || [], prop.ts || []) && E.sameSet(cur.am || [], prop.am || []))) t.push('teaching/assessment');
    return t;
  };

  const rows = {}, after = {}, pending = {}, afterRec = {}, pendingRec = {};

  /* ---- courses reviewed by the QAC: item list comes from the shared engine ---- */
  for (const [code, review] of Object.entries(qac.courses)) {
    const course = E.buildCourse(byCode.get(code), review), prefix = E.codeKey(code);
    rows[code] = course.items.map(item => {
      const decide = E.needsDecision(item);
      const cur = item.base ? [ref(item.key, { ...item.base, nqf: item.nqf })] : [];
      let prop = null, action = 'unchanged', tags = [];
      if (item.action === 'OMIT') action = 'omit';
      else if (item.action === 'NEW') { action = 'new'; prop = { num: item.key, numNote: 'label used in the QAC submission', ...ref(item.key, { ...item.qac, nqf: '' }) }; }
      else {
        prop = { num: item.key, ...ref(item.key, { ...item.qac, nqf: item.nqf }) };
        if (item.action === 'MODIFY') { action = 'modify'; tags = tagsOf(item.base, item.qac, false); }
      }
      const jump = decide ? `${prefix}-${item.key}` : null;
      return { action, tags, cur, prop, jump, justification: item.justification || '', ...(recs && jump && recs[jump] ? { rec: recs[jump] } : {}) };
    });
    after[code] = E.alignment(course, 'qac', {});
    if (recs) {
      const items = course.items.map(i => {
        const r = recs[`${prefix}-${i.key}`];
        if (!r || !r.pi) return i;
        const seed = i.qac || i.base;
        return { ...i, qac: { ...seed, so: r.so, pi: r.pi } };
      });
      afterRec[code] = E.alignment({ ...course, items }, 'qac', {});
    }
  }

  /* ---- additional submissions: a replacement CLO list; correspondence only where the submission states it ---- */
  for (const [code, review] of Object.entries(extra.courses)) {
    const base = byCode.get(code), prefix = E.codeKey(code);
    const approvedItems = E.buildCourse(base, { existing: [], new: [] }).items;
    const approved = new Map(approvedItems.map(i => [i.key, { key: i.key, ...i.base, nqf: i.nqf }]));
    const out = [], shown = new Set();
    for (const row of review.proposed) {
      const parts = row.matches.map(k => approved.get(k));
      row.matches.forEach(k => shown.add(k));
      const prop = { num: `Row ${row.row}`, numNote: 'row of the submitted table; no CLO number is stated', ...ref(`P${row.row}`, { text: row.text, nqf: cap(row.domain), so: row.so, pi: row.pi }), flag: row.flag || '', basis: row.basis || '' };
      if (parts.length > 1) {
        out.push({ action: 'merge', tags: ['merged'], cur: parts.map(p => ref(p.key, { ...p, nqf: cap(p.nqf) })), prop, jump: `${prefix}-${row.matches.join('+')}` });
      } else if (parts.length === 1) {
        const b = parts[0], same = E.norm(b.text) === E.norm(row.text) && b.nqf.toLowerCase() === row.domain.toLowerCase() && E.sameSet(b.so, row.so) && E.sameSet(b.pi, row.pi);
        const cur = [ref(b.key, { ...b, nqf: cap(b.nqf) })];
        out.push(same ? { action: 'unchanged', tags: [], cur, prop: { ...prop, num: `Row ${row.row}` }, jump: null }
          : { action: 'modify', tags: tagsOf({ text: b.text, so: b.so, pi: b.pi }, { text: row.text, so: row.so, pi: row.pi }, b.nqf.toLowerCase() !== row.domain.toLowerCase()), cur, prop, jump: `${prefix}-${b.key}` });
      } else if (row.basis) out.push({ action: 'new', tags: [], cur: [], prop, jump: `${prefix}-N${row.row}` });
      else out.push({ action: 'confirm', tags: [], cur: [], prop, jump: `${prefix}-P${row.row}`, confirmId: `${prefix}-P${row.row}` });
    }
    const confirmKeys = (review.to_confirm || []).flatMap(g => g.approved);
    for (const key of confirmKeys) { shown.add(key); out.push({ action: 'confirm', tags: [], cur: [ref(key, { ...approved.get(key), nqf: cap(approved.get(key).nqf) })], prop: null, jump: `${prefix}-${key}`, confirmId: `${prefix}-${key}` }); }
    for (const k of approved.keys()) if (!shown.has(k)) throw new Error(`${code}: approved CLO ${k} is not shown in the comparison table`);
    if (recs) for (const r of out) if (r.jump && r.action !== 'confirm' && recs[r.jump]) r.rec = recs[r.jump];
    rows[code] = out;

    // After-alignment, with the shared engine's rule: approved levels kept, '?' for a newly supported PI.
    const shape = x => ({ text: x.text, so: x.so, pi: x.pi, ts: [], am: [] });
    const items = [
      ...approvedItems.map(i => ({ key: i.key, kind: 'existing', action: 'OMIT', base: i.base, qac: null })),
      ...review.proposed.map(r => ({ key: `P${r.row}`, kind: 'new', action: 'NEW', base: null, qac: shape(r) }))
    ];
    const levels = E.alignment({ base, items }, 'qac', {});
    const idOf = r => { const m = r.matches; return m.length > 1 ? `${prefix}-${m.join('+')}` : m.length === 1 ? `${prefix}-${m[0]}` : r.basis ? `${prefix}-N${r.row}` : null; };
    if (recs) {
      const alt = items.map(i => { const r = i.kind === 'new' ? review.proposed.find(x => `P${x.row}` === i.key) : null; const rc = r && recs[idOf(r)]; return rc && rc.pi ? { ...i, qac: { ...i.qac, so: rc.so, pi: rc.pi } } : i; });
      afterRec[code] = E.alignment({ base, items: alt }, 'qac', {});
    }
    // Approved CLOs whose disposition is not stated stay "pending": they are neither confirmed as kept nor as omitted.
    const certain = new Set(review.proposed.filter(r => r.matches.length || r.basis).flatMap(r => r.pi));
    const pend = new Set(review.proposed.filter(r => !r.matches.length && !r.basis).flatMap(r => r.pi).filter(pi => !certain.has(pi)));
    for (const key of confirmKeys) for (const pi of approved.get(key).pi) if (!levels[pi] && (base.pi_levels || {})[pi]) { levels[pi] = base.pi_levels[pi]; pend.add(pi); }
    after[code] = levels;
    pending[code] = [...pend];
    if (recs) { for (const pi of pend) if (!afterRec[code][pi] && levels[pi]) afterRec[code][pi] = levels[pi]; pendingRec[code] = [...pend]; }
    if (recs && finals[code]) {
      const f = finals[code], fi = [...approvedItems.map(i => ({ key: i.key, kind: 'existing', action: 'OMIT', base: i.base, qac: null })), ...f.clos.map((c, n) => ({ key: `F${n}`, kind: 'new', action: 'NEW', base: null, qac: { text: '', so: c.so, pi: c.pi, ts: [], am: [] } }))];
      afterRec[code] = E.alignment({ base, items: fi }, 'qac', {});
      pendingRec[code] = f.pending || [];
    }
  }

  if (assign) { // replace '?' only where a level has been justified; the approved levels (Before map) are never touched
    const used = new Set();
    for (const [code, pis] of Object.entries(assign)) for (const [pi, a] of Object.entries(pis)) {
      if (!['I', 'P', 'M'].includes(a.level) || !(a.reason || '').trim()) throw new Error(`${code} ${pi}: a level and a reason are required`);
      for (const set of [after, afterRec]) if (set[code] && set[code][pi] === E.UNRESOLVED) { set[code][pi] = a.level; used.add(code + pi); }
      if (!used.has(code + pi)) throw new Error(`${code} ${pi}: level assigned to a PI that is not unresolved`);
    }
    for (const set of [after, afterRec]) for (const [code, lv] of Object.entries(set)) for (const [pi, v] of Object.entries(lv)) if (v === E.UNRESOLVED) throw new Error(`${code} ${pi}: level still unresolved`);
  }
  const before = E.program(allCourses), afterAll = E.program(allCourses, after);
  const afterRecAll = recs ? E.program(allCourses, afterRec) : null;
  const reviewed = new Set(Object.keys(rows));
  return {
    soList: Object.keys(soPIs), soPIs, piList,
    courses: allCourses.map(c => ({ code: c.course_code, title: c.course_title, elective: c.required_or_elective === 'Elective', reviewed: reviewed.has(c.course_code) })),
    before, after: afterAll, pending, rows,
    ...(recs ? { afterRec: afterRecAll, pendingRec: Object.fromEntries(Object.keys(pending).map(k => [k, pendingRec[k] || []])) } : {}),
    ...(assign ? { assigned: assign } : {}),
    levelNames: curriculum.performance_levels_legend
  };
}

module.exports = { buildSummary };
