/* Prepare Assessment workspace model (pure logic, no DOM). Used by the EE 322 pilot page and by Node tests.
 *
 * Holds up to five assessment activities per preparation session, computes option eligibility from the approved
 * curriculum, drives the deterministic engine, keeps instructor edits separate from generated suggestions, and
 * reports readiness. Nothing here changes curriculum, CLO wording, mappings, methods or QAC rubric data.
 */
(function (root) {
  'use strict';

  const SCHEMA = 'cip-assessment-workspace-draft/1';
  const MAX_ASSESSMENTS = 5;
  const PILOT_COURSE = 'EE 322';
  const SUPPORTED_COURSES = ['EE 322', 'EE 351'];
  const MODES = ['recommended', 'integrated', 'separate'];
  const MECHANISMS = ['individual_explanation', 'individually_evaluated_section', 'individual_demonstration', 'custom'];
  const E = () => root.AssessmentEngine || require('./assessment-engine.js');

  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clone = o => JSON.parse(JSON.stringify(o));
  const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const sortedUniq = arr => Array.from(new Set(arr)).sort(cmpStr);
  const normClo = n => E().normalizeCloNumber(n);

  // ------------------------------------------------------------------ workspace state
  function emptySelection() {
    return { clos: [], method: '', classification: '', sos: [], pis: [], integration: 'recommended' };
  }
  function createWorkspace(courseCode, courseTitle) {
    return { schema: SCHEMA, course_code: courseCode || PILOT_COURSE, course_title: courseTitle || '', next_id: 1, active_id: null, assessments: [] };
  }
  function newAssessment(state) {
    const id = 'A' + state.next_id;
    state.next_id += 1;
    return {
      id, label: 'Assessment ' + (state.assessments.length + 1), selection: emptySelection(),
      generated: null, doc: null, regeneration: null, source_refs: null, drift: { items: [], acknowledged: false },
      selection_at_generation: null, individual: { mechanism: '', custom_description: '', confirmed: false },
      evidence_claims: {}, revalidation: { required: false, reasons: [], confirmed: false }, pending_import_doc: null
    };
  }
  function addAssessment(state) {
    if (state.assessments.length >= MAX_ASSESSMENTS) return { ok: false, reason: 'A preparation session holds at most ' + MAX_ASSESSMENTS + ' assessment activities in total.' };
    const a = newAssessment(state);
    state.assessments.push(a);
    state.active_id = a.id;
    return { ok: true, assessment: a };
  }
  function duplicateAssessment(state, id) {
    if (state.assessments.length >= MAX_ASSESSMENTS) return { ok: false, reason: 'A preparation session holds at most ' + MAX_ASSESSMENTS + ' assessment activities in total.' };
    const idx = state.assessments.findIndex(a => a.id === id);
    if (idx < 0) return { ok: false, reason: 'Assessment not found.' };
    const copy = clone(state.assessments[idx]);
    copy.id = 'A' + state.next_id;
    state.next_id += 1;
    copy.label = state.assessments[idx].label + ' (copy)';
    state.assessments.splice(idx + 1, 0, copy);
    state.active_id = copy.id;
    return { ok: true, assessment: copy };
  }
  function removeAssessment(state, id) {
    const idx = state.assessments.findIndex(a => a.id === id);
    if (idx < 0) return false;
    state.assessments.splice(idx, 1);
    if (state.active_id === id) state.active_id = state.assessments.length ? state.assessments[Math.min(idx, state.assessments.length - 1)].id : null;
    return true;
  }
  function moveAssessment(state, id, delta) {
    const idx = state.assessments.findIndex(a => a.id === id);
    const to = idx + delta;
    if (idx < 0 || to < 0 || to >= state.assessments.length) return false;
    const [a] = state.assessments.splice(idx, 1);
    state.assessments.splice(to, 0, a);
    return true;
  }
  const getAssessment = (state, id) => state.assessments.find(a => a.id === id) || null;

  // ------------------------------------------------------------------ eligibility (from approved curriculum only)
  function courseOf(data, code) {
    const want = E().normalizeCourseCode(code);
    return data.curriculum.curriculum.courses.find(c => E().normalizeCourseCode(c.course_code) === want) || null;
  }
  function selectedClos(course, sel) {
    const set = new Set(sel.clos.map(normClo));
    return course.clos.filter(c => set.has(normClo(c.clo_number)));
  }
  function methodOptions(data, course, sel) {
    const clos = selectedClos(course, sel);
    const all = sortedUniq([].concat(...course.clos.map(c => c.assessment_methods)));
    return all.map(m => {
      if (!clos.length) return { method: m, enabled: false, reason: 'Select at least one CLO first.' };
      const missing = clos.filter(c => !c.assessment_methods.includes(m));
      if (missing.length) return { method: m, enabled: false, reason: 'Not an approved method for CLO ' + missing.map(c => c.clo_number).join(', ') + '.' };
      return { method: m, enabled: true, reason: '' };
    });
  }
  function methodIntersection(course, sel) {
    const clos = selectedClos(course, sel);
    if (!clos.length) return [];
    return sortedUniq(clos[0].assessment_methods.filter(m => clos.every(c => c.assessment_methods.includes(m))));
  }
  const rubricPis = data => new Set(data.rubrics.rubrics.flatMap(r => r.criteria.map(c => c.pi)));
  function soOptions(data, course, sel) {
    const clos = selectedClos(course, sel);
    const union = sortedUniq([].concat(...clos.map(c => c.mapped_sos)));
    const withRubric = new Set(Array.from(rubricPis(data)).map(p => data.curriculum.abet.performance_indicators[p].so));
    return union.map(so => {
      const via = clos.filter(c => c.mapped_sos.includes(so)).map(c => c.clo_number);
      if (!withRubric.has(so)) return { so, enabled: false, via, reason: 'No official QAC rubric is available for ' + so + ' yet, so evidence requirements cannot be derived.' };
      return { so, enabled: true, via, reason: '' };
    });
  }
  function ruleSupport(data, pi, method, classification) {
    if (!method || !classification) return { ok: true, reason: '' };
    const family = (data.alignment.assessment_method_profiles[method] || {}).artifact_family;
    const group = Object.entries(data.rules.method_family_groups).find(([, spec]) => spec.families.includes(family));
    if (!group) return { ok: false, reason: 'No assessment-design rules exist yet for the "' + method + '" format.' };
    const rule = data.rules.rules.find(r => r.pi === pi && r.method_group === group[0]);
    if (!rule) return { ok: false, reason: 'No design rule exists for ' + pi + ' with this assessment format (the QAC workbook gives no matching evidence checklist).' };
    if (!rule.supported_classifications.includes(classification)) return { ok: false, reason: 'This format supports only ' + rule.supported_classifications.join('/') + ' assessments for ' + pi + '.' };
    return { ok: true, reason: '' };
  }
  function piOptions(data, course, sel) {
    const clos = selectedClos(course, sel);
    const abet = data.curriculum.abet;
    const out = [];
    for (const so of sortedUniq(sel.sos)) {
      const pis = sortedUniq([].concat(...clos.filter(c => c.mapped_sos.includes(so)).map(c => c.pi_codes))).filter(p => abet.performance_indicators[p] && abet.performance_indicators[p].so === so);
      for (const pi of pis) {
        const via = clos.filter(c => c.mapped_sos.includes(so) && c.pi_codes.includes(pi)).map(c => c.clo_number);
        const support = ruleSupport(data, pi, sel.method, sel.classification);
        const hasRubric = rubricPis(data).has(pi);
        let reason = '';
        if (!hasRubric) reason = 'No official QAC rubric is available for ' + pi + '.';
        else if (!support.ok) reason = support.reason;
        out.push({ pi, so, statement: abet.performance_indicators[pi].statement, via, enabled: !reason, reason });
      }
    }
    return out;
  }
  function validateSelection(data, course, sel) {
    const issues = [];
    const clos = selectedClos(course, sel);
    if (!clos.length) issues.push({ code: 'no_clo', message: 'Select at least one CLO.' });
    const inter = methodIntersection(course, sel);
    if (clos.length && !inter.length) issues.push({ code: 'no_method_intersection', message: 'The selected CLOs share no approved assessment method. Remove a CLO or split the work into separate assessments.' });
    if (!sel.method) issues.push({ code: 'no_method', message: 'Select an assessment method.' });
    else if (clos.length && !inter.includes(sel.method)) issues.push({ code: 'method_not_approved', message: '"' + sel.method + '" is not approved for every selected CLO.', fix: 'clear_method' });
    if (!sel.classification) issues.push({ code: 'no_classification', message: 'Choose Individual or Group.' });
    const sos = soOptions(data, course, sel);
    if (!sel.sos.length) issues.push({ code: 'no_so', message: 'Select at least one Student Outcome.' });
    sel.sos.forEach(so => {
      const o = sos.find(x => x.so === so);
      if (!o) issues.push({ code: 'so_not_mapped', message: so + ' is not mapped to any selected CLO.', fix: 'remove_so', so });
      else if (!o.enabled) issues.push({ code: 'so_unavailable', message: o.reason, fix: 'remove_so', so });
    });
    const pis = piOptions(data, course, sel);
    if (!sel.pis.length) issues.push({ code: 'no_pi', message: 'Select the Performance Indicators being assessed.' });
    sel.pis.forEach(pi => {
      const o = pis.find(x => x.pi === pi);
      if (!o) issues.push({ code: 'pi_not_valid', message: pi + ' is not mapped through the selected CLOs and Student Outcomes.', fix: 'remove_pi', pi });
      else if (!o.enabled) issues.push({ code: 'pi_unavailable', message: pi + ': ' + o.reason, fix: 'remove_pi', pi });
    });
    return issues;
  }
  function selectionComplete(data, course, sel) { return validateSelection(data, course, sel).length === 0; }

  // ------------------------------------------------------------------ editable document
  const field = v => ({ value: v, generated: v, pending: null });
  const isEdited = f => f.value !== f.generated;
  function questionKey(trace) {
    return (trace.source_step || ('fallback:' + trace.evidence_keys.join('+'))) + '@' + trace.clos.join(',');
  }
  function buildDoc(result) {
    const fw = result.instructor_framework, rec = result.requirements_record;
    const traceById = {};
    rec.question_trace.forEach(t => { traceById[t.q_id] = t; });
    const mkQ = q => ({ key: questionKey(traceById[q.q_id]), q_id: q.q_id, text: field(q.text), deliverable: q.deliverable, considerations: q.considerations, removed: false });
    const ci = fw.classification_instructions;
    return {
      title: field(fw.title), objective: field(fw.objective), description: field(''), context: field(''), justification: field(''),
      parts: fw.parts.map(p => ({ part_id: p.part_id, title: p.title, clos: p.clos, integration: p.integration, scenario: field(p.scenario),
        tasks: p.tasks.map(t => ({ task_id: t.task_id, title: field(t.title), questions: t.questions.map(mkQ) })),
        optional_questions: p.optional_questions.map(mkQ) })),
      deliverables: fw.deliverables.map(d => ({ id: d.id, title: field(d.title), per: d.per, contents: d.contents, mandatory: d.mandatory, include: !!d.mandatory })),
      classification: { classification: ci.classification, text: ci.text.map(t => field(t)), shared_mark_warning: ci.shared_mark_warning || null,
        activities: (ci.individual_evidence.activities.length ? ci.individual_evidence.activities : ci.individual_evidence.optional_walkthroughs).map(a => ({
          activity_id: a.activity_id, title: a.title, prompt: field(a.prompt), supports: a.supports, mandatory: a.mandatory, removed: false })),
        recommended_mechanism: ci.individual_evidence.recommended_mechanism || null, alternative_mechanisms: ci.individual_evidence.alternative_mechanisms || [],
        contribution_record: ci.individual_evidence.contribution_record || null, note: ci.individual_evidence.note || null },
      resources: resourceToggles(fw.optional_considerations),
      placeholder_values: {}, retained: [], added: [], next_added: 1
    };
  }
  function resourceToggles(oc) {
    const items = [];
    const r = oc.resources;
    r.standards.forEach(s => items.push({ ref: 'std:' + s.ref, kind: 'Standard', label: s.ref, detail: s.reasons[0].why, include: true, note: '' }));
    r.ethical_codes.forEach(s => items.push({ ref: 'eth:' + s.ref, kind: 'Ethical code', label: s.ref, detail: s.associated_with_course_in_library ? '' : 'Not associated with this course in the CIP library.', include: true, note: '' }));
    r.design_context_factors.forEach(f => items.push({ ref: 'dc:' + f.dimension, kind: 'Design context', label: f.dimension, detail: f.entry.consideration, include: true, note: '' }));
    r.stakeholders.forEach(s => items.push({ ref: 'sh:' + s.entry.name, kind: 'Stakeholder', label: s.entry.name, detail: s.entry.need, include: true, note: '' }));
    oc.illustrative_examples.forEach(x => items.push({ ref: 'ex:' + x.clo + ':' + x.id, kind: 'Illustrative context (CLO ' + x.clo + ')', label: x.text, detail: '', include: false, note: '' }));
    return items;
  }

  /** Merge a freshly generated doc into the instructor's doc without discarding edits. */
  function mergeDocs(oldDoc, newDoc) {
    const report = { updated: [], kept_edits: [], conflicts: [], retained: [], added: [], dropped_suggestions: 0 };
    const doc = clone(newDoc);
    const mergeField = (name, o, n) => {
      if (!o) return n;
      if (!isEdited(o)) {
        if (o.value !== n.value) report.updated.push(name);
        return n;
      }
      const merged = { value: o.value, generated: o.generated, pending: null };
      if (o.generated !== n.value) { merged.pending = n.value; merged.generated = o.generated; report.conflicts.push(name); }
      else report.kept_edits.push(name);
      return merged;
    };
    ['title', 'objective', 'description', 'context', 'justification'].forEach(k => { doc[k] = mergeField(k, oldDoc[k], newDoc[k]); });
    doc.placeholder_values = clone(oldDoc.placeholder_values || {});
    doc.retained = clone(oldDoc.retained || []);
    doc.added = clone(oldDoc.added || []);
    doc.next_added = oldDoc.next_added || 1;
    const oldQ = {};
    oldDoc.parts.forEach(p => {
      p.tasks.forEach(t => t.questions.forEach(q => { oldQ[q.key] = q; }));
      p.optional_questions.forEach(q => { oldQ[q.key] = q; });
    });
    const seen = new Set();
    doc.parts.forEach((p, pi) => {
      const mergeQ = q => {
        seen.add(q.key);
        const o = oldQ[q.key];
        if (o) { q.text = mergeField('question ' + q.q_id, o.text, q.text); q.removed = o.removed; }
        else report.added.push('question ' + q.q_id);
      };
      p.tasks.forEach(t => t.questions.forEach(mergeQ));
      p.optional_questions.forEach(mergeQ);
      const oldPart = oldDoc.parts.find(x => x.part_id === p.part_id);
      p.scenario = mergeField('scenario of part ' + p.part_id, oldPart && oldPart.scenario, p.scenario);
      p.tasks.forEach(t => {
        const ot = oldPart && oldPart.tasks.find(x => x.task_id === t.task_id);
        t.title = mergeField('task title ' + t.task_id, ot && ot.title, t.title);
      });
    });
    Object.entries(oldQ).forEach(([key, q]) => {
      if (seen.has(key)) return;
      if (isEdited(q.text)) {
        doc.retained.push({ key, text: q.text.value, original_suggestion: q.text.generated, reason: 'This edited question is no longer produced by the current selections; it is kept for you to reuse or delete.' });
        report.retained.push('question ' + q.q_id);
      } else report.dropped_suggestions += 1;
    });
    doc.deliverables.forEach(d => {
      const o = oldDoc.deliverables.find(x => x.id === d.id);
      d.title = mergeField('deliverable ' + d.id, o && o.title, d.title);
      if (o && typeof o.include === 'boolean') d.include = o.include;
    });
    doc.classification.text = doc.classification.text.map((f, i) => mergeField('group/individual instruction ' + (i + 1), oldDoc.classification.text[i], f));
    doc.classification.activities.forEach(a => {
      const o = oldDoc.classification.activities.find(x => x.activity_id === a.activity_id && x.prompt.generated !== undefined);
      if (o) { a.prompt = mergeField('individual activity ' + a.activity_id, o.prompt, a.prompt); a.removed = o.removed; }
    });
    const oldRes = {};
    (oldDoc.resources || []).forEach(r => { oldRes[r.ref] = r; });
    doc.resources.forEach(r => { if (oldRes[r.ref]) { r.include = oldRes[r.ref].include; r.note = oldRes[r.ref].note; } });
    (oldDoc.resources || []).forEach(r => { if (!doc.resources.some(x => x.ref === r.ref) && (r.note || r.include)) report.retained.push('resource ' + r.label); });
    return { doc, report };
  }

  // ------------------------------------------------------------------ source references and drift
  function hashOf(o) { return E().sha256Hex(JSON.stringify(o)); }
  function sourceRefs(data, course, result) {
    const sel = result.requirements_record.selected;
    const clos = {};
    sel.clos.forEach(c => {
      const live = course.clos.find(x => normClo(x.clo_number) === normClo(c.clo_number));
      clos[String(c.clo_number)] = { text_fingerprint: E().fingerprintCloText(live.clo_text), mapping_fingerprint: E().fingerprintMapping(live), profile_id: c.profile_id };
    });
    const rubrics = {};
    result.requirements_record.qac_reference.forEach(q => {
      const r = data.rubrics.rubrics.find(x => x.rubric_id === q.rubric_id);
      rubrics[q.rubric_id] = { template_id: r.template_id, workbook_version_label: r.source.workbook_version_label, content_sha256: hashOf(r.criteria) };
    });
    return { engine_version: result.engine_version, curriculum_consolidated_on: data.curriculum.consolidated_on || null, clos, rubrics,
      rules_sha256: hashOf(data.rules.rules), bank_sha256: hashOf(data.bank.components.concat(data.bank.step_families)) };
  }
  function driftFromRefs(data, course, refs) {
    if (!refs) return [{ code: 'sources_unverifiable', message: 'This assessment carries no record of the CLO wording, mappings or rubric versions it was built on, so they cannot be verified.' }];
    const items = [];
    for (const [clo, saved] of Object.entries(refs.clos)) {
      const live = course.clos.find(x => normClo(x.clo_number) === normClo(clo));
      if (!live) { items.push({ code: 'clo_missing', message: 'CLO ' + clo + ' no longer exists in the approved curriculum.' }); continue; }
      if (E().fingerprintCloText(live.clo_text) !== saved.text_fingerprint) items.push({ code: 'clo_text_changed', message: 'The approved wording of CLO ' + clo + ' has changed since this assessment was generated.' });
      if (E().fingerprintMapping(live) !== saved.mapping_fingerprint) items.push({ code: 'clo_mapping_changed', message: 'The approved SO/PI mapping or assessment methods of CLO ' + clo + ' have changed since this assessment was generated.' });
    }
    for (const [rid, saved] of Object.entries(refs.rubrics)) {
      const r = data.rubrics.rubrics.find(x => x.rubric_id === rid);
      if (!r) items.push({ code: 'rubric_missing', message: 'QAC rubric ' + rid + ' is no longer available.' });
      else if (hashOf(r.criteria) !== saved.content_sha256 || r.template_id !== saved.template_id || r.source.workbook_version_label !== saved.workbook_version_label) {
        items.push({ code: 'rubric_changed', message: 'QAC rubric ' + rid + ' (' + saved.template_id + ') has a different version or content from the one this assessment used.' });
      }
    }
    if (hashOf(data.rules.rules) !== refs.rules_sha256 || hashOf(data.bank.components.concat(data.bank.step_families)) !== refs.bank_sha256 || refs.engine_version !== E().ENGINE_VERSION) {
      items.push({ code: 'suggestion_sources_changed', message: 'The suggestion rules, technical component bank or engine version differ from those used to generate this assessment.' });
    }
    return items;
  }
  function driftItems(data, course, assessment) { return assessment.source_refs ? driftFromRefs(data, course, assessment.source_refs) : []; }
  function checkDrift(data, state) {
    const course = courseOf(data, state.course_code);
    state.assessments.forEach(a => {
      const items = driftItems(data, course, a);
      const same = JSON.stringify(items.map(i => i.code + i.message)) === JSON.stringify((a.drift.items || []).map(i => i.code + i.message));
      a.drift = { items, acknowledged: same ? a.drift.acknowledged : false };
    });
  }

  // ------------------------------------------------------------------ generation
  function requestForSelection(course, sel) {
    return { course_code: course.course_code, clo_numbers: sel.clos.slice(), method: sel.method, classification: sel.classification,
      sos: sel.sos.slice(), pis: sel.pis.slice(), integration: sel.integration };
  }
  const requestFor = (course, a) => requestForSelection(course, a.selection);
  function generate(data, engine, state, id) {
    const a = getAssessment(state, id);
    const course = courseOf(data, state.course_code);
    const issues = validateSelection(data, course, a.selection);
    if (issues.length) return { ok: false, issues };
    const result = engine.design(requestFor(course, a));
    if (result.status !== 'ok') return { ok: false, issues: result.errors.map(e => ({ code: e.code, message: e.message })), result };
    const fresh = buildDoc(result);
    const previous = a.doc || a.pending_import_doc;
    let report = null;
    if (previous) { const merged = mergeDocs(previous, fresh); a.doc = merged.doc; report = merged.report; }
    else a.doc = fresh;
    a.pending_import_doc = null;
    a.generated = result;
    a.regeneration = report;
    a.selection_at_generation = clone(a.selection);
    a.source_refs = sourceRefs(data, course, result);
    a.drift = { items: [], acknowledged: false };
    return { ok: true, result, report };
  }
  function isGenerationStale(a) {
    return !!a.generated && JSON.stringify(a.selection) !== JSON.stringify(a.selection_at_generation);
  }
  function acceptPending(f) { if (f.pending !== null) { f.value = f.pending; f.generated = f.pending; f.pending = null; } }
  function keepMine(f) { if (f.pending !== null) { f.generated = f.pending; f.pending = null; } }
  function resetField(f) { f.value = f.generated; f.pending = null; }
  function confirmRevalidation(a) { if (a.generated && a.revalidation) a.revalidation.confirmed = true; return !!(a.generated && a.revalidation); }

  // ------------------------------------------------------------------ instructor-authored questions
  const isLinked = (data, course, clo, pi) => {
    const info = data.curriculum.abet.performance_indicators[pi];
    return !!info && clo.pi_codes.includes(pi) && clo.mapped_sos.includes(info.so);
  };
  /** PIs of this assessment that are validly mapped through the given CLOs (eligibility only; never evidence). */
  function eligiblePisForClos(data, course, a, cloNumbers) {
    const clos = course.clos.filter(c => cloNumbers.map(normClo).includes(normClo(c.clo_number)));
    return a.selection.pis.filter(pi => a.selection.sos.includes(data.curriculum.abet.performance_indicators[pi].so) && clos.some(c => isLinked(data, course, c, pi)));
  }
  function addInstructorQuestion(a, partId) {
    const d = a.doc;
    const id = 'U' + d.next_added;
    d.next_added += 1;
    const q = { id, key: 'added:' + id, q_id: id, part_id: partId || (d.parts[0] && d.parts[0].part_id) || 'A', text: { value: '', generated: '', pending: null }, clos: [], pis: [], removed: false };
    d.added.push(q);
    return q;
  }
  function deleteInstructorQuestion(a, key) {
    const i = a.doc.added.findIndex(q => q.key === key);
    if (i < 0) return false;
    a.doc.added.splice(i, 1);
    Object.keys(a.evidence_claims).forEach(k => { if (a.evidence_claims[k] === key) delete a.evidence_claims[k]; });
    return true;
  }
  function addedQuestionIssues(data, course, a) {
    const out = [];
    if (!a.doc) return out;
    a.doc.added.forEach(q => {
      if (q.removed) return;
      if (!q.text.value.trim()) out.push({ key: q.key, message: q.q_id + ' has no text.' });
      q.clos.forEach(c => { if (!a.selection.clos.map(normClo).includes(normClo(c))) out.push({ key: q.key, message: q.q_id + ' is linked to CLO ' + c + ', which is not selected for this assessment.' }); });
      const eligible = eligiblePisForClos(data, course, a, q.clos);
      q.pis.forEach(p => { if (!eligible.includes(p)) out.push({ key: q.key, message: q.q_id + ' is linked to ' + p + ', which is not validly mapped through its CLOs and the selected Student Outcomes.' }); });
    });
    return out;
  }
  function setEvidenceClaim(a, evidenceKey, questionKey) {
    if (!questionKey) delete a.evidence_claims[evidenceKey];
    else a.evidence_claims[evidenceKey] = questionKey;
  }

  // ------------------------------------------------------------------ placeholders and evidence status
  function docTexts(a) {
    const out = [];
    const d = a.doc;
    out.push(d.title.value, d.objective.value, d.description.value, d.context.value);
    d.parts.forEach(p => {
      out.push(p.scenario.value);
      p.tasks.forEach(t => t.questions.forEach(q => { if (!q.removed) out.push(q.text.value); }));
    });
    d.added.forEach(q => { if (!q.removed) out.push(q.text.value); });
    d.deliverables.forEach(x => { if (x.include) out.push(x.title.value); });
    d.classification.text.forEach(t => out.push(t.value));
    d.classification.activities.forEach(x => { if (!x.removed) out.push(x.prompt.value); });
    return out;
  }
  function placeholdersOf(a) {
    const re = /\[\[([A-Z0-9_]+):\s*(.*?)\]\]/gs;
    const found = [];
    docTexts(a).forEach(t => { for (const m of String(t).matchAll(re)) if (!found.some(f => f.id === m[1])) found.push({ id: m[1], description: m[2] }); });
    return found.sort((x, y) => cmpStr(x.id, y.id)).map(p => Object.assign(p, { value: (a.doc.placeholder_values[p.id] || '').trim() }));
  }
  function substitute(text, values) {
    return String(text).replace(/\[\[([A-Z0-9_]+):\s*(.*?)\]\]/gs, (m, id) => (values[id] && values[id].trim()) ? values[id].trim() : m);
  }
  function questionIndex(a) {
    const byKey = {};
    a.doc.parts.forEach(p => { p.tasks.forEach(t => t.questions.forEach(q => { byKey[q.key] = q; })); p.optional_questions.forEach(q => { byKey[q.key] = q; }); });
    a.doc.added.forEach(q => { byKey[q.key] = q; });
    return byKey;
  }
  function evidenceStatus(a) {
    if (!a.generated || !a.doc) return [];
    const rec = a.generated.requirements_record;
    const byKey = questionIndex(a);
    const values = a.doc.placeholder_values;
    const unfilled = q => /\[\[[A-Z0-9_]+:/.test(substitute(q.text.value, values));
    return rec.required_evidence.map(e => {
      const carriers = rec.question_trace.filter(t => t.evidence_keys.includes(e.evidence_key)).map(t => byKey[questionKey(t)]).filter(q => q && !q.removed);
      const optionalOnly = e.requirement_status !== 'required';
      let status, carried = carriers.map(q => q.q_id);
      if (carriers.length) {
        if (carriers.some(unfilled)) status = 'incomplete';
        else if (carriers.some(q => isEdited(q.text))) status = 'edited_check';
        else status = 'carried';
      } else {
        const claimed = byKey[(a.evidence_claims || {})[e.evidence_key]];
        if (claimed && !claimed.removed && claimed.text.value.trim()) { status = unfilled(claimed) ? 'incomplete' : 'instructor_confirmed'; carried = [claimed.q_id]; }
        else status = optionalOnly ? 'not_included_optional' : 'missing';
      }
      return { evidence_key: e.evidence_key, pi: e.pi, criterion_id: e.criterion_id, requirement_status: e.requirement_status, expected_evidence: e.expected_evidence, carried_by: carried, status };
    });
  }

  // ------------------------------------------------------------------ readiness
  const CONTRIBUTION_ONLY = /^\s*(a\s+|the\s+)?(team\s+|group\s+)?contribution\s+(record|log|statement|sheet)s?\s*\.?\s*$/i;
  function individualEvidenceProblem(a) {
    const m = a.individual;
    if (!m.mechanism) return 'choose how each student\'s individual evidence will be collected';
    if (m.mechanism === 'custom') {
      if (!m.custom_description.trim()) return 'describe the individual-evidence mechanism you chose';
      if (CONTRIBUTION_ONLY.test(m.custom_description)) return 'a contribution record shows who did what but not individual attainment; describe an individual explanation, demonstration or individually evaluated section';
    }
    if (!m.confirmed) return 'confirm that the chosen mechanism gives each student individual evidence for the listed criteria';
    return '';
  }
  function assessmentReadiness(data, state, a) {
    const course = courseOf(data, state.course_code);
    const blockers = [], info = [], missing = [];
    const issues = validateSelection(data, course, a.selection);
    if (issues.length) issues.forEach(i => blockers.push({ code: i.code, message: i.message }));
    if (a.revalidation && a.revalidation.required && !a.revalidation.confirmed) {
      blockers.push({ code: 'revalidation_required', message: 'Imported or outdated academic information must be revalidated: ' + a.revalidation.reasons.join(' ') });
    }
    if (!a.generated) { if (!issues.length && !a.pending_import_doc) blockers.push({ code: 'not_generated', message: 'Suggestions have not been generated yet.' }); else if (!issues.length) blockers.push({ code: 'not_generated', message: 'Regenerate suggestions to restore your preserved wording against the current approved data.' }); }
    else {
      if (isGenerationStale(a)) blockers.push({ code: 'selection_changed', message: 'The selections changed after the last generation; regenerate to refresh the suggestions.' });
      if (a.drift.items.length && !a.drift.acknowledged) blockers.push({ code: 'source_changed', message: 'Approved CLO data or the QAC rubric version changed since generation; review and acknowledge or regenerate.' });
      else if (a.drift.items.length) info.push({ code: 'source_changed_acknowledged', message: 'Source data changed since generation (acknowledged).' });
      const ev = evidenceStatus(a);
      const miss = ev.filter(e => e.status === 'missing' && e.requirement_status === 'required');
      if (miss.length) blockers.push({ code: 'evidence_missing', message: 'Required rubric evidence is not carried by any question: ' + miss.map(e => e.evidence_key).join(', ') + '.' });
      const inc = ev.filter(e => e.status === 'incomplete' && e.requirement_status === 'required');
      if (inc.length) missing.push({ code: 'evidence_incomplete', message: inc.length + ' required evidence item(s) are carried by questions that still contain unfilled placeholders.' });
      const conf = ev.filter(e => e.status === 'instructor_confirmed' && e.requirement_status === 'required');
      if (conf.length) info.push({ code: 'evidence_instructor_confirmed', message: conf.length + ' required evidence item(s) rely on your own confirmation that your questions address them (not verified by the portal).' });
      addedQuestionIssues(data, course, a).forEach(i => missing.push({ code: 'added_question', message: i.message }));
      const addedCount = a.doc.added.filter(q => !q.removed).length;
      if (addedCount) info.push({ code: 'added_questions', message: addedCount + ' instructor-added question(s): they are not counted as rubric evidence unless you confirm the criteria they address.' });
      const ph = placeholdersOf(a).filter(p => !p.value);
      if (ph.length) missing.push({ code: 'placeholders', message: ph.length + ' instructor placeholder(s) are not filled: ' + ph.map(p => p.id).join(', ') + '.' });
      if (!a.doc.justification.value.trim()) missing.push({ code: 'justification', message: 'No instructor justification of the assessment selection has been written.' });
      if (a.selection.classification === 'Group') {
        const problem = individualEvidenceProblem(a);
        if (problem) blockers.push({ code: 'group_individual_evidence', message: 'Group assessment: ' + problem + '. A group mark alone may not establish individual attainment.' });
        const removed = a.doc.classification.activities.filter(x => x.removed && x.mandatory);
        if (removed.length) missing.push({ code: 'group_activity_removed', message: removed.length + ' recommended individual-evidence activity/activities were removed; make sure the chosen mechanism still evidences their criteria.' });
      }
      const warns = a.generated.requirements_record.academic_warnings.filter(w => w.code === 'verb_pi_tension' || w.code === 'generic_fallback_used');
      if (warns.length) info.push({ code: 'academic_warnings', message: warns.length + ' academic warning(s) to review (for example CLO verb versus PI demand).' });
      const edited = a.doc.parts.reduce((n, p) => n + p.tasks.reduce((m, t) => m + t.questions.filter(q => isEdited(q.text)).length, 0), 0);
      if (edited) info.push({ code: 'edited_questions', message: edited + ' question(s) were edited; re-check that they still carry the required evidence.' });
    }
    let level = 'ready';
    if (blockers.length) level = 'not_ready';
    else if (missing.length) level = 'needs_information';
    return { level, blockers, missing, info };
  }
  const LEVEL_TEXT = { ready: 'Structurally Ready', needs_information: 'Needs Instructor Information', not_ready: 'Not Ready' };
  const LEVEL_NOTE = 'A structural check only. It is not academic review or QAC approval.';
  function sessionSummary(data, state) {
    const course = courseOf(data, state.course_code);
    const rows = state.assessments.map(a => ({ id: a.id, label: a.label, selection: a.selection, generated: !!a.generated, readiness: assessmentReadiness(data, state, a) }));
    const generated = state.assessments.filter(a => a.generated);
    const coveredClos = sortedUniq([].concat(...state.assessments.map(a => a.selection.clos.map(normClo))));
    const allClos = course.clos.map(c => normClo(c.clo_number));
    const coveredSos = sortedUniq([].concat(...state.assessments.map(a => a.selection.sos)));
    const planned = (data.assessment.so_course_selection ? Object.entries(data.assessment.so_course_selection).filter(([, courses]) => courses.map(E().normalizeCourseCode).includes(E().normalizeCourseCode(course.course_code))).map(([so]) => so) : []);
    const rubricSos = new Set(Array.from(rubricPis(data)).map(p => data.curriculum.abet.performance_indicators[p].so));
    const piCover = {};
    state.assessments.forEach(a => a.selection.pis.forEach(p => { (piCover[p] = piCover[p] || []).push(a.id); }));
    let req = 0, cov = 0, conf = 0;
    generated.forEach(a => evidenceStatus(a).forEach(e => { if (e.requirement_status === 'required') { req += 1; if (e.status === 'instructor_confirmed') conf += 1; else if (e.status !== 'missing') cov += 1; } }));
    const groupWarnings = state.assessments.filter(a => a.selection.classification === 'Group' && individualEvidenceProblem(a)).map(a => a.id);
    return { rows, prepared: generated.length, total: state.assessments.length, covered_clos: coveredClos, uncovered_clos: allClos.filter(c => !coveredClos.includes(c)),
      covered_sos: coveredSos, planned_sos: planned, uncovered_planned_sos: planned.filter(s => !coveredSos.includes(s)),
      planned_sos_without_rubric: planned.filter(s => !rubricSos.has(s)), pi_coverage: piCover,
      required_evidence: { total: req, covered: cov, confirmed: conf }, group_evidence_warnings: groupWarnings,
      revalidation_needed: state.assessments.filter(a => a.revalidation && a.revalidation.required && !a.revalidation.confirmed).map(a => a.id),
      all_ready: rows.length > 0 && rows.every(r => r.readiness.level === 'ready'), label: LEVEL_NOTE };
  }

  // ------------------------------------------------------------------ draft files: save, and validated import (untrusted input)
  const FORMAT = 'cip-assessment-workspace-draft';
  const FORMAT_VERSION = 1;
  const MAX_DRAFT_CHARS = 3000000;
  const MAX_FIELD = 20000;
  const CLO_RE = /^\d{1,2}(\.\d{1,2})?$/, SO_RE = /^SO\d$/, PI_RE = /^PI\d\d$/, ID_RE = /^A\d{1,6}$/, PH_RE = /^[A-Z][A-Z0-9_]{0,60}$/, EV_RE = /^PI\d\d\.C\d\.[a-z0-9]{1,3}$/, HEX_RE = /^[0-9a-f]{64}$/;
  /** exportSettings (optional): { term, instructor, so_inputs, package_ref } entered in the Download Assessment Package section. */
  function serialize(state, exportSettings) {
    const assessments = state.assessments.map(a => ({ id: a.id, label: a.label, selection: a.selection, selection_at_generation: a.selection_at_generation, individual: a.individual,
      evidence_claims: a.evidence_claims, revalidation: a.revalidation, source_refs: a.source_refs, doc: a.doc || a.pending_import_doc || null }));
    const doc = { format: { schema: FORMAT, version: FORMAT_VERSION }, course: { code: state.course_code, title: state.course_title || '' }, saved_at: new Date().toISOString(),
      integrity: { content_sha256: hashOf(assessments) }, next_id: state.next_id, active_id: state.active_id, assessments };
    if (exportSettings) {
      const soInputs = {};
      Object.keys(exportSettings.so_inputs || {}).sort(cmpStr).forEach(so => { const v = exportSettings.so_inputs[so]; soInputs[so] = { third_field: String(v.third_field || ''), touched: !!v.touched }; });
      doc.export = { term: String(exportSettings.term || ''), instructor: String(exportSettings.instructor || ''), so_inputs: soInputs, package_ref: String(exportSettings.package_ref || '') };
      doc.integrity.export_sha256 = hashOf(doc.export);
    }
    return JSON.stringify(doc, null, 2);
  }
  /** Validates the optional export section of a draft; returns { settings } or { error }. */
  function cleanExport(raw, integrity) {
    if (raw === undefined) return { settings: null };
    if (!isObj(raw) || !isObj(integrity) || !HEX_RE.test(String(integrity.export_sha256)) || hashOf(raw) !== integrity.export_sha256) return { error: 'The draft’s export details failed their integrity check; the file is damaged or was changed outside the portal.' };
    const bad = msg => ({ error: 'The draft’s export details are invalid: ' + msg });
    if (typeof raw.term !== 'string' || raw.term.length > 20) return bad('term.');
    if (typeof raw.instructor !== 'string' || raw.instructor.length > 200) return bad('instructor.');
    if (typeof raw.package_ref !== 'string' || (raw.package_ref && !/^[0-9a-f]{12}$/.test(raw.package_ref))) return bad('package reference.');
    if (!isObj(raw.so_inputs)) return bad('workbook entries.');
    const so_inputs = {};
    for (const k of Object.keys(raw.so_inputs).slice(0, 10)) {
      const v = raw.so_inputs[k];
      if (!SO_RE.test(k) || !isObj(v) || typeof v.third_field !== 'string' || v.third_field.length > 4000 || typeof v.touched !== 'boolean') return bad('workbook entry ' + String(k).slice(0, 10) + '.');
      so_inputs[k] = { third_field: v.third_field, touched: v.touched };
    }
    return { settings: { term: raw.term, instructor: raw.instructor, so_inputs, package_ref: raw.package_ref } };
  }
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  function validator() {
    const errors = [];
    const v = {
      errors,
      fail: (path, msg) => { if (errors.length < 12) errors.push(path + ' ' + msg + '.'); },
      str: (x, path, max) => { if (typeof x !== 'string') { v.fail(path, 'must be text'); return ''; } if (x.length > (max || MAX_FIELD)) { v.fail(path, 'is too long'); return ''; } return x; },
      bool: (x, path) => { if (typeof x !== 'boolean') { v.fail(path, 'must be true or false'); return false; } return x; },
      arr: (x, path, max) => { if (!Array.isArray(x)) { v.fail(path, 'must be a list'); return []; } if (x.length > (max || 300)) { v.fail(path, 'has too many items'); return []; } return x; },
      field: (f, path) => {
        if (!isObj(f)) { v.fail(path, 'must be an editable text field'); return { value: '', generated: '', pending: null }; }
        const value = v.str(f.value, path + '.value'), generated = v.str(f.generated, path + '.generated');
        const pending = f.pending === null || f.pending === undefined ? null : v.str(f.pending, path + '.pending');
        return { value, generated, pending };
      },
      pattern: (x, re, path) => { if (typeof x !== 'string' || !re.test(x)) { v.fail(path, 'has an invalid value'); return ''; } return x; }
    };
    return v;
  }
  function cleanSelection(raw, path, V) {
    const s = emptySelection();
    if (!isObj(raw)) { V.fail(path, 'must be an object'); return s; }
    s.clos = V.arr(raw.clos, path + '.clos', 10).map((c, i) => V.pattern(c, CLO_RE, path + '.clos[' + i + ']')).filter(Boolean);
    s.method = V.str(raw.method, path + '.method', 200);
    if (!['', 'Individual', 'Group'].includes(raw.classification)) V.fail(path + '.classification', 'must be Individual, Group or empty'); else s.classification = raw.classification;
    s.sos = V.arr(raw.sos, path + '.sos', 10).map((c, i) => V.pattern(c, SO_RE, path + '.sos[' + i + ']')).filter(Boolean);
    s.pis = V.arr(raw.pis, path + '.pis', 40).map((c, i) => V.pattern(c, PI_RE, path + '.pis[' + i + ']')).filter(Boolean);
    if (!MODES.includes(raw.integration)) V.fail(path + '.integration', 'must be recommended, integrated or separate'); else s.integration = raw.integration;
    return s;
  }
  function cleanQuestion(q, path, V) {
    if (!isObj(q)) { V.fail(path, 'must be an object'); return { key: '', q_id: '', text: { value: '', generated: '', pending: null }, removed: false, considerations: [], deliverable: null }; }
    return { key: V.str(q.key, path + '.key', 300), q_id: V.str(q.q_id, path + '.q_id', 20), text: V.field(q.text, path + '.text'), removed: V.bool(q.removed, path + '.removed'), considerations: [], deliverable: null };
  }
  function cleanDoc(raw, path, V) {
    if (raw === null || raw === undefined) return null;
    if (!isObj(raw)) { V.fail(path, 'must be an object'); return null; }
    const d = { title: V.field(raw.title, path + '.title'), objective: V.field(raw.objective, path + '.objective'), description: V.field(raw.description, path + '.description'),
      context: V.field(raw.context, path + '.context'), justification: V.field(raw.justification, path + '.justification') };
    d.parts = V.arr(raw.parts, path + '.parts', 10).map((p, i) => {
      const pp = path + '.parts[' + i + ']';
      if (!isObj(p)) { V.fail(pp, 'must be an object'); return null; }
      return { part_id: V.str(p.part_id, pp + '.part_id', 8), scenario: V.field(p.scenario, pp + '.scenario'),
        tasks: V.arr(p.tasks, pp + '.tasks', 60).map((t, j) => ({ task_id: V.str(t && t.task_id, pp + '.tasks[' + j + '].task_id', 12), title: V.field(t && t.title, pp + '.tasks[' + j + '].title'),
          questions: V.arr(t && t.questions, pp + '.tasks[' + j + '].questions', 60).map((q, k) => cleanQuestion(q, pp + '.tasks[' + j + '].questions[' + k + ']', V)) })),
        optional_questions: V.arr(p.optional_questions, pp + '.optional_questions', 60).map((q, k) => cleanQuestion(q, pp + '.optional_questions[' + k + ']', V)) };
    }).filter(Boolean);
    d.deliverables = V.arr(raw.deliverables, path + '.deliverables', 20).map((x, i) => ({ id: V.str(x && x.id, path + '.deliverables[' + i + '].id', 8), title: V.field(x && x.title, path + '.deliverables[' + i + '].title'),
      include: V.bool(x && x.include, path + '.deliverables[' + i + '].include') }));
    const c = isObj(raw.classification) ? raw.classification : (V.fail(path + '.classification', 'must be an object'), {});
    d.classification = { text: V.arr(c.text, path + '.classification.text', 20).map((f, i) => V.field(f, path + '.classification.text[' + i + ']')),
      activities: V.arr(c.activities, path + '.classification.activities', 20).map((a, i) => ({ activity_id: V.str(a && a.activity_id, path + '.classification.activities[' + i + '].activity_id', 12),
        prompt: V.field(a && a.prompt, path + '.classification.activities[' + i + '].prompt'), removed: V.bool(a && a.removed, path + '.classification.activities[' + i + '].removed') })) };
    d.resources = V.arr(raw.resources, path + '.resources', 80).map((r, i) => ({ ref: V.str(r && r.ref, path + '.resources[' + i + '].ref', 200), label: V.str(r && r.ref, path + '.resources[' + i + '].ref', 200),
      include: V.bool(r && r.include, path + '.resources[' + i + '].include'), note: V.str(r && r.note, path + '.resources[' + i + '].note') }));
    d.placeholder_values = {};
    if (!isObj(raw.placeholder_values)) V.fail(path + '.placeholder_values', 'must be an object');
    else Object.keys(raw.placeholder_values).slice(0, 200).forEach(k => { if (PH_RE.test(k)) d.placeholder_values[k] = V.str(raw.placeholder_values[k], path + '.placeholder_values.' + k); else V.fail(path + '.placeholder_values', 'contains an invalid name'); });
    d.retained = V.arr(raw.retained, path + '.retained', 60).map((r, i) => ({ key: V.str(r && r.key, path + '.retained[' + i + '].key', 300), text: V.str(r && r.text, path + '.retained[' + i + '].text'),
      original_suggestion: V.str(r && r.original_suggestion, path + '.retained[' + i + '].original_suggestion'), reason: V.str(r && r.reason, path + '.retained[' + i + '].reason') }));
    d.added = V.arr(raw.added, path + '.added', 60).map((q, i) => {
      const id = V.pattern(q && q.id, /^U\d{1,4}$/, path + '.added[' + i + '].id');
      return { id, key: 'added:' + id, q_id: id, part_id: V.str(q && q.part_id, path + '.added[' + i + '].part_id', 8), text: V.field(q && q.text, path + '.added[' + i + '].text'),
        clos: V.arr(q && q.clos, path + '.added[' + i + '].clos', 10).map((c, k) => V.pattern(c, CLO_RE, path + '.added[' + i + '].clos[' + k + ']')).filter(Boolean),
        pis: V.arr(q && q.pis, path + '.added[' + i + '].pis', 40).map((c, k) => V.pattern(c, PI_RE, path + '.added[' + i + '].pis[' + k + ']')).filter(Boolean),
        removed: V.bool(q && q.removed, path + '.added[' + i + '].removed') };
    });
    d.next_added = Number.isInteger(raw.next_added) && raw.next_added >= 1 && raw.next_added < 10000 ? raw.next_added : (V.fail(path + '.next_added', 'must be a small whole number'), 1);
    return d;
  }
  function cleanRefs(raw, path, V) {
    if (raw === null || raw === undefined) return null;
    if (!isObj(raw) || !isObj(raw.clos) || !isObj(raw.rubrics)) { V.fail(path, 'must record the CLO and rubric references'); return null; }
    const refs = { engine_version: V.str(raw.engine_version, path + '.engine_version', 60), curriculum_consolidated_on: raw.curriculum_consolidated_on === null ? null : V.str(raw.curriculum_consolidated_on, path + '.curriculum_consolidated_on', 60),
      clos: {}, rubrics: {}, rules_sha256: V.pattern(raw.rules_sha256, HEX_RE, path + '.rules_sha256'), bank_sha256: V.pattern(raw.bank_sha256, HEX_RE, path + '.bank_sha256') };
    Object.keys(raw.clos).slice(0, 10).forEach(k => {
      const c = raw.clos[k];
      if (!CLO_RE.test(k) || !isObj(c)) { V.fail(path + '.clos', 'has an invalid entry'); return; }
      refs.clos[k] = { text_fingerprint: V.pattern(c.text_fingerprint, HEX_RE, path + '.clos.' + k), mapping_fingerprint: V.pattern(c.mapping_fingerprint, HEX_RE, path + '.clos.' + k), profile_id: V.str(c.profile_id, path + '.clos.' + k, 60) };
    });
    Object.keys(raw.rubrics).slice(0, 40).forEach(k => {
      const r = raw.rubrics[k];
      if (typeof k !== 'string' || k.length > 120 || !isObj(r)) { V.fail(path + '.rubrics', 'has an invalid entry'); return; }
      refs.rubrics[k] = { template_id: V.str(r.template_id, path + '.rubrics', 80), workbook_version_label: V.str(r.workbook_version_label, path + '.rubrics', 80), content_sha256: V.pattern(r.content_sha256, HEX_RE, path + '.rubrics') };
    });
    return refs;
  }
  function cleanAssessment(raw, i, V) {
    const path = 'assessments[' + i + ']';
    if (!isObj(raw)) { V.fail(path, 'must be an object'); return null; }
    const a = { id: V.pattern(raw.id, ID_RE, path + '.id'), label: V.str(raw.label, path + '.label', 120) || ('Assessment ' + (i + 1)) };
    a.selection = cleanSelection(raw.selection, path + '.selection', V);
    a.selection_at_generation = raw.selection_at_generation === null || raw.selection_at_generation === undefined ? null : cleanSelection(raw.selection_at_generation, path + '.selection_at_generation', V);
    const ind = isObj(raw.individual) ? raw.individual : (V.fail(path + '.individual', 'must be an object'), {});
    if (!['', ...MECHANISMS].includes(ind.mechanism)) V.fail(path + '.individual.mechanism', 'has an invalid value');
    a.individual = { mechanism: MECHANISMS.includes(ind.mechanism) ? ind.mechanism : '', custom_description: V.str(ind.custom_description, path + '.individual.custom_description'), confirmed: V.bool(ind.confirmed, path + '.individual.confirmed') };
    a.evidence_claims = {};
    if (!isObj(raw.evidence_claims)) V.fail(path + '.evidence_claims', 'must be an object');
    else Object.keys(raw.evidence_claims).slice(0, 100).forEach(k => { if (EV_RE.test(k)) a.evidence_claims[k] = V.str(raw.evidence_claims[k], path + '.evidence_claims', 300); else V.fail(path + '.evidence_claims', 'contains an invalid key'); });
    const rv = isObj(raw.revalidation) ? raw.revalidation : (V.fail(path + '.revalidation', 'must be an object'), {});
    a.revalidation = { required: V.bool(rv.required, path + '.revalidation.required'), confirmed: V.bool(rv.confirmed, path + '.revalidation.confirmed'),
      reasons: V.arr(rv.reasons, path + '.revalidation.reasons', 30).map((r, k) => V.str(r, path + '.revalidation.reasons[' + k + ']', 600)) };
    a.source_refs = cleanRefs(raw.source_refs, path + '.source_refs', V);
    a.doc = cleanDoc(raw.doc, path + '.doc', V);
    return a;
  }
  function rejectedImport(reasons) { return { status: 'rejected', reasons }; }
  /**
   * Validate a draft file WITHOUT touching any current session. Returns { status: 'rejected'|'compatible'|'outdated', ... }.
   * Imported content is treated as untrusted: only typed, pattern-checked fields are copied, and every assessment that
   * was generated is rebuilt from the CURRENT approved data and rubrics; the imported wording is merged on top.
   */
  function prepareImport(text, ctx) {
    const data = ctx.data, engine = ctx.engine;
    const courseCode = ctx.course_code || PILOT_COURSE;
    const course = courseOf(data, courseCode);
    if (typeof text !== 'string') return rejectedImport(['The file could not be read as text.']);
    if (text.length > MAX_DRAFT_CHARS) return rejectedImport(['The file is too large to be an assessment draft (limit about 3 MB).']);
    let obj;
    try { obj = JSON.parse(text); } catch (e) { return rejectedImport(['The file is not valid JSON; it may be damaged or incomplete.']); }
    if (!isObj(obj) || !isObj(obj.format) || obj.format.schema !== FORMAT) return rejectedImport(['This is not a CIP assessment draft file.']);
    if (!Number.isInteger(obj.format.version)) return rejectedImport(['The draft has no valid version number.']);
    if (obj.format.version > FORMAT_VERSION) return rejectedImport(['This draft was saved by a newer version of the portal (draft version ' + obj.format.version + '). It cannot be opened here.']);
    if (obj.format.version < FORMAT_VERSION) return rejectedImport(['This draft version (' + obj.format.version + ') is no longer supported.']);
    if (!isObj(obj.course) || E().normalizeCourseCode(String(obj.course.code)) !== E().normalizeCourseCode(courseCode)) return rejectedImport(['This draft belongs to a different course (' + String(isObj(obj.course) ? obj.course.code : 'unknown').slice(0, 40) + '). This workspace is for ' + courseCode + '.']);
    if (!Array.isArray(obj.assessments)) return rejectedImport(['The draft contains no list of assessments.']);
    if (obj.assessments.length > MAX_ASSESSMENTS) return rejectedImport(['The draft contains ' + obj.assessments.length + ' assessments; a session holds at most ' + MAX_ASSESSMENTS + '.']);
    if (!isObj(obj.integrity) || !HEX_RE.test(String(obj.integrity.content_sha256)) || hashOf(obj.assessments) !== obj.integrity.content_sha256) {
      return rejectedImport(['The draft failed its integrity check; it is damaged or was changed outside the portal.']);
    }
    const exp = cleanExport(obj.export, obj.integrity);
    if (exp.error) return rejectedImport([exp.error]);
    const V = validator();
    const cleaned = obj.assessments.map((raw, i) => cleanAssessment(raw, i, V));
    const ids = cleaned.filter(Boolean).map(a => a.id);
    if (new Set(ids).size !== ids.length) V.fail('assessments', 'contain duplicate identifiers');
    if (!Number.isInteger(obj.next_id) || obj.next_id < 1 || obj.next_id > 1000000) V.fail('next_id', 'must be a whole number');
    if (V.errors.length) return rejectedImport(['The draft is invalid: ' + V.errors.slice(0, 5).join(' ')]);

    const state = createWorkspace(courseCode, course.course_title);
    state.next_id = Math.max(obj.next_id, 1 + Math.max(0, ...ids.map(id => Number(id.slice(1)))));
    const summary = [];
    for (const c of cleaned) {
      const a = Object.assign(newAssessment({ next_id: 0, assessments: [] }), { id: c.id, label: c.label, selection: c.selection, individual: c.individual, evidence_claims: c.evidence_claims });
      const reasons = [];
      let conflicts = 0, retained = 0;
      if (c.revalidation.required && !c.revalidation.confirmed) c.revalidation.reasons.forEach(r => reasons.push(r));
      if (c.doc) {
        const genSel = c.selection_at_generation || c.selection;
        const issues = validateSelection(data, course, genSel);
        const refsItems = driftFromRefs(data, course, c.source_refs);
        refsItems.forEach(i => reasons.push(i.message));
        let result = null;
        if (issues.length) issues.forEach(i => reasons.push('Selection no longer valid under the approved data: ' + i.message));
        else {
          result = engine.design(requestForSelection(course, genSel));
          if (result.status !== 'ok') { result.errors.forEach(e => reasons.push('Suggestions cannot be regenerated: ' + e.message)); result = null; }
        }
        if (result) {
          const merged = mergeDocs(c.doc, buildDoc(result));
          a.doc = merged.doc;
          a.generated = result;
          a.selection_at_generation = clone(genSel);
          a.source_refs = sourceRefs(data, course, result);
          conflicts = merged.report.conflicts.length;
          retained = merged.report.retained.length;
          if (conflicts) reasons.push(conflicts + ' text(s) you edited now have a newer suggestion; review them.');
          if (merged.report.updated.length && !refsItems.length) reasons.push('Some unedited suggestions differ from the saved ones.');
          Object.keys(c.evidence_claims).forEach(k => { if (!questionIndex(a)[c.evidence_claims[k]]) { delete a.evidence_claims[k]; reasons.push('Your confirmation for ' + k + ' referred to a question that no longer exists.'); } });
          addedQuestionIssues(data, course, a).forEach(i => reasons.push(i.message));
        } else {
          a.doc = null;
          a.pending_import_doc = c.doc;
          a.source_refs = c.source_refs;
        }
      }
      const unique = Array.from(new Set(reasons));
      a.revalidation = { required: unique.length > 0, reasons: unique, confirmed: false };
      if (a.revalidation.required && a.individual.confirmed) a.individual.confirmed = false;
      state.assessments.push(a);
      summary.push({ id: a.id, label: a.label, generated: !!a.generated, outdated: unique, conflicts, retained, preserved_only: !a.generated && !!a.pending_import_doc });
    }
    state.active_id = state.assessments.some(a => a.id === obj.active_id) ? obj.active_id : (state.assessments[0] ? state.assessments[0].id : null);
    const outdated = summary.some(s => s.outdated.length);
    return { status: outdated ? 'outdated' : 'compatible', state, summary, export_settings: exp.settings };
  }

  const api = { SCHEMA, FORMAT, FORMAT_VERSION, MAX_DRAFT_CHARS, MAX_ASSESSMENTS, PILOT_COURSE, SUPPORTED_COURSES, MODES, MECHANISMS, LEVEL_TEXT, LEVEL_NOTE, createWorkspace, addAssessment, duplicateAssessment,
    removeAssessment, moveAssessment, getAssessment, courseOf, selectedClos, methodOptions, methodIntersection, soOptions, piOptions, ruleSupport, validateSelection, selectionComplete,
    emptySelection, generate, isGenerationStale, buildDoc, mergeDocs, isEdited, acceptPending, keepMine, resetField, confirmRevalidation, placeholdersOf, substitute, evidenceStatus,
    assessmentReadiness, individualEvidenceProblem, sessionSummary, checkDrift, driftItems, driftFromRefs, sourceRefs, serialize, prepareImport, requestFor, questionIndex,
    addInstructorQuestion, deleteInstructorQuestion, addedQuestionIssues, eligiblePisForClos, setEvidenceClaim };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AssessmentWorkspaceModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
