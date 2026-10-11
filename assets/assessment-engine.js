/* CIP deterministic assessment design engine (browser/Node port of scripts/assessment_design_engine.py).
 *
 * Pure client-side JavaScript: no network, no randomness, no AI. It consumes the same JSON data files as the
 * validated Python reference engine and must return identical results (see scripts/test_assessment_engine_equivalence.py).
 * The Python engine remains the reference implementation.
 *
 *   const engine = AssessmentEngine.create({curriculum, rubrics, rules, bank, profiles, assessment, alignment, standards, designContext});
 *   const result = engine.design({course_code, clo_numbers, method, classification, sos, pis, integration, allow_stale});
 */
(function (root) {
  'use strict';

  const ENGINE_VERSION = '0.2-poc';
  const PLACEHOLDER_RE = /\[\[([A-Z0-9_]+):\s*(.*?)\]\]/gs;
  const EG_RE = /\{eg:([a-z_]+)\}/g;
  const GERUND = { explain: 'explaining', recognize: 'recognizing', model: 'modeling', design: 'designing', implement: 'implementing', verify: 'verifying' };
  const MAIN_SHEET_LINK = { COMPLEX_CHARACTERISTICS: 'complex_problem_characteristics', DESIGN_FACTORS: 'design_factors', AUDIENCE: 'audience', IMPACT_SITUATION: 'so4_considerations' };

  // ------------------------------------------------------------------ small Python-compatible helpers
  function cmp(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; }
      return a.length - b.length;
    }
    if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0;
    const x = String(a), y = String(b);
    return x < y ? -1 : x > y ? 1 : 0;
  }
  const sortedBy = (arr, key) => arr.map((v, i) => [key ? key(v) : v, i, v]).sort((p, q) => cmp(p[0], q[0]) || p[1] - q[1]).map(p => p[2]);
  const sorted = arr => sortedBy(arr);
  const uniq = arr => { const seen = new Set(); const out = []; for (const v of arr) { const k = JSON.stringify(v); if (!seen.has(k)) { seen.add(k); out.push(v); } } return out; };
  const sortedSet = arr => sorted(uniq(arr));
  const replaceAll = (s, a, b) => s.split(a).join(b);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const err = (code, message, detail) => ({ code, message, detail: detail || {} });
  const clone = o => JSON.parse(JSON.stringify(o));

  function normalizeCourseCode(code) { return String(code).replace(/\s+/g, '').toUpperCase(); }
  function normalizeCloNumber(number) {
    let text = String(number).trim().replace(/^clo\s*/i, '');
    const value = Number(text);
    if (text === '' || Number.isNaN(value)) return text;
    return Number.isInteger(value) ? value.toFixed(1) : String(value);
  }
  function normalizeCloText(text) { return String(text).normalize('NFC').replace(/\s+/g, ' ').trim(); }

  // SHA-256 (synchronous, so fingerprints match the Python reference without async APIs)
  function sha256Hex(message) {
    const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
    const bytes = new TextEncoder().encode(message);
    const bitLen = bytes.length * 8;
    const padded = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
    view.setUint32(padded.length - 4, bitLen >>> 0);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    return Array.from(H, x => x.toString(16).padStart(8, '0')).join('');
  }
  const fingerprintCloText = text => sha256Hex(normalizeCloText(text));
  function fingerprintMapping(clo) {
    const canonical = { assessment_methods: sorted(clo.assessment_methods || []), mapped_sos: sorted(clo.mapped_sos || []), pi_codes: sorted(clo.pi_codes || []) };
    return sha256Hex(JSON.stringify(canonical));
  }
  function gerund(verb) {
    const v = verb.toLowerCase();
    if (has(GERUND, v)) return GERUND[v];
    if (v.endsWith('e') && !v.endsWith('ee')) return v.slice(0, -1) + 'ing';
    return v + 'ing';
  }

  // ------------------------------------------------------------------ engine
  function create(data) {
    const curriculum = data.curriculum, rubrics = data.rubrics, rulesLib = data.rules, bank = data.bank;
    const assessment = data.assessment, alignment = data.alignment, standards = data.standards, designContext = data.designContext;
    const profileLib = data.profiles;
    const profileIndex = new Map(profileLib.profiles.map(p => [normalizeCourseCode(p.course.course_code) + '|' + normalizeCloNumber(p.clo.clo_number), p]));
    const bankComponents = new Map(bank.components.map(c => [normalizeCourseCode(c.course_code) + '|' + normalizeCloNumber(c.clo_number), c]));
    const integratedPairs = new Set(bank.integration.integrated_pairs.map(p => normalizeCourseCode(p.course_code) + '|' + sorted(p.clos.map(normalizeCloNumber)).join(',')));
    const integrationArtifacts = new Map(bank.integration.artifact_phrases.map(x => [normalizeCourseCode(x.course_code) + '|' + sorted(x.clos.map(normalizeCloNumber)).join(','), x.artifact]));
    const taskGroups = new Map(bank.task_groups.map(t => [t.id, t]));
    const rulesByKey = new Map(rulesLib.rules.map(r => [r.pi + '|' + r.method_group, r]));
    const criteria = new Map();
    rubrics.rubrics.forEach(r => r.criteria.forEach(c => criteria.set(c.criterion_id, [r, c])));
    const groupOfFamily = {};
    Object.entries(rulesLib.method_family_groups).forEach(([g, spec]) => spec.families.forEach(f => { groupOfFamily[f] = g; }));

    function findCourse(code) {
      const want = normalizeCourseCode(code);
      return curriculum.curriculum.courses.find(c => normalizeCourseCode(c.course_code) === want) || null;
    }
    function currentClo(courseCode, cloNumber) {
      const course = findCourse(courseCode);
      if (!course) return null;
      return course.clos.find(c => normalizeCloNumber(c.clo_number) === normalizeCloNumber(cloNumber)) || null;
    }
    function getProfile(courseCode, cloNumber) { return profileIndex.get(normalizeCourseCode(courseCode) + '|' + normalizeCloNumber(cloNumber)) || null; }
    function staleness(profile) {
      const clo = currentClo(profile.course.course_code, profile.clo.clo_number);
      const expectedText = profile.source.text_fingerprint.value, expectedMap = profile.source.mapping_fingerprint.value;
      if (!clo) return { status: 'clo_missing', is_stale: true, text_changed: null, mapping_changed: null, expected_text_fingerprint: expectedText, actual_text_fingerprint: null };
      const actual = fingerprintCloText(clo.clo_text);
      const textChanged = actual !== expectedText;
      const mappingChanged = fingerprintMapping(clo) !== expectedMap;
      return { status: textChanged ? 'stale_clo_text' : 'current', is_stale: textChanged, text_changed: textChanged, mapping_changed: mappingChanged,
        expected_text_fingerprint: expectedText, actual_text_fingerprint: actual };
    }
    const methodFamily = method => { const p = alignment.assessment_method_profiles[method]; return p ? p.artifact_family : null; };
    const component = (course, clo) => bankComponents.get(normalizeCourseCode(course.course_code) + '|' + normalizeCloNumber(clo.clo_number)) || null;
    const pairKey = (course, a, b) => normalizeCourseCode(course.course_code) + '|' + sorted([normalizeCloNumber(a), normalizeCloNumber(b)]).join(',');
    const isIntegrated = (course, a, b) => integratedPairs.has(pairKey(course, a, b));

    function recommendedGroups(course, clos) {
      const groups = [];
      for (const c of clos) {
        const g = groups.find(grp => grp.every(m => isIntegrated(course, c.clo_number, m.clo_number)));
        if (g) g.push(c); else groups.push([c]);
      }
      return groups;
    }
    function groupsFor(course, clos, mode) {
      if (mode === 'integrated') return [clos.slice()];
      if (mode === 'separate') return clos.map(c => [c]);
      return recommendedGroups(course, clos);
    }
    function mergeLens(comps) {
      const keys = [];
      comps.forEach(c => Object.keys(c.lenses.values).forEach(k => { if (!keys.includes(k)) keys.push(k); }));
      const merged = {};
      for (const k of keys) {
        const vals = [];
        comps.forEach(c => { const v = c.lenses.values[k]; if (v && !vals.includes(v)) vals.push(v); });
        merged[k] = vals.join('; ');
      }
      return merged;
    }
    function artifactPhrase(course, group, comps) {
      if (group.length === 1) return comps[0] ? comps[0].lenses.values.artifact : 'the work for this CLO';
      const key = normalizeCourseCode(course.course_code) + '|' + sorted(group.map(c => normalizeCloNumber(c.clo_number))).join(',');
      if (integrationArtifacts.has(key)) return integrationArtifacts.get(key);
      return comps.filter(Boolean).map(c => c.lenses.values.artifact).join(' and ') || 'the combined work';
    }
    function tidy(text) {
      text = text.replace(/\s+([,.;:)])/g, '$1');
      return text.replace(/ {2,}/g, ' ').trim();
    }
    function fill(text, lens, artifact, n) {
      text = text.replace(EG_RE, '');
      text = replaceAll(replaceAll(text, '{artifact}', artifact), '{n}', String(n));
      text = text.replace(/\{([a-z_]+)\}/g, (m, k) => lens[k] || 'the subject of the selected CLO');
      return tidy(text);
    }
    function considerations(text, group, comps) {
      const out = [];
      for (const m of text.matchAll(EG_RE)) {
        const key = m[1];
        const items = [];
        group.forEach((clo, i) => {
          const comp = comps[i];
          const v = comp ? comp.lenses.values[key] : null;
          if (v && !items.some(it => it.text === v)) items.push({ clo: clo.clo_number, text: v });
        });
        if (items.length) out.push({ topic: key, label: has(bank.lens_labels, key) ? bank.lens_labels[key] : key, optional: true, items });
      }
      return out;
    }

    function cycle(course, sels, warnings) {
      const active = assessment.active_term;
      let status = {};
      for (const ay of (assessment.roadmap || [])) for (const sem of ay.semesters) if (sem.term === active) status = sem.statuses;
      const out = { active_term: active, so_status: {}, course_selected_for_so: {} };
      for (const s of sels) {
        const st = has(status, s) ? status[s] : null;
        const sel = assessment.so_course_selection[s] || [];
        const chosen = sel.map(normalizeCourseCode).includes(normalizeCourseCode(course.course_code));
        out.so_status[s] = st;
        out.course_selected_for_so[s] = chosen;
        if (st !== 'A') warnings.push(err('so_not_assessed_in_term', 'The SO is not scheduled for assessment (status A) in the active term.', { so: s, term: active, status: st }));
        if (!chosen) warnings.push(err('course_not_selected_for_so', 'The course is not selected for this SO in the assessment plan.', { so: s, course: course.course_code }));
      }
      return out;
    }

    function planPart(n, course, group, comps, family, methodGroup, cls, selPis, piLinks, rules) {
      const exam = methodGroup === 'exam';
      const cloNums = group.map(c => c.clo_number);
      const needed = {};
      for (const p of selPis) {
        if (piLinks[p].some(c => group.includes(c))) for (const comp of rules[p].components) needed[comp.evidence_key] = comp.requirement_status;
      }
      const neededKeys = new Set(Object.keys(needed));
      const inNeeded = arr => arr.filter(k => neededKeys.has(k));
      const lens = mergeLens(comps.filter(Boolean));
      const artifact = artifactPhrase(course, group, comps);
      const integrated = group.length > 1;
      const scenario = [], seenSlots = new Set();
      if (integrated) scenario.push(['System', 'SYSTEM_' + n, 'the single system or problem for this part, giving ' + artifact]);
      comps.forEach(comp => {
        for (const slot of (comp ? comp.scenario_slots : [])) {
          if (slot.subject && integrated) continue;
          if (seenSlots.has(slot.id)) continue;
          seenSlots.add(slot.id);
          scenario.push([slot.label, slot.id + '_' + n, slot.description]);
        }
      });
      const scenarioText = scenario.map(([label, pid, desc]) => `${label}: [[${pid}: ${desc}]].`).join(' ');
      let steps = [];
      group.forEach((clo, i) => {
        const comp = comps[i];
        if (!comp) return;
        for (const s of comp.core_steps) {
          if (exam && !s.exam_ok) continue;
          steps.push(Object.assign({}, clone(s), { source: 'core', clo: clo.clo_number, component_id: comp.component_id }));
        }
      });
      const covered = new Set();
      steps.forEach(s => inNeeded(s.covers).forEach(k => covered.add(k)));
      const cand = bank.step_families.filter(s => inNeeded(s.covers).length && (!exam || s.exam_ok)).map(s => Object.assign({}, clone(s), { source: 'skeleton', clo: null, component_id: null }));
      for (const s of sortedBy(cand, x => [x.order, x.step_id])) {
        const reqGain = s.covers.filter(k => needed[k] === 'required' && !covered.has(k));
        const optGain = s.covers.filter(k => needed[k] === 'optional_guidance' && !covered.has(k));
        if (s.optional) {
          if (optGain.length && !exam) steps.push(s);
        } else if (reqGain.length) {
          steps.push(s);
          inNeeded(s.covers).forEach(k => covered.add(k));
        }
      }
      const byId = {};
      steps.filter(s => s.source === 'skeleton').forEach(s => { byId[s.step_id] = s; });
      for (const s of steps.slice()) {
        for (const [aid, atext] of Object.entries(s.absorbs || {})) {
          if (s.source === 'skeleton' && has(byId, aid) && steps.includes(byId[aid]) && !byId[aid].optional) {
            s.text = atext;
            s.covers = sortedSet(s.covers.concat(byId[aid].covers));
            s.absorbed = sortedSet((s.absorbed || []).concat([aid]));
            steps.splice(steps.indexOf(byId[aid]), 1);
          }
        }
      }
      steps = sortedBy(steps, x => [Math.floor(x.order / 10), x.clo || 0, x.order, x.step_id]);
      const covered2 = new Set();
      steps.forEach(s => { if (!s.optional) inNeeded(s.covers).forEach(k => covered2.add(k)); });
      const questions = [];
      for (const s of steps) {
        const keys = sorted(inNeeded(s.covers));
        const pis = sortedSet(keys.map(k => k.split('.')[0]));
        let closQ;
        if (s.source === 'core') closQ = [s.clo];
        else {
          closQ = sortedSet(group.filter(c => pis.some(p => piLinks[p].includes(c))).map(c => c.clo_number));
          if (!closQ.length) closQ = cloNums;
        }
        const qlens = Object.assign({}, lens);
        let compOf = null;
        if (s.source === 'core') group.forEach((clo, i) => { if (!compOf && comps[i] && clo.clo_number === s.clo) compOf = comps[i]; });
        qlens.subject_ref = compOf ? (integrated ? compOf.integrated_ref : compOf.subject_ref) : 'the work for this CLO';
        const considerText = s.absorbed && s.absorbed.length ? s.text + ' ' + Object.values(s.absorbs || {}).join(' ') : s.text;
        questions.push({ text: fill(s.text, qlens, artifact, n), source_step: s.step_id, kind: s.source, optional: !!s.optional, covers: keys, pis, clos: closQ,
          deliverable: s.artifact === undefined ? null : s.artifact, component_id: s.component_id, absorbed_steps: s.absorbed || [],
          task_group: s.task_group || 'solve', order: s.order, considerations: considerations(considerText, group, comps) });
      }
      const uncovered = sorted(Object.keys(needed).filter(k => needed[k] === 'required' && !covered2.has(k)));
      return { index: n, group, comps, needed, lens, artifact, scenario: scenarioText, questions, uncovered };
    }

    function qacReference(selPis, rules, group) {
      const out = [];
      for (const p of selPis) {
        for (const cid of rules[p].criterion_ids) {
          const [r, c] = criteria.get(cid);
          const ctxs = group === 'exam' ? ['exam_written'] : ['team_evidence', 'individual_verification'];
          const checklist = [];
          for (const cl of c.checklists) {
            if (group === 'exam' && cl.role !== 'exam') continue;
            for (const seg of cl.segments) if (ctxs.includes(seg.context) || seg.context === 'unspecified') checklist.push({ context: seg.context, cell: cl.cell, text: seg.text });
          }
          out.push({ criterion_id: cid, pi: p, rubric_id: r.rubric_id, template_id: r.template_id, sheet: r.source.sheet, label: c.label, label_cell: c.label_cell,
            descriptor_cells: Object.values(c.descriptors).map(d => d.cell), checklist, official_qac_text: true });
        }
      }
      return out;
    }

    function resources(course, clos, profiles, selPis, rules) {
      const out = { standards: {}, factors: {}, stakeholders: {}, ethical: {} };
      const byRef = new Map(standards.standards.map(s => [s.organization + '|' + s.identifier, s]));
      const codeNorm = normalizeCourseCode(course.course_code);
      for (const c of clos) {
        const prof = profiles[String(c.clo_number)][0];
        for (const ref of prof.resources.standards) {
          const s = byRef.get(ref.ref);
          if (!s) continue;
          if (!has(out.standards, ref.ref)) out.standards[ref.ref] = { ref: ref.ref, title: s.title, access_type: s.accessType, optional: true, reasons: [] };
          out.standards[ref.ref].reasons.push({ clo: c.clo_number, why: ref.why });
        }
      }
      const dcEntry = designContext.courses.find(d => normalizeCourseCode(d.code) === codeNorm) || null;
      for (const p of selPis) {
        const sup = rules[p].optional_support;
        if (dcEntry) {
          for (const f of dcEntry.factors) if (sup.design_context_dimensions.includes(f.dimension)) {
            if (!has(out.factors, f.dimension)) out.factors[f.dimension] = { dimension: f.dimension, entry: f, optional: true, for_pis: [] };
            out.factors[f.dimension].for_pis.push(p);
          }
        }
        if (sup.ethical_codes) {
          for (const s of standards.standards) {
            if (String(s.classification || '').toLowerCase().includes('ethic')) {
              const ref = s.organization + '|' + s.identifier;
              if (!has(out.ethical, ref)) out.ethical[ref] = { ref, title: s.title, optional: true, for_pis: [],
                associated_with_course_in_library: s.courses.map(x => normalizeCourseCode(x.courseCode)).includes(codeNorm) };
              out.ethical[ref].for_pis.push(p);
            }
          }
        }
      }
      for (const c of clos) {
        const dc = profiles[String(c.clo_number)][0].resources.design_context;
        if (dc && dcEntry) {
          for (const f of dcEntry.factors) if (dc.factors.includes(f.dimension) && !has(out.factors, f.dimension)) out.factors[f.dimension] = { dimension: f.dimension, entry: f, optional: true, for_pis: [] };
          for (const s of dcEntry.stakeholders) if (dc.stakeholders.includes(s.name) && !has(out.stakeholders, s.name)) out.stakeholders[s.name] = { entry: s, optional: true, for_pis: [] };
        }
      }
      const vals = o => sorted(Object.keys(o)).map(k => o[k]);
      return { optional: true, note: 'Optional supporting resources read from existing CIP libraries; none is a requirement of a CLO, PI or rubric criterion.',
        standards: vals(out.standards), ethical_codes: vals(out.ethical), design_context_factors: vals(out.factors), stakeholders: vals(out.stakeholders) };
    }

    function examples(profiles, comp) {
      const prof = profiles[String(comp.clo_number)][0];
      return prof.optional_examples.filter(e => comp.profile_example_ids.includes(e.id)).map(e => ({ id: e.id, text: e.text, basis: e.basis }));
    }
    function invert(trace, key) {
      const out = {};
      trace.forEach(q => q[key].forEach(v => { (out[v] = out[v] || []).push(q.q_id); }));
      return out;
    }
    const chr = n => String.fromCharCode(n);

    function build(course, clos, profiles, method, family, group, cls, selSos, selPis, piLinks, rules, validation, warnings, integration) {
      const academic = [];
      const recommended = recommendedGroups(course, clos);
      const groups = groupsFor(course, clos, integration);
      if (integration !== 'recommended') {
        const fmt = gs => sortedBy(gs.map(g => sorted(g.map(c => normalizeCloNumber(c.clo_number)))), x => x);
        if (JSON.stringify(fmt(recommended)) !== JSON.stringify(fmt(groups))) {
          warnings.push(err('integration_differs_from_recommendation', "The requested integration differs from the engine's optional recommendation; the instructor's choice is honoured.",
            { requested: integration, recommended: recommended.map(g => g.map(c => c.clo_number)) }));
        }
      }
      const plans = [];
      groups.forEach((g, gi) => {
        const comps = g.map(c => component(course, c));
        g.forEach((c, i) => {
          const comp = comps[i];
          if (!comp) warnings.push(err('no_technical_component', 'No technical component in the bank for this CLO; its task stem is built from the CLO wording only.', { clo: c.clo_number }));
          else if (!comp.compatible_method_families.includes(family)) warnings.push(err('method_not_natural_for_component', "The bank does not list this method family as compatible with the CLO's technical component.", { clo: c.clo_number, family }));
        });
        plans.push(planPart(gi + 1, course, g, comps, family, group, cls, selPis, piLinks, rules));
      });
      const placeholders = {};
      const placeholderOrder = [];
      const notePh = (text, where) => {
        for (const m of text.matchAll(PLACEHOLDER_RE)) {
          if (!has(placeholders, m[1])) { placeholders[m[1]] = { id: m[1], description: m[2], used_in: [], required: true }; placeholderOrder.push(m[1]); }
          if (!placeholders[m[1]].used_in.includes(where)) placeholders[m[1]].used_in.push(where);
        }
      };
      let tNo = 0, eNo = 0;
      const parts = [], questionTrace = [], evidenceCov = {};
      const ruleComp = {};
      selPis.forEach(p => rules[p].components.forEach(c => { ruleComp[c.evidence_key] = [rules[p], c]; }));
      const fallbackKeys = [];
      for (const plan of plans) {
        const partId = chr(64 + plan.index);
        const grp = plan.group;
        const part = { part_id: partId, title: plan.comps.filter(Boolean).map(c => c.short_title).join(' and ') || 'CLO-based tasks', clos: grp.map(c => c.clo_number),
          integration: null, tasks: [], optional_questions: [], scenario: plan.scenario };
        notePh(plan.scenario, 'part:' + partId);
        if (grp.length > 1) {
          const names = new Set(grp.map(c => normalizeCloNumber(c.clo_number)));
          const just = bank.integration.integrated_pairs.filter(p => normalizeCourseCode(p.course_code) === normalizeCourseCode(course.course_code) && p.clos.map(normalizeCloNumber).every(x => names.has(x))).map(p => p.justification);
          let allPairs = true;
          grp.forEach((a, i) => grp.slice(i + 1).forEach(b => { if (!isIntegrated(course, a.clo_number, b.clo_number)) allPairs = false; }));
          part.integration = { integrated: true, shared_subject: plan.artifact, justification: just, recommended_by_bank: allPairs, optional: true };
          if (!allPairs) warnings.push(err('integration_not_recommended', "Not every CLO pair in this part is listed as naturally related; the shared subject is the instructor's choice.", { part: partId, clos: grp.map(c => c.clo_number) }));
        } else part.integration = { integrated: false };
        const byGroup = new Map();
        for (const q of plan.questions) {
          if (q.optional) { eNo += 1; q.q_id = 'E' + eNo; q.task_id = null; }
          else { if (!byGroup.has(q.task_group)) byGroup.set(q.task_group, []); byGroup.get(q.task_group).push(q); }
        }
        const ordered = sortedBy(Array.from(byGroup.entries()), kv => [taskGroups.get(kv[0]).order, Math.min(...kv[1].map(x => x.order))]);
        for (const [gid, qs] of ordered) {
          tNo += 1;
          const task = { task_id: 'T' + tNo, group: gid, title: taskGroups.get(gid).title, questions: [] };
          sortedBy(qs, x => [x.order, x.source_step || '']).forEach((q, i) => {
            q.q_id = qs.length === 1 ? task.task_id : task.task_id + '.' + chr(97 + i);
            q.task_id = task.task_id;
            task.questions.push(q);
          });
          part.tasks.push(task);
        }
        if (plan.uncovered.length) {
          tNo += 1;
          const task = { task_id: 'T' + tNo, group: 'additional', title: 'Additional required evidence', questions: [] };
          plan.uncovered.forEach((k, i) => {
            const [, comp] = ruleComp[k];
            const q = { text: replaceAll(comp.statement_template, '{work}', plan.artifact), source_step: null, kind: 'generic_fallback', optional: false, covers: [k], pis: [k.split('.')[0]],
              clos: (function () { const r = sortedSet(grp.filter(c => piLinks[k.split('.')[0]].includes(c)).map(c => c.clo_number)); return r.length ? r : grp.map(c => c.clo_number); })(),
              deliverable: 'additional evidence', component_id: null, absorbed_steps: [], considerations: [],
              q_id: plan.uncovered.length === 1 ? task.task_id : task.task_id + '.' + chr(97 + i), task_id: task.task_id };
            task.questions.push(q);
            fallbackKeys.push(k);
            warnings.push(err('generic_fallback_used', 'No technical step in the component bank carries this evidence; a generic rule statement was used.', { evidence_key: k, part: partId }));
          });
          part.tasks.push(task);
        }
        const allQ = [].concat(...part.tasks.map(t => t.questions), plan.questions.filter(q => q.optional));
        for (const q of allQ) {
          q.part_id = partId;
          notePh(q.text, q.q_id);
          const pub = { q_id: q.q_id, text: q.text, optional: q.optional, deliverable: q.deliverable, considerations: q.considerations };
          if (q.optional) part.optional_questions.push(pub);
          else { const t = part.tasks.find(t => t.task_id === q.task_id); (t.public = t.public || []).push(pub); }
          questionTrace.push({ q_id: q.q_id, task_id: q.task_id, part_id: partId, kind: q.kind, source_step: q.source_step, optional: q.optional, clos: q.clos, pis: q.pis,
            criteria: sortedSet(q.covers.map(k => k.slice(0, k.lastIndexOf('.')))), evidence_keys: q.covers, component_id: q.component_id, absorbed_steps: q.absorbed_steps });
          q.covers.forEach(k => { const kk = k + (q.optional ? '#optional' : ''); (evidenceCov[kk] = evidenceCov[kk] || []).push(q.q_id); });
        }
        part.tasks.forEach(t => { t.questions = t.public; delete t.public; });
        parts.push(part);
      }
      // individual evidence
      const policy = rulesLib.classification_policy[cls];
      const ie = rulesLib.individual_evidence;
      const selectedCriteria = {};
      selPis.forEach(p => rules[p].criterion_ids.forEach(cid => { selectedCriteria[cid] = p; }));
      const underlying = {};
      selPis.forEach(p => rules[p].individual_verification.forEach(v => { underlying[v.criterion_id] = v; }));
      let work = plans.length === 1 ? "your team's work" : "your team's work in the relevant part";
      if (cls === 'Individual') work = 'your work';
      const activities = [];
      for (const act of ie.activities) {
        const segs = act.segments.filter(s => has(selectedCriteria, s.criterion_id));
        const baseOk = act.base_criterion ? has(selectedCriteria, act.base_criterion) : false;
        if (!segs.length && !baseOk) continue;
        const romans = ['i', 'ii', 'iii', 'iv', 'v', 'vi'];
        const items = segs.map((s, i) => `(${romans[i]}) ${s.text}`);
        const prompt = replaceAll(act.base, '{work}', work) + '.' + (items.length ? ' Include ' + items.join('; ') + '.' : '');
        const supports = (baseOk ? [{ criterion_id: act.base_criterion, pi: selectedCriteria[act.base_criterion] }] : []).concat(segs.map(s => ({ criterion_id: s.criterion_id, pi: selectedCriteria[s.criterion_id] })));
        activities.push({ activity_id: 'I' + (activities.length + 1), kind: act.id, title: act.title, prompt, mandatory: cls === 'Group', supports,
          underlying_qac_derived_prompts: supports.filter(s => has(underlying, s.criterion_id)).map(s => ({ criterion_id: s.criterion_id, prompt: replaceAll(underlying[s.criterion_id].prompt_template, '{work}', work) })) });
      }
      const mech = {};
      ie.mechanisms.forEach(m => { mech[m.id] = m; });
      let instructions;
      if (cls === 'Group') {
        instructions = { classification: 'Group',
          text: [policy.collaboration, 'Team size: [[TEAM_SIZE: team size]]. Allocation of parts to members: [[PART_ALLOCATION: how identified parts are allocated]].'],
          shared_mark_warning: policy.individual_contribution,
          individual_evidence: { recommended_mechanism: mech.individual_explanation, activities, contribution_record: mech.contribution_record,
            alternative_mechanisms: ie.mechanisms.filter(m => !['individual_explanation', 'contribution_record'].includes(m.id)),
            note: 'One activity may support several criteria; every supported criterion is listed. The instructor may replace the recommended mechanism by an alternative that still evidences each listed criterion for each student.' } };
        instructions.text.forEach(t => notePh(t, 'group_instructions'));
        activities.forEach(a => notePh(a.prompt, a.activity_id));
      } else {
        instructions = { classification: 'Individual', text: [policy.evidence_expectation],
          individual_evidence: { activities: [], optional_walkthroughs: activities.map(a => Object.assign({}, a, { mandatory: false })) } };
      }
      // deliverables
      const names = { design_project: 'Project report with the sections requested above', simulation_assignment: 'Report with the submitted model/source files and results',
        lab_report: 'Laboratory report', written_report: 'Written report', homework: 'Completed assignment', exam_item: 'Written answers' };
      const artifacts = [];
      parts.forEach(pt => pt.tasks.forEach(t => t.questions.forEach(q => { if (q.deliverable && !artifacts.includes(q.deliverable)) artifacts.push(q.deliverable); })));
      const deliverables = [{ id: 'D1', title: has(names, family) ? names[family] : 'Submission', per: cls === 'Individual' ? 'student' : 'team', contents: artifacts, mandatory: true }];
      if (cls === 'Group') {
        deliverables.push({ id: 'D2', title: 'Contribution record (optional; who produced which part)', per: 'team', contents: [], mandatory: false });
        deliverables.push({ id: 'D3', title: 'Individual explanation (one per student)', per: 'student', contents: activities.map(a => a.activity_id), mandatory: true });
      }
      const phrases = clos.map(c => { const t = c.clo_text.replace(/[. ]+$/, ''); return t.charAt(0).toLowerCase() + t.slice(1); });
      const objective = 'Demonstrate that you can ' + phrases.join('; and ') + '.';
      const title = method + ': ' + parts.map(pt => pt.title).join('; ');
      const res = resources(course, clos, profiles, selPis, rules);
      const preconditions = [], seenPre = {};
      for (const p of selPis) for (const pre of rules[p].preconditions) {
        if (has(seenPre, pre.template)) seenPre[pre.template].pis.push(p);
        else { seenPre[pre.template] = { id: pre.id, text: pre.template, pis: [p] }; preconditions.push(seenPre[pre.template]); notePh(pre.template, 'precondition:' + pre.id); }
      }
      for (const plan of plans) for (const comp of plan.comps) {
        if (!comp) continue;
        for (const t of comp.pi_tensions) {
          const hit = t.pis.filter(p => selPis.includes(p) && piLinks[p].some(c => c.clo_number === comp.clo_number));
          if (hit.length) academic.push({ code: 'verb_pi_tension', clo: comp.clo_number, pis: hit, message: t.note });
        }
      }
      for (const c of clos) for (const u of profiles[String(c.clo_number)][0].uncertainties) if (u.status === 'open') academic.push({ code: 'open_profile_question', clo: c.clo_number, message: u.question });
      const evidence = [];
      for (const p of selPis) {
        const rule = rules[p];
        for (const comp of rule.components) {
          const k = comp.evidence_key;
          const cov = evidenceCov[k] || [], optCov = evidenceCov[k + '#optional'] || [];
          const fb = fallbackKeys.includes(k);
          const included = !!((cov.length ? cov : optCov).length);
          evidence.push({ evidence_key: k, pi: p, criterion_id: comp.criterion_id, rule_id: rule.rule_id, requirement_status: comp.requirement_status,
            official_basis_levels: comp.official_basis_levels, expected_evidence: comp.expected_evidence, covered_by: cov.length ? cov : optCov,
            coverage: fb ? 'generic_fallback' : (included ? 'technical_step' : 'not_included'), included_in_assessment: included });
        }
      }
      const required = evidence.filter(e => e.requirement_status === 'required');
      const coverage = { required_evidence: required.length, covered_required: required.filter(e => e.included_in_assessment).length,
        uncovered_required: sorted(required.filter(e => !e.included_in_assessment).map(e => e.evidence_key)),
        generic_fallback: sortedSet(fallbackKeys),
        optional_guidance_included: sorted(evidence.filter(e => e.requirement_status !== 'required' && e.included_in_assessment).map(e => e.evidence_key)),
        optional_guidance_not_included: sorted(evidence.filter(e => e.requirement_status !== 'required' && !e.included_in_assessment).map(e => e.evidence_key)) };
      const qacRef = qacReference(selPis, rules, group);
      sortedSet(fallbackKeys).forEach(fk => academic.push({ code: 'generic_fallback_used', evidence_key: fk, message: 'Technical specialization missing for this evidence; the generic rule statement is used and should be edited by the instructor.' }));
      if (evidence.some(e => !e.included_in_assessment && e.requirement_status !== 'required')) academic.push({ code: 'optional_guidance_available', message: 'Some Above-level (optional guidance) evidence is not included; it is not required by the official Meet-level criteria.' });
      const qacQuestions = [
        { id: 'QAC-08', status: 'open', text: 'How QAC intends the Team checklist to apply to a wholly Individual work product, and whether SO1/SO3/SO4 need Group variants, is unresolved.' },
        { id: 'QAC-13', status: 'partially_resolved', text: 'How several assessments for one SO are delimited in the Main sheet is undefined; this request describes one assessment.' },
        { id: 'QAC-LEVEL', status: 'open', text: 'Required evidence rests on the Meet-level descriptor and the QAC checklist; whether QAC also requires Above-level evidence (marked optional guidance here) is not stated.' }];
      const phList = sortedBy(placeholderOrder.map(id => placeholders[id]), x => x.id);
      const framework = { title, objective, course_code: course.course_code, method, classification: cls, parts, deliverables, classification_instructions: instructions,
        optional_considerations: { optional: true, resources: res,
          illustrative_examples: [].concat(...plans.map(plan => [].concat(...plan.comps.filter(Boolean).map(comp => examples(profiles, comp).map(ex => Object.assign({}, ex, { optional: true, clo: comp.clo_number })))))) },
        instructor_placeholders: phList };
      const traceability = { pi_to_questions: invert(questionTrace, 'pis'), clo_to_questions: invert(questionTrace, 'clos'), criterion_to_questions: invert(questionTrace, 'criteria'),
        question_to_clos: Object.fromEntries(questionTrace.map(q => [q.q_id, q.clos])), question_to_criteria: Object.fromEntries(questionTrace.map(q => [q.q_id, q.criteria])),
        question_to_pis: Object.fromEntries(questionTrace.map(q => [q.q_id, q.pis])) };
      const record = {
        selected: { course_code: course.course_code, method, method_family: family, classification: cls,
          clos: clos.map(c => ({ clo_number: c.clo_number, clo_text: c.clo_text, mapped_sos: c.mapped_sos, profile_id: profiles[String(c.clo_number)][0].profile_id,
            profile_staleness: profiles[String(c.clo_number)][1].status, bank_component: component(course, c) ? component(course, c).component_id : null })),
          sos: selSos, pis: selPis },
        integration: { mode: integration, note: 'The shared-system relationship is an optional recommendation; the instructor may integrate the tasks or keep them separate.',
          recommended_parts: recommended.map(g => g.map(c => c.clo_number)),
          used_parts: parts.map(pt => ({ part: pt.part_id, clos: pt.clos, integrated: pt.integration.integrated,
            recommended_by_bank: has(pt.integration, 'recommended_by_bank') ? pt.integration.recommended_by_bank : pt.integration.integrated === false,
            justification: pt.integration.justification || [] })) },
        individual_evidence_trace: activities.map(a => ({ activity_id: a.activity_id, title: a.title, supports: a.supports, underlying_qac_derived_prompts: a.underlying_qac_derived_prompts, mandatory: a.mandatory })),
        qac_reference: qacRef, preconditions, required_evidence: evidence, question_trace: questionTrace, traceability, coverage,
        missing_evidence: { uncovered_required: coverage.uncovered_required, generic_fallback: coverage.generic_fallback },
        academic_warnings: academic, qac_interpretation_questions: qacQuestions, instructor_inputs: phList,
        main_sheet_links: Object.fromEntries(phList.filter(ph => has(MAIN_SHEET_LINK, ph.id)).map(ph => [ph.id, MAIN_SHEET_LINK[ph.id]])),
        provenance: { rules: sortedSet(selPis.map(p => rules[p].rule_id)),
          bank_components: sortedSet([].concat(...plans.map(pl => pl.comps.filter(Boolean).map(c => c.component_id)))),
          profiles: clos.map(c => profiles[String(c.clo_number)][0].profile_id) } };
      return { engine_version: ENGINE_VERSION, status: 'ok',
        request: { course_code: course.course_code, clo_numbers: clos.map(c => c.clo_number), method, classification: cls, sos: selSos, pis: selPis },
        errors: [], warnings, validation, instructor_framework: framework, requirements_record: record, traceability, coverage };
    }

    function rejected(request, errors, warnings, validation) {
      return { engine_version: ENGINE_VERSION, status: 'rejected', request, errors, warnings, validation: validation || {} };
    }

    function design(req) {
      const courseCode = req.course_code, method = req.method, classification = req.classification;
      const integration = req.integration || 'recommended', allowStale = !!req.allow_stale;
      const errors = [], warnings = [];
      const request = { course_code: courseCode, clo_numbers: (req.clo_numbers || []).map(normalizeCloNumber), method, classification, sos: (req.sos || []).slice(), pis: (req.pis || []).slice() };
      if (!['recommended', 'integrated', 'separate'].includes(integration)) errors.push(err('invalid_integration_mode', "integration must be 'recommended', 'integrated' or 'separate'.", { given: integration }));
      const clsRaw = String(classification === undefined || classification === null ? '' : classification).trim();
      const cls = clsRaw.charAt(0).toUpperCase() + clsRaw.slice(1).toLowerCase();
      if (!['Individual', 'Group'].includes(cls)) errors.push(err('invalid_classification', 'Individual or Group classification is mandatory.', { given: classification }));
      const course = findCourse(courseCode);
      if (!course) { errors.push(err('unknown_course', 'Course not found in the approved curriculum.', { course: courseCode })); return rejected(request, errors, warnings); }
      let clos = [];
      const seen = new Set();
      for (const n of request.clo_numbers) {
        const key = normalizeCloNumber(n);
        const clo = course.clos.find(c => normalizeCloNumber(c.clo_number) === key);
        if (!clo) errors.push(err('unknown_clo', 'CLO not found for this course.', { clo: n }));
        else if (!seen.has(key)) { seen.add(key); clos.push(clo); }
        else warnings.push(err('duplicate_clo_removed', 'Duplicate CLO removed.', { clo: n }));
      }
      if (!clos.length && !errors.some(e => e.code === 'unknown_clo')) errors.push(err('no_clo_selected', 'At least one CLO must be selected.'));
      clos = sortedBy(clos, c => Number(c.clo_number));
      if (errors.length) return rejected(request, errors, warnings);

      const validation = {};
      const perClo = {};
      clos.forEach(c => { perClo[String(c.clo_number)] = c.assessment_methods.slice(); });
      let inter = clos[0].assessment_methods.filter(m => clos.every(c => c.assessment_methods.includes(m)));
      inter = sortedSet(inter);
      validation.methods = { per_clo: perClo, intersection: inter, selected: method };
      if (!inter.length) errors.push(err('no_method_intersection', 'The selected CLOs share no approved assessment method.', { per_clo: perClo }));
      else if (!inter.includes(method)) errors.push(err('method_not_approved', 'The method is outside the intersection of approved methods of the selected CLOs.', { method, intersection: inter, per_clo: perClo }));
      const family = methodFamily(method);
      const group = family ? (has(groupOfFamily, family) ? groupOfFamily[family] : null) : null;
      if (inter.includes(method) && family === null) errors.push(err('unknown_method_family', 'No artifact family is defined for this method.', { method }));
      validation.methods.family = family;
      validation.methods.rule_group = group;

      const profiles = {};
      for (const c of clos) {
        const p = getProfile(course.course_code, c.clo_number);
        if (!p) { errors.push(err('missing_profile', 'No semantic profile for this CLO.', { clo: c.clo_number })); continue; }
        const st = staleness(p);
        if (st.is_stale && !allowStale) errors.push(err('stale_profile', 'The CLO semantic profile no longer matches the approved CLO wording; re-review is required.', { clo: c.clo_number, status: st.status }));
        if (st.mapping_changed) warnings.push(err('profile_mapping_changed', 'Approved SO/PI/method mapping changed since the profile was reviewed.', { clo: c.clo_number }));
        profiles[String(c.clo_number)] = [p, st];
        const comp = component(course, c);
        if (comp && comp.clo_text_fingerprint !== fingerprintCloText(c.clo_text) && !allowStale) errors.push(err('stale_component_bank', 'The technical component was authored for different CLO wording; re-review is required.', { clo: c.clo_number }));
      }

      const abet = curriculum.abet;
      const mappedSos = sortedSet([].concat(...clos.map(c => c.mapped_sos)));
      const selSos = sortedSet(request.sos.map(s => String(s).toUpperCase()));
      for (const s of selSos) if (!mappedSos.includes(s)) errors.push(err('so_not_mapped', 'The SO is not mapped to any selected CLO.', { so: s, mapped_sos: mappedSos }));
      let selPis = [];
      const dup = [];
      for (const raw of request.pis) { const p = String(raw).toUpperCase(); (selPis.includes(p) ? dup : selPis).push(p); }
      selPis = sorted(selPis);
      dup.forEach(p => warnings.push(err('duplicate_pi_removed', 'Duplicate PI removed.', { pi: p })));
      if (!selPis.length) errors.push(err('no_pi_selected', 'At least one PI must be selected.'));
      const piLinks = {};
      for (const p of selPis) {
        const info = abet.performance_indicators[p];
        if (!info) { errors.push(err('unknown_pi', 'PI not defined in CIP.', { pi: p })); continue; }
        if (!selSos.includes(info.so)) errors.push(err('pi_not_in_selected_so', 'The PI belongs to an SO that was not selected.', { pi: p, so: info.so, selected_sos: selSos }));
        const linked = clos.filter(c => c.pi_codes.includes(p) && c.mapped_sos.includes(info.so));
        if (!linked.length) errors.push(err('pi_not_mapped_to_selected_clo', 'The PI is not mapped (with its SO) to any selected CLO.', { pi: p, so: info.so }));
        piLinks[p] = linked;
      }
      for (const s of selSos) {
        if (mappedSos.includes(s) && !selPis.some(p => (abet.performance_indicators[p] || {}).so === s)) warnings.push(err('so_without_pi', 'No PI of this SO was selected.', { so: s }));
      }
      for (const c of clos) if (!Object.values(piLinks).some(links => links.includes(c))) warnings.push(err('clo_without_selected_pi', 'No selected PI is linked to this CLO.', { clo: c.clo_number }));
      validation.pis = selPis.map(p => ({ pi: p, so: (abet.performance_indicators[p] || {}).so === undefined ? null : abet.performance_indicators[p].so, linked_clos: (piLinks[p] || []).map(c => c.clo_number) }));

      const rules = {};
      for (const p of selPis) {
        if (!abet.performance_indicators[p] || !(piLinks[p] || []).length || !selSos.includes(abet.performance_indicators[p].so)) continue;
        if (!Array.from(criteria.keys()).some(cid => cid.startsWith(p + '.'))) { errors.push(err('no_qac_rubric', 'There is no official QAC rubric for this PI, so no design can be derived.', { pi: p })); continue; }
        if (!['Individual', 'Group'].includes(cls) || family === null || !inter.includes(method)) continue;
        if (group === null) { errors.push(err('no_rule', 'No assessment-design rule exists for this method family.', { pi: p, method, family, group: null })); continue; }
        const rule = rulesByKey.get(p + '|' + group);
        if (!rule) { errors.push(err('no_rule', 'No assessment-design rule exists for this PI and method family.', { pi: p, method, family, group })); continue; }
        if (!rule.supported_classifications.includes(cls)) { errors.push(err('classification_not_supported', 'This method family does not support the classification for this PI.', { pi: p, classification: cls, supported: rule.supported_classifications })); continue; }
        rules[p] = rule;
      }
      validation.cycle = cycle(course, selSos, warnings);
      if (errors.length) return rejected(request, errors, warnings, validation);
      return build(course, clos, profiles, method, family, group, cls, selSos, selPis, piLinks, rules, validation, warnings, integration);
    }

    return { design, staleness, getProfile, currentClo, findCourse, version: ENGINE_VERSION };
  }

  const api = { create, fingerprintCloText, fingerprintMapping, normalizeCloNumber, normalizeCourseCode, normalizeCloText, sha256Hex, gerund, ENGINE_VERSION };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AssessmentEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
