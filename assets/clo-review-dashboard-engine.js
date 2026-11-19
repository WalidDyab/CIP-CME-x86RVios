/* CLO Review Dashboard — calculation engine (no DOM). Works in the browser (window.CLOReviewEngine) and Node.
 *
 * Model
 *  - Approved baseline = data/ee_curriculum.json (never modified here).
 *  - QAC proposal      = data/qac_clo_review_term_261.json (extracted from the submitted PDFs).
 *  - CC working        = baseline + committee decisions (held by the dashboard, persisted locally).
 *
 * Alignment (PI -> I/P/M) is the same course-level `pi_levels` model the Program Overview heat maps use.
 * A PI is "supported" in a scenario when at least one CLO of that scenario maps it. Approved levels are
 * preserved for every PI that stays supported; a PI that becomes supported without an approved level is
 * given the unresolved marker '?' (the QAC reports specify SO/PI only, so no level is invented).
 * Approved PIs that no approved CLO maps (EE 403: PI13, PI23, PI24) are carried through unchanged.
 */
(function (root) {
  const DECISIONS = ['accept', 'accept_revision', 'return', 'reject'];
  const LEVEL_ORDER = ['I', 'P', 'M', '?'];
  const UNRESOLVED = '?';

  const norm = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const list = a => (Array.isArray(a) ? a.map(norm).filter(Boolean) : []);
  const sameSet = (a, b) => { const x = new Set(list(a)), y = new Set(list(b)); return x.size === y.size && [...x].every(v => y.has(v)); };
  const uniq = a => [...new Set(a)];
  const codeKey = code => String(code).replace(/\s+/g, '');
  const cloKey = n => (typeof n === 'number' ? n.toFixed(1) : String(n));

  function cloShape(c) {
    return { text: norm(c.text), so: list(c.so), pi: list(c.pi), ts: list(c.ts), am: list(c.am) };
  }

  /** Join one baseline course with its QAC review into reviewable items. */
  function buildCourse(baseCourse, review) {
    const items = [];
    const rev = new Map((review.existing || []).map(e => [e.id, e]));
    for (const c of baseCourse.clos) {
      const key = cloKey(c.clo_number);
      const base = cloShape({ text: c.clo_text, so: c.mapped_sos, pi: c.pi_codes, ts: c.teaching_strategy, am: c.assessment_methods });
      const r = rev.get(key);
      const action = r ? r.action : 'NO_CHANGE';
      let qac = null; const specified = { ts: false, am: false };
      if (action === 'NO_CHANGE') qac = base;
      else if (action === 'MODIFY') {
        specified.ts = !!(r.teaching && r.teaching.length); specified.am = !!(r.assessment && r.assessment.length);
        qac = cloShape({ text: r.text || base.text, so: r.so || base.so, pi: r.pi || base.pi,
          ts: specified.ts ? r.teaching : base.ts, am: specified.am ? r.assessment : base.am });
      }
      items.push({ key, kind: 'existing', nqf: c.nqf_domain, action, base, qac, specified, justification: r ? norm(r.justification) : '' });
    }
    for (const n of review.new || []) {
      items.push({ key: n.id, kind: 'new', action: 'NEW', base: null, qac: cloShape(n),
        specified: { ts: !!(n.teaching && n.teaching.length), am: !!(n.assessment && n.assessment.length) }, justification: norm(n.justification) });
    }
    return { code: baseCourse.course_code, title: baseCourse.course_title, base: baseCourse, reviewer: review.reviewer, reviewDate: review.review_date, items };
  }

  const needsDecision = item => item.action !== 'NO_CHANGE';

  /** Effective CLO of an item under a scenario; null means "not in that version". */
  function effective(item, scenario, dec) {
    if (scenario === 'baseline') return item.base;
    if (scenario === 'qac') return item.qac;
    // CC working revision
    if (!needsDecision(item)) return item.base;
    const d = dec && dec.decision;
    if (d === 'accept') return item.qac;
    if (d === 'accept_revision') {
      const seed = item.qac || item.base; const r = dec.revised || {};
      const pick = (v, s) => (v == null || (Array.isArray(v) ? !v.length : !norm(v)) ? s : v);
      return cloShape({ text: pick(r.text, seed.text), so: pick(r.so, seed.so), pi: pick(r.pi, seed.pi), ts: pick(r.ts, seed.ts), am: pick(r.am, seed.am) });
    }
    return item.base; // undecided, returned or rejected: approved version stays (new CLOs: not added)
  }

  function effectiveSet(course, scenario, decisions) {
    return course.items.map(item => ({ item, clo: effective(item, scenario, decisions && decisions[item.key]) })).filter(x => x.clo);
  }

  /** PI -> level for a course in a scenario. */
  function alignment(course, scenario, decisions) {
    const approved = course.base.pi_levels || {};
    if (scenario === 'baseline') return { ...approved };
    const baseSupported = new Set(course.items.flatMap(i => (i.base ? i.base.pi : [])));
    const supported = new Set(effectiveSet(course, scenario, decisions).flatMap(x => x.clo.pi));
    const out = {};
    for (const pi of supported) out[pi] = approved[pi] || UNRESOLVED;
    for (const pi of Object.keys(approved)) if (!baseSupported.has(pi)) out[pi] = approved[pi]; // orphan approved levels stay
    return out;
  }

  /** SO heat-map cell, same rule as the Program Overview page. */
  function soCell(levels, soPIs) {
    const lv = soPIs.filter(pi => levels[pi]).map(pi => [pi, levels[pi]]);
    if (!lv.length) return { text: '', mixed: false, details: '' };
    const set = uniq(lv.map(([, l]) => l)).sort((a, b) => LEVEL_ORDER.indexOf(a) - LEVEL_ORDER.indexOf(b));
    return { text: set.join(' / '), mixed: set.length > 1, details: lv.map(([p, l]) => `${p}=${l}`).join(', ') };
  }

  /** Program alignment for every course. overrides: { 'EE 211': levels } replaces a course's approved levels. */
  function program(allCourses, overrides) {
    return Object.fromEntries(allCourses.map(c => [c.course_code, (overrides && overrides[c.course_code]) || { ...(c.pi_levels || {}) }]));
  }

  function diffCell(before, after) {
    if (before === after) return 'same';
    if (!before) return 'gained';
    if (!after) return 'lost';
    return 'modified';
  }

  /** Cell-by-cell difference between two program alignments. */
  function diffProgram(before, after, piList, soPIs) {
    const out = { pi: {}, so: {}, counts: { pi: { gained: 0, lost: 0, modified: 0 }, so: { gained: 0, lost: 0, modified: 0 } } };
    for (const code of Object.keys(before)) {
      out.pi[code] = {}; out.so[code] = {};
      for (const pi of piList) {
        const d = diffCell(before[code][pi] || '', (after[code] || {})[pi] || '');
        out.pi[code][pi] = d; if (d !== 'same') out.counts.pi[d]++;
      }
      for (const so of Object.keys(soPIs)) {
        const d = diffCell(soCell(before[code], soPIs[so]).text, soCell(after[code] || {}, soPIs[so]).text);
        out.so[code][so] = d; if (d !== 'same') out.counts.so[d]++;
      }
    }
    return out;
  }

  /** Per-course statistics for a scenario (QAC or CC working) against the approved baseline. */
  function courseStats(course, scenario, decisions) {
    const s = { existing: 0, unchanged: 0, modified: 0, omitted: 0, added: 0, final: 0,
      wording: 0, mapping: 0, teaching: 0, assessment: 0,
      soPairs: { added: 0, removed: 0, retained: 0 }, piPairs: { added: 0, removed: 0, retained: 0 },
      soSet: { added: 0, removed: 0, retained: 0 }, piSet: { added: 0, removed: 0, retained: 0 },
      pending: 0, unresolvedLevels: 0, needDecision: 0 };
    const pairs = (kind, field) => {
      const a = new Set(), b = new Set();
      for (const it of course.items) {
        if (it.base) it.base[field].forEach(v => a.add(it.key + '|' + v));
        const e = effective(it, scenario, decisions && decisions[it.key]);
        if (e) e[field].forEach(v => b.add(it.key + '|' + v));
      }
      return tally(a, b);
    };
    const tally = (a, b) => ({ added: [...b].filter(x => !a.has(x)).length, removed: [...a].filter(x => !b.has(x)).length, retained: [...a].filter(x => b.has(x)).length });
    const baseSO = new Set(), baseHas = new Set(), newSO = new Set(), newPI = new Set();
    for (const it of course.items) {
      const e = effective(it, scenario, decisions && decisions[it.key]);
      if (it.kind === 'existing') {
        s.existing++;
        if (!e) s.omitted++;
        else {
          const w = norm(e.text) !== norm(it.base.text), m = !(sameSet(e.so, it.base.so) && sameSet(e.pi, it.base.pi));
          const t = !sameSet(e.ts, it.base.ts), a = !sameSet(e.am, it.base.am);
          if (w) s.wording++; if (m) s.mapping++; if (t) s.teaching++; if (a) s.assessment++;
          if (w || m || t || a) s.modified++; else s.unchanged++;
        }
      } else if (e) s.added++;
      if (e) s.final++;
      if (needsDecision(it)) { s.needDecision++; if (scenario === 'cc') { const d = decisions && decisions[it.key] && decisions[it.key].decision; if (!d || d === 'return') s.pending++; } }
    }
    s.soPairs = pairs('so', 'so'); s.piPairs = pairs('pi', 'pi');
    const setOf = (sc, f) => new Set(effectiveSet(course, sc, decisions).flatMap(x => x.clo[f]));
    s.soSet = tally(setOf('baseline', 'so'), setOf(scenario, 'so')); s.piSet = tally(setOf('baseline', 'pi'), setOf(scenario, 'pi'));
    s.unresolvedLevels = Object.values(alignment(course, scenario, decisions)).filter(v => v === UNRESOLVED).length;
    return s;
  }

  function sumStats(list) {
    const sum = (a, b) => { const o = Array.isArray(a) ? [] : {}; for (const k of Object.keys(a)) o[k] = typeof a[k] === 'object' ? sum(a[k], b[k]) : a[k] + b[k]; return o; };
    return list.reduce((acc, s) => (acc ? sum(acc, s) : JSON.parse(JSON.stringify(s))), null);
  }

  /** Word-level diff (LCS) for CLO wording: returns [{t:'same'|'del'|'ins', w}]. */
  function wordDiff(a, b) {
    const x = norm(a).split(' ').filter(Boolean), y = norm(b).split(' ').filter(Boolean);
    const m = x.length, n = y.length, L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < m && j < n) {
      if (x[i] === y[j]) { out.push({ t: 'same', w: x[i] }); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: 'del', w: x[i++] });
      else out.push({ t: 'ins', w: y[j++] });
    }
    while (i < m) out.push({ t: 'del', w: x[i++] });
    while (j < n) out.push({ t: 'ins', w: y[j++] });
    return out;
  }

  function validateDecisions(obj, courses) {
    const errors = [];
    if (!obj || obj.schema !== 'cip-clo-review-decisions') errors.push('Not a CIP CLO review decisions file.');
    else if (obj.version !== 1) errors.push('Unsupported file version: ' + obj.version);
    else if (!obj.decisions || typeof obj.decisions !== 'object') errors.push('Missing decisions.');
    else for (const [code, ds] of Object.entries(obj.decisions)) {
      const c = courses[code];
      if (!c) { errors.push('Unknown course: ' + code); continue; }
      for (const [k, d] of Object.entries(ds)) {
        if (!c.items.some(i => i.key === k)) errors.push(`${code}: unknown CLO ${k}`);
        else if (d.decision != null && !DECISIONS.includes(d.decision)) errors.push(`${code} CLO ${k}: invalid decision "${d.decision}"`);
      }
    }
    return errors;
  }

  const api = { DECISIONS, UNRESOLVED, LEVEL_ORDER, norm, sameSet, codeKey, buildCourse, needsDecision, effective, effectiveSet,
    alignment, soCell, program, diffProgram, courseStats, sumStats, wordDiff, validateDecisions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CLOReviewEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
