/* Course Syllabus Generator: page logic. Curriculum data is read from the active curriculum JSON; semester details are kept
   separately (browser storage, keyed by course code and academic term) and are never written into the curriculum. */
document.addEventListener('DOMContentLoaded', async () => {
  const G = window.psuSyllabusGenerator, esc = portal.esc, $ = byId;
  const STORE = 'cip.syllabus.v1', LAST_TERM = 'cip.syllabus.lastTerm';
  const TEMPLATE = '../templates/PSU-Course-Syllabus-Template.docx';
  let data, course, config, suggestions = null;
  const open = new Set([1]);
  let shown = [];
  const SECTIONS = ['Course and instructor information', 'Curriculum information (read-only)', 'Weekly teaching schedule', 'Assessment schedule', 'Course requirements and policies'];

  const status = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'error' : ''; };
  const readStore = () => { try { const v = JSON.parse(localStorage.getItem(STORE) || 'null'); return v && v.records ? v : { version: 1, records: {} }; } catch (e) { return { version: 1, records: {} }; } };
  const keyFor = () => `${course.course_code}|${config ? config.term : $('term').value.trim()}`;

  try {
    data = await portal.loadJSON('../data/ee_curriculum.json');
  } catch (e) {
    $('main').innerHTML = '<div class="alert">The curriculum data could not be loaded.</div>';
    return;
  }
  // suggested topic-CLO ticks; without the file the page works as before, with nothing pre-ticked
  try { suggestions = await portal.loadJSON('../data/topic_clo_suggestions.json'); } catch (e) { suggestions = null; }
  const courses = data.curriculum.courses || [];
  const wanted = portal.getParam('course');
  course = courses.find(c => c.course_code === wanted) || courses[0];
  $('courseSelect').innerHTML = courses.map(c => `<option value="${esc(c.course_code)}">${esc(c.course_code)} — ${esc(c.course_title)}</option>`).join('');
  $('courseSelect').value = course.course_code;

  /* ---------- configuration store ---------- */
  /** Rows of a draft saved by the earlier 16-week form become schedule rows, so nothing the instructor typed is lost. */
  const fromWeeks = weekly => (weekly || []).map((w, i) => Object.assign(G.blankTopic(), { weeks: String(i + 1), title: w.topic || '', hours: w.hours || '', clos: w.clos || [], tasks: w.tasks || '' }))
    .filter((r, i) => { const w = weekly[i]; return w.topic || w.hours || w.tasks || (w.clos || []).length; });
  function load() {
    const term = $('term').value.trim();
    const saved = readStore().records[`${course.course_code}|${term}`];
    config = Object.assign(G.defaultConfig(course, term), saved || {});
    // a saved schedule is always loaded as saved; only a new one is filled from the curriculum
    if (!saved || !Array.isArray(saved.topics)) {
      const old = saved && saved.schedule_source !== 'suggested' ? fromWeeks(saved.weekly) : [];
      config.topics = old.length ? old : G.suggestSchedule(course, config.teaching_weeks, suggestions);
      config.schedule_source = old.length ? 'custom' : 'curriculum';
    }
    config.topics = config.topics.map(r => Object.assign(G.blankTopic(), r, { clos: Array.isArray(r.clos) ? r.clos : [] }));
    delete config.weekly;
  }
  function resetSchedule() {
    config.topics = G.suggestSchedule(course, config.teaching_weeks, suggestions);
    config.schedule_source = 'curriculum';
    config.curriculum = G.curriculumSnapshot(course);
    save(); render(); status('The schedule was reset to the curriculum topics.');
  }
  function save() {
    // each part of the snapshot is refreshed only when nothing is waiting for review, so a change is never absorbed silently
    const now = G.curriculumSnapshot(course);
    config.curriculum = config.curriculum || { clos: [] };
    if (!G.staleReferences(config, course).length) config.curriculum.clos = now.clos;
    if (!G.topicChanges(config, course).length) config.curriculum.topics = now.topics;
    try {
      const store = readStore();
      store.records[keyFor()] = config;
      localStorage.setItem(STORE, JSON.stringify(store));
      localStorage.setItem(LAST_TERM, config.term);
      return true;
    } catch (e) { status('Semester details could not be saved in this browser; use Export to keep them.', true); return false; }
  }

  /* ---------- rendering ---------- */
  const methods = values => (values && values.length ? values.map(esc).join('; ') : '<span class="muted">Not specified in CIP</span>');
  const indicators = () => (data.abet || {}).performance_indicators || {};
  /** One line per mapped SO, in the same order in both columns. */
  const mappingHtml = (clo, key) => G.outcomeMapping(clo, indicators()).map(g => esc((key === 'so' ? g.so : g.pis.join(', ')) || '\u2014')).join('<br>');
  function readonlyHtml() {
    const rows = [
      ['Course', `${course.course_code} — ${course.course_title}`], ['Credit hours', course.credit_hours],
      ['Pre-requisite', course.prerequisite_text || (course.prerequisites || []).join(', ') || 'None'],
      ['Co-requisite', course.corequisite_text || (course.corequisites || []).join(', ') || 'None'],
      ['Program mission', (data.program_identity || {}).mission || ''], ['Course description', course.course_description || 'Not available in CIP']
    ].map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
    const clos = (course.clos || []).map(c => `<tr><td data-h="CLO">${esc(G.cloCode(c.clo_number))}</td><td data-h="Domain">${esc(c.nqf_domain)}</td><td data-h="Outcome">${esc(c.clo_text)}</td><td data-h="SO">${mappingHtml(c, 'so')}</td><td data-h="PI">${mappingHtml(c, 'pis')}</td><td data-h="Teaching">${methods(c.teaching_strategy)}</td><td data-h="Assessment">${methods(c.assessment_methods)}</td></tr>`).join('');
    const books = [...(course.textbooks || []), ...(course.references || [])].map(t => `<li>${esc(t)}</li>`).join('');
    return `<table class="syl-table syl-readonly"><tbody>${rows}</tbody></table>
      <h3>Course learning outcomes</h3><div class="table-wrap"><table class="syl-table"><thead><tr><th>CLO</th><th>Domain</th><th>Outcome</th><th>SO</th><th>PI</th><th>Teaching strategies</th><th>Assessment methods</th></tr></thead><tbody>${clos}</tbody></table></div>
      <h3>Textbook and references</h3><ul>${books || '<li class="muted">None recorded</li>'}</ul>`;
  }
  const field = (name, label, attrs) => `<label>${esc(label)}<input class="input" data-f="${name}" autocomplete="off" value="${esc(config[name] || '')}" ${attrs || ''}></label>`;
  const choice = (name, label, options) => `<label>${esc(label)}<select class="select" data-f="${name}">${options.map(([v, t]) => `<option value="${esc(v)}"${config[name] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const area = (name, label) => `<label class="syl-block">${esc(label)}<textarea data-f="${name}">${esc(config[name] || '')}</textarea></label>`;

  function courseHtml() {
    return `<p class="syl-course"><strong>${esc(course.course_code)}</strong> ${esc(course.course_title)}</p><div class="syl-grid">
      ${choice('semester', 'Semester', [['', 'Not set'], ['First', 'First'], ['Second', 'Second'], ['Summer', 'Summer']])}
      ${field('year_from', 'Academic year from', 'inputmode="numeric" placeholder="20__"')}${field('year_to', 'Academic year to', 'inputmode="numeric" placeholder="20__"')}
      ${field('department', 'College / Department (page header)')}${field('instructor', 'Instructor name')}${field('email', 'Instructor email', 'type="email"')}
      ${field('office', 'Office location')}${field('office_hours', 'Scheduled office hours')}${field('location', 'Classroom or course location')}
      ${choice('delivery', 'On campus or online', [['', 'Not set'], ['On campus', 'On campus'], ['Online', 'Online'], ['On campus and online', 'On campus and online']])}
    </div>`;
  }

  function policiesHtml() {
    return `<div class="syl-grid">
      ${choice('mission_source', 'Mission statement', [['program', 'Program mission (from CIP)'], ['psu', 'PSU mission (course serves programs outside the College)']])}
      ${field('attendance_hours', 'Absence hours that result in a DN', 'inputmode="numeric"')}
    </div>
    ${area('psu_mission', 'PSU mission statement (used only when selected above; paste the official text)')}
    ${area('requirements', 'V. Course requirements')}
    ${area('extra_textbooks', 'VII-A. Additional textbooks (one per line, added after those in CIP)')}${area('extra_references', 'VII-A. Additional references (one per line)')}
    ${area('facilities', 'VII-B. Facilities required')}${area('homework_policy', 'VIII. Homework submission policy')}${area('assumptions', 'IX. My assumptions (optional)')}
    <label class="syl-check"><input type="checkbox" data-f="include_guidance"${config.include_guidance ? ' checked' : ''}> Include the template's notes to authors (removed by default; institutional policy text is always kept)</label>`;
  }

  function weeklyHtml() {
    const codes = (course.clos || []).map(c => G.cloCode(c.clo_number));
    const catalogue = course.course_topics || [];
    const canAllocate = !!G.allocateWeeks(G.suggestSchedule(course, config.teaching_weeks), config.teaching_weeks);
    const suggested = G.suggestSchedule(course, config.teaching_weeks, suggestions).some(r => r.clos.length)
      || config.topics.some(r => G.suggestedClos(course, r.title, suggestions).length);
    const intro = !catalogue.length ? 'No curriculum-derived schedule is available: CIP records no course topics for this course. Add your own topics.'
      : (canAllocate ? 'Filled from the curriculum: one row per topic, with suggested weeks.' : 'Filled from the curriculum topics. CIP does not record contact hours for all of them, so no weeks are suggested.')
        + (suggested ? ' CLO alignment starts from a suggestion to check: it is not an approved mapping. Every field is yours to change.'
          : ' Every field is yours to change; CLO alignment and student tasks are yours to choose.');
    const input = (row, i, key, label, extra) => `<input class="input" data-t="${key}" aria-label="Row ${i + 1} ${label}" value="${esc(row[key])}" ${extra || ''}>`;
    const rows = config.topics.map((r, i) => `<tr data-row="${i}">
      <td class="w-weeks" data-h="Week(s)">${input(r, i, 'weeks', 'weeks')}</td>
      <td class="w-no" data-h="Topic no.">${input(r, i, 'number', 'topic number')}</td>
      <td class="w-topic" data-h="Course topic"><textarea data-t="title" aria-label="Row ${i + 1} course topic">${esc(r.title)}</textarea></td>
      <td class="w-hours" data-h="Contact hours">${input(r, i, 'hours', 'contact hours', 'inputmode="decimal"')}</td>
      <td class="w-clos" data-h="CLO alignment"><div class="syl-clos">${codes.map(code => `<label><input type="checkbox" data-clo="${code}"${r.clos.includes(code) ? ' checked' : ''}>${code}</label>`).join('')}</div></td>
      <td data-h="Student tasks"><textarea data-t="tasks" aria-label="Row ${i + 1} student tasks">${esc(r.tasks)}</textarea></td>
      <td class="w-actions"><div class="syl-move"><button type="button" class="btn" data-move="-1" aria-label="Move row ${i + 1} up"${i ? '' : ' disabled'}>&#8593;</button><button type="button" class="btn" data-move="1" aria-label="Move row ${i + 1} down"${i < config.topics.length - 1 ? '' : ' disabled'}>&#8595;</button><button type="button" class="btn" data-delete aria-label="Remove row ${i + 1}">Remove</button></div></td></tr>`).join('');
    return `<p class="muted">${intro}</p>
      <div class="syl-row syl-plan">${choice('teaching_weeks', 'Teaching weeks', [['14', '14'], ['15', '15'], ['16', '16']])}
        <button type="button" class="btn" id="recalcWeeks"${canAllocate ? '' : ' disabled'}>Recalculate Week Ranges</button>
        <button type="button" class="btn" id="resetTopics"${catalogue.length ? '' : ' disabled'}>Reset to Curriculum Topics</button>
        <button type="button" class="btn" id="resetClos"${suggested ? '' : ' disabled'}>Reset Suggested CLO Alignment</button></div>
      <div class="table-wrap"><table class="syl-table" id="schedule"><thead><tr><th class="w-weeks">Week(s)</th><th class="w-no">Topic No.</th><th>Course Topic</th><th class="w-hours">Contact Hours</th><th class="w-clos">CLO Alignment</th><th>Student Tasks</th><th class="w-actions"></th></tr></thead><tbody>${rows}</tbody></table></div>
      <button type="button" class="btn" id="addTopic">Add topic row</button>
      <p class="syl-total" id="hoursTotal"></p>`;
  }

  function assessmentHtml() {
    if (!config.assessments.length) config.assessments = Array.from({ length: 4 }, () => ({ task: '', week: '', percent: '' }));
    const rows = config.assessments.map((a, i) => `<tr data-row="${i}"><td class="w-week" data-h="Assessment">${i + 1}</td>
      <td data-h="Assessment task"><input class="input" data-a="task" aria-label="Assessment ${i + 1} task" value="${esc(a.task)}"></td>
      <td class="w-hours" data-h="Week due"><input class="input" data-a="week" inputmode="numeric" aria-label="Assessment ${i + 1} week due" value="${esc(a.week)}"></td>
      <td class="w-hours" data-h="Proportion %"><input class="input" data-a="percent" inputmode="decimal" aria-label="Assessment ${i + 1} percentage" value="${esc(a.percent)}"></td>
      <td class="w-hours"><button type="button" class="btn" data-remove="${i}" aria-label="Remove assessment ${i + 1}">Remove</button></td></tr>`).join('');
    return `<div class="table-wrap"><table class="syl-table" id="assessments"><thead><tr><th class="w-week">#</th><th>Assessment task</th><th class="w-hours">Week due</th><th class="w-hours">% of final</th><th class="w-hours"></th></tr></thead><tbody>${rows}</tbody></table></div>
      <button type="button" class="btn" id="addAssessment">Add assessment</button><p class="syl-total" id="percentTotal"></p>`;
  }

  function totals() {
    const hours = Number(config.topics.reduce((sum, r) => sum + (Number(r.hours) || 0), 0).toFixed(2));
    const planned = G.curriculumHours(course), gap = Number((hours - planned).toFixed(2));
    $('hoursTotal').textContent = planned
      ? `Your schedule: ${hours} contact hours · Curriculum: ${planned} · Difference: ${gap > 0 ? '+' : ''}${gap}${gap ? '. The totals differ; this is allowed and the syllabus can still be generated.' : ''}`
      : `Your schedule: ${hours} contact hours · The curriculum records no topic contact hours.`;
    $('hoursTotal').className = `syl-total${planned && gap ? ' bad' : ''}`;
    const entered = config.assessments.filter(a => String(a.percent).trim() !== '');
    const total = entered.reduce((s, a) => s + (Number(a.percent) || 0), 0);
    $('percentTotal').textContent = entered.length ? `Total: ${Number(total.toFixed(2))}% (must be 100%)` : 'No percentages entered yet.';
    $('percentTotal').className = `syl-total${entered.length && Math.abs(total - 100) > 0.001 ? ' bad' : ''}`;
    completion();
  }

  const issuesNow = () => G.finalIssues(config, course, data.program_identity);
  function completion() {
    const issues = issuesNow();
    SECTIONS.forEach((_, i) => {
      const count = issues.filter(x => x.section === i + 1).length, tag = $(`done${i + 1}`);
      tag.textContent = count ? `${count} ${i === 1 ? 'missing in CIP' : 'to complete'}` : 'Complete';
      tag.className = `syl-done${count ? '' : ' ok'}`;
    });
  }

  function renderStale() {
    const issues = G.staleReferences(config, course), box = $('stale');
    box.hidden = !issues.length;
    if (!issues.length) { box.innerHTML = ''; return; }
    const options = suggestion => `<option value="">Remove this reference</option>` + (course.clos || []).map(c => { const code = G.cloCode(c.clo_number); return `<option value="${code}"${code === suggestion ? ' selected' : ''}>CLO ${code} — ${esc(c.clo_text)}</option>`; }).join('');
    box.innerHTML = `<strong>The curriculum changed since this schedule was saved.</strong> Review each CLO reference; the syllabus cannot be generated until you do.<ul>${issues.map((s, i) => `<li data-issue="${i}" data-row="${s.row}" data-code="${esc(s.code)}">Row ${s.row}, CLO ${esc(s.code)} ${s.reason === 'missing' ? 'no longer exists' : 'now has different wording'}.${s.was ? ` Was: “${esc(s.was)}”.` : ''}${s.now ? ` Now: “${esc(s.now)}”.` : ''}<br>Use: <select class="select">${options(s.suggestion || (s.reason === 'changed' ? s.code : ''))}</select></li>`).join('')}</ul><button type="button" class="btn primary" id="resolveStale">Apply my choices</button>`;
  }

  function renderTopicChanges() {
    const changes = G.topicChanges(config, course), box = $('topicsChanged');
    box.hidden = !changes.length;
    box.innerHTML = changes.length ? `<strong>The curriculum topic list changed since this schedule was saved.</strong> Your schedule has not been altered.<ul>${changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul><div class="syl-row"><button type="button" class="btn primary" id="keepSchedule">Keep my schedule</button><button type="button" class="btn" id="resetFromChange">Reset to Curriculum Topics</button></div>` : '';
  }

  function render() {
    const bodies = [courseHtml(), readonlyHtml(), weeklyHtml(), assessmentHtml(), policiesHtml()];
    $('main').innerHTML = bodies.map((body, i) => `<details class="card syl-section" data-section="${i + 1}"${open.has(i + 1) ? ' open' : ''}><summary><span class="syl-name">${i + 1}. ${esc(SECTIONS[i])}</span><span class="syl-done" id="done${i + 1}"></span></summary><div class="syl-body">${body}</div></details>`).join('');
    $('backLink').href = `course-dashboard.html?course=${encodeURIComponent(course.course_code)}`;
    renderStale();
    renderTopicChanges();
    totals();
  }
  function reload(message) { load(); render(); status(message || ''); $('problems').innerHTML = ''; }

  const problemList = issues => issues.map((x, i) => `<li>${x.field ? `<button type="button" class="syl-jump" data-jump="${i}">${esc(x.message)}</button>` : esc(x.message)}</li>`).join('');
  function jump(index) {
    const issue = shown[index];
    if (!issue || !issue.field) return;
    if ($('preview').open) $('preview').close();
    const section = $('main').querySelector(`details[data-section="${issue.section}"]`);
    if (section && issue.field !== '#term') { section.open = true; open.add(issue.section); }
    const target = document.querySelector(issue.field);
    if (target) { target.scrollIntoView({ block: 'center' }); target.focus(); }
  }

  /* ---------- preview ---------- */
  function previewHtml() {
    const hl = text => `<mark>[${esc(text)}]</mark>`;
    const val = (text, missing) => (String(text == null ? '' : text).trim() ? esc(text).replace(/\n/g, '<br>') : hl(missing));
    const table = (head, rows, cls) => `<div class="table-wrap"><table class="syl-table ${cls || ''}">${head ? `<thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-h="${esc(head ? head[i] : '')}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    shown = issuesNow();
    const clos = course.clos || [];
    const joined = (domain, key) => { const items = [...new Set(clos.filter(c => c.nqf_domain === domain).flatMap(c => c[key] || []))]; return items.length ? items.map(esc).join('<br>') : 'Not applicable'; };
    const years = config.year_from && config.year_to ? `${config.year_from} - ${config.year_to}` : '';
    const books = (items, label) => (items.length ? `<h4>${label}</h4><ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : `<h4>${label}</h4><p>${hl('None entered')}</p>`);
    const entries = config.assessments.filter(a => String(a.task).trim() || String(a.week).trim() || String(a.percent).trim());
    const banner = shown.length ? `<div class="syl-missing"><strong>${shown.length} required item(s) missing for a final syllabus.</strong><ul>${problemList(shown)}</ul></div>` : '<p><span class="syl-done ok">All required items for a final syllabus are present.</span></p>';
    return `${banner}
      <p><strong>${val(config.department, 'College / Department')}</strong><br>${config.semester && years ? esc(`${config.semester} Semester ${years}`) : hl('Semester and academic year')}</p>
      ${table(null, [['Course', esc(`${course.course_code} — ${course.course_title}`)], ['Instructor', val(config.instructor, 'Instructor name')], ['Email', val(config.email, 'Instructor email')],
        ['Credit hours', esc(course.credit_hours)], ['Course location', val(config.location, 'Course location')], ['Office hours', val(config.office_hours, 'Office hours')], ['Office location', val(config.office, 'Office location')],
        ['Pre-requisite', esc(course.prerequisite_text || (course.prerequisites || []).join(', ') || 'None')], ['Co-requisite', esc(course.corequisite_text || (course.corequisites || []).join(', ') || 'None')], ['On campus or online', val(config.delivery, 'On campus or online')]], 'syl-readonly')}
      <h3>Mission Statement</h3><p>${val(config.mission_source === 'psu' ? config.psu_mission : (data.program_identity || {}).mission, 'Mission statement')}</p>
      <h3>I. Course Description</h3><p>${val(course.course_description, 'Course description')}</p>
      <h3>II. Course Learning Outcomes</h3>${table(['CLO', 'NQF Domain', 'Course Learning Outcomes', 'SO', 'Performance Indicator(s)'], clos.map(c => [esc(G.cloCode(c.clo_number)), esc(c.nqf_domain), esc(c.clo_text), mappingHtml(c, 'so'), mappingHtml(c, 'pis')]))}
      <h3>III. Weekly Course Schedule</h3>${config.topics.length ? table(['Week(s)', 'Topic No.', 'Unit / topic', 'CLOs', 'Student tasks', 'Hours'], config.topics.map(r => [val(r.weeks, 'Week(s)'), esc(r.number), val(r.title, 'Topic'), esc(r.clos.join(', ')), esc(r.tasks).replace(/\n/g, '<br>'), esc(r.hours)])) : `<p>${hl('No topics entered')}</p>`}
      <h3>IV. Student Assessment &amp; Teaching Strategies</h3>${table(['Domain', 'Assessment task', 'Teaching strategy'], G.DOMAINS.map(d => [d, joined(d, 'assessment_methods'), joined(d, 'teaching_strategy')]))}
      <h3>V. Course Requirements</h3><p>${val(config.requirements, 'Course requirements')}</p>
      <h3>VI. Schedule of Assessment</h3>${entries.length ? table(['#', 'Assessment task', 'Week due', 'Proportion'], entries.map((a, i) => [i + 1, val(a.task, 'Task'), String(a.week).trim() ? esc(`Week ${a.week}`) : hl('Week'), String(a.percent).trim() ? esc(`${a.percent}%`) : hl('%')])) : `<p>${hl('Assessments')}</p>`}
      <h3>VII. Learning Resources</h3>${books(G.textbooksOf(course, config), 'Required textbook(s)')}${books(G.referencesOf(course, config), 'References')}<h4>Facilities required</h4><p>${val(config.facilities, 'Facilities required')}</p>
      <h3>VIII. Classroom Policies</h3><p>Absence hours that result in a DN: ${val(config.attendance_hours, 'number of hours')}</p><p>Homework submission: ${val(config.homework_policy, 'Homework submission policy')}</p>
      <p class="muted">The university support services, classroom policies and AI usage table are copied from the official template into the Word file without changes; they are not repeated here.</p>
      <h3>IX. My Assumptions (Optional)</h3><p>${config.assumptions.trim() ? val(config.assumptions) : '<span class="muted">None</span>'}</p>`;
  }

  /* ---------- schedule actions ---------- */
  function confirmReset() {
    if (!confirm('Replace your customised topic schedule with the curriculum topics? Topic numbers, titles, order and contact hours are reloaded from the curriculum, week ranges are recalculated, student tasks are cleared, and CLO selections return to the suggested alignment where CIP has one.')) return;
    resetSchedule();
  }
  function resetClos() {
    if (!confirm('Replace the CLO selections with the suggested alignment? Rows with no suggestion (for example topics you renamed or added) keep their selections. Everything else is unchanged.')) return;
    const count = G.applySuggestions(config.topics, course, suggestions);
    config.schedule_source = 'custom';
    save(); render(); status(`Suggested CLO alignment applied to ${count} of ${config.topics.length} rows.`);
  }
  const weeksDiffer = labels => config.topics.some((r, i) => r.weeks !== labels[i]);
  function recalculate() {
    const labels = G.allocateWeeks(config.topics, config.teaching_weeks);
    if (!labels) { status('Week ranges cannot be calculated: every row needs a number of contact hours.', true); return; }
    if (weeksDiffer(labels) && !confirm('Replace the week ranges with calculated ones? Topics, contact hours, CLO selections and student tasks are kept.')) return;
    config.topics.forEach((r, i) => { r.weeks = labels[i]; });
    save(); render(); status('Week ranges recalculated.');
  }
  /** A different number of teaching weeks moves only the week ranges, and asks first if the instructor had changed them. */
  function changeWeeks(select) {
    const previous = config.teaching_weeks;
    const usable = !!G.allocateWeeks(G.suggestSchedule(course, select.value), select.value);
    const before = usable ? G.allocateWeeks(config.topics, previous) : null;
    const after = usable ? G.allocateWeeks(config.topics, select.value) : null;
    if (after && (!before || weeksDiffer(before)) && !confirm(`Recalculate the week ranges for ${select.value} teaching weeks? Your week assignments are replaced; everything else is kept.`)) { select.value = previous; return; }
    config.teaching_weeks = select.value;
    if (after) config.topics.forEach((r, i) => { r.weeks = after[i]; });
    save(); render();
    status(usable && !after ? 'Week ranges were not changed: every row needs a number of contact hours.' : '');
  }
  $('topicsChanged').addEventListener('click', e => {
    if (e.target.id === 'resetFromChange') confirmReset();
    if (e.target.id !== 'keepSchedule') return;
    config.curriculum.topics = G.curriculumSnapshot(course).topics;
    save(); render(); status('Your schedule was kept.');
  });

  /* ---------- events ---------- */
  $('courseSelect').addEventListener('change', e => {
    course = courses.find(c => c.course_code === e.target.value);
    const url = new URL(location.href); url.searchParams.set('course', course.course_code); history.replaceState(null, '', url);
    reload();
  });
  $('term').addEventListener('change', () => reload(''));
  $('main').addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f === 'teaching_weeks') { changeWeeks(t); return; }
    if (t.dataset.t || t.dataset.clo) config.schedule_source = 'custom';
    if (t.dataset.f) config[t.dataset.f] = t.type === 'checkbox' ? t.checked : t.value;
    else if (t.dataset.t) config.topics[t.closest('tr').dataset.row][t.dataset.t] = t.value;
    else if (t.dataset.a) config.assessments[t.closest('tr').dataset.row][t.dataset.a] = t.value;
    else if (t.dataset.clo) {
      const row = config.topics[t.closest('tr').dataset.row];
      row.clos = t.checked ? [...new Set([...row.clos, t.dataset.clo])].sort() : row.clos.filter(c => c !== t.dataset.clo);
    } else return;
    save(); totals();
  });
  $('main').addEventListener('toggle', e => {
    const n = Number(e.target.dataset.section);
    if (e.target.open) open.add(n); else open.delete(n);
  }, true);
  $('main').addEventListener('click', e => {
    const id = e.target.id, rowOf = () => Number(e.target.closest('tr').dataset.row);
    const changed = message => { config.schedule_source = 'custom'; save(); render(); status(message || ''); };
    if (id === 'resetTopics') { confirmReset(); return; }
    if (id === 'resetClos') { resetClos(); return; }
    if (id === 'recalcWeeks') { recalculate(); return; }
    if (id === 'addTopic') { config.topics.push(G.blankTopic()); changed(); return; }
    if (e.target.dataset.move !== undefined) {
      const i = rowOf(), j = i + Number(e.target.dataset.move);
      [config.topics[i], config.topics[j]] = [config.topics[j], config.topics[i]];
      changed(); return;
    }
    if (e.target.dataset.delete !== undefined) { config.topics.splice(rowOf(), 1); changed(); return; }
    if (e.target.id === 'addAssessment') { config.assessments.push({ task: '', week: '', percent: '' }); save(); render(); }
    else if (e.target.dataset.remove !== undefined) { config.assessments.splice(Number(e.target.dataset.remove), 1); save(); render(); }
  });
  $('stale').addEventListener('click', e => {
    if (e.target.id !== 'resolveStale') return;
    const moves = [...$('stale').querySelectorAll('li[data-issue]')].map(li => ({ row: Number(li.dataset.row) - 1, from: li.dataset.code, to: li.querySelector('select').value }));
    // apply per row from the old codes, so that swapped numbers cannot overwrite each other
    [...new Set(moves.map(m => m.row))].forEach(n => {
      const mine = moves.filter(m => m.row === n);
      const kept = config.topics[n].clos.filter(code => !mine.some(m => m.from === code));
      config.topics[n].clos = [...new Set([...kept, ...mine.map(m => m.to).filter(Boolean)])].sort();
    });
    config.curriculum.clos = G.curriculumSnapshot(course).clos;
    save(); render(); status('CLO references updated to the current curriculum.');
  });

  $('saveDraft').addEventListener('click', () => {
    if (save()) status(`Draft saved at ${new Date().toLocaleTimeString()} for ${course.course_code}, term ${config.term || '(none)'}. Changes are also saved automatically.`);
  });
  $('previewOpen').addEventListener('click', () => {
    $('previewBody').innerHTML = previewHtml();
    $('preview').showModal();
    $('preview').scrollTop = 0;
  });
  $('previewClose').addEventListener('click', () => $('preview').close());
  [$('previewBody'), $('problems')].forEach(box => box.addEventListener('click', e => {
    if (e.target.dataset.jump !== undefined) jump(Number(e.target.dataset.jump));
  }));

  $('generate').addEventListener('click', async () => {
    const button = $('generate'), mode = document.querySelector('input[name="mode"]:checked').value;
    button.disabled = true; status('Generating…'); $('problems').innerHTML = '';
    try {
      save();
      if (mode === 'final') {
        shown = issuesNow();
        if (shown.length) {
          $('problems').innerHTML = problemList(shown);
          throw new Error(`a final syllabus still needs ${shown.length} item(s), listed below. Choose Draft to download it with placeholders.`);
        }
      }
      const result = await G.generateDocxBlob(course, data.program_identity, config, TEMPLATE, mode, indicators());
      const link = document.createElement('a');
      link.href = URL.createObjectURL(result.blob); link.download = result.filename; link.hidden = true;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      status(`Downloaded ${result.filename}.${mode === 'draft' ? ' Highlighted [brackets] mark details still to be filled.' : ''}${result.warnings.length ? ` Note: ${result.warnings.join('; ')}.` : ''}`);
    } catch (error) {
      status(`Could not generate: ${error.message || 'unexpected error'}`, true);
    } finally { button.disabled = false; }
  });

  $('exportConfig').addEventListener('click', () => {
    save();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' }));
    link.download = `Syllabus_${course.course_code.replace(/\s+/g, '')}_T${config.term || 'unset'}.json`; link.hidden = true;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    status('Semester details exported.');
  });
  $('importConfig').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    let incoming;
    try { incoming = JSON.parse(await file.text()); } catch (x) { status('Import rejected: the file is not valid JSON.', true); return; }
    if (!incoming || incoming.schema !== G.CONFIG_SCHEMA || incoming.version !== 1) { status('Import rejected: not a CIP syllabus configuration.', true); return; }
    const target = courses.find(c => c.course_code === incoming.course_code);
    if (!target) { status(`Import rejected: course ${incoming.course_code} is not in this curriculum.`, true); return; }
    const store = readStore();
    if (store.records[`${incoming.course_code}|${incoming.term}`] && !confirm(`Replace the saved details of ${incoming.course_code}, term ${incoming.term || '(none)'}?`)) return;
    store.records[`${incoming.course_code}|${incoming.term}`] = incoming;
    try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (x) { status('The imported details could not be saved in this browser.', true); return; }
    course = target; $('courseSelect').value = course.course_code; $('term').value = incoming.term || '';
    reload('Semester details imported.');
  });
  $('resetConfig').addEventListener('click', () => {
    if (!confirm(`Clear the saved semester details of ${course.course_code}, term ${config.term || '(none)'}?`)) return;
    const store = readStore(); delete store.records[keyFor()];
    try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (x) { /* nothing stored */ }
    reload('Cleared.');
  });

  try { $('term').value = portal.getParam('term') || localStorage.getItem(LAST_TERM) || ''; } catch (e) { $('term').value = portal.getParam('term') || ''; }
  load(); render();
});
