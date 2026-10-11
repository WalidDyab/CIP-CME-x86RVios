/* Prepare Assessment workspace (EE 322 pilot). UI only: all rules live in assessment-workspace-model.js and the engine. */
(function () {
  'use strict';
  const M = window.AssessmentWorkspaceModel;
  const AE = window.AssessmentEngine;
  const EM = window.AssessmentExportModel;
  const XW = window.QacWorkbookExporter;
  const DX = window.AssessmentDocxExporter;
  let courseCode = 'EE 322';
  let STORAGE_KEY = 'cip.prepareAssessment.EE322.v1';
  const DATA_FILES = {
    curriculum: 'ee_curriculum.json', rubrics: 'ee-qac-rubrics.json', rules: 'ee-assessment-design-rules.json', bank: 'ee-technical-component-bank.json',
    profiles: 'ee-clo-semantic-profiles.json', assessment: 'ee-assessment.json', alignment: 'ee_alignment_evidence.json',
    standards: 'ee-standards.json', designContext: 'ee-design-context.json'
  };
  const MODE_TEXT = {
    recommended: ['Recommended', 'Follow the portal’s suggestion: tasks are joined into one problem only where the selected CLOs are naturally related.'],
    integrated: ['One integrated scenario', 'Use one shared system or problem for all selected CLOs.'],
    separate: ['Separate tasks', 'Keep each CLO as its own part of the assessment, with no shared system.']
  };
  const LEVEL_LABEL = M.LEVEL_TEXT;
  const EVIDENCE_LABEL = { carried: 'Carried', edited_check: 'Edited – re-check', incomplete: 'Incomplete (placeholders)', instructor_confirmed: 'Your confirmation (not verified)', missing: 'Missing', not_included_optional: 'Optional – not included' };
  const esc = s => window.portal.esc(s);

  let data, engine, course, state, pkg;
  const ui = { open: new Set(), setupEdit: new Set(), notice: '', preview: new Set(), saveTimer: null, ready: false, pkgTimer: null, pkgToken: 0, pkgShell: '', templates: new Map(), settings: null };

  // ------------------------------------------------------------------ helpers
  const $ = (sel, root) => (root || document).querySelector(sel);
  const activeAssessment = () => M.getAssessment(state, state.active_id);
  const setNotice = (text, kind) => {
    ui.notice = text;
    const el = $('#paNotice');
    el.textContent = text || '';
    el.className = 'pa-notice' + (text ? ' pa-notice-visible' : '') + (kind ? ' pa-notice-' + kind : '');
  };
  function persistNow() {
    clearTimeout(ui.saveTimer);
    if (!state) return;
    try { sessionStorage.setItem(STORAGE_KEY, M.serialize(state, exportForSave())); } catch (e) { /* storage unavailable: the explicit draft file still works */ }
  }
  function persist() {
    clearTimeout(ui.saveTimer);
    ui.saveTimer = setTimeout(persistNow, 150);
    schedulePackage();
  }
  const detailsOpen = (id, dflt) => (ui.open.has(id) || (dflt && !ui.open.has('closed:' + id))) ? ' open' : '';
  const badge = (t, cls) => '<span class="pill' + (cls ? ' ' + cls : '') + '">' + esc(t) + '</span>';
  const statusDot = level => '<span class="pa-dot pa-dot-' + level + '" aria-hidden="true"></span>';

  // ------------------------------------------------------------------ rendering: tabs
  function renderTabs() {
    const items = state.assessments.map((a, i) => {
      const r = M.assessmentReadiness(data, state, a);
      const sel = a.id === state.active_id;
      return '<button type="button" class="pa-tab' + (sel ? ' pa-tab-active' : '') + '" role="tab" aria-selected="' + sel + '" data-action="tab" data-id="' + esc(a.id) + '">' +
        statusDot(a.generated ? r.level : 'empty') + '<span class="pa-tab-title">' + (i + 1) + '. ' + esc(a.label) + '</span></button>';
    }).join('');
    const full = state.assessments.length >= M.MAX_ASSESSMENTS;
    $('#paTabs').innerHTML = '<div class="pa-tablist" role="tablist" aria-label="Assessments in this session">' + items + '</div>' +
      '<div class="pa-session-actions"><span class="pa-count">' + state.assessments.length + ' of ' + M.MAX_ASSESSMENTS + ' assessments</span>' +
      '<button type="button" class="btn primary" data-action="add"' + (full ? ' disabled' : '') + '>+ Add assessment</button>' +
      (full ? '<span class="muted pa-hint">The session limit of five assessments has been reached.</span>' : '') + '</div>';
  }

  // ------------------------------------------------------------------ rendering: setup
  function setupSummary(a) {
    const sel = a.selection;
    const clos = course.clos.filter(c => sel.clos.map(String).includes(String(c.clo_number)));
    const stale = M.isGenerationStale(a) ? '<p class="pa-banner">The selections changed after the suggestions were generated. Your edits are kept; use <strong>Regenerate suggestions</strong> to refresh the suggestions.</p>' : '';
    return '<section class="pa-section pa-setup-summary" data-id="setup-' + esc(a.id) + '"><div class="pa-summary-head"><h3>1. Assessment setup</h3>' +
      '<button type="button" class="btn primary" data-action="edit-setup">Edit setup</button></div>' + stale +
      '<dl class="pa-summary"><dt>CLOs</dt><dd>' + clos.map(c => 'CLO ' + esc(c.clo_number) + ': ' + esc(c.clo_text)).join('<br>') + '</dd>' +
      '<dt>Method</dt><dd>' + esc(sel.method) + '</dd><dt>Participation</dt><dd>' + esc(sel.classification) + '</dd>' +
      '<dt>Student Outcomes</dt><dd>' + esc(sel.sos.join(', ')) + '</dd><dt>Performance Indicators</dt><dd>' + esc(sel.pis.join(', ')) + '</dd>' +
      (sel.clos.length > 1 ? '<dt>Task organisation</dt><dd>' + esc(MODE_TEXT[sel.integration][0]) + '</dd>' : '') + '</dl>' +
      '<p class="muted pa-hint">Changing the setup never deletes your edits; use <strong>Regenerate suggestions</strong> afterwards.</p></section>';
  }
  function renderSetup(a) {
    if (a.generated && !ui.setupEdit.has(a.id)) return setupSummary(a);
    const sel = a.selection;
    const clos = course.clos;
    const methods = M.methodOptions(data, course, sel);
    const inter = M.methodIntersection(course, sel);
    const sos = M.soOptions(data, course, sel);
    const pis = M.piOptions(data, course, sel);
    const issues = M.validateSelection(data, course, sel);
    const manyClos = sel.clos.length > 1;
    const cloList = clos.map(c => {
      const checked = sel.clos.map(String).includes(String(c.clo_number));
      return '<label class="pa-option"><input type="checkbox" data-action="toggle-clo" value="' + esc(c.clo_number) + '"' + (checked ? ' checked' : '') + '> ' +
        '<span><strong>CLO ' + esc(c.clo_number) + '</strong> <span class="muted">(' + esc(c.nqf_domain) + ')</span><br>' + esc(c.clo_text) +
        '<br><span class="pa-mapped">Mapped SOs: ' + esc(c.mapped_sos.join(', ')) + '</span></span></label>';
    }).join('');
    const methodList = methods.map(m => '<label class="pa-option' + (m.enabled ? '' : ' pa-disabled') + '"><input type="radio" name="method-' + esc(a.id) + '" data-action="set-method" value="' + esc(m.method) + '"' +
      (sel.method === m.method ? ' checked' : '') + (m.enabled ? '' : ' disabled') + '> <span>' + esc(m.method) + (m.enabled ? '' : '<br><span class="pa-reason">' + esc(m.reason) + '</span>') + '</span></label>').join('');
    const classList = ['Individual', 'Group'].map(v => '<label class="pa-option"><input type="radio" name="class-' + esc(a.id) + '" data-action="set-class" value="' + v + '"' + (sel.classification === v ? ' checked' : '') + '> <span><strong>' + v + '</strong><br><span class="muted">' +
      (v === 'Individual' ? 'Each student submits their own work.' : 'A team submits shared work; individual evidence is also needed because a group mark alone may not show each student’s attainment.') + '</span></span></label>').join('');
    const soList = sos.length ? sos.map(o => '<label class="pa-option' + (o.enabled ? '' : ' pa-disabled') + '"><input type="checkbox" data-action="toggle-so" value="' + o.so + '"' + (sel.sos.includes(o.so) ? ' checked' : '') + (o.enabled ? '' : ' disabled') + '> <span><strong>' + o.so + '</strong> <span class="muted">via CLO ' + esc(o.via.join(', ')) + '</span>' +
      (o.enabled ? '' : '<br><span class="pa-reason">' + esc(o.reason) + '</span>') + '</span></label>').join('') : '<p class="muted">Select CLOs to see their Student Outcomes.</p>';
    let piList = '<p class="muted">Select at least one Student Outcome to see the Performance Indicators mapped through your CLOs.</p>';
    if (pis.length) {
      piList = pis.map(o => '<label class="pa-option' + (o.enabled ? '' : ' pa-disabled') + '"><input type="checkbox" data-action="toggle-pi" value="' + o.pi + '"' + (sel.pis.includes(o.pi) ? ' checked' : '') + (o.enabled ? '' : ' disabled') + '> <span><strong>' + o.pi + '</strong> <span class="muted">(' + o.so + ', via CLO ' + esc(o.via.join(', ')) + ')</span><br>' + esc(o.statement) +
        (o.enabled ? '' : '<br><span class="pa-reason">' + esc(o.reason) + '</span>') + '</span></label>').join('');
    }
    const modeList = M.MODES.map(m => '<label class="pa-option"><input type="radio" name="mode-' + esc(a.id) + '" data-action="set-mode" value="' + m + '"' + (sel.integration === m ? ' checked' : '') + '> <span><strong>' + MODE_TEXT[m][0] + '</strong><br><span class="muted">' + MODE_TEXT[m][1] + '</span></span></label>').join('');
    const issueHtml = issues.length ? '<ul class="pa-issues">' + issues.map(i => '<li>' + esc(i.message) +
      (i.fix === 'clear_method' ? ' <button type="button" class="pa-link" data-action="fix" data-fix="clear_method">Clear method</button>' : '') +
      (i.fix === 'remove_so' ? ' <button type="button" class="pa-link" data-action="fix" data-fix="remove_so" data-so="' + esc(i.so) + '">Remove ' + esc(i.so) + '</button>' : '') +
      (i.fix === 'remove_pi' ? ' <button type="button" class="pa-link" data-action="fix" data-fix="remove_pi" data-pi="' + esc(i.pi) + '">Remove ' + esc(i.pi) + '</button>' : '') + '</li>').join('') + '</ul>' : '<p class="pa-ok">The selections are complete and valid.</p>';
    const stale = M.isGenerationStale(a) ? '<p class="pa-banner">The selections changed after the suggestions were generated. Your edits are kept; use <strong>Regenerate suggestions</strong> to refresh the suggestions.</p>' : '';
    return '<section class="pa-section" data-id="setup-' + esc(a.id) + '"><div class="pa-summary-head"><h3>1. Set up this assessment</h3>' +
      (a.generated ? '<button type="button" class="btn" data-action="close-setup">Done editing setup</button>' : '') + '</div>' +
      '<div class="pa-grid-2"><label class="pa-field">Assessment name<input type="text" data-action="label" value="' + esc(a.label) + '" maxlength="80"></label>' +
      '<div class="pa-buttons"><button type="button" class="btn" data-action="dup">Duplicate</button><button type="button" class="btn" data-action="move-up">Move earlier</button><button type="button" class="btn" data-action="move-down">Move later</button><button type="button" class="btn" data-action="remove-assessment">Remove</button></div></div>' +
      '<fieldset class="pa-step"><legend>Step 1 – Course Learning Outcomes <span class="muted">(approved wording, read-only)</span></legend>' + cloList + '</fieldset>' +
      '<fieldset class="pa-step"><legend>Step 2 – Assessment method <span class="muted">(only methods approved for every selected CLO)</span></legend>' +
      (sel.clos.length && !inter.length ? '<p class="pa-banner">The selected CLOs have no approved assessment method in common. Remove a CLO or prepare them as separate assessments.</p>' : '') + methodList + '</fieldset>' +
      '<fieldset class="pa-step"><legend>Step 3 – Participation <span class="muted">(required)</span></legend>' + classList + '</fieldset>' +
      '<fieldset class="pa-step"><legend>Step 4 – Student Outcomes <span class="muted">(union of the selected CLOs’ mappings)</span></legend>' + soList + '</fieldset>' +
      '<fieldset class="pa-step"><legend>Step 5 – Performance Indicators <span class="muted">(only those mapped through the selected CLOs and Student Outcomes)</span></legend>' + piList + '</fieldset>' +
      (manyClos ? '<fieldset class="pa-step"><legend>Step 6 – Task organisation <span class="muted">(the recommendation is optional)</span></legend>' + modeList + '</fieldset>' : '') +
      '<div class="pa-step">' + stale + issueHtml +
      '<div class="pa-buttons"><button type="button" class="btn primary" data-action="generate"' + (issues.length ? ' disabled' : '') + '>' + (a.generated ? 'Regenerate suggestions' : 'Generate suggestions') + '</button>' +
      (issues.length ? '<span class="muted pa-hint">Complete the steps above to enable suggestions.</span>' : '') + '</div></div></section>';
  }

  // ------------------------------------------------------------------ rendering: editor
  function revalBanner(a) {
    const r = a.revalidation;
    if (!r || !r.required || r.confirmed) return '';
    return '<div class="pa-banner pa-banner-warn" role="alert"><strong>Revalidation needed.</strong> This assessment was restored from a draft saved with different approved data or content. Your wording was kept, but the following must be reviewed again before it can be Structurally Ready:<ul>' +
      r.reasons.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      (a.generated ? '<button type="button" class="btn" data-action="revalidate">I have reviewed these changes</button>' : '<p>Use <strong>Edit setup</strong> and <strong>Regenerate suggestions</strong> once the selections are valid under the current approved data; your preserved wording will be merged back.</p>') + '</div>';
  }
  function preservedHtml(a) {
    const d = a.pending_import_doc;
    if (!d) return '';
    const items = [d.title.value, d.objective.value, d.description.value, d.context.value, d.justification.value];
    d.parts.forEach(p => p.tasks.forEach(t => t.questions.forEach(q => { if (!q.removed) items.push(q.text.value); })));
    d.added.forEach(q => { if (!q.removed) items.push(q.text.value); });
    return '<details class="pa-considerations" open><summary>Your preserved wording (read-only until you regenerate)</summary><ul>' + items.filter(x => x && x.trim()).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></details>';
  }
  function addedQuestionHtml(a, q) {
    const eligible = M.eligiblePisForClos(data, course, a, q.clos);
    const issues = M.addedQuestionIssues(data, course, a).filter(i => i.key === q.key);
    const clos = a.selection.clos.map(c => '<label class="pa-inline"><input type="checkbox" data-action="aq-clo" data-key="' + esc(q.key) + '" value="' + esc(c) + '"' + (q.clos.includes(c) ? ' checked' : '') + '> CLO ' + esc(c) + '</label>').join('');
    const pis = a.selection.pis.map(pi => {
      const ok = eligible.includes(pi), on = q.pis.includes(pi);
      return '<label class="pa-inline' + (ok || on ? '' : ' pa-disabled') + '"><input type="checkbox" data-action="aq-pi" data-key="' + esc(q.key) + '" value="' + esc(pi) + '"' + (on ? ' checked' : '') + (ok || on ? '' : ' disabled') + '> ' + esc(pi) +
        (ok || on ? '' : ' <span class="pa-reason">(not mapped through the chosen CLOs)</span>') + '</label>';
    }).join('');
    return '<div class="pa-question pa-added-q"><div class="pa-qhead"><strong>' + esc(q.q_id) + '</strong> <span class="pa-edited">added by you</span></div>' +
      '<textarea rows="3" data-action="input" data-ref="aq:' + esc(q.key) + '" aria-label="Your question ' + esc(q.q_id) + '">' + esc(q.text.value) + '</textarea>' +
      '<div class="pa-links"><span class="muted">Relates to CLO:</span> ' + (clos || '<span class="muted">select CLOs in the setup first</span>') + '</div>' +
      '<div class="pa-links"><span class="muted">Relates to PI:</span> ' + (pis || '<span class="muted">none selected</span>') + '</div>' +
      (issues.length ? '<ul class="pa-issues">' + issues.map(i => '<li>' + esc(i.message) + '</li>').join('') + '</ul>' : '') +
      '<p class="muted pa-hint">Linking only records what you intend. It does not show that required rubric evidence is covered; confirm that in Rubric &amp; Evidence.</p>' +
      '<button type="button" class="pa-link" data-action="aq-delete" data-key="' + esc(q.key) + '">Delete this question</button></div>';
  }
  function addedBlock(a, p) {
    const ids = a.doc.parts.map(x => x.part_id);
    const mine = a.doc.added.filter(q => (ids.includes(q.part_id) ? q.part_id : ids[0]) === p.part_id);
    return '<div class="pa-added"><h5>Your own questions or tasks</h5>' + mine.map(q => addedQuestionHtml(a, q)).join('') +
      '<button type="button" class="btn" data-action="add-question" data-part="' + esc(p.part_id) + '">+ Add question or task</button></div>';
  }
  function pendingBox(ref, f) {
    if (f.pending === null) return '';
    return '<div class="pa-pending"><strong>New suggestion available</strong> (you edited this text; your wording was kept):<p>' + esc(f.pending) + '</p>' +
      '<button type="button" class="btn" data-action="accept" data-ref="' + esc(ref) + '">Use new suggestion</button> <button type="button" class="btn" data-action="keep" data-ref="' + esc(ref) + '">Keep mine</button></div>';
  }
  function textField(label, ref, f, rows, note) {
    const edited = M.isEdited(f);
    return '<label class="pa-field">' + esc(label) + (edited ? ' <span class="pa-edited">edited</span>' : '') +
      (rows ? '<textarea rows="' + rows + '" data-action="input" data-ref="' + esc(ref) + '">' + esc(f.value) + '</textarea>' : '<input type="text" data-action="input" data-ref="' + esc(ref) + '" value="' + esc(f.value) + '">') +
      (note ? '<span class="muted pa-hint">' + esc(note) + '</span>' : '') + '</label>' + pendingBox(ref, f) +
      (edited ? '<button type="button" class="pa-link" data-action="reset-field" data-ref="' + esc(ref) + '">Restore suggestion</button>' : '');
  }
  function traceChips(a, qid) {
    const t = a.generated.requirements_record.question_trace.find(x => x.q_id === qid);
    if (!t) return '';
    return '<span class="pa-chips" title="Instructor view only">' + t.clos.map(c => badge('CLO ' + c, 'pa-chip')).join('') + t.pis.map(p => badge(p, 'pa-chip')).join('') + '</span>';
  }
  function questionHtml(a, q, pi, ti, optional) {
    const edited = M.isEdited(q.text);
    const ref = 'q:' + q.key;
    const cons = q.considerations.length ? '<details class="pa-considerations"><summary>Optional technical considerations</summary>' + q.considerations.map(c => '<p><strong>' + esc(c.label) + '</strong> (optional): ' + esc(c.items.map(i => i.text).join('; ')) + '</p>').join('') + '</details>' : '';
    if (q.removed) return '<div class="pa-question pa-removed"><div class="pa-qhead"><strong>' + esc(q.q_id) + '</strong> removed from this assessment ' + traceChips(a, q.q_id) + ' <button type="button" class="pa-link" data-action="q-restore" data-key="' + esc(q.key) + '">Restore</button></div><p class="muted">' + esc(q.text.value) + '</p></div>';
    return '<div class="pa-question"><div class="pa-qhead"><strong>' + esc(q.q_id) + '</strong>' + (optional ? ' <span class="pa-edited">optional extension</span>' : '') + (edited ? ' <span class="pa-edited">edited</span>' : '') + ' ' + traceChips(a, q.q_id) + '</div>' +
      '<textarea rows="3" data-action="input" data-ref="' + esc(ref) + '" aria-label="Question ' + esc(q.q_id) + '">' + esc(q.text.value) + '</textarea>' + pendingBox(ref, q.text) + cons +
      '<div class="pa-buttons">' + (edited ? '<button type="button" class="pa-link" data-action="reset-field" data-ref="' + esc(ref) + '">Restore suggestion</button>' : '') +
      '<button type="button" class="pa-link" data-action="q-remove" data-key="' + esc(q.key) + '">Remove question</button></div></div>';
  }
  function renderEditor(a) {
    if (!a.generated) return '<details class="pa-section" data-id="editor-' + esc(a.id) + '"' + (a.pending_import_doc ? ' open' : '') + '><summary><h3>2. Suggested framework and editor</h3></summary>' + revalBanner(a) + preservedHtml(a) + '<p class="muted">Generate suggestions in step 1 to start editing.</p></details>';
    const d = a.doc, res = a.generated.requirements_record;
    const drift = a.drift.items.length ? '<div class="pa-banner pa-banner-warn"><strong>Approved data has changed since this assessment was generated.</strong><ul>' + a.drift.items.map(i => '<li>' + esc(i.message) + '</li>').join('') + '</ul>' +
      '<p>Your assessment has not been changed. Review it, then regenerate or acknowledge.</p><button type="button" class="btn" data-action="ack-drift"' + (a.drift.acknowledged ? ' disabled' : '') + '>' + (a.drift.acknowledged ? 'Acknowledged' : 'Acknowledge and keep my assessment') + '</button></div>' : '';
    const rg = a.regeneration ? '<div class="pa-banner"><strong>Suggestions regenerated.</strong> Updated suggestions: ' + a.regeneration.updated.length + '; your edits kept: ' + a.regeneration.kept_edits.length +
      '; new suggestions awaiting your decision: ' + a.regeneration.conflicts.length + '; edited questions retained below: ' + a.regeneration.retained.length + '. Nothing you edited was overwritten.</div>' : '';
    const ph = M.placeholdersOf(a);
    const phHtml = ph.length ? '<table class="pa-table"><thead><tr><th>Placeholder</th><th>What to provide</th><th>Your specification</th></tr></thead><tbody>' + ph.map(p => '<tr><td><code>' + esc(p.id) + '</code></td><td>' + esc(p.description) + '</td><td><input type="text" data-action="ph" data-id="' + esc(p.id) + '" value="' + esc(p.value) + '" aria-label="Value for ' + esc(p.id) + '"></td></tr>').join('') + '</tbody></table>' : '<p class="muted">No placeholders remain.</p>';
    const parts = d.parts.map((p, pi) => '<div class="pa-part"><h4>Part ' + esc(p.part_id) + ' – ' + esc(p.title) + '</h4>' +
      (p.integration.integrated ? '<p class="muted">Suggested shared subject (optional): ' + esc(p.integration.shared_subject) + '. ' + esc((p.integration.justification || []).join(' ')) + '</p>' : '') +
      textField('Scenario', 'scn:' + pi, p.scenario, 3) +
      p.tasks.map((t, ti) => '<div class="pa-task"><h5>' + esc(t.task_id) + '</h5>' + textField('Task title', 'tt:' + pi + ':' + ti, t.title, 0) + t.questions.map(q => questionHtml(a, q, pi, ti, false)).join('') + '</div>').join('') +
      addedBlock(a, p) + (p.optional_questions.length ? '<details class="pa-extension"><summary>Optional extension questions (' + p.optional_questions.length + ')</summary>' + p.optional_questions.map(q => questionHtml(a, q, pi, -1, true)).join('') + '</details>' : '') + '</div>').join('');
    const retained = d.retained.length ? '<div class="pa-banner"><strong>Retained edited questions</strong> (no longer produced by the current selections):' + d.retained.map((r, i) => '<div class="pa-question"><p>' + esc(r.text) + '</p><button type="button" class="pa-link" data-action="retained-delete" data-index="' + i + '">Delete</button></div>').join('') + '</div>' : '';
    const deliv = d.deliverables.map((x, i) => '<div class="pa-deliv">' + (x.mandatory ? '' : '<label class="pa-inline"><input type="checkbox" data-action="dl-include" data-index="' + i + '"' + (x.include ? ' checked' : '') + '> Include this optional deliverable</label>') + textField(x.id + ' – ' + (x.per === 'team' ? 'per team' : 'per student') + (x.mandatory ? '' : ' (optional)'), 'dl:' + i, x.title, 0) +
      (x.contents && x.contents.length ? '<p class="muted pa-hint">Contains: ' + esc(x.contents.join('; ')) + '</p>' : '') + '</div>').join('');
    const group = renderGroupBlock(a);
    const resources = d.resources.length ? '<table class="pa-table"><thead><tr><th>Include</th><th>Optional resource (none is a requirement)</th><th>Your note</th></tr></thead><tbody>' +
      d.resources.map((r, i) => '<tr><td><input type="checkbox" data-action="res-include" data-index="' + i + '"' + (r.include ? ' checked' : '') + ' aria-label="Include ' + esc(r.label) + '"></td><td><strong>' + esc(r.kind) + ':</strong> ' + esc(r.label) + (r.detail ? '<br><span class="muted">' + esc(r.detail) + '</span>' : '') + '</td><td><input type="text" data-action="res-note" data-index="' + i + '" value="' + esc(r.note) + '" aria-label="Note for ' + esc(r.label) + '"></td></tr>').join('') + '</tbody></table>' : '<p class="muted">No optional resources apply to this selection.</p>';
    const preview = ui.preview.has(a.id) ? previewHtml(a) : '';
    return '<details class="pa-section" data-id="editor-' + esc(a.id) + '"' + detailsOpen('editor-' + a.id, true) + '><summary><h3>2. Suggested framework and editor</h3></summary>' + revalBanner(a) + drift + rg +
      '<p class="muted">Edit anything below. Approved CLO wording, mappings, methods and QAC rubric text are never editable. Text in <code>[[double brackets]]</code> is a placeholder for you to complete.</p>' +
      '<div class="pa-grid-2">' + textField('Assessment title', 'doc:title', d.title, 0) + textField('Assessment objective', 'doc:objective', d.objective, 3) + '</div>' +
      '<div class="pa-grid-2">' + textField('Assessment description (your own notes for students or colleagues)', 'doc:description', d.description, 3) + textField('Assessment context (course situation, setting, timing)', 'doc:context', d.context, 3) + '</div>' +
      '<h4>Technical specifications and placeholders</h4>' + phHtml +
      '<h4>Student tasks and questions</h4>' + parts + retained +
      '<h4>Expected deliverables</h4>' + deliv + group +
      '<h4>Optional resources: standards, design contexts, stakeholders</h4>' + resources +
      '<h4>Your justification of this assessment</h4>' + textField('Why this assessment, method and these questions assess the selected outcomes (instructor justification)', 'doc:justification', d.justification, 4) +
      '<div class="pa-buttons"><button type="button" class="btn" data-action="toggle-preview">' + (ui.preview.has(a.id) ? 'Hide student view' : 'Show student view') + '</button></div>' + preview + '</details>';
  }
  function renderGroupBlock(a) {
    const c = a.doc.classification;
    const lines = c.text.map((f, i) => textField(c.classification === 'Group' ? 'Group instruction ' + (i + 1) : 'Individual instruction', 'ci:' + i, f, 2)).join('');
    if (c.classification !== 'Group') return '<h4>Individual assessment guidance</h4>' + lines +
      (c.activities.length ? '<details class="pa-considerations"><summary>Optional individual walkthrough prompts</summary>' + c.activities.map(x => '<p>' + esc(x.prompt.value) + '</p>').join('') + '</details>' : '');
    const m = a.individual;
    const mech = [c.recommended_mechanism].concat(c.alternative_mechanisms).concat([{ id: 'custom', title: 'Another mechanism (describe below)', description: '', limitation: '' }]);
    const mechHtml = mech.map(x => '<label class="pa-option"><input type="radio" name="mech-' + esc(a.id) + '" data-action="mechanism" value="' + esc(x.id) + '"' + (m.mechanism === x.id ? ' checked' : '') + '> <span><strong>' + esc(x.title) + '</strong>' + (x.id === 'individual_explanation' ? ' <span class="pa-edited">recommended</span>' : '') +
      (x.description ? '<br><span class="muted">' + esc(x.description) + '</span>' : '') + (x.limitation ? '<br><span class="muted">Note: ' + esc(x.limitation) + '</span>' : '') + '</span></label>').join('');
    const acts = c.activities.map((x, i) => x.removed ? '<div class="pa-question pa-removed"><strong>' + esc(x.activity_id) + '</strong> removed <button type="button" class="pa-link" data-action="act-restore" data-index="' + i + '">Restore</button></div>' :
      '<div class="pa-question"><div class="pa-qhead"><strong>' + esc(x.activity_id) + '</strong> ' + esc(x.title) + '<span class="pa-chips" title="Instructor view only">' + x.supports.map(s => badge(s.criterion_id, 'pa-chip')).join('') + '</span></div>' +
      '<textarea rows="3" data-action="input" data-ref="act:' + i + '" aria-label="Individual activity ' + esc(x.activity_id) + '">' + esc(x.prompt.value) + '</textarea>' + pendingBox('act:' + i, x.prompt) +
      '<button type="button" class="pa-link" data-action="act-remove" data-index="' + i + '">Remove activity</button></div>').join('');
    return '<h4>Group assessment and individual evidence</h4>' + lines + '<div class="pa-banner"><strong>' + esc(c.shared_mark_warning) + '</strong></div>' +
      '<p class="muted">Each activity below supports several rubric criteria (shown as chips for you only). Choose how each student’s individual evidence will be collected.</p>' + acts +
      '<fieldset class="pa-step"><legend>Individual-evidence mechanism (required)</legend>' + mechHtml +
      '<p class="muted pa-hint">A contribution record is optional (see the deliverables). It shows who produced which part, not what each student attained, so it cannot replace one of the mechanisms above.</p>' +
      '<label class="pa-field">Describe how it will be run (if you chose another mechanism, this is required)<textarea rows="3" data-action="mech-desc">' + esc(m.custom_description) + '</textarea></label>' +
      '<label class="pa-option"><input type="checkbox" data-action="mech-confirm"' + (m.confirmed ? ' checked' : '') + '> <span>I have decided how individual evidence will be collected for each student, and it covers the criteria listed above. A contribution record alone shows who did what, not individual attainment.</span></label></fieldset>';
  }
  function previewHtml(a) {
    const d = a.doc, v = d.placeholder_values;
    const sub = t => esc(M.substitute(t, v));
    let h = '<div class="pa-preview" aria-label="Student view"><h4>Student view (placeholders you filled are substituted)</h4><h5>' + sub(d.title.value) + '</h5><p>' + sub(d.objective.value) + '</p>';
    if (d.description.value) h += '<p>' + sub(d.description.value) + '</p>';
    if (d.context.value) h += '<p>' + sub(d.context.value) + '</p>';
    const ids = d.parts.map(x => x.part_id);
    d.parts.forEach(p => {
      h += '<h6>Part ' + esc(p.part_id) + ' \u2013 ' + esc(p.title) + '</h6><p>' + sub(p.scenario.value) + '</p>';
      p.tasks.forEach(t => {
        const qs = t.questions.filter(q => !q.removed);
        if (!qs.length) return;
        h += '<p><strong>' + esc(t.task_id) + ' \u2013 ' + sub(t.title.value) + '</strong></p><ol class="pa-qlist">' + qs.map(q => '<li>' + sub(q.text.value) + '</li>').join('') + '</ol>';
      });
      const extra = d.added.filter(q => !q.removed && q.text.value.trim() && (ids.includes(q.part_id) ? q.part_id : ids[0]) === p.part_id);
      if (extra.length) h += '<p><strong>Additional questions</strong></p><ol class="pa-qlist">' + extra.map(q => '<li>' + sub(q.text.value) + '</li>').join('') + '</ol>';
    });
    h += '<p><strong>Deliverables</strong></p><ul>' + d.deliverables.filter(x => x.include).map(x => '<li>' + sub(x.title.value) + '</li>').join('') + '</ul>';
    h += '<p><strong>Instructions</strong></p><ul>' + d.classification.text.map(t => '<li>' + sub(t.value) + '</li>').join('') + '</ul>';
    if (d.classification.classification === 'Group') h += '<p><strong>Individual part (each student)</strong></p><ul>' + d.classification.activities.filter(x => !x.removed).map(x => '<li>' + sub(x.prompt.value) + '</li>').join('') + '</ul>';
    return h + '</div>';
  }

  // ------------------------------------------------------------------ rendering: rubric and evidence
  function claimOptions(a, current) {
    const byKey = M.questionIndex(a);
    const opts = ['<option value="">I have not confirmed this</option>'];
    Object.keys(byKey).forEach(k => {
      const q = byKey[k];
      if (q.removed || !q.text.value.trim()) return;
      opts.push('<option value="' + esc(k) + '"' + (k === current ? ' selected' : '') + '>' + esc(q.q_id + ' \u2013 ' + q.text.value.slice(0, 60)) + '</option>');
    });
    return opts.join('');
  }
  function renderRubric(a) {
    if (!a.generated) return '<details class="pa-section" data-id="rubric-' + esc(a.id) + '"><summary><h3>3. Rubric &amp; Evidence</h3></summary><p class="muted">Generate suggestions to see the rubric and evidence coverage.</p></details>';
    const rec = a.generated.requirements_record;
    const ev = M.evidenceStatus(a);
    const byCrit = {};
    ev.forEach(e => { (byCrit[e.criterion_id] = byCrit[e.criterion_id] || []).push(e); });
    const missing = ev.filter(e => e.status === 'missing' && e.requirement_status === 'required');
    const levels = [['above', 'Above Expectation (3)'], ['meet', 'Meet Expectation (2)'], ['developing', 'Developing Expectation (1)'], ['below', 'Below Expectation (0)']];
    const cards = rec.qac_reference.map(q => {
      const rub = data.rubrics.rubrics.find(r => r.rubric_id === q.rubric_id);
      const crit = rub.criteria.find(c => c.criterion_id === q.criterion_id);
      const rows = (byCrit[q.criterion_id] || []).map(e => '<tr class="pa-ev-' + e.status + '"><td><code>' + esc(e.evidence_key) + '</code></td><td>' + (e.requirement_status === 'required' ? 'Required evidence' : 'Optional guidance') + '</td><td>' + esc(e.expected_evidence) + '</td><td>' + (e.carried_by.length ? esc(e.carried_by.join(', ')) : '—') + '</td><td><strong>' + esc(EVIDENCE_LABEL[e.status]) + '</strong></td><td>' + (['missing', 'instructor_confirmed', 'not_included_optional'].includes(e.status) ? '<select data-action="claim" data-ev="' + esc(e.evidence_key) + '" aria-label="Question that addresses ' + esc(e.evidence_key) + '">' + claimOptions(a, (a.evidence_claims || {})[e.evidence_key]) + '</select>' : '\u2014') + '</td></tr>').join('');
      return '<details class="pa-criterion" data-id="crit-' + esc(a.id + q.criterion_id) + '"' + detailsOpen('crit-' + a.id + q.criterion_id, false) + '><summary><strong>' + esc(q.criterion_id) + '</strong> ' + esc(q.label.trim()) + '</summary>' +
        '<p class="muted">Official QAC rubric (' + esc(rub.template_id) + ', ' + esc(rub.source.workbook_version_label) + ', sheet “' + esc(rub.source.sheet.trim()) + '”). Read-only.</p>' +
        '<table class="pa-table"><thead><tr><th>Performance level</th><th>Official descriptor</th></tr></thead><tbody>' + levels.map(l => '<tr><td>' + l[1] + '</td><td>' + esc(crit.descriptors[l[0]].text) + '</td></tr>').join('') + '</tbody></table>' +
        '<details class="pa-considerations"><summary>Official QAC checklist for this criterion</summary>' + q.checklist.map(c => '<p><span class="muted">' + esc(c.context.replace(/_/g, ' ')) + '</span><br>' + esc(c.text).replace(/\n/g, '<br>') + '</p>').join('') + '</details>' +
        '<table class="pa-table"><thead><tr><th>Evidence</th><th>Status</th><th>Expected student evidence</th><th>Addressed by</th><th>Coverage</th><th>Your confirmation</th></tr></thead><tbody>' + rows + '</tbody></table></details>';
    }).join('');
    const ind = rec.individual_evidence_trace.length ? '<h4>Individual evidence activities and the criteria they support</h4><ul>' + rec.individual_evidence_trace.map(t => '<li><strong>' + esc(t.activity_id) + '</strong> ' + esc(t.title) + ': ' + esc(t.supports.map(s => s.criterion_id).join(', ')) + (t.mandatory ? '' : ' (optional for Individual assessments)') + '</li>').join('') + '</ul>' : '';
    const warn = rec.academic_warnings.length ? '<h4>Academic notes</h4><ul>' + rec.academic_warnings.map(w => '<li>' + esc(w.message) + '</li>').join('') + '</ul>' : '';
    return '<details class="pa-section" data-id="rubric-' + esc(a.id) + '"' + detailsOpen('rubric-' + a.id, false) + '><summary><h3>3. Rubric &amp; Evidence</h3> ' + (missing.length ? '<span class="pa-flag">' + missing.length + ' required item(s) missing</span>' : '') + '</summary>' +
      '<p class="muted">For the instructor. The student text does not use these terms. Evidence coverage is a structural check of this assessment against the official QAC rubric; it is not a QAC approval. Questions you add are not counted as evidence unless you confirm, in the last column, that they address an item; your confirmation is recorded but not verified.</p>' +
      (missing.length ? '<div class="pa-banner pa-banner-warn"><strong>Missing required evidence:</strong> ' + missing.map(m => '<code>' + esc(m.evidence_key) + '</code>').join(', ') + '. Restore a removed question or add the evidence to another question.</div>' : '') +
      cards + ind + warn + '<h4>Open questions about QAC interpretation</h4><ul>' + rec.qac_interpretation_questions.map(q => '<li>' + esc(q.id) + ' (' + esc(q.status.replace('_', ' ')) + '): ' + esc(q.text) + '</li>').join('') + '</ul></details>';
  }

  // ------------------------------------------------------------------ rendering: session overview
  function renderOverview() {
    const s = M.sessionSummary(data, state);
    const rows = s.rows.map((r, i) => {
      const a = state.assessments[i];
      const items = r.readiness.blockers.concat(r.readiness.missing).concat(r.readiness.info);
      return '<tr><td>' + (i + 1) + '. ' + esc(r.label) + '</td><td>' + esc(a.selection.clos.length ? 'CLO ' + a.selection.clos.join(', ') : '—') + '</td><td>' + esc(a.selection.method || '—') + '<br><span class="muted">' + esc(a.selection.classification || '') + '</span></td><td>' + esc(a.selection.sos.join(', ') || '—') + '<br><span class="muted">' + esc(a.selection.pis.join(', ')) + '</span></td><td><span class="pa-level pa-level-' + r.readiness.level + '">' + statusDot(r.generated ? r.readiness.level : 'empty') + esc(r.generated || r.readiness.level === 'not_ready' ? LEVEL_LABEL[r.readiness.level] : 'Not generated') + '</span>' +
        (items.length ? '<ul class="pa-small">' + items.map(x => '<li>' + esc(x.message) + '</li>').join('') + '</ul>' : '') + '</td></tr>';
    }).join('');
    const cov = (label, list, empty) => '<li><strong>' + label + ':</strong> ' + (list.length ? esc(list.join(', ')) : '<span class="muted">' + empty + '</span>') + '</li>';
    return '<section class="card pa-overview" aria-labelledby="paOverviewTitle"><h2 id="paOverviewTitle">Session overview and readiness</h2>' +
      '<p class="muted"><strong>Structurally Ready</strong> means the structure of an assessment is complete. ' + esc(s.label) + ' Drafts are for your own preparation; nothing here is submitted.</p>' +
      '<p><strong>' + s.prepared + '</strong> of ' + s.total + ' assessment(s) have generated suggestions.</p>' +
      (rows ? '<div class="table-wrap"><table class="pa-table"><thead><tr><th>Assessment</th><th>CLOs</th><th>Method</th><th>SOs / PIs</th><th>Readiness and missing information</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="muted">No assessments yet. Add one to begin.</p>') +
      '<ul class="pa-coverage">' + cov('CLOs covered', s.covered_clos, 'none yet') + cov('CLOs not yet covered', s.uncovered_clos, 'all covered') + cov('Student Outcomes covered', s.covered_sos, 'none yet') +
      cov('Outcomes planned for ' + course.course_code + ' and not yet covered', s.uncovered_planned_sos, 'all covered') +
      (s.planned_sos_without_rubric.length ? '<li class="muted">' + esc(s.planned_sos_without_rubric.join(', ')) + ' cannot be prepared in this pilot because no official QAC rubric exists for it yet.</li>' : '') +
      '<li><strong>Required rubric evidence carried by questions:</strong> ' + s.required_evidence.covered + ' of ' + s.required_evidence.total + (s.required_evidence.confirmed ? ' (plus ' + s.required_evidence.confirmed + ' you confirmed yourself, not verified)' : '') + '</li>' +
      (s.revalidation_needed.length ? '<li class="pa-flag-text">Needs revalidation after opening a draft: ' + esc(s.revalidation_needed.join(', ')) + '.</li>' : '') +
      (s.group_evidence_warnings.length ? '<li class="pa-flag-text">Group assessments without a confirmed individual-evidence mechanism: ' + esc(s.group_evidence_warnings.join(', ')) + '. A group mark alone may not establish individual attainment.</li>' : '') + '</ul></section>';
  }

  // ------------------------------------------------------------------ full render
  function renderActive() {
    const a = activeAssessment();
    const box = $('#paActive');
    if (!a) { box.innerHTML = '<section class="card"><p class="muted">Add an assessment to begin. A session can hold up to five.</p></section>'; return; }
    box.innerHTML = '<section class="card pa-active" aria-label="' + esc(a.label) + '">' + renderSetup(a) + renderEditor(a) + renderRubric(a) + '</section>';
  }
  function renderStatus() { renderTabs(); $('#paOverview').innerHTML = renderOverview(); }
  function renderAll() { renderTabs(); renderActive(); $('#paOverview').innerHTML = renderOverview(); persist(); }
  function renderLight() { renderTabs(); const a = activeAssessment(); if (a) { const rub = $('[data-id="rubric-' + a.id + '"]'); if (rub) { const wasOpen = rub.open; rub.outerHTML = renderRubric(a); const nr = $('[data-id="rubric-' + a.id + '"]'); if (nr && wasOpen) nr.open = true; } } $('#paOverview').innerHTML = renderOverview(); persist(); }

  function frame() {
    $('#paRoot').innerHTML = '<section class="card pa-session"><h2>Assessments in this session</h2><div id="paTabs"></div>' +
      '<div class="pa-buttons"><button type="button" class="btn" data-action="save">Save draft file</button><button type="button" class="btn" data-action="open">Open draft file</button>' +
      '<input type="file" id="paFile" accept="application/json,.json" class="pa-hidden" aria-label="Open a saved assessment draft"></div>' +
      '<p class="muted pa-hint">Your work is kept for this browser session automatically. Use <strong>Save draft file</strong> to keep it permanently or move it to another computer; the draft stays on your device.</p></section>' +
      '<div id="paActive"></div><div id="paOverview"></div><div id="paPackage"></div>';
  }

  // ------------------------------------------------------------------ field resolution
  function resolveField(a, ref) {
    const d = a.doc;
    const [kind, x, y] = ref.split(':').concat([]);
    if (ref.startsWith('doc:')) return d[ref.slice(4)];
    if (ref.startsWith('scn:')) return d.parts[+x].scenario;
    if (ref.startsWith('tt:')) return d.parts[+x].tasks[+y].title;
    if (ref.startsWith('dl:')) return d.deliverables[+x].title;
    if (ref.startsWith('ci:')) return d.classification.text[+x];
    if (ref.startsWith('act:')) return d.classification.activities[+x].prompt;
    if (ref.startsWith('aq:')) { const q = d.added.find(x => x.key === ref.slice(3)); return q && q.text; }
    if (ref.startsWith('q:')) { const q = findQuestion(d, ref.slice(2)); return q && q.text; }
    return null;
  }
  function findQuestion(d, key) {
    for (const p of d.parts) {
      for (const t of p.tasks) { const q = t.questions.find(x => x.key === key); if (q) return q; }
      const o = p.optional_questions.find(x => x.key === key); if (o) return o;
    }
    return null;
  }

  // ------------------------------------------------------------------ events
  function toggle(list, v, on) { const i = list.indexOf(v); if (on && i < 0) list.push(v); if (!on && i >= 0) list.splice(i, 1); }
  function onClick(ev) {
    const t = ev.target.closest('[data-action]');
    if (!t || t.tagName === 'INPUT' && t.type !== 'button' || t.tagName === 'TEXTAREA') return;
    const act = t.dataset.action;
    const a = activeAssessment();
    switch (act) {
      case 'tab': state.active_id = t.dataset.id; renderAll(); break;
      case 'add': { const r = M.addAssessment(state); if (!r.ok) setNotice(r.reason, 'warn'); else setNotice('Added ' + r.assessment.label + '.'); renderAll(); break; }
      case 'dup': { const r = M.duplicateAssessment(state, a.id); setNotice(r.ok ? 'Duplicated; the copy keeps all selections and edits.' : r.reason, r.ok ? '' : 'warn'); renderAll(); break; }
      case 'remove-assessment': if (window.confirm('Remove "' + a.label + '" and everything you edited in it? This cannot be undone.')) { M.removeAssessment(state, a.id); setNotice('Assessment removed.'); renderAll(); } break;
      case 'move-up': M.moveAssessment(state, a.id, -1); renderAll(); break;
      case 'move-down': M.moveAssessment(state, a.id, 1); renderAll(); break;
      case 'fix':
        if (t.dataset.fix === 'clear_method') a.selection.method = '';
        if (t.dataset.fix === 'remove_so') toggle(a.selection.sos, t.dataset.so, false);
        if (t.dataset.fix === 'remove_pi') toggle(a.selection.pis, t.dataset.pi, false);
        renderAll(); break;
      case 'generate': generate(a); break;
      case 'accept': { const f = resolveField(a, t.dataset.ref); if (f) M.acceptPending(f); renderAll(); break; }
      case 'keep': { const f = resolveField(a, t.dataset.ref); if (f) M.keepMine(f); renderAll(); break; }
      case 'reset-field': { const f = resolveField(a, t.dataset.ref); if (f) M.resetField(f); renderAll(); break; }
      case 'q-remove': { const q = findQuestion(a.doc, t.dataset.key); if (q) q.removed = true; renderAll(); break; }
      case 'q-restore': { const q = findQuestion(a.doc, t.dataset.key); if (q) q.removed = false; renderAll(); break; }
      case 'retained-delete': a.doc.retained.splice(+t.dataset.index, 1); renderAll(); break;
      case 'act-remove': a.doc.classification.activities[+t.dataset.index].removed = true; renderAll(); break;
      case 'act-restore': a.doc.classification.activities[+t.dataset.index].removed = false; renderAll(); break;
      case 'edit-setup': ui.setupEdit.add(a.id); renderAll(); break;
      case 'close-setup': ui.setupEdit.delete(a.id); renderAll(); break;
      case 'add-question': {
        const q = M.addInstructorQuestion(a, t.dataset.part);
        const part = a.doc.parts.find(x => x.part_id === t.dataset.part);
        q.clos = part ? part.clos.map(String).filter(c => a.selection.clos.includes(c)) : [];
        renderAll();
        const box = document.querySelector('textarea[data-ref="aq:' + q.key + '"]');
        if (box) box.focus();
        break;
      }
      case 'aq-delete': if (window.confirm('Delete this question you added?')) { M.deleteInstructorQuestion(a, t.dataset.key); renderAll(); } break;
      case 'revalidate': M.confirmRevalidation(a); setNotice('Marked as reviewed. Check the remaining items in the readiness summary.'); renderAll(); break;
      case 'ack-drift': a.drift.acknowledged = true; setNotice('Source changes acknowledged; your assessment was not altered.'); renderAll(); break;
      case 'toggle-preview': if (ui.preview.has(a.id)) ui.preview.delete(a.id); else ui.preview.add(a.id); renderActive(); break;
      case 'save': saveFile(); break;
      case 'open': $('#paFile').click(); break;
      default: break;
    }
  }
  function onChange(ev) {
    const t = ev.target;
    const act = t.dataset && t.dataset.action;
    if (!act) { if (t.id === 'paFile') openFile(t); return; }
    const a = activeAssessment();
    if (!a) return;
    const sel = a.selection;
    switch (act) {
      case 'toggle-clo': toggle(sel.clos, t.value, t.checked); sel.clos.sort((x, y) => parseFloat(x) - parseFloat(y)); renderAll(); announceSelectionEffects(a); break;
      case 'set-method': sel.method = t.value; renderAll(); break;
      case 'set-class': sel.classification = t.value; renderAll(); break;
      case 'toggle-so': toggle(sel.sos, t.value, t.checked); renderAll(); break;
      case 'toggle-pi': toggle(sel.pis, t.value, t.checked); renderAll(); break;
      case 'set-mode': sel.integration = t.value; renderAll(); break;
      case 'mechanism': a.individual.mechanism = t.value; a.individual.confirmed = false; renderAll(); break;
      case 'mech-confirm': a.individual.confirmed = t.checked; renderLight(); break;
      case 'aq-clo': { const q = a.doc.added.find(x => x.key === t.dataset.key); if (q) { toggle(q.clos, t.value, t.checked); q.clos.sort((x, y) => parseFloat(x) - parseFloat(y)); } renderAll(); break; }
      case 'aq-pi': { const q = a.doc.added.find(x => x.key === t.dataset.key); if (q) toggle(q.pis, t.value, t.checked); renderLight(); break; }
      case 'claim': M.setEvidenceClaim(a, t.dataset.ev, t.value); renderLight(); break;
      case 'dl-include': a.doc.deliverables[+t.dataset.index].include = t.checked; renderLight(); break;
      case 'res-include': a.doc.resources[+t.dataset.index].include = t.checked; persist(); break;
      default: break;
    }
  }
  function announceSelectionEffects(a) {
    const issues = M.validateSelection(data, course, a.selection).filter(i => i.fix);
    if (issues.length) setNotice('Some earlier choices are no longer valid for the selected CLOs. They are kept and flagged so you can decide what to remove: ' + issues.map(i => i.message).join(' '), 'warn');
    else setNotice('');
  }
  function onInput(ev) {
    const t = ev.target;
    const act = t.dataset && t.dataset.action;
    const a = activeAssessment();
    if (!act || !a) return;
    if (act === 'input') { const f = resolveField(a, t.dataset.ref); if (f) { f.value = t.value; renderLightEdited(t); } }
    else if (act === 'ph') { a.doc.placeholder_values[t.dataset.id] = t.value; renderLight(); }
    else if (act === 'label') { a.label = t.value; renderTabs(); persist(); }
    else if (act === 'mech-desc') { a.individual.custom_description = t.value; renderLight(); }
    else if (act === 'res-note') { a.doc.resources[+t.dataset.index].note = t.value; persist(); }
  }
  function renderLightEdited(t) {
    const label = t.closest('.pa-field, .pa-question');
    if (label) {
      const head = label.querySelector('.pa-qhead') || label;
      if (!head.querySelector('.pa-edited-live')) { const s = document.createElement('span'); s.className = 'pa-edited pa-edited-live'; s.textContent = 'edited'; head.appendChild(s); }
    }
    renderLight();
  }
  function generate(a) {
    const hadDoc = !!a.doc;
    const r = M.generate(data, engine, state, a.id);
    if (!r.ok) { setNotice('Suggestions could not be generated: ' + r.issues.map(i => i.message).join(' '), 'warn'); renderAll(); return; }
    ui.open.add('editor-' + a.id);
    ui.setupEdit.delete(a.id);
    setNotice(hadDoc ? 'Suggestions regenerated. Your edits were kept; review any new suggestions marked in the editor.' : 'Suggestions generated. Edit them freely.');
    renderAll();
    const ed = $('[data-id="editor-' + a.id + '"]');
    if (ed) { ed.open = true; ed.scrollIntoView({ behavior: 'auto', block: 'start' }); }
  }
  function saveFile() {
    try {
      const blob = new Blob([M.serialize(state, exportForSave())], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = courseCode.replace(/\s+/g, '') + '-assessment-draft.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice('Draft file saved to your downloads folder.');
    } catch (e) { setNotice('The draft could not be saved: ' + e.message, 'warn'); }
  }
  function hasWork() { return state.assessments.length > 1 || state.assessments.some(a => !/^Assessment \d+$/.test(a.label) || a.generated || a.doc || a.pending_import_doc || a.selection.clos.length || a.selection.method); }
  function confirmText(r) {
    const n = r.state.assessments.length;
    const replace = hasWork() ? ' It will REPLACE the ' + state.assessments.length + ' assessment(s) currently in this session.' : '';
    if (r.status === 'compatible') return 'This draft is valid and matches the current approved data (' + n + ' assessment(s)).' + replace + ' Open it?';
    const lines = r.summary.filter(x => x.outdated.length).map(x => x.label + ': ' + x.outdated.slice(0, 2).join(' '));
    return 'This draft is valid but was saved with different approved data or content. Your wording will be kept; the affected academic information must be revalidated before it can be Structurally Ready.\n\n' + lines.join('\n') + '\n\n' + replace + ' Open it anyway?';
  }
  function openFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const refuse = msg => { input.value = ''; setNotice('The draft was not opened. ' + msg + ' Your current work is unchanged.', 'warn'); };
    if (file.size > M.MAX_DRAFT_CHARS) { refuse('The file is too large to be an assessment draft.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      input.value = '';
      let r;
      try { r = M.prepareImport(String(reader.result), { data, engine, course_code: courseCode }); } catch (e) { refuse('The file could not be checked.'); return; }
      if (r.status === 'rejected') { setNotice('The draft was not opened. ' + r.reasons.join(' ') + ' Your current work is unchanged.', 'warn'); return; }
      if (!window.confirm(confirmText(r))) { setNotice('Opening the draft was cancelled. Your current work is unchanged.'); return; }
      state = r.state;
      if (r.export_settings) applyExportSettings(r.export_settings);
      ui.setupEdit.clear();
      const sameRef = r.export_settings && r.export_settings.package_ref && r.export_settings.package_ref === currentRef();
      const needs = r.summary.filter(x => x.outdated.length).map(x => x.label);
      setNotice(needs.length ? 'Draft opened. Approved data or content has changed for: ' + needs.join(', ') + '. Your wording was preserved; review the revalidation notices before continuing.' : 'Draft opened.' + (sameRef ? ' Term, instructor and workbook entries were restored, and the assessment package matches the one saved (reference ' + r.export_settings.package_ref + ').' : r.export_settings ? ' Term, instructor and workbook entries were restored.' : ''), needs.length ? 'warn' : '');
      renderAll();
    };
    reader.onerror = () => refuse('The file could not be read.');
    reader.readAsText(file);
  }

  // ------------------------------------------------------------------ download assessment package
  const downloadBlob = (bytes, name, type) => {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  const defaultExportSettings = () => ({ term: String(data.assessment.active_term || ''), instructor: String(course.instructor || ''), so_inputs: {}, package_ref: '' });
  // Everything entered in the Download Assessment Package section travels with the draft (session storage and draft file).
  const currentRef = () => { try { return pkg && ui.settings ? EM.buildWithDefaults(exportContext()).id : ''; } catch (e) { return ''; } };
  const exportForSave = () => (ui.settings ? Object.assign({}, ui.settings, { package_ref: currentRef() }) : null);
  function applyExportSettings(restored) {
    ui.settings = restored ? { term: restored.term, instructor: restored.instructor, so_inputs: restored.so_inputs, package_ref: restored.package_ref } : defaultExportSettings();
    ui.lastRef = '';
    ui.pkgShell = '';
  }
  function saveExportSettings() { persist(); }
  const exportContext = () => ({ data, state, settings: ui.settings, manifest: pkg.manifest, mapping: pkg.mapping });
  async function loadTemplate(entry) {
    if (!ui.templates.has(entry.template_id)) {
      const response = await fetch('../' + entry.asset_path.split('/').map(encodeURIComponent).join('/'));
      if (!response.ok) throw new Error('template not available');
      ui.templates.set(entry.template_id, new Uint8Array(await response.arrayBuffer()));
    }
    return ui.templates.get(entry.template_id);
  }
  async function preparePackage() {
    const ctx = exportContext();
    const snap = EM.buildWithDefaults(ctx);
    const plan = await EM.planWorkbooks(ctx, snap, window.JSZip, loadTemplate);
    return { ctx, snap, plan };
  }
  const gateClass = level => (level === 'revalidation' ? 'not_ready' : level);
  function packageShell(snap) {
    const soBlocks = snap.sos.map(so => {
      const tpl = pkg.mapping.templates.find(t => t.so === so);
      const field = tpl.assessment_block.fields[1];
      const cur = snap.so_inputs[so] || {};
      return '<div class="pa-field"><label>' + esc(so) + ' workbook \u2013 ' + esc(field.description) + ' <span class="muted">(required by the QAC workbook' + (cur.suggested ? '; suggested from the design contexts you included, edit as needed' : '; the portal cannot derive it') + ')</span>' +
        '<textarea rows="3" data-action="pkg-input" data-so="' + esc(so) + '">' + esc(cur.third_field || '') + '</textarea></label></div>';
    }).join('');
    return '<h2 id="paPackageTitle">Download Assessment Package</h2>' +
      '<p class="muted">One QAC workbook per assessed Student Outcome and one editable Word document, all produced in this browser from the same snapshot of this session. Nothing is uploaded.</p>' +
      '<fieldset class="pa-step"><legend>Details used in the files</legend><div class="pa-grid-2">' +
      '<div class="pa-field"><label>Term <span class="muted">(for example T261; used in the file names and the workbooks)</span><input type="text" data-action="pkg-term" value="' + esc(ui.settings.term) + '" maxlength="10" autocomplete="off"></label></div>' +
      '<div class="pa-field"><label>Instructor <span class="muted">(shown in the workbooks and the Word document)</span><input type="text" data-action="pkg-instructor" value="' + esc(ui.settings.instructor) + '" maxlength="200" autocomplete="off"></label></div></div>' +
      soBlocks + '</fieldset><div id="paPackageSummary"></div>';
  }
  function packageSummary(prep) {
    const { snap, plan } = prep;
    const g = snap.gate;
    const reasons = g.level === 'ready' ? '' : '<p>What is still needed:</p><ul class="pa-small pa-list">' + g.reasons.slice(0, 30).map(r => '<li>' + esc(r) + '</li>').join('') + '</ul>';
    const issues = snap.issues.filter(i => i.blocking).map(i => '<li><strong>' + esc(i.scope) + ':</strong> ' + esc(i.message) + '</li>').join('');
    const notices = snap.notices.map(n => '<li><strong>' + esc(n.scope) + ':</strong> ' + esc(n.message) + '</li>').join('');
    const wordName = EM.wordFileName(snap.course.code, snap.term || 'T2xx', false);
    const files = plan.map(p => {
      const w = snap.workbooks.find(x => x.so === p.so);
      const cells = p.texts ? '<details class="pa-considerations"><summary>Preview of the cells that will be filled</summary><dl class="pa-summary">' +
        [['Course name / code', p.texts.course_name + ' / ' + p.texts.course_code], ['Term / instructor', p.texts.semester + ' / ' + p.texts.instructor], ['Mapped PIs', p.texts.mapped_pis_row5], ['Mapped CLOs', p.texts.mapped_clos_row5],
          ['Assessment type', p.texts.assessment_instruments], [(pkg.mapping.templates.find(t => t.so === p.so).assessment_block.fields[1].description), p.texts.third_field], ['PI justification', p.texts.pi_assessment_justification]]
          .map(r => '<dt>' + esc(r[0]) + '</dt><dd class="pa-pre">' + esc(r[1]) + '</dd>').join('') + '</dl><p class="muted pa-hint">Row 6 of the Main sheet is cleared in the copy; every other sheet is left as supplied.</p></details>' : '';
      return '<li><strong>' + esc(p.file_name || p.so) + '</strong><br><span class="muted">' + esc(p.so) + ' workbook \u00B7 ' + esc(w.assessments.join(', ')) + ' \u00B7 ' + esc(w.pis.join(', ')) + ' \u00B7 CLO ' + esc(w.clos.join(', ')) + '</span>' +
        (p.ok ? '' : '<span class="pa-flag-text"> \u2013 cannot be generated yet</span>') + cells + '<div><button type="button" class="btn primary" data-action="pkg-xlsx" data-so="' + esc(p.so) + '"' + (g.can_final && p.ok ? '' : ' disabled') + '>Download ' + esc(p.so) + ' workbook</button></div></li>';
    }).join('');
    return '<div class="pa-package-status"><span class="pa-level pa-level-' + gateClass(g.level) + '">' + esc(g.label) + '</span> <span class="muted">' + esc(g.note) + '</span></div>' + reasons +
      (issues ? '<div class="pa-banner pa-banner-warn"><strong>Why the final files are not available yet</strong><ul class="pa-list">' + issues + '</ul></div>' : '') +
      (notices ? '<div class="pa-banner"><strong>Please note</strong><ul class="pa-list">' + notices + '</ul></div>' : '') +
      '<h3>Files in this package <span class="muted">(package reference ' + esc(snap.id) + ')</span></h3><ul class="pa-files"><li><strong>' + esc(wordName) + '</strong><br><span class="muted">One editable Word document with all ' + snap.assessments.filter(a => a.content).length + ' prepared assessment(s)</span>' +
      '<div class="pa-buttons"><button type="button" class="btn primary" data-action="pkg-word"' + (g.can_final ? '' : ' disabled') + '>Download Word document</button>' +
      (g.can_draft ? '<button type="button" class="btn" data-action="pkg-draft">Download DRAFT preview (Word)</button>' : '') + '</div></li>' + files + '</ul>' +
      (g.can_final ? '<p class="muted pa-hint">The QAC workbooks keep their official rubrics, formulas and scoring sheets unchanged; only the Main-sheet entries above are filled. Instructor evidence confirmations are recorded as confirmed by the instructor, not independently verified.</p>'
        : '<p class="muted pa-hint">Final files unlock when every assessment is Structurally Ready and the details above are complete.' + (g.can_draft ? ' A draft Word preview is available meanwhile; items still to be completed are highlighted in yellow.' : '') + '</p>');
  }
  function schedulePackage() {
    if (!pkg || !$('#paPackage')) return;
    clearTimeout(ui.pkgTimer);
    ui.pkgTimer = setTimeout(refreshPackage, 250);
  }
  async function refreshPackage() {
    const box = $('#paPackage');
    if (!box || !pkg || !state) return;
    const token = ++ui.pkgToken;
    let prep;
    try { prep = await preparePackage(); } catch (e) { box.innerHTML = '<section class="card pa-package"><h2>Download Assessment Package</h2><p class="alert">The package preview could not be prepared: ' + esc(e.message) + '</p></section>'; return; }
    if (token !== ui.pkgToken) return;
    const key = JSON.stringify(prep.snap.sos.map(so => [so, (prep.snap.so_inputs[so] || {}).suggested ? prep.snap.so_inputs[so].third_field : '']));
    if (!box.firstElementChild || ui.pkgShell !== key) { box.innerHTML = '<section class="card pa-package" aria-labelledby="paPackageTitle">' + packageShell(prep.snap) + '</section>'; ui.pkgShell = key; }
    const sum = $('#paPackageSummary');
    if (sum) sum.innerHTML = packageSummary(prep);
    ui.lastRef = prep.snap.id;
    document.documentElement.dataset.packageGate = prep.snap.gate.level;
  }
  async function downloadPackage(kind, so) {
    try {
      const prep = await preparePackage();
      const { snap, plan } = prep;
      if (kind === 'draft') {
        if (!snap.gate.can_draft) { setNotice('A draft preview is only offered while the assessments need further instructor information.', 'warn'); return; }
      } else if (!snap.gate.can_final) { setNotice('The final files are not available yet: ' + (snap.gate.blocking_issues[0] || snap.gate.label) + '. Nothing was downloaded.', 'warn'); refreshPackage(); return; }
      if (kind === 'xlsx') {
        const item = plan.find(p => p.so === so);
        const tpl = pkg.mapping.templates.find(t => t.so === so);
        if (!item || !item.ok) { setNotice('The ' + so + ' workbook cannot be generated: ' + ((item && item.issues[0] && item.issues[0].message) || 'unavailable') + ' Nothing was downloaded.', 'warn'); return; }
        const r = await XW.populate(window.JSZip, item.bytes, item.entry, tpl, item.texts);
        if (!r.ok) { setNotice('The ' + so + ' workbook cannot be generated: ' + r.issues[0].message + ' Nothing was downloaded.', 'warn'); return; }
        downloadBlob(r.bytes, item.file_name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        setNotice('Downloaded ' + item.file_name + '.');
      } else {
        const draft = kind === 'draft';
        const bytes = await DX.build(window.JSZip, snap, { draft });
        const name = EM.wordFileName(snap.course.code, snap.term, draft);
        downloadBlob(bytes, name, DX.DOCX_MIME);
        setNotice('Downloaded ' + name + (draft ? ' (draft preview; not final).' : '.'));
      }
    } catch (e) { setNotice('The file could not be generated: ' + e.message + ' Nothing was downloaded.', 'warn'); }
  }
  function onPackageClick(ev) {
    const t = ev.target.closest('[data-action^="pkg-"]');
    if (!t || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.disabled) return;
    const act = t.dataset.action;
    if (act === 'pkg-word') downloadPackage('word');
    else if (act === 'pkg-draft') downloadPackage('draft');
    else if (act === 'pkg-xlsx') downloadPackage('xlsx', t.dataset.so);
  }
  function onPackageInput(ev) {
    const t = ev.target;
    const act = t.dataset && t.dataset.action;
    if (!act || act.indexOf('pkg-') !== 0) return;
    if (act === 'pkg-term') ui.settings.term = t.value.trim();
    else if (act === 'pkg-instructor') ui.settings.instructor = t.value;
    else if (act === 'pkg-input' && /^SO\d$/.test(t.dataset.so)) ui.settings.so_inputs[t.dataset.so] = { third_field: t.value, touched: true };
    else return;
    saveExportSettings();
    schedulePackage();
  }

  // ------------------------------------------------------------------ startup
  async function init() {
    const root = $('#paRoot');
    const param = window.portal.getParam('course');
    const wanted = param ? M.SUPPORTED_COURSES.find(c => c.replace(/\s+/g, '') === param.replace(/\s+/g, '').toUpperCase()) : M.PILOT_COURSE;
    if (!wanted) {
      root.innerHTML = '<section class="card"><h2>Not available for this course</h2><p class="muted">Prepare Assessment is available for ' + M.SUPPORTED_COURSES.map(c => esc(c)).join(' and ') + ' in this pilot.</p></section>';
      return;
    }
    courseCode = wanted;
    STORAGE_KEY = 'cip.prepareAssessment.' + courseCode.replace(/\s+/g, '') + '.v1';
    try {
      const entries = await Promise.all(Object.entries(DATA_FILES).map(async ([k, f]) => [k, await window.portal.loadJSON('../data/' + f)]));
      data = Object.fromEntries(entries);
    } catch (e) {
      root.innerHTML = '<section class="card"><h2>Data could not be loaded</h2><p class="alert">' + esc(e.message) + '</p></section>';
      return;
    }
    engine = AE.create(data);
    try {
      const [manifest, mapping] = await Promise.all([window.portal.loadJSON('../data/ee-qac-templates.json'), window.portal.loadJSON('../data/ee-qac-main-sheet-mapping.json')]);
      pkg = { manifest, mapping };
    } catch (e) { pkg = null; }
    course = M.courseOf(data, courseCode);
    $('#paCourseName').textContent = course.course_code + ' ' + course.course_title;
    const back = $('#paBackLink');
    back.href = 'course-dashboard.html?course=' + encodeURIComponent(course.course_code);
    back.textContent = '← Back to ' + course.course_code + ' course dashboard';
    document.title = 'Prepare Assessment – ' + course.course_code;
    state = M.createWorkspace(courseCode, course.course_title);
    let restoredExport = null;
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const r = M.prepareImport(saved, { data, engine, course_code: courseCode });
        if (r.status === 'rejected') sessionStorage.removeItem(STORAGE_KEY);
        else { state = r.state; if (r.export_settings) restoredExport = r.export_settings; setNotice(r.status === 'outdated' ? 'Restored your work from earlier in this browser session. Some information needs revalidation; see the notices.' : 'Restored your work from earlier in this browser session.', r.status === 'outdated' ? 'warn' : ''); }
      }
    } catch (e) { /* storage unavailable */ }
    if (!state.assessments.length) M.addAssessment(state);
    if (!state.active_id || !M.getAssessment(state, state.active_id)) state.active_id = state.assessments[0].id;
    applyExportSettings(restoredExport);
    frame();
    if (pkg) { root.addEventListener('click', onPackageClick); root.addEventListener('input', onPackageInput); }
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    root.addEventListener('toggle', ev => { const d = ev.target; if (d.tagName === 'DETAILS' && d.dataset.id) { if (d.open) { ui.open.add(d.dataset.id); ui.open.delete('closed:' + d.dataset.id); } else { ui.open.delete(d.dataset.id); ui.open.add('closed:' + d.dataset.id); } } }, true);
    window.addEventListener('pagehide', persistNow);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persistNow(); });
    renderAll();
    if (pkg) await refreshPackage();
    ui.ready = true;
    document.documentElement.dataset.prepareAssessmentReady = 'true';
  }
  document.addEventListener('DOMContentLoaded', init);
})();
