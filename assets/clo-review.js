(function () {
  'use strict';

  const overlay = () => document.getElementById('cloReviewOverlay');
  const content = () => document.getElementById('cloReviewContent');
  const dateISO = () => {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  };
  let state = null;
  const clone = value => typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));

  function closeReview() {
    overlay().classList.remove('visible');
    overlay().setAttribute('aria-hidden', 'true');
    document.body.classList.remove('review-open');
    content().innerHTML = '';
    state = null;
  }

  function mappingModel() {
    const outcomes = window.cloReviewContext.abet.student_outcomes || {};
    return Object.fromEntries(Object.entries(outcomes).map(([so, value]) => [so, [...(value.pis || [])]]));
  }

  /* NQF domains as stored in the curriculum JSON (`nqf_domain`), the label shown, and the CLO number prefix. */
  const DOMAINS = [
    { value: 'Knowledge', label: 'Knowledge & Understanding', prefix: 1 },
    { value: 'Skills', label: 'Skills', prefix: 2 },
    { value: 'Values', label: 'Values', prefix: 3 }
  ];
  const domainLabel = value => DOMAINS.find(d => d.value === value)?.label || value || 'Not selected';
  const knownDomain = value => DOMAINS.some(d => d.value === value);
  const cloNo = value => (Number.isFinite(Number(value)) ? Number(value).toFixed(1) : String(value));
  const domainChanged = item => item.action !== 'omit' && item.domain !== item.source.nqf_domain;

  /* Suggested numbers for the CLO set as proposed: in each domain, CLOs that stay (current order), then CLOs moved in,
   * then new CLOs, numbered x.1, x.2 ... Omitted CLOs take no number. The curriculum itself is never renumbered here. */
  function numbering() {
    const existing = {}, added = {}, overflow = [];
    DOMAINS.forEach(d => {
      const kept = state.existing.map((item, i) => ({ item, i })).filter(x => x.item.action !== 'omit' && x.item.domain === d.value);
      const order = [...kept.filter(x => x.item.source.nqf_domain === d.value).map(x => [existing, x.i]),
        ...kept.filter(x => x.item.source.nqf_domain !== d.value).map(x => [existing, x.i]),
        ...state.added.map((item, i) => ({ item, i })).filter(x => x.item.domain === d.value).map(x => [added, x.i])];
      order.forEach(([map, i], n) => { map[i] = `${d.prefix}.${n + 1}`; });
      // the curriculum JSON stores numbers, so x.10 would read back as x.1
      if (order.length > 9) overflow.push(d.label);
    });
    return { existing, added, overflow };
  }

  /** What a reviewer is proposing for one existing CLO, in words. */
  function changeNotes(item, number) {
    const current = cloNo(item.source.clo_number);
    if (item.action === 'omit') return ['Omitted'];
    const notes = [];
    const sameWording = item.proposedText === (item.source.clo_text || '');
    if (domainChanged(item)) notes.push(`Domain change: ${domainLabel(item.source.nqf_domain)} to ${domainLabel(item.domain)}${sameWording ? ' (wording unchanged)' : ''}`);
    if (item.action === 'modify' && !sameWording) notes.push('Wording modified');
    if (item.action === 'modify' && !domainChanged(item) && sameWording) notes.push('Modified');
    if (number !== current) notes.push(`Renumbered ${current} to ${number}`);
    return notes.length ? notes : ['No change'];
  }

  function comparisonRows() {
    const numbers = numbering();
    const rows = state.existing.map((item, i) => {
      const omitted = item.action === 'omit';
      return [cloNo(item.source.clo_number), domainLabel(item.source.nqf_domain), omitted ? '\u2014' : numbers.existing[i],
        omitted ? '\u2014' : domainLabel(item.domain), changeNotes(item, numbers.existing[i]).join('; ')];
    });
    state.added.forEach((item, i) => rows.push(['New', '\u2014', numbers.added[i] || 'Select a domain', domainLabel(item.domain), 'New CLO']));
    return rows;
  }

  const unique = values => [...new Set(values)];
  const sameSelection = (left, right) => {
    const a = unique(left || []).sort(), b = unique(right || []).sort();
    return a.length === b.length && a.every((value, index) => value === b[index]);
  };
  function methodPools() {
    const context = window.cloReviewContext;
    const code = context.raw.course_code;
    const sourceCourses = ['EE 490', 'EE 492'].includes(code)
      ? (context.courses || []).filter(course => course.course_code === code)
      : (context.courses || []).filter(course => !['EE 490', 'EE 492'].includes(course.course_code));
    const clos = sourceCourses.flatMap(course => course.clos || []);
    return {
      teaching: unique(clos.flatMap(clo => clo.teaching_strategy || [])),
      assessment: unique(clos.flatMap(clo => clo.assessment_methods || []))
    };
  }

  function freshState() {
    const context = window.cloReviewContext;
    // Clone every approved value used by the form so editable state never shares
    // mutable object references with the authoritative dashboard data.
    const approvedCourse = clone(context.normalized);
    const approvedClos = clone(context.raw.clos || []);
    return {
      reviewer: '', reviewDate: dateISO(), course: approvedCourse,
      mappings: mappingModel(), methodPools: methodPools(),
      existing: approvedClos.map(clo => ({
        source: clo, action: 'no-change', proposedText: clo.clo_text || '',
        sos: [...(clo.mapped_sos || [])], pis: [...(clo.pi_codes || [])], justification: '', domain: clo.nqf_domain,
        teachingStrategies: [...(clo.teaching_strategy || [])], assessmentMethods: [...(clo.assessment_methods || [])], methodAutoModify: false
      })),
      added: [], nextId: 1
    };
  }

  const options = (values, selected) => {
    const chosen = Array.isArray(selected) ? selected : [selected];
    return values.map(value => `<option value="${portal.esc(value)}"${chosen.includes(value) ? ' selected' : ''}>${portal.esc(value)}</option>`).join('');
  };
  const piChoices = item => [...new Set(item.sos.flatMap(so => state.mappings[so] || []))];

  function methodChecklist(item, kind, index, field, values, label) {
    const selected = field === 'teaching' ? item.teachingStrategies : item.assessmentMethods;
    return `<fieldset class="review-methods"><legend>${label}</legend><div class="review-method-options">${values.map((value, optionIndex) => `<label class="review-method-option"><input type="checkbox" data-method-kind="${kind}" data-method-index="${index}" data-method-field="${field}" value="${portal.esc(value)}"${selected.includes(value) ? ' checked' : ''}><span>${portal.esc(value)}</span></label>`).join('')}</div></fieldset>`;
  }

  function methodFields(item, kind, index) {
    return `<div class="review-method-grid">${methodChecklist(item, kind, index, 'teaching', state.methodPools.teaching, 'Teaching Strategies')}${methodChecklist(item, kind, index, 'assessment', state.methodPools.assessment, 'Assessment Methods')}</div>`;
  }

  function methodsChanged(item) {
    return !sameSelection(item.teachingStrategies, item.source.teaching_strategy || []) || !sameSelection(item.assessmentMethods, item.source.assessment_methods || []);
  }

  function otherProposalChanged(item) {
    return item.domain !== item.source.nqf_domain || item.proposedText !== (item.source.clo_text || '') || !sameSelection(item.sos, item.source.mapped_sos || []) || !sameSelection(item.pis, item.source.pi_codes || []) || Boolean(item.justification);
  }

  function mappingFields(item, kind, index) {
    return `<label class="review-field">Proposed SO <small>Select all that apply</small><select multiple size="4" data-${kind}-so="${index}">${options(Object.keys(state.mappings), item.sos)}</select><span class="review-error" data-error="${kind}-${index}-so"></span></label>
      <label class="review-field">Proposed PI <small>Filtered by selected SOs</small><select multiple size="4" data-${kind}-pi="${index}">${options(piChoices(item), item.pis)}</select><span class="review-error" data-error="${kind}-${index}-pi"></span></label>`;
  }

  const domainSelect = (attribute, selected, placeholder) => `<select ${attribute}>${placeholder ? `<option value="">${placeholder}</option>` : ''}${DOMAINS.map(d => `<option value="${d.value}"${d.value === selected ? ' selected' : ''}>${portal.esc(d.label)}</option>`).join('')}</select>`;

  function domainRow(item, index, numbers) {
    if (item.action === 'omit') return '<p class="review-suggested">Omitted: no proposed number.</p>';
    const current = cloNo(item.source.clo_number), number = numbers.existing[index];
    return `<div class="review-domain"><label class="review-field">Proposed NQF Domain${domainSelect(`data-existing-domain="${index}"`, item.domain)}</label><p class="review-suggested" data-suggested="existing-${index}">Suggested CLO number: <strong>${number}</strong>${number === current ? ' (unchanged)' : ` (currently ${current})`}</p></div>${domainChanged(item) ? `<p class="review-domain-change">Domain change proposed: ${portal.esc(domainLabel(item.source.nqf_domain))} to ${portal.esc(domainLabel(item.domain))}. SO and PI selections are not changed automatically.</p>` : ''}`;
  }

  function existingCard(item, index, numbers) {
    const clo = item.source;
    const justification = `<label class="review-field review-text review-justification">Comment / Justification<textarea data-existing-justification="${index}" placeholder="Briefly explain why this change is proposed">${portal.esc(item.justification)}</textarea><span class="review-error" data-error="existing-${index}-justification"></span></label>`;
    const proposal = item.action === 'modify' ? `<div class="review-proposal"><label class="review-field review-text">Proposed CLO<textarea data-existing-text="${index}">${portal.esc(item.proposedText)}</textarea><span class="review-error" data-error="existing-${index}-text"></span></label>${mappingFields(item, 'existing', index)}</div>` : (item.action === 'omit' ? `<div class="review-proposal">${justification}</div>` : '');
    return `<article class="review-clo is-${item.action}" data-existing-card="${index}"><div class="review-clo-head"><div><div class="code">CLO ${portal.esc(clo.clo_number)}</div><p class="review-current">${portal.esc(clo.clo_text)}</p><div class="review-mapping">Current SO: ${portal.esc((clo.mapped_sos || []).join(', ') || 'None')} &nbsp;·&nbsp; Current PI: ${portal.esc((clo.pi_codes || []).join(', ') || 'None')}</div><div class="review-mapping">Current NQF domain: ${portal.esc(domainLabel(clo.nqf_domain))}</div></div><div class="review-actions" role="radiogroup" aria-label="Action for CLO ${portal.esc(clo.clo_number)}">${['no-change','modify','omit'].map(action => `<label class="review-choice"><input type="radio" name="existing-action-${index}" value="${action}" data-existing-action="${index}"${item.action === action ? ' checked' : ''}><span>${action === 'no-change' ? 'No Change' : action[0].toUpperCase() + action.slice(1)}</span></label>`).join('')}</div></div>${domainRow(item, index, numbers)}${proposal}${item.action === 'modify' ? methodFields(item, 'existing', index) + justification : ''}</article>`;
  }

  function newCard(item, index, numbers) {
    const justification = `<label class="review-field review-text review-justification">Comment / Justification<textarea data-new-justification="${index}" placeholder="Briefly explain why this new CLO is proposed">${portal.esc(item.justification)}</textarea><span class="review-error" data-error="new-${index}-justification"></span></label>`;
    return `<article class="review-clo" data-new-card="${index}"><div class="review-clo-head"><div class="code">Proposed New CLO ${numbers.added[index] || ''}</div><button type="button" class="review-remove" data-remove-new="${index}">Remove</button></div><div class="review-domain"><label class="review-field">NQF Domain (required)${domainSelect(`data-new-domain="${index}"`, item.domain, 'Select domain')}<span class="review-error" data-error="new-${index}-domain"></span></label><p class="review-suggested" data-suggested="new-${index}">${numbers.added[index] ? `Suggested CLO number: <strong>${numbers.added[index]}</strong>` : 'Select a domain to see the suggested CLO number.'}</p></div><div class="review-proposal"><label class="review-field review-text">Proposed CLO<textarea data-new-text="${index}" placeholder="Enter the proposed CLO wording">${portal.esc(item.proposedText)}</textarea><span class="review-error" data-error="new-${index}-text"></span></label>${mappingFields(item, 'new', index)}</div>${methodFields(item, 'new', index)}${justification}</article>`;
  }

  function comparisonHtml() {
    return `<table class="review-comparison"><thead><tr><th>Current CLO</th><th>Current domain</th><th>Proposed CLO</th><th>Proposed domain</th><th>Change</th></tr></thead><tbody>${comparisonRows().map(row => `<tr>${row.map(cell => `<td>${portal.esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  const refreshComparison = () => { const box = document.getElementById('reviewComparison'); if (box) box.innerHTML = comparisonHtml(); };

  function render() {
    const c = state.course;
    const numbers = numbering();
    const placement = c.academicYear && c.academicLevel && c.academicYear !== '0' && c.academicLevel !== '0' ? `Year ${c.academicYear} / Level ${c.academicLevel}` : '';
    content().innerHTML = `<div class="review-meta"><div class="review-course"><div class="code">${portal.esc(c.code)}</div><h3>${portal.esc(c.title)}</h3><div>${portal.badge(c.credits ? c.credits + ' credits' : 'Credits unavailable')}${c.track ? portal.badge(c.track) : ''}${c.re ? portal.badge(c.re) : ''}${placement ? portal.badge(placement) : ''}</div></div><label class="review-field">Reviewer Name<input id="reviewerName" value="${portal.esc(state.reviewer)}" autocomplete="name" placeholder="Enter reviewer name"><span class="review-error" data-error="reviewer"></span></label><label class="review-field">Review Date<input value="${state.reviewDate}" readonly></label></div>
      <div class="review-section-heading"><h3>Existing CLO Review</h3></div><div class="review-list">${state.existing.map((item, i) => existingCard(item, i, numbers)).join('')}</div>
      <div class="review-section-heading"><h3>Proposed New CLOs</h3><button class="review-secondary" id="addNewClo" type="button">+ Add New CLO</button></div><div class="review-list" id="newCloList">${state.added.length ? state.added.map((item, i) => newCard(item, i, numbers)).join('') : '<p class="review-new-empty">No new CLOs proposed.</p>'}</div>
      <div class="review-section-heading"><h3>Before and After</h3></div>
      <p class="review-note">Proposals only: they require Curriculum Committee review and do not change the curriculum. Numbers are suggestions.</p>
      <div class="review-comparison-wrap" id="reviewComparison">${comparisonHtml()}</div>
      <p class="review-status" id="reviewStatus" role="status">${portal.esc(state.notice || '')}</p>
      <div class="review-footer"><label class="review-secondary review-file">Open Saved Review<input type="file" id="openReviewData" accept=".json,application/json"></label><button class="review-secondary" id="saveReviewData" type="button">Save Review Data</button><button class="review-primary" id="generateReviewPdf" type="button">Generate CLO Review PDF</button></div>`;
  }

  function openReview() {
    if (!window.cloReviewContext) return;
    state = freshState();
    render();
    overlay().classList.add('visible');
    overlay().setAttribute('aria-hidden', 'false');
    document.body.classList.add('review-open');
    setTimeout(() => document.getElementById('reviewerName')?.focus(), 0);
  }

  function updateDependentPI(kind, index, sos) {
    const item = kind === 'existing' ? state.existing[index] : state.added[index];
    item.sos = sos;
    const allowed = piChoices(item);
    item.pis = item.pis.filter(pi => allowed.includes(pi));
    const select = content().querySelector(`[data-${kind}-pi="${index}"]`);
    select.innerHTML = options(allowed, item.pis);
  }

  function setError(key, message, input) {
    const el = content().querySelector(`[data-error="${key}"]`);
    if (el) el.textContent = message;
    if (input) input.classList.toggle('review-invalid', Boolean(message));
  }

  function validate() {
    let valid = true;
    const reviewer = document.getElementById('reviewerName');
    state.reviewer = reviewer.value.trim();
    setError('reviewer', state.reviewer ? '' : 'Reviewer name is required.', reviewer);
    valid = Boolean(state.reviewer);
    state.existing.forEach((item, index) => {
      if (item.action === 'no-change') return;
      const justification = content().querySelector(`[data-existing-justification="${index}"]`);
      item.justification = justification.value.trim();
      setError(`existing-${index}-justification`, item.justification ? '' : 'Comment / Justification is required.', justification);
      valid = valid && Boolean(item.justification);
      if (item.action === 'omit') return;
      const text = content().querySelector(`[data-existing-text="${index}"]`);
      const so = content().querySelector(`[data-existing-so="${index}"]`);
      const pi = content().querySelector(`[data-existing-pi="${index}"]`);
      item.proposedText = text.value.trim(); item.sos = [...so.selectedOptions].map(x => x.value); item.pis = [...pi.selectedOptions].map(x => x.value);
      setError(`existing-${index}-text`, item.proposedText ? '' : 'Proposed CLO text is required.', text);
      // a CLO recorded without a mapping may keep none; a domain change must not force one
      const soMissing = !item.sos.length && (item.source.mapped_sos || []).length > 0;
      const piMissing = !item.pis.length && (item.source.pi_codes || []).length > 0;
      setError(`existing-${index}-so`, soMissing ? 'Select an SO.' : '', so);
      setError(`existing-${index}-pi`, piMissing ? 'Select a PI.' : '', pi);
      valid = valid && Boolean(item.proposedText) && !soMissing && !piMissing;
    });
    state.added.forEach((item, index) => {
      const text = content().querySelector(`[data-new-text="${index}"]`);
      const so = content().querySelector(`[data-new-so="${index}"]`);
      const pi = content().querySelector(`[data-new-pi="${index}"]`);
      const justification = content().querySelector(`[data-new-justification="${index}"]`);
      item.proposedText = text.value.trim(); item.sos = [...so.selectedOptions].map(x => x.value); item.pis = [...pi.selectedOptions].map(x => x.value); item.justification = justification.value.trim();
      const domain = content().querySelector(`[data-new-domain="${index}"]`);
      setError(`new-${index}-domain`, item.domain ? '' : 'Select the NQF domain.', domain);
      valid = valid && Boolean(item.domain);
      setError(`new-${index}-text`, item.proposedText ? '' : 'Proposed CLO text is required.', text);
      setError(`new-${index}-so`, item.sos.length ? '' : 'Select an SO.', so);
      setError(`new-${index}-pi`, item.pis.length ? '' : 'Select a PI.', pi);
      setError(`new-${index}-justification`, item.justification ? '' : 'Comment / Justification is required.', justification);
      valid = valid && Boolean(item.proposedText && item.sos.length && item.pis.length && item.justification);
    });
    const overflow = numbering().overflow;
    if (overflow.length) {
      setStatus(`More than nine CLOs are proposed in ${overflow.join(', ')}; CLO numbers above x.9 cannot be recorded.`);
      valid = false;
    }
    if (!valid) content().querySelector('.review-invalid')?.focus();
    return valid;
  }

  function sanitize(value) { return value.trim().replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, ''); }

  function generatePDF() {
    if (!validate()) return;
    if (!window.jspdf?.jsPDF || typeof window.jspdf.jsPDF.API.autoTable !== 'function') { setError('reviewer', 'PDF generation dependencies are unavailable. Refresh while connected and try again.'); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const width = doc.internal.pageSize.getWidth(), height = doc.internal.pageSize.getHeight(), margin = 15;
    const blue = [20,61,102], orange = [242,162,58];
    const footer = data => { const page = doc.internal.getCurrentPageInfo().pageNumber; doc.setFillColor(...blue); doc.rect(0,height-10,width,10,'F'); doc.setTextColor(255); doc.setFontSize(8); doc.text('PSU Curriculum Intelligence Portal',margin,height-4); doc.text(`Page ${page}`,width-margin-12,height-4); };
    doc.setFillColor(...blue); doc.rect(0,0,width,24,'F'); doc.setFillColor(...orange); doc.rect(0,24,width,2,'F');
    doc.setTextColor(255); doc.setFont('helvetica','bold'); doc.setFontSize(17); doc.text('CLO Review Report',margin,15);
    doc.setTextColor(25); doc.setFontSize(15); doc.text(`${state.course.code} — ${state.course.title}`,margin,37);
    doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.setTextColor(80);
    const placement = state.course.academicYear && state.course.academicLevel && state.course.academicYear !== '0' && state.course.academicLevel !== '0' ? `Year ${state.course.academicYear} / Level ${state.course.academicLevel}` : 'Academic placement: N/A';
    const meta = [`Credits: ${state.course.credits || 'N/A'}`,`Type: ${state.course.re || 'N/A'}`,placement,`Reviewer: ${state.reviewer}`,`Review Date: ${state.reviewDate}`];
    doc.text(meta,margin,44);
    doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.setTextColor(...blue); doc.text('Existing CLO Review',margin,67);
    const numbers = numbering();
    const rows = state.existing.map((item, i) => {
      const action = (item.action === 'no-change' ? 'NO CHANGE' : item.action.toUpperCase()) + (domainChanged(item) ? '\nDOMAIN CHANGE' : '');
      const renumbered = item.action !== 'omit' && numbers.existing[i] !== cloNo(item.source.clo_number);
      const methodChange = methodsChanged(item);
      const currentMethods = methodChange ? `\nCurrent Teaching Strategies: ${(item.source.teaching_strategy || []).join('; ') || 'None'}\nCurrent Assessment Methods: ${(item.source.assessment_methods || []).join('; ') || 'None'}` : '';
      const proposedMethods = methodChange ? `\nProposed Teaching Strategies: ${item.teachingStrategies.join('; ') || 'None'}\nProposed Assessment Methods: ${item.assessmentMethods.join('; ') || 'None'}` : '';
      const current = `Current CLO: ${item.source.clo_text}\nCurrent NQF Domain: ${domainLabel(item.source.nqf_domain)}\nCurrent SO: ${(item.source.mapped_sos || []).join(', ') || 'None'}\nCurrent PI: ${(item.source.pi_codes || []).join(', ') || 'None'}${currentMethods}`;
      const proposed = item.action === 'modify' ? `Proposed CLO: ${item.proposedText}\nSuggested CLO No.: ${numbers.existing[i]}\nProposed NQF Domain: ${domainLabel(item.domain)}${domainChanged(item) ? `\n${changeNotes(item, numbers.existing[i])[0].toUpperCase()}` : ''}\nProposed SO: ${item.sos.join(', ')}\nProposed PI: ${item.pis.join(', ')}${proposedMethods}\nComment / Justification: ${item.justification}` : (item.action === 'omit' ? `Proposed Action: OMIT\nComment / Justification: ${item.justification}` : `Proposed Action: NO CHANGE${renumbered ? `\nSuggested CLO No.: ${numbers.existing[i]} (renumbered)` : ''}`);
      return [cloNo(item.source.clo_number), current, action, proposed];
    });
    doc.autoTable({ startY: 71, head: [['CLO','Current Approved CLO / Mapping','Proposed Action','Proposal Details']], body: rows, rowPageBreak:'avoid', margin:{left:margin,right:margin,bottom:15}, styles:{fontSize:8,cellPadding:3,lineColor:[205,210,218],lineWidth:.25,overflow:'linebreak'}, headStyles:{fillColor:blue,textColor:255}, columnStyles:{0:{cellWidth:14,fontStyle:'bold'},2:{cellWidth:27,fontStyle:'bold'},3:{cellWidth:55}}, alternateRowStyles:{fillColor:[244,247,250]} });
    let y = doc.lastAutoTable.finalY + 10;
    if (y > height - 40) { doc.addPage(); y = 20; }
    doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.setTextColor(...blue); doc.text('Proposed New CLOs',margin,y);
    if (state.added.length) {
      doc.autoTable({ startY:y+4, head:[['Suggested No.','NQF Domain','Proposed CLO Wording','SO','PI','Comment / Justification']], body:state.added.map((item,index)=>[numbers.added[index],domainLabel(item.domain),`${item.proposedText}\nTeaching Strategies: ${item.teachingStrategies.join('; ') || 'None'}\nAssessment Methods: ${item.assessmentMethods.join('; ') || 'None'}`,item.sos.join(', '),item.pis.join(', '),item.justification]), rowPageBreak:'avoid', margin:{left:margin,right:margin,bottom:15}, styles:{fontSize:8.5,cellPadding:3,lineColor:[205,210,218],lineWidth:.25,overflow:'linebreak'}, headStyles:{fillColor:blue,textColor:255}, columnStyles:{0:{cellWidth:21,fontStyle:'bold'},1:{cellWidth:27},3:{cellWidth:14},4:{cellWidth:18},5:{cellWidth:40}}, alternateRowStyles:{fillColor:[244,247,250]} });
    } else { doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.setTextColor(80); doc.text('No new CLOs proposed.',margin,y+7); }
    y = (state.added.length ? doc.lastAutoTable.finalY : y + 7) + 10;
    if (y > height - 45) { doc.addPage(); y = 20; }
    doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.setTextColor(...blue); doc.text('NQF Domains and Numbering: Before and After',margin,y);
    doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(80);
    const note = doc.splitTextToSize('All entries are proposals for Curriculum Committee review; the active curriculum is unchanged. SO and PI mappings are those selected by the reviewer and do not change automatically with the NQF domain.', width - 2 * margin);
    doc.text(note, margin, y + 5);
    doc.autoTable({ startY:y + 6 + note.length * 4, head:[['Current CLO','Current Domain','Proposed CLO','Proposed Domain','Change']], body:comparisonRows(), rowPageBreak:'avoid', margin:{left:margin,right:margin,bottom:15}, styles:{fontSize:8.5,cellPadding:2.5,lineColor:[205,210,218],lineWidth:.25,overflow:'linebreak'}, headStyles:{fillColor:blue,textColor:255}, columnStyles:{0:{cellWidth:18},1:{cellWidth:34},2:{cellWidth:20},3:{cellWidth:34}}, alternateRowStyles:{fillColor:[244,247,250]} });
    const pages = doc.internal.getNumberOfPages(); for (let page=1; page<=pages; page++){ doc.setPage(page); footer(); }
    const parts = [sanitize(state.course.code), 'CLO_Review']; if (state.reviewer) parts.push(sanitize(state.reviewer)); parts.push(state.reviewDate);
    doc.save(parts.filter(Boolean).join('_') + '.pdf');
  }

  /* ---------- saved review data ----------
   * A review is kept only when the reviewer saves it to a file; the same file is what the committee receives and what
   * reopens the form. Field names follow the curriculum JSON. */
  const SCHEMA = 'cip-clo-review';
  const outcomeFields = clo => ({ clo_number: cloNo(clo.clo_number), nqf_domain: clo.nqf_domain, clo_text: clo.clo_text || '',
    mapped_sos: [...(clo.mapped_sos || [])], pi_codes: [...(clo.pi_codes || [])],
    teaching_strategy: [...(clo.teaching_strategy || [])], assessment_methods: [...(clo.assessment_methods || [])] });
  const proposedFields = (item, number) => ({ clo_number: number || null, nqf_domain: item.domain || null, clo_text: item.proposedText,
    mapped_sos: [...item.sos], pi_codes: [...item.pis], teaching_strategy: [...item.teachingStrategies], assessment_methods: [...item.assessmentMethods] });

  function buildRecord() {
    const numbers = numbering();
    return {
      schema: SCHEMA, version: 1, status: 'Proposed - requires Curriculum Committee review',
      course_code: window.cloReviewContext.raw.course_code, course_title: state.course.title,
      reviewer: document.getElementById('reviewerName').value.trim(), review_date: state.reviewDate,
      existing: state.existing.map((item, i) => ({
        current: outcomeFields(item.source), action: item.action,
        proposed: item.action === 'omit' ? null : proposedFields(item, numbers.existing[i]),
        domain_changed: domainChanged(item), renumbered: item.action !== 'omit' && numbers.existing[i] !== cloNo(item.source.clo_number),
        justification: item.justification
      })),
      new: state.added.map((item, i) => ({ proposed: proposedFields(item, numbers.added[i]), justification: item.justification }))
    };
  }

  const strings = value => (Array.isArray(value) ? value.filter(x => typeof x === 'string') : []);

  /** Refill the form from a saved record. Older or partial records keep whatever they carry; nothing else is assumed. */
  function applyRecord(record) {
    if (!record || record.schema !== SCHEMA || !Array.isArray(record.existing)) throw new Error('this is not a saved CLO review');
    const code = window.cloReviewContext.raw.course_code;
    if (record.course_code !== code) throw new Error(`this review is for ${record.course_code}; open that course first`);
    const next = freshState(), notes = [], used = new Set();
    const find = test => next.existing.findIndex((item, i) => !used.has(i) && test(item.source));
    record.existing.forEach(entry => {
      const was = entry.current || {};
      let at = find(c => cloNo(c.clo_number) === cloNo(was.clo_number) && (c.clo_text || '') === was.clo_text);
      if (at < 0) at = find(c => (c.clo_text || '') === was.clo_text);
      const reworded = at < 0;
      if (at < 0) at = find(c => cloNo(c.clo_number) === cloNo(was.clo_number));
      const action = ['modify', 'omit'].includes(entry.action) ? entry.action : 'no-change';
      if (at < 0) {
        if (action !== 'no-change') notes.push(`CLO ${cloNo(was.clo_number)} is no longer in the curriculum; its saved proposal was not loaded: ${entry.proposed?.clo_text || action}`);
        return;
      }
      used.add(at);
      const item = next.existing[at], proposed = entry.proposed || {};
      if (action === 'no-change') return;
      if (reworded) notes.push(`CLO ${cloNo(was.clo_number)} has been reworded since this review was saved; check the proposal against the current wording.`);
      item.action = action;
      item.justification = String(entry.justification || '');
      if (action !== 'modify') return;
      if (typeof proposed.clo_text === 'string') item.proposedText = proposed.clo_text;
      if (knownDomain(proposed.nqf_domain)) item.domain = proposed.nqf_domain;
      if (Array.isArray(proposed.mapped_sos)) item.sos = strings(proposed.mapped_sos).filter(so => so in next.mappings);
      if (Array.isArray(proposed.pi_codes)) item.pis = strings(proposed.pi_codes).filter(pi => item.sos.some(so => next.mappings[so].includes(pi)));
      if (Array.isArray(proposed.teaching_strategy)) item.teachingStrategies = strings(proposed.teaching_strategy);
      if (Array.isArray(proposed.assessment_methods)) item.assessmentMethods = strings(proposed.assessment_methods);
    });
    (Array.isArray(record.new) ? record.new : []).forEach(entry => {
      const proposed = entry.proposed || entry;
      const sos = strings(proposed.mapped_sos).filter(so => so in next.mappings);
      next.added.push({ id: next.nextId++, domain: knownDomain(proposed.nqf_domain) ? proposed.nqf_domain : '', proposedText: String(proposed.clo_text || ''),
        sos, pis: strings(proposed.pi_codes).filter(pi => sos.some(so => next.mappings[so].includes(pi))), justification: String(entry.justification || ''),
        teachingStrategies: strings(proposed.teaching_strategy), assessmentMethods: strings(proposed.assessment_methods) });
    });
    next.reviewer = String(record.reviewer || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(record.review_date)) next.reviewDate = record.review_date;
    next.notice = ['Saved review opened.', ...notes].join(' ');
    state = next;
    render();
  }

  function setStatus(message) { const el = document.getElementById('reviewStatus'); if (el) el.textContent = message; }

  function saveReviewData() {
    const record = buildRecord();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }));
    link.download = [sanitize(record.course_code), 'CLO_Review', sanitize(record.reviewer), record.review_date].filter(Boolean).join('_') + '.json';
    link.hidden = true;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setStatus('Review data saved to a file. Use Open Saved Review to continue it.');
  }

  async function openReviewData(input) {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    const entered = state.added.length || state.existing.some(item => item.action !== 'no-change');
    if (entered && !confirm('Replace the proposals now in the form with the saved review?')) return;
    try { applyRecord(JSON.parse(await file.text())); }
    catch (error) { setStatus(`Could not open the saved review: ${error instanceof SyntaxError ? 'the file is not valid JSON' : error.message}.`); }
  }

  window.addEventListener('open-clo-review', openReview);
  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('cloReviewClose').addEventListener('click', closeReview);
    overlay().addEventListener('click', event => { if (event.target === overlay()) closeReview(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && overlay().classList.contains('visible')) closeReview(); });
    content().addEventListener('input', event => { if (event.target.id === 'reviewerName') state.reviewer = event.target.value; const ex=event.target.dataset.existingText, nw=event.target.dataset.newText, exj=event.target.dataset.existingJustification, nwj=event.target.dataset.newJustification; if(ex!==undefined) state.existing[+ex].proposedText=event.target.value; if(nw!==undefined) state.added[+nw].proposedText=event.target.value; if(exj!==undefined) state.existing[+exj].justification=event.target.value; if(nwj!==undefined) state.added[+nwj].justification=event.target.value; if(ex!==undefined) refreshComparison(); });
    content().addEventListener('change', event => {
      if(event.target.id==='openReviewData'){ openReviewData(event.target); return; }
      const newDomain=event.target.dataset.newDomain;
      if(newDomain!==undefined){ state.reviewer=document.getElementById('reviewerName').value; state.added[+newDomain].domain=event.target.value; render(); content().querySelector(`[data-new-domain="${newDomain}"]`).focus(); return; }
      const domainIndex=event.target.dataset.existingDomain;
      if(domainIndex!==undefined){
        state.reviewer=document.getElementById('reviewerName').value;
        const item=state.existing[+domainIndex]; item.domain=event.target.value;
        if(item.domain!==item.source.nqf_domain && item.action==='no-change'){ item.action='modify'; item.methodAutoModify=true; }
        else if(item.methodAutoModify && !methodsChanged(item) && !otherProposalChanged(item)){ item.action='no-change'; item.methodAutoModify=false; }
        render(); content().querySelector(`[data-existing-domain="${domainIndex}"]`).focus(); return;
      }
      const action=event.target.dataset.existingAction; if(action!==undefined){ state.reviewer=document.getElementById('reviewerName').value; const item=state.existing[+action]; item.action=event.target.value; item.methodAutoModify=false; if(event.target.value!=='modify') item.domain=item.source.nqf_domain; if(event.target.value==='no-change'){ item.teachingStrategies=[...(item.source.teaching_strategy||[])]; item.assessmentMethods=[...(item.source.assessment_methods||[])]; } render(); return; }
      const methodKind=event.target.dataset.methodKind, methodIndex=event.target.dataset.methodIndex, methodField=event.target.dataset.methodField;
      if(methodKind!==undefined && methodIndex!==undefined && methodField!==undefined){
        const item=methodKind==='existing'?state.existing[+methodIndex]:state.added[+methodIndex];
        const selector=`[data-method-kind="${methodKind}"][data-method-index="${methodIndex}"][data-method-field="${methodField}"]:checked`;
        const selected=[...content().querySelectorAll(selector)].map(input=>input.value);
        if(methodField==='teaching') item.teachingStrategies=selected; else item.assessmentMethods=selected;
        if(methodKind==='existing'){
          if(methodsChanged(item) && item.action==='no-change'){ item.action='modify'; item.methodAutoModify=true; state.reviewer=document.getElementById('reviewerName').value; render(); }
          else if(!methodsChanged(item) && item.methodAutoModify && !otherProposalChanged(item)){ item.action='no-change'; item.methodAutoModify=false; state.reviewer=document.getElementById('reviewerName').value; render(); }
        }
        return;
      }
      for (const kind of ['existing','new']) { const so=event.target.dataset[`${kind}So`], pi=event.target.dataset[`${kind}Pi`]; if(so!==undefined) updateDependentPI(kind,+so,[...event.target.selectedOptions].map(x=>x.value)); if(pi!==undefined) (kind==='existing'?state.existing[+pi]:state.added[+pi]).pis=[...event.target.selectedOptions].map(x=>x.value); }
    });
    content().addEventListener('click', event => {
      if(event.target.id==='addNewClo'){ state.reviewer=document.getElementById('reviewerName').value; state.added.push({id:state.nextId++,domain:'',proposedText:'',sos:[],pis:[],justification:'',teachingStrategies:[],assessmentMethods:[]}); render(); }
      const remove=event.target.dataset.removeNew; if(remove!==undefined){ state.reviewer=document.getElementById('reviewerName').value; state.added.splice(+remove,1); render(); }
      if(event.target.id==='generateReviewPdf') generatePDF();
      if(event.target.id==='saveReviewData') saveReviewData();
    });
  });
})();
