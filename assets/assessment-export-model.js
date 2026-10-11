/* Assessment package export model (pure logic, no DOM, no network).
 *
 * Turns one Prepare Assessment session into ONE validated snapshot, from which both the QAC Excel texts and the
 * Word document are produced. It never changes curriculum, CLO wording, mappings, rubrics or the workspace itself.
 *
 * Gate (readiness is structural only; it is never academic or QAC approval):
 *   Not Ready                    - no final export (on-screen summary only)
 *   Needs Instructor Information - summary and a DRAFT Word preview; final export blocked
 *   Revalidation Needed          - final export blocked until the instructor has reviewed the changes
 *   Structurally Ready           - final export enabled
 */
(function (root) {
  'use strict';

  const M = () => root.AssessmentWorkspaceModel || require('./assessment-workspace-model.js');
  const X = () => root.QacWorkbookExporter || require('./qac-workbook-exporter.js');
  const E = () => root.AssessmentEngine || require('./assessment-engine.js');

  const TERM_RE = /^T\d{3}$/;
  const SNAPSHOT_FORMAT = 'cip-assessment-package-snapshot/1';
  const GATE_TEXT = { ready: 'Structurally Ready', needs_information: 'Needs Instructor Information', revalidation: 'Revalidation Needed', not_ready: 'Not Ready' };
  const GATE_NOTE = 'Readiness is a structural check only. It is not academic review or QAC approval, and instructor confirmations are not independently verified.';
  const SO2_FACTORS = ['public health', 'safety', 'welfare', 'global', 'cultural', 'social', 'environmental', 'economic'];
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const uniqSorted = arr => Array.from(new Set(arr)).sort(cmp);
  const plain = o => JSON.parse(JSON.stringify(o));
  const uniq = arr => Array.from(new Set(arr));
  const oneLine = s => String(s || '').replace(/\s+/g, ' ').trim();

  // ------------------------------------------------------------------ names
  function sanitizeFileName(name) {
    return String(name).replace(/[\u0000-\u001F\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '');
  }
  const codeToken = code => String(code).replace(/[^A-Za-z0-9]+/g, '');
  /** "PI-SO1 Assessment-EExxx-T2xx ver01.xlsx" -> "PI-SO1 Assessment-EE322-T261 ver01.xlsx" (browser-duplicate suffixes such as " (1)" dropped). */
  function workbookFileName(entry, courseCode, term) {
    let name = entry.original_file_name.replace(/\.xlsx$/i, '').replace(/(\s*\(\d+\))+$/g, '');
    name = name.replace('EExxx', codeToken(courseCode)).replace('T2xx', term);
    return sanitizeFileName(name) + '.xlsx';
  }
  function wordFileName(courseCode, term, draft) {
    return sanitizeFileName('Assessment Descriptions-' + codeToken(courseCode) + '-' + term + (draft ? ' DRAFT preview' : '')) + '.docx';
  }

  // ------------------------------------------------------------------ session helpers
  const isBlank = a => !a.generated && !a.pending_import_doc && !a.selection.clos.length && !a.selection.method && !a.selection.classification && !a.selection.sos.length && !a.selection.pis.length;
  /** PIs of an assessment valid for one SO workbook: selected, belonging to the SO, and mapped through a selected CLO of that SO (decision D3). */
  function validPisForSo(data, course, a, so) {
    const abet = data.curriculum.abet;
    const clos = course.clos.filter(c => a.selection.clos.map(String).includes(String(c.clo_number)) && c.mapped_sos.includes(so));
    return uniqSorted(a.selection.pis.filter(pi => abet.performance_indicators[pi] && abet.performance_indicators[pi].so === so && clos.some(c => c.pi_codes.includes(pi))));
  }

  // ------------------------------------------------------------------ assessment snapshot
  function snapshotAssessment(ctx, a, number) {
    const { data, state, course } = ctx;
    const model = M();
    const abet = data.curriculum.abet;
    const readiness = model.assessmentReadiness(data, state, a);
    const base = { id: a.id, number, ref: 'A' + number, label: a.label, readiness: { level: readiness.level, blockers: readiness.blockers.map(b => b.message), missing: readiness.missing.map(b => b.message), info: readiness.info.map(b => b.message),
      revalidation_required: readiness.blockers.some(b => b.code === 'revalidation_required') } };
    if (!a.generated || !a.doc) return Object.assign(base, { content: null });
    const d = a.doc;
    const values = d.placeholder_values || {};
    const txt = v => model.substitute(v, values);
    const rec = a.generated.requirements_record;
    const tr = a.generated.traceability;
    const sel = a.selection;
    const clos = course.clos.filter(c => sel.clos.map(String).includes(String(c.clo_number))).map(c => ({ clo_number: String(c.clo_number), text: c.clo_text, mapped_sos: c.mapped_sos.slice(), pi_codes: c.pi_codes.filter(p => sel.pis.includes(p)) }));
    const edited = f => !!f && f.value !== f.generated;
    const parts = d.parts.map(p => ({
      part_id: p.part_id, title: p.title, clos: p.clos.map(String), scenario: txt(p.scenario.value),
      tasks: p.tasks.map(t => ({ task_id: t.task_id, title: txt(t.title.value),
        questions: t.questions.filter(q => !q.removed).map(q => ({ q_id: q.q_id, text: txt(q.text.value), edited: edited(q.text), source: 'suggested', clos: (tr.question_to_clos[q.q_id] || []).map(String), pis: (tr.question_to_pis[q.q_id] || []).slice(), criteria: (tr.question_to_criteria[q.q_id] || []).slice() })) }))
    }));
    const partIds = parts.map(p => p.part_id);
    const added = d.added.filter(q => !q.removed && q.text.value.trim()).map(q => ({ q_id: q.q_id, part_id: partIds.includes(q.part_id) ? q.part_id : partIds[0], text: txt(q.text.value), source: 'instructor', clos: q.clos.map(String).sort(cmp), pis: q.pis.slice().sort(cmp),
      confirmed_evidence: Object.keys(a.evidence_claims || {}).filter(k => a.evidence_claims[k] === q.key).sort(cmp) }));
    const cls = d.classification;
    const mech = a.individual;
    let mechanism = null;
    if (sel.classification === 'Group') {
      const known = [cls.recommended_mechanism].concat(cls.alternative_mechanisms || []).filter(Boolean).find(m => m.id === mech.mechanism);
      mechanism = { id: mech.mechanism, title: mech.mechanism === 'custom' ? 'Instructor-described mechanism' : (known ? known.title : mech.mechanism), description: mech.mechanism === 'custom' ? mech.custom_description : (known ? known.description : ''), confirmed_by_instructor: !!mech.confirmed };
    }
    const evidence = model.evidenceStatus(a);
    const qacByCriterion = {};
    rec.qac_reference.forEach(r => { qacByCriterion[r.criterion_id] = r; });
    const refs = a.source_refs || {};
    return Object.assign(base, { content: {
      title: txt(d.title.value), objective: txt(d.objective.value), description: txt(d.description.value), context: txt(d.context.value), justification: txt(d.justification.value),
      method: sel.method, classification: sel.classification, integration: rec.integration.mode,
      clos, sos: sel.sos.map(so => ({ id: so, statement: abet.student_outcomes[so].statement })),
      pis: sel.pis.map(pi => ({ id: pi, so: abet.performance_indicators[pi].so, statement: abet.performance_indicators[pi].statement })),
      parts, added,
      deliverables: d.deliverables.filter(x => x.include).map(x => ({ id: x.id, title: txt(x.title.value), per: x.per, contents: x.contents.slice(), mandatory: !!x.mandatory })),
      instructions: cls.text.map(t => txt(t.value)),
      shared_mark_warning: cls.shared_mark_warning || null,
      individual_evidence: mechanism ? { mechanism, activities: cls.activities.filter(x => !x.removed).map(x => ({ activity_id: x.activity_id, title: x.title, prompt: txt(x.prompt.value), mandatory: !!x.mandatory, supports: x.supports.map(s => s.criterion_id || s) })) } : null,
      resources: d.resources.filter(r => r.include).map(r => ({ kind: r.kind, label: r.label, detail: r.detail, note: r.note })),
      placeholders: model.placeholdersOf(a).map(p => ({ id: p.id, description: p.description, value: p.value })),
      retained: (d.retained || []).map(r => ({ text: r.text })),
      evidence: evidence.map(e => ({ evidence_key: e.evidence_key, criterion_id: e.criterion_id, pi: e.pi, requirement_status: e.requirement_status, status: e.status, carried_by: e.carried_by.slice(), expected_evidence: e.expected_evidence,
        criterion_label: qacByCriterion[e.criterion_id] ? qacByCriterion[e.criterion_id].label : e.criterion_id })),
      rubric_versions: Object.keys(refs.rubrics || {}).sort(cmp).map(k => ({ id: k, template_id: refs.rubrics[k].template_id, workbook_version_label: refs.rubrics[k].workbook_version_label })),
      open_qac_questions: (rec.qac_interpretation_questions || []).map(q => ({ id: q.id, text: q.question || q.title || q.text || '' }))
    } });
  }

  // ------------------------------------------------------------------ workbook texts
  function suggestThirdField(assessments, so) {
    if (so !== 'SO2') return '';
    const lines = [];
    assessments.forEach(a => {
      const dims = uniqSorted(a.content.resources.filter(r => r.kind === 'Design context' && SO2_FACTORS.includes(String(r.label).toLowerCase())).map(r => r.label));
      if (dims.length) lines.push(a.ref + ': ' + dims.join(', '));
    });
    return lines.join('\n');
  }
  const deliverableLine = ds => ds.map(x => oneLine(x.title)).join('; ');
  const shortMechanism = m => oneLine(m.id === 'custom' ? m.description : String(m.title).replace(/\s*\([^)]*\)\s*$/, ''));
  /**
   * Level 1 lists every deliverable under Team-based / Individual (the layout the QAC guidance shows).
   * Level 3 keeps only that and drops the deliverable counts.
   * Level 2 keeps what matters academically (title, method, Individual/Group and, for Group, that team work is
   * accompanied by individual evidence and which arrangement) and states the deliverable count instead of titles.
   */
  function instrumentsText(assessments, level) {
    return assessments.map(a => {
      const c = a.content;
      const head = a.ref + ' - ' + oneLine(c.title) + ' (' + c.method + '; ' + c.classification + ')';
      const team = c.deliverables.filter(x => x.per === 'team'), indiv = c.deliverables.filter(x => x.per !== 'team');
      const out = [head];
      if (level === 1) {
        if (team.length) out.push('Team-based: ' + deliverableLine(team));
        if (indiv.length) out.push('Individual: ' + deliverableLine(indiv));
      } else if (level === 3) {
        if (c.individual_evidence) out.push('team work with individual evidence by ' + shortMechanism(c.individual_evidence.mechanism));
      } else {
        const parts = [];
        if (team.length) parts.push(team.length + ' team deliverable' + (team.length > 1 ? 's' : ''));
        if (indiv.length) parts.push(indiv.length + ' individual deliverable' + (indiv.length > 1 ? 's' : ''));
        if (c.individual_evidence) parts.push('individual evidence by ' + shortMechanism(c.individual_evidence.mechanism));
        out.push(parts.join('; '));
      }
      return out.join('\n');
    }).join('\n\n');
  }
  /**
   * Per PI and assessment: what students are expected to show (the official criterion evidence the questions carry;
   * level 2 names the criteria instead) and in which tasks, followed by each instructor justification in full.
   */
  function justificationText(assessments, so, pisByAssessment, data, level) {
    const allPis = uniqSorted([].concat(...assessments.map(a => pisByAssessment[a.id])));
    const blocks = allPis.map(pi => {
      const lines = [pi + ':'];
      // assessments that expect the same evidence for this PI share one statement; method and classification are listed in the assessment-type cell
      const groups = new Map();
      assessments.forEach(a => {
        if (!pisByAssessment[a.id].includes(pi)) return;
        const c = a.content;
        const multi = c.parts.length > 1;
        const tasks = [];
        c.parts.forEach(p => p.tasks.forEach(t => { if (t.questions.some(q => q.pis.includes(pi))) tasks.push(t.task_id + (multi ? ' (Part ' + p.part_id + ')' : '')); }));
        const own = c.added.filter(q => q.pis.includes(pi)).map(q => q.q_id);
        const ev = c.evidence.filter(e => e.pi === pi && e.status !== 'not_included_optional' && e.status !== 'missing');
        const mark = e => (e.status === 'instructor_confirmed' ? ' [instructor-confirmed]' : '');
        const shown = level === 1 ? uniq(ev.map(e => oneLine(e.expected_evidence).replace(/[.\s]+$/, '') + mark(e))) : uniq(ev.map(e => oneLine(e.criterion_label).replace(/^\d+\.\s*/, '') + mark(e)));
        const key = shown.join('|');
        if (!groups.has(key)) groups.set(key, { shown, items: [] });
        groups.get(key).items.push({ ref: a.ref, tasks, own });
      });
      groups.forEach(g => {
        const refs = g.items.map(x => x.ref).join(', ');
        const where = g.items.map(x => {
          const bits = [];
          if (x.tasks.length) bits.push('tasks ' + x.tasks.join(', '));
          if (x.own.length) bits.push('instructor-added ' + x.own.join(', '));
          return (g.items.length > 1 ? x.ref + ' ' : '') + (bits.join('; ') || 'selected for this assessment');
        }).join('; ');
        lines.push(refs + ': ' + (g.shown.length ? (level === 1 ? 'students show: ' : 'criteria: ') + g.shown.join('; ') + ' – ' : '') + where + '.');
      });
      return lines.join(String.fromCharCode(10));
    });
    const just = assessments.map(a => a.ref + ' (' + oneLine(a.content.title) + '): ' + oneLine(a.content.justification));
    return blocks.join('\n\n') + '\n\nInstructor justification of the assessment selection:\n' + just.join('\n');
  }

  /** Composes the Main-sheet texts of one SO workbook from the snapshot's assessments. */
  function workbookTexts(ctx, snapshot, so, level) {
    level = level || { instruments: 1, justification: 1 };
    const { data, course } = ctx;
    const abet = data.curriculum.abet;
    const assessments = snapshot.assessments.filter(a => a.content && a.content.sos.some(s => s.id === so));
    const pisBy = {}, pis = [], clos = [];
    const issues = [];
    assessments.forEach(a => {
      const live = ctx.state.assessments.find(x => x.id === a.id);
      pisBy[a.id] = validPisForSo(data, course, live, so);
      if (!pisBy[a.id].length) issues.push({ code: 'no_valid_pi', message: a.ref + ' selects ' + so + ' but none of its selected PIs is validly mapped to ' + so + ' through its selected CLOs, so it cannot appear in the ' + so + ' workbook.' });
      pis.push(...pisBy[a.id]);
      course.clos.filter(c => live.selection.clos.map(String).includes(String(c.clo_number)) && c.mapped_sos.includes(so) && c.pi_codes.some(p => pisBy[a.id].includes(p))).forEach(c => clos.push(c));
    });
    const piList = uniqSorted(pis);
    const cloList = Array.from(new Map(clos.map(c => [String(c.clo_number), c])).values()).sort((x, y) => parseFloat(x.clo_number) - parseFloat(y.clo_number));
    const texts = {
      course_name: course.course_title, course_code: course.course_code, semester: snapshot.term, instructor: snapshot.instructor,
      mapped_pis_row5: piList.map(pi => pi + ' – ' + oneLine(abet.performance_indicators[pi].statement)).join('\n'),
      mapped_clos_row5: cloList.map(c => 'CLO ' + c.clo_number + ' – ' + oneLine(c.clo_text)).join('\n'),
      assessment_instruments: instrumentsText(assessments, level.instruments),
      third_field: ((snapshot.so_inputs[so] || {}).third_field || '').trim(),
      pi_assessment_justification: assessments.length ? justificationText(assessments, so, pisBy, data, level.justification) : ''
    };
    return { so, assessments: assessments.map(a => a.ref), pis: piList, clos: cloList.map(c => String(c.clo_number)), texts, clo_ids_text: cloList.map(c => 'CLO ' + c.clo_number).join('\n'), issues };
  }

  // ------------------------------------------------------------------ the snapshot
  /**
   * ctx = { data, state, settings: { term, instructor, so_inputs: { SOn: { third_field } } }, manifest }
   * Returns the validated snapshot (plain JSON) including the export gate.
   */
  function buildSnapshot(ctx) {
    const model = M();
    const { data, state } = ctx;
    const course = model.courseOf(data, state.course_code);
    const c2 = Object.assign({}, ctx, { course });
    const settings = ctx.settings || {};
    const members = state.assessments.filter(a => !isBlank(a));
    const assessments = members.map((a, i) => snapshotAssessment(c2, a, i + 1));
    const sos = uniqSorted([].concat(...assessments.filter(a => a.content).map(a => a.content.sos.map(s => s.id))));
    const snapshot = {
      format: SNAPSHOT_FORMAT,
      course: { code: course.course_code, title: course.course_title },
      term: String(settings.term || '').trim(), instructor: String(settings.instructor || '').trim(),
      so_inputs: plain(settings.so_inputs || {}),
      assessments, sos, workbooks: [], issues: [], notices: []
    };
    snapshot.workbooks = sos.map(so => workbookTexts(c2, snapshot, so, true));
    // gate ----------------------------------------------------------------------------------------------
    const issues = snapshot.issues;
    const block = (scope, code, message) => issues.push({ scope, code, message, blocking: true });
    if (!members.length) block('session', 'nothing_prepared', 'There is no prepared assessment yet.');
    if (!TERM_RE.test(snapshot.term)) block('session', 'term_missing', 'Enter the term of this assessment as a code such as T261 (it is used in the file names and in the workbooks).');
    if (!snapshot.instructor) block('session', 'instructor_missing', 'Enter the instructor name for the workbooks.');
    assessments.forEach(a => { if (!a.content) block(a.ref, 'not_generated', a.ref + ' (' + a.label + ') has no generated suggestions yet.'); });
    snapshot.workbooks.forEach(w => {
      w.issues.forEach(i => block(w.so, i.code, i.message));
      if (!snapshot.so_inputs[w.so] || !String(snapshot.so_inputs[w.so].third_field || '').trim()) {
        const field = (ctx.mapping && ctx.mapping.templates.find(t => t.so === w.so)) ? ctx.mapping.templates.find(t => t.so === w.so).assessment_block.fields[1].description : 'the second assessment entry';
        block(w.so, 'workbook_input_missing', 'The ' + w.so + ' workbook asks for: ' + field + '. Enter it below; the portal cannot derive it.');
      }
    });
    const levels = assessments.map(a => a.readiness.level);
    let level = 'ready';
    if (!members.length || assessments.some(a => !a.content) || levels.includes('not_ready')) level = 'not_ready';
    else if (levels.includes('needs_information')) level = 'needs_information';
    if (level === 'not_ready' && assessments.some(a => a.readiness.revalidation_required) && members.length) level = 'revalidation';
    const hasGenerated = assessments.some(a => a.content);
    const reasons = [];
    assessments.forEach(a => {
      a.readiness.blockers.forEach(m => reasons.push(a.ref + ': ' + m));
      a.readiness.missing.forEach(m => reasons.push(a.ref + ': ' + m));
    });
    const blocking = issues.filter(i => i.blocking);
    snapshot.gate = {
      level, label: GATE_TEXT[level], note: GATE_NOTE, reasons,
      can_preview: hasGenerated,
      can_draft: hasGenerated && level === 'needs_information' && assessments.every(a => a.content),
      can_final: level === 'ready' && !blocking.length,
      blocking_issues: blocking.map(i => i.scope + ': ' + i.message)
    };
    snapshot.id = X().sha256Text(JSON.stringify({ course: snapshot.course, term: snapshot.term, instructor: snapshot.instructor, assessments: snapshot.assessments, workbooks: snapshot.workbooks.map(w => w.texts), so_inputs: Object.fromEntries(Object.keys(snapshot.so_inputs).sort(cmp).map(k => [k, String(snapshot.so_inputs[k].third_field || '')])) })).slice(0, 12);
    return snapshot;
  }

  /** buildSnapshot, filling untouched, empty workbook entries with a suggestion where CIP data gives a defensible one. */
  function buildWithDefaults(ctx) {
    let snap = buildSnapshot(ctx);
    const inputs = plain((ctx.settings && ctx.settings.so_inputs) || {});
    let changed = false;
    snap.sos.forEach(so => {
      const cur = inputs[so] || {};
      if (cur.touched || String(cur.third_field || '').trim()) return;
      const s = suggestThirdField(snap.assessments, so);
      if (s) { inputs[so] = { third_field: s, touched: false, suggested: true }; changed = true; }
    });
    if (changed) snap = buildSnapshot(Object.assign({}, ctx, { settings: Object.assign({}, ctx.settings, { so_inputs: inputs }) }));
    snap.so_inputs = snap.so_inputs || {};
    return snap;
  }

  /**
   * Checks the originals against the Main-sheet layout and decides, per workbook, which text variants fit.
   * loadTemplate(entry) -> Promise<Uint8Array>. Adds fit/layout issues to the snapshot and returns the plan.
   */
  async function planWorkbooks(ctx, snapshot, JSZip, loadTemplate) {
    const { manifest, mapping } = ctx;
    const plan = [];
    for (const w of snapshot.workbooks) {
      const entry = manifest.templates.find(t => t.so === w.so);
      const map = mapping.templates.find(t => t.so === w.so);
      const item = { so: w.so, file_name: entry ? workbookFileName(entry, snapshot.course.code, snapshot.term || 'T2xx') : null, entry, texts: null, issues: [], notices: [], ok: false };
      plan.push(item);
      if (!entry || !map) { item.issues.push({ code: 'no_template', message: 'No QAC template is available for ' + w.so + '.' }); continue; }
      let bytes;
      try { bytes = await loadTemplate(entry); } catch (e) { item.issues.push({ code: 'template_unavailable', message: 'The QAC template for ' + w.so + ' could not be loaded.' }); continue; }
      const info = await X().inspect(JSZip, bytes, entry, map);
      if (!info.ok) { item.issues.push(...info.issues); continue; }
      item.bytes = bytes;
      const model = M();
      const ctx2 = Object.assign({}, ctx, { course: model.courseOf(ctx.data, ctx.state.course_code) });
      const full = workbookTexts(ctx2, snapshot, w.so, { instruments: 1, justification: 1 });
      const lean = workbookTexts(ctx2, snapshot, w.so, { instruments: 2, justification: 2 });
      const leanest = workbookTexts(ctx2, snapshot, w.so, { instruments: 3, justification: 2 });
      const candidates = {
        mapped_clos_row5: [full.texts.mapped_clos_row5, full.clo_ids_text],
        assessment_instruments: [full.texts.assessment_instruments, lean.texts.assessment_instruments, leanest.texts.assessment_instruments],
        pi_assessment_justification: [full.texts.pi_assessment_justification, lean.texts.pi_assessment_justification]
      };
      const texts = Object.assign({}, full.texts);
      const losses = {};
      const problems = [];
      Object.keys(candidates).forEach(field => {
        let placed = false, lastIssues = [];
        candidates[field].forEach((text, k) => {
          if (placed) return;
          const issues = X().fitIssues(info.layout, map, Object.assign({}, texts, { [field]: text }), w.so).filter(x => x.field === field);
          if (!issues.length) { texts[field] = text; placed = true; if (k > 0) losses[field] = k; } else lastIssues = issues;
        });
        if (!placed) problems.push(...lastIssues);
      });
      if (problems.length) { item.issues.push(...problems); continue; }
      item.texts = texts;
      if (losses.assessment_instruments) item.notices.push('Deliverable titles do not fit cell ' + map.assessment_block.fields[0].target.range + '; each assessment is listed with its method, Individual/Group classification, ' + (losses.assessment_instruments > 1 ? 'and, for Group assessments, the individual-evidence arrangement' : 'the number of team and individual deliverables and, for Group assessments, the individual-evidence arrangement') + '. The deliverable titles are in the Word document.');
      if (losses.mapped_clos_row5) item.notices.push('CLO wording does not fit the narrow Mapped CLO cell (' + map.so_rows[0].fields[3].target.range + '); only the CLO numbers are shown there. The approved wording is in the Word document.');
      if (losses.pi_assessment_justification) item.notices.push('The expected-evidence wording does not fit cell ' + map.assessment_block.fields[2].target.range + '; each PI now names the rubric criteria its tasks address instead of the full evidence sentences. The instructor justifications are unchanged and the complete description is in the Word document.');
      item.ok = true;
    }
    plan.forEach(p => {
      p.issues.forEach(i => snapshot.issues.push({ scope: p.so, code: i.code, message: i.message, blocking: true }));
      p.notices.forEach(n => snapshot.notices.push({ scope: p.so, message: n }));
    });
    const blocking = snapshot.issues.filter(i => i.blocking);
    snapshot.gate.blocking_issues = blocking.map(i => i.scope + ': ' + i.message);
    snapshot.gate.can_final = snapshot.gate.level === 'ready' && !blocking.length;
    return plan;
  }

  const api = { SNAPSHOT_FORMAT, GATE_TEXT, GATE_NOTE, TERM_RE, buildSnapshot, buildWithDefaults, planWorkbooks, workbookTexts, validPisForSo, suggestThirdField, workbookFileName, wordFileName, sanitizeFileName, isBlank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AssessmentExportModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
