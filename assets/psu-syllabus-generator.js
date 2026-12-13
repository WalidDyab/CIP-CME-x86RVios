/* PSU Institutional Course Syllabus generator (editable DOCX), independent of the NCAAA specification generator.
 *
 * The official template (templates/PSU-Course-Syllabus-Template.docx) is patched in place: values are inserted at anchors found by
 * the template's own headings and table headers; no institutional wording, table, style, header image or policy is rebuilt.
 * Curriculum data comes only from the course record of the active curriculum JSON; semester-specific data comes only from the
 * instructor's configuration. In a draft, anything not supplied becomes a highlighted, editable [placeholder]; a final syllabus is
 * refused until nothing is missing. Nothing is invented. */
(function (global) {
  'use strict';

  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const CONFIG_SCHEMA = 'cip-syllabus-config';
  const WEEKS = 16;
  const DOMAINS = ['Knowledge', 'Skills', 'Values'];
  const DEFAULT_DEPARTMENT = 'College of Engineering / Communications and Networks Engineering';

  class ValidationError extends Error { constructor(message) { super(message); this.name = 'ValidationError'; } }

  const clean = value => String(value == null ? '' : value).replace(/\r\n?/g, '\n').trim();
  const norm = value => clean(value).replace(/\s+/g, ' ');
  const list = value => (Array.isArray(value) ? value.map(norm).filter(Boolean) : []);
  const unique = values => [...new Set(values)];
  const cloCode = value => Number(value).toFixed(1);

  /* ---------- curriculum side ---------- */
  const catalogueTopics = course => (course.course_topics || []).map(t => ({
    number: String(t.topic_number == null ? '' : t.topic_number),
    title: String(t.topic_title == null ? '' : t.topic_title),
    hours: String(t.contact_hours == null ? '' : t.contact_hours)
  }));

  /** The CLOs and topics a saved configuration was written against; used to detect later curriculum changes. */
  function curriculumSnapshot(course) {
    return { clos: (course.clos || []).map(c => ({ code: cloCode(c.clo_number), text: norm(c.clo_text) })), topics: catalogueTopics(course) };
  }

  /** The department CIP's NCAAA specification uses for this EE program; other course prefixes are left for the instructor. */
  const defaultDepartment = course => (/^EE\b/.test(clean(course.course_code)) ? DEFAULT_DEPARTMENT : '');
  const blankTopic = () => ({ weeks: '', number: '', title: '', hours: '', clos: [], tasks: '' });
  const scheduleHasContent = rows => (rows || []).some(r => clean(r.weeks) || clean(r.number) || clean(r.title) || clean(r.hours) || clean(r.tasks) || (r.clos || []).length);
  const teachingWeeks = config => { const n = Number(config.teaching_weeks); return Number.isInteger(n) && n >= 1 && n <= WEEKS ? n : 15; };
  const lines = value => clean(value).split('\n').map(line => line.trim()).filter(Boolean);
  /** Catalogue books first, then any the instructor added for this semester. */
  const textbooksOf = (course, config) => [...list(course.textbooks), ...lines(config.extra_textbooks)];
  const referencesOf = (course, config) => [...list(course.references), ...lines(config.extra_references)];

  /* ---------- week allocation ----------
   * Each of the N teaching weeks holds T/N contact hours, T being the total of the rows. A topic whose cumulative hours end
   * at E finishes in week ceil(E*N/T) and starts in the week after the previous topic finished, so ranges never overlap and
   * leave no gaps. A topic that finishes in the same week as the one before it shares that single week. Hours are counted in
   * whole hundredths, so the rounding is exact. A row of zero hours takes the week in which it falls and claims none.
   * Returns null unless every row has a numeric number of hours and the total is above zero. */
  function allocateWeeks(rows, weeks) {
    const count = teachingWeeks({ teaching_weeks: weeks });
    if (!(rows || []).every(r => clean(r.hours) !== '' && Number(r.hours) >= 0)) return null;
    const units = rows.map(r => Math.round(Number(r.hours) * 100));
    const total = units.reduce((sum, u) => sum + u, 0);
    if (!total) return null;
    let done = 0, taken = 0;
    return units.map(u => {
      done += u;
      const last = Math.max(1, Math.min(count, Math.ceil(done * count / total)));
      const first = u ? Math.min(taken + 1, last) : last;
      if (u) taken = last;
      return first === last ? String(first) : `${first}\u2013${last}`;
    });
  }

  /* ---------- suggested topic-CLO alignment ----------
   * A topic's own `clos` in the curriculum wins. Otherwise data/topic_clo_suggestions.json is consulted, by exact topic
   * title, and only for CLOs whose wording is still the one the suggestion was reviewed against. Nothing else is inferred. */
  function suggestedClos(course, title, table) {
    const current = new Map(curriculumSnapshot(course).clos.map(c => [c.code, c.text]));
    const topic = (course.course_topics || []).find(t => String(t.topic_title) === title);
    if (topic && Array.isArray(topic.clos)) return topic.clos.map(cloCode).filter(code => current.has(code));
    const entry = table && table.courses && table.courses[course.course_code];
    const match = entry && (entry.topics || []).find(t => t.title === title);
    return match ? match.clos.filter(code => current.has(code) && current.get(code) === norm(entry.clos[code])) : [];
  }

  /** Put the suggestion on every row that has one; rows without one are left as they are. Returns how many had one. */
  function applySuggestions(rows, course, table) {
    let count = 0;
    (rows || []).forEach(row => {
      const clos = suggestedClos(course, row.title, table);
      if (clos.length) { row.clos = clos.slice().sort(); count += 1; }
    });
    return count;
  }

  /** One row per catalogue topic, exactly as recorded, with suggested weeks and CLO alignment where CIP has them. */
  function suggestSchedule(course, weeks, table) {
    const rows = catalogueTopics(course).map(t => Object.assign(blankTopic(), t));
    applySuggestions(rows, course, table);
    const labels = allocateWeeks(rows, weeks);
    if (labels) rows.forEach((row, i) => { row.weeks = labels[i]; });
    return rows;
  }

  /** "3", "1-2", "1\u20132, 5": every part must lie within the semester and run forwards. Blank is allowed. */
  function validWeeks(text) {
    if (!clean(text)) return true;
    return clean(text).split(',').every(part => {
      const m = part.trim().match(/^(\d+)(?:\s*[-\u2013\u2014]\s*(\d+))?$/);
      return !!m && Number(m[1]) >= 1 && Number(m[2] || m[1]) >= Number(m[1]) && Number(m[2] || m[1]) <= WEEKS;
    });
  }

  /** What differs between the catalogue topics a schedule was saved against and the current ones. */
  function topicChanges(config, course) {
    const then = config.curriculum && config.curriculum.topics;
    if (!then) return [];
    const now = catalogueTopics(course), used = new Set(), changes = [], order = [];
    const take = test => { const i = now.findIndex((t, n) => !used.has(n) && test(t)); if (i >= 0) used.add(i); return i; };
    const sameTitle = then.map(old => take(t => t.title === old.title));
    then.forEach((old, i) => {
      let at = sameTitle[i];
      if (at < 0) {
        at = take(t => t.number === old.number);
        if (at < 0) { changes.push(`Topic ${old.number} was removed: "${old.title}"`); return; }
        changes.push(`Topic ${old.number} title changed from "${old.title}" to "${now[at].title}"`);
      }
      order.push(at);
      if (now[at].number !== old.number) changes.push(`"${now[at].title}" is now topic ${now[at].number} (was ${old.number})`);
      if (now[at].hours !== old.hours) changes.push(`Topic ${now[at].number} contact hours changed from ${old.hours || 'none'} to ${now[at].hours || 'none'}`);
    });
    now.forEach((t, n) => { if (!used.has(n)) changes.push(`Topic ${t.number} was added: "${t.title}" (${t.hours} h)`); });
    if (order.some((at, i) => i && at < order[i - 1])) changes.push('The order of the topics changed');
    return changes;
  }

  function defaultConfig(course, term) {
    return {
      schema: CONFIG_SCHEMA, version: 1, course_code: course.course_code, term: term || '',
      curriculum: curriculumSnapshot(course),
      semester: '', year_from: '', year_to: '', department: defaultDepartment(course),
      instructor: norm(course.instructor), email: '', office: '', office_hours: '', location: '', delivery: '',
      mission_source: 'program', psu_mission: '', attendance_hours: '',
      teaching_weeks: '15', schedule_source: '', topics: [],
      assessments: [],
      requirements: '', facilities: '', homework_policy: '', assumptions: '', extra_textbooks: '', extra_references: '', include_guidance: false
    };
  }

  /** CLO codes used in a saved schedule that no longer mean what they meant when the schedule was saved. */
  function staleReferences(config, course) {
    const now = new Map(curriculumSnapshot(course).clos.map(c => [c.code, c.text]));
    const then = new Map(((config.curriculum && config.curriculum.clos) || []).map(c => [c.code, c.text]));
    const issues = [];
    (config.topics || []).forEach((row, index) => {
      (row.clos || []).forEach(code => {
        if (now.has(code) && now.get(code) === then.get(code)) return;
        const was = then.get(code) || '';
        const same = was ? [...now.entries()].find(([, text]) => text === was) : null;
        issues.push({ row: index + 1, code, reason: now.has(code) ? 'changed' : 'missing', was, now: now.get(code) || '', suggestion: same ? same[0] : '' });
      });
    });
    return issues;
  }

  const curriculumHours = course => Number(course.total_topic_contact_hours) || (course.course_topics || []).reduce((sum, t) => sum + (Number(t.contact_hours) || 0), 0);
  const assessmentRows = config => (config.assessments || []).filter(a => clean(a.task) || clean(a.week) || clean(a.percent));

  /** Everything still missing from a final syllabus. `section` is the page section (1-5); `field` locates the input, or is
   * null when only the curriculum can supply it. Contact-hour totals are the instructor's call and only warn. */
  function finalIssues(config, course, program) {
    const issues = [];
    const add = (section, field, message) => issues.push({ section, field, message });
    const need = (section, name, message) => { if (!clean(config[name])) add(section, `[data-f="${name}"]`, message); };

    if (!clean(config.term)) add(1, '#term', 'Academic term code');
    need(1, 'semester', 'Semester');
    ['year_from', 'year_to'].forEach(name => { if (!/^\d{4}$/.test(clean(config[name]))) add(1, `[data-f="${name}"]`, `Academic year ${name === 'year_from' ? 'from' : 'to'} (four digits)`); });
    if (/^\d{4}$/.test(clean(config.year_from)) && /^\d{4}$/.test(clean(config.year_to)) && Number(config.year_to) < Number(config.year_from)) add(1, '[data-f="year_to"]', 'Academic year ends before it starts');
    need(1, 'department', 'College / Department');
    need(1, 'instructor', 'Instructor name');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean(config.email))) add(1, '[data-f="email"]', 'Instructor email (a valid address)');
    need(1, 'office', 'Office location');
    need(1, 'office_hours', 'Office hours');
    need(1, 'location', 'Course location');
    need(1, 'delivery', 'On campus or online');

    if (!clean(course.course_description)) add(2, null, 'Course description is not recorded in CIP');
    if (config.mission_source !== 'psu' && !clean(program && program.mission)) add(2, null, 'Program mission is not recorded in CIP');
    (course.clos || []).forEach(c => {
      if (!list(c.teaching_strategy).length || !list(c.assessment_methods).length) add(2, null, `CLO ${cloCode(c.clo_number)} has no teaching or assessment method in CIP`);
    });

    if (!(config.topics || []).length) add(3, '#addTopic', 'At least one topic in the schedule');
    (config.topics || []).forEach((row, i) => {
      const at = selector => `#schedule tr[data-row="${i}"] ${selector}`;
      if (!clean(row.weeks)) add(3, at('[data-t="weeks"]'), `Schedule row ${i + 1}: week(s)`);
      if (!clean(row.title)) add(3, at('[data-t="title"]'), `Schedule row ${i + 1}: topic`);
      if (!clean(row.hours)) add(3, at('[data-t="hours"]'), `Schedule row ${i + 1}: contact hours (0 if there is no class)`);
      else if (Number(row.hours) > 0 && !(row.clos || []).length) add(3, at('[data-clo]'), `Schedule row ${i + 1}: CLO alignment`);
    });

    const rows = assessmentRows(config);
    if (!rows.length) add(4, '#assessments [data-a="task"]', 'At least one assessment');
    (config.assessments || []).forEach((a, i) => {
      if (!rows.includes(a)) return;
      [['task', 'task'], ['week', 'week due'], ['percent', 'percentage']].forEach(([key, label]) => {
        if (!clean(a[key])) add(4, `#assessments tr[data-row="${i}"] [data-a="${key}"]`, `Assessment ${i + 1}: ${label}`);
      });
    });
    const total = rows.reduce((sum, a) => sum + (Number(a.percent) || 0), 0);
    if (rows.length && Math.abs(total - 100) > 0.001) add(4, '#assessments [data-a="percent"]', `Percentages total ${Number(total.toFixed(2))}%, not 100%`);

    if (config.mission_source === 'psu') need(5, 'psu_mission', 'PSU mission statement');
    if (!/^\d+(\.\d+)?$/.test(clean(config.attendance_hours))) add(5, '[data-f="attendance_hours"]', 'Absence hours that result in a DN');
    need(5, 'requirements', 'Course requirements');
    if (!textbooksOf(course, config).length && !referencesOf(course, config).length) add(5, '[data-f="extra_textbooks"]', 'A textbook or reference (CIP records none)');
    need(5, 'facilities', 'Facilities required');
    need(5, 'homework_policy', 'Homework submission policy');
    return issues;
  }

  /** Errors block generation; warnings are reported with the download. A final syllabus also has to pass finalIssues(). */
  function validateConfig(config, course, options = {}) {
    const errors = [], warnings = [];
    const codes = new Set(curriculumSnapshot(course).clos.map(c => c.code));
    if (config.course_code !== course.course_code) errors.push(`this syllabus configuration belongs to ${config.course_code}, not ${course.course_code}`);
    const stale = staleReferences(config, course);
    if (stale.length) errors.push(`${stale.length} CLO reference(s) in the schedule no longer match the current curriculum (row ${unique(stale.map(s => s.row)).join(', ')}); review them before generating`);
    (config.topics || []).forEach((row, i) => {
      (row.clos || []).forEach(code => { if (!codes.has(code)) errors.push(`schedule row ${i + 1}: CLO ${code} does not exist in ${course.course_code}`); });
      if (clean(row.hours) && !(Number(row.hours) >= 0)) errors.push(`schedule row ${i + 1}: contact hours must be a number`);
      if (!validWeeks(row.weeks)) errors.push(`schedule row ${i + 1}: "${clean(row.weeks)}" is not a week or week range from 1 to ${WEEKS}`);
      else if ((clean(row.weeks).match(/\d+/g) || []).some(n => Number(n) > teachingWeeks(config))) warnings.push(`schedule row ${i + 1} runs past the ${teachingWeeks(config)} teaching weeks`);
    });
    const rows = assessmentRows(config);
    const withPercent = rows.filter(a => clean(a.percent) !== '');
    withPercent.forEach(a => { const n = Number(a.percent); if (!(n >= 0 && n <= 100)) errors.push(`assessment percentage "${a.percent}" must be a number from 0 to 100`); });
    if (withPercent.length) {
      const total = withPercent.reduce((sum, a) => sum + (Number(a.percent) || 0), 0);
      if (Math.abs(total - 100) > 0.001) errors.push(`assessment percentages total ${Number(total.toFixed(2))}%, they must total 100%`);
    }
    rows.forEach(a => { if (clean(a.week) && !(Number.isInteger(Number(a.week)) && Number(a.week) >= 1 && Number(a.week) <= WEEKS)) errors.push(`assessment week "${a.week}" must be a week from 1 to ${WEEKS}`); });
    const hours = (config.topics || []).reduce((sum, row) => sum + (Number(row.hours) || 0), 0);
    const courseHours = curriculumHours(course);
    if (courseHours && Math.abs(hours - courseHours) > 0.001) warnings.push(`schedule contact hours total ${Number(hours.toFixed(2))}; the curriculum records ${courseHours}`);
    if (options.mode === 'final') {
      const missing = finalIssues(config, course, options.program);
      if (missing.length) errors.push(`the final syllabus is missing: ${missing.map(m => m.message).join('; ')}`);
      if (config.include_guidance) warnings.push("the template's notes to authors are included");
    }
    return { errors, warnings, stale };
  }

  /* ---------- XML helpers ---------- */
  const kids = (node, name) => Array.from(node.childNodes).filter(c => c.nodeType === 1 && c.namespaceURI === W_NS && (!name || c.localName === name));
  const all = (node, name) => Array.from(node.getElementsByTagNameNS(W_NS, name));
  const textOf = node => all(node, 't').map(t => t.textContent).join('');
  const flat = node => textOf(node).replace(/\s+/g, ' ').trim();

  function make(doc, name, attrs) {
    const el = doc.createElementNS(W_NS, `w:${name}`);
    Object.entries(attrs || {}).forEach(([k, v]) => el.setAttributeNS(W_NS, `w:${k}`, String(v)));
    return el;
  }

  /** A run; `style` = { bold, size (half-points), placeholder }. Line breaks in the text become Word line breaks. */
  function run(doc, text, style = {}) {
    const r = make(doc, 'r');
    const rPr = make(doc, 'rPr');
    if (style.bold) rPr.appendChild(make(doc, 'b'));
    if (style.size) { rPr.appendChild(make(doc, 'sz', { val: style.size })); rPr.appendChild(make(doc, 'szCs', { val: style.size })); }
    if (style.placeholder) rPr.appendChild(make(doc, 'highlight', { val: 'yellow' }));
    if (rPr.childNodes.length) r.appendChild(rPr);
    String(text).split('\n').forEach((line, i) => {
      if (i) r.appendChild(make(doc, 'br'));
      const t = make(doc, 't');
      t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
      t.textContent = line;
      r.appendChild(t);
    });
    return r;
  }

  function paragraph(doc, runs, options = {}) {
    const p = make(doc, 'p');
    const pPr = make(doc, 'pPr');
    if (options.keepNext) pPr.appendChild(make(doc, 'keepNext'));
    pPr.appendChild(make(doc, 'spacing', { after: options.after == null ? 40 : options.after }));
    if (options.indent) pPr.appendChild(make(doc, 'ind', { left: options.indent }));
    pPr.appendChild(make(doc, 'jc', { val: options.align || 'left' }));
    p.appendChild(pPr);
    runs.forEach(r => p.appendChild(r));
    return p;
  }

  const value = (doc, text, placeholder, style = {}) => (clean(text) ? run(doc, clean(text), style) : run(doc, `[${placeholder}]`, Object.assign({}, style, { placeholder: true })));

  /** Instructor or catalogue text: one paragraph per line (so justified text is never stretched by line breaks). */
  function textBlock(doc, text, placeholder, options) {
    const lines = clean(text).split('\n').map(line => line.trim()).filter(Boolean);
    return lines.length ? lines.map(line => paragraph(doc, [run(doc, line)], options)) : [paragraph(doc, [value(doc, '', placeholder)], options)];
  }

  function keepRowsWhole(doc, table) {
    kids(table, 'tr').forEach(row => {
      let trPr = kids(row, 'trPr')[0];
      if (!trPr) { trPr = make(doc, 'trPr'); row.insertBefore(trPr, row.firstChild); }
      if (!kids(trPr, 'cantSplit').length) trPr.insertBefore(make(doc, 'cantSplit'), trPr.firstChild);
    });
  }

  function keepWithNext(doc, p) {
    let pPr = kids(p, 'pPr')[0];
    if (!pPr) { pPr = make(doc, 'pPr'); p.insertBefore(pPr, p.firstChild); }
    if (kids(pPr, 'keepNext').length) return;
    const style = kids(pPr, 'pStyle')[0];
    pPr.insertBefore(make(doc, 'keepNext'), style ? style.nextSibling : pPr.firstChild);
  }

  /** Replace everything in a cell (keeping its cell properties) with the given paragraphs. */
  function setCell(cell, paragraphs) {
    kids(cell).filter(c => c.localName !== 'tcPr').forEach(c => cell.removeChild(c));
    paragraphs.forEach(p => cell.appendChild(p));
  }

  function insertAfter(anchor, nodes) {
    let ref = anchor.nextSibling;
    nodes.forEach(node => anchor.parentNode.insertBefore(node, ref));
    return nodes.length ? nodes[nodes.length - 1] : anchor;
  }

  function findParagraph(body, prefix) {
    const found = kids(body, 'p').find(p => flat(p).startsWith(prefix.replace(/\s+/g, ' ')));
    if (!found) throw new ValidationError(`the syllabus template no longer contains the expected text "${prefix}"`);
    return found;
  }

  function findTable(body, marker) {
    const found = kids(body, 'tbl').find(t => flat(kids(t, 'tr')[0]).includes(marker));
    if (!found) throw new ValidationError(`the syllabus template no longer contains the expected table "${marker}"`);
    return found;
  }

  function repeatHeader(doc, table) {
    const row = kids(table, 'tr')[0];
    let trPr = kids(row, 'trPr')[0];
    if (!trPr) { trPr = make(doc, 'trPr'); row.insertBefore(trPr, row.firstChild); }
    if (!kids(trPr, 'tblHeader').length) trPr.appendChild(make(doc, 'tblHeader'));
  }

  /** Remove a fragment of guidance text from a paragraph without disturbing the formatting of the rest. */
  function removeText(p, fragmentStart) {
    const nodes = all(p, 't');
    const joined = nodes.map(n => n.textContent).join('');
    const start = joined.indexOf(fragmentStart);
    if (start < 0) return;
    let offset = 0;
    nodes.forEach(node => {
      const length = node.textContent.length;
      if (offset + length > start) node.textContent = node.textContent.slice(0, Math.max(0, start - offset));
      offset += length;
    });
  }

  const emptySpacer = node => node.localName === 'p' && !flat(node) && !all(node, 'br').length && !all(node, 'drawing').length && !all(node, 'sectPr').length;

  /** Collapse the template's runs of blank spacer paragraphs so that expanding tables do not leave blank pages. */
  function compactSpacers(body) {
    let blanks = 0;
    kids(body).forEach(node => {
      if (emptySpacer(node)) { blanks += 1; if (blanks > 1) body.removeChild(node); } else blanks = 0;
    });
    const children = kids(body);
    for (let i = children.length - 2; i >= 0 && emptySpacer(children[i]); i -= 1) body.removeChild(children[i]);
  }

  /** [{ so, pis }] for one CLO: each mapped SO with its own indicators, so the pairing survives layout. */
  function outcomeMapping(clo, indicators) {
    const owner = pi => (indicators && indicators[pi] && indicators[pi].so) || `SO${String(pi).charAt(2)}`;
    const pis = list(clo.pi_codes), sos = list(clo.mapped_sos);
    const groups = sos.map(so => ({ so, pis: pis.filter(pi => owner(pi) === so) }));
    const unmatched = pis.filter(pi => !sos.includes(owner(pi)));
    if (unmatched.length) groups.push({ so: '', pis: unmatched });
    return groups.length ? groups : [{ so: '', pis: [] }];
  }

  const OUTCOME_COLUMNS = [['CLO', 700], ['NQF Domain', 1250], ['Course Learning Outcomes', 4600], ['SO', 800], ['Performance Indicator(s)', 2000]];

  /** Section II: the template's two-column domain table becomes CLO / domain / wording / SO / PI, one row per CLO and SO;
   * a CLO mapped to several SOs spans its rows. The template's borders and header cell formatting are kept. */
  function outcomesTable(doc, table, clos, indicators) {
    const [header, ...template] = kids(table, 'tr');
    template.forEach(row => table.removeChild(row));
    const grid = kids(table, 'tblGrid')[0];
    kids(grid).forEach(col => grid.removeChild(col));
    OUTCOME_COLUMNS.forEach(([, width]) => grid.appendChild(make(doc, 'gridCol', { w: width })));
    const headerCell = kids(header, 'tc')[0];
    kids(header, 'tc').forEach(cell => header.removeChild(cell));
    const setWidth = (cell, width) => all(cell, 'tcW')[0].setAttributeNS(W_NS, 'w:w', String(width));
    OUTCOME_COLUMNS.forEach(([label, width]) => {
      const cell = headerCell.cloneNode(true);
      setWidth(cell, width);
      setCell(cell, [paragraph(doc, [run(doc, label, { bold: true, size: 20 })], { after: 0 })]);
      header.appendChild(cell);
    });
    const body = (text, column, merge) => {
      const cell = make(doc, 'tc'), properties = make(doc, 'tcPr');
      properties.appendChild(make(doc, 'tcW', { w: OUTCOME_COLUMNS[column][1], type: 'dxa' }));
      if (merge) properties.appendChild(make(doc, 'vMerge', merge === 'start' ? { val: 'restart' } : {}));
      cell.appendChild(properties);
      cell.appendChild(paragraph(doc, text ? [run(doc, text, { size: 20, bold: column === 0 })] : [], { after: 0, align: column === 3 ? 'center' : 'left' }));
      return cell;
    };
    clos.forEach(clo => {
      outcomeMapping(clo, indicators).forEach((group, i, groups) => {
        const merge = groups.length > 1 ? (i ? 'continue' : 'start') : '';
        const row = make(doc, 'tr');
        [cloCode(clo.clo_number), clo.nqf_domain, norm(clo.clo_text)].forEach((text, column) => row.appendChild(body(i ? '' : text, column, merge)));
        row.appendChild(body(group.so || '\u2014', 3));
        row.appendChild(body(group.pis.join(', ') || '\u2014', 4));
        table.appendChild(row);
      });
    });
    repeatHeader(doc, table);
    keepRowsWhole(doc, table);
  }

  /* ---------- document patching ---------- */
  function patchBody(doc, course, program, config, final, indicators) {
    const body = all(doc, 'body')[0];
    const small = { size: 20 };

    // course information table: the label stays, the value follows it (or fills the empty cell beside it)
    const info = findTable(body, 'Course Code:');
    const infoRows = kids(info, 'tr').map(r => kids(r, 'tc'));
    const appendSpaced = (cell, text, placeholder) => { const p = kids(cell, 'p')[0]; p.appendChild(run(doc, ' ')); p.appendChild(value(doc, text, placeholder)); };
    const fill = (cell, text, placeholder) => setCell(cell, [paragraph(doc, [value(doc, text, placeholder)], { after: 0 })]);
    const prereq = clean(course.prerequisite_text) || list(course.prerequisites).join(', ') || 'None';
    const coreq = clean(course.corequisite_text) || list(course.corequisites).join(', ') || 'None';
    appendSpaced(infoRows[0][0], course.course_code, 'Course code');
    appendSpaced(infoRows[0][1], course.course_title, 'Course title');
    appendSpaced(infoRows[1][0], config.instructor, 'Instructor name');
    appendSpaced(infoRows[1][1], config.email, 'Instructor email');
    appendSpaced(infoRows[2][0], String(course.credit_hours == null ? '' : course.credit_hours), 'Credit hours');
    appendSpaced(infoRows[2][1], config.location, 'Course location');
    fill(infoRows[3][1], config.office_hours, 'Office hours');
    fill(infoRows[4][1], config.office, 'Office location');
    appendSpaced(infoRows[5][0], coreq, 'Co-requisite');
    appendSpaced(infoRows[5][1], prereq, 'Pre-requisite');
    fill(infoRows[6][1], config.delivery, 'On campus or online');

    // mission statement replaces the template's instruction line
    const mission = findParagraph(body, '<INSERT MISSION');
    const missionText = config.mission_source === 'psu' ? config.psu_mission : (program && program.mission);
    kids(mission).filter(c => c.localName !== 'pPr').forEach(c => mission.removeChild(c));
    mission.appendChild(value(doc, missionText, config.mission_source === 'psu' ? "Insert PSU's mission statement" : 'Program mission statement'));

    // I. course description
    const description = findParagraph(body, 'I. Course Description');
    insertAfter(description, textBlock(doc, course.course_description, 'Course description', { indent: 567, align: 'both' }));

    // II. course learning outcomes with their SO and PI mappings
    const clos = course.clos || [];
    outcomesTable(doc, findTable(body, 'Course Learning Outcomes'), clos, indicators);
    keepWithNext(doc, findParagraph(body, 'II. Course Learning Outcomes'));

    // III. topic-based schedule: the template's week table gains a topic-number column and one row per topic
    const schedule = findTable(body, 'UNIT/ TOPIC');
    const [header, prototype, ...spare] = kids(schedule, 'tr');
    [prototype, ...spare].forEach(row => schedule.removeChild(row));
    const widths = [1150, 900, 3000, 1350, 2076, 1100];
    const grid = kids(schedule, 'tblGrid')[0];
    grid.insertBefore(kids(grid, 'gridCol')[0].cloneNode(true), kids(grid, 'gridCol')[1]);
    kids(grid, 'gridCol').forEach((col, i) => col.setAttributeNS(W_NS, 'w:w', String(widths[i])));
    const setWidths = row => kids(row, 'tc').forEach((cell, i) => all(cell, 'tcW')[0].setAttributeNS(W_NS, 'w:w', String(widths[i])));
    [header, prototype].forEach(row => row.insertBefore(kids(row, 'tc')[0].cloneNode(true), kids(row, 'tc')[1]));
    [['WEEK(S)'], ['TOPIC NO.']].forEach(([label], i) => setCell(kids(header, 'tc')[i], [paragraph(doc, [run(doc, label, { bold: true })], { after: 0 })]));
    setWidths(header);
    const entries3 = (config.topics || []).length ? config.topics : [blankTopic()];
    entries3.forEach(topic => {
      const row = prototype.cloneNode(true);
      const cells = kids(row, 'tc');
      const put = (i, content, align, placeholder) => {
        const runs = clean(content) ? [run(doc, clean(content), small)] : (placeholder && !final ? [run(doc, `[${placeholder}]`, { size: 20, placeholder: true })] : []);
        setCell(cells[i], [paragraph(doc, runs, { after: 0, align })]);
      };
      put(0, topic.weeks, 'center', 'Week(s)');
      put(1, topic.number, 'center');
      put(2, topic.title, 'left', 'Topic');
      put(3, (topic.clos || []).slice().sort().join(', '), 'center');
      put(4, topic.tasks, 'left');
      put(5, topic.hours, 'center');
      setWidths(row);
      schedule.appendChild(row);
    });
    repeatHeader(doc, schedule);
    keepRowsWhole(doc, schedule);

    // IV. assessment tasks and teaching strategies by domain
    const strategies = findTable(body, 'Teaching Strategy');
    const bulletList = (inDomain, field) => {
      const items = unique(inDomain.flatMap(c => list(c[field])));
      const paragraphs = items.map(item => paragraph(doc, [run(doc, `• ${item}`, small)], { after: 0 }));
      const missing = inDomain.filter(c => !list(c[field]).length).map(c => cloCode(c.clo_number));
      if (missing.length) paragraphs.push(paragraph(doc, [run(doc, `[Instructor to confirm for CLO ${missing.join(', ')}]`, { size: 20, placeholder: true })], { after: 0 }));
      return paragraphs.length ? paragraphs : [paragraph(doc, [run(doc, 'Not applicable', small)], { after: 0 })];
    };
    kids(strategies, 'tr').slice(1).forEach((row, index) => {
      const inDomain = clos.filter(c => c.nqf_domain === DOMAINS[index]);
      setCell(kids(row, 'tc')[1], bulletList(inDomain, 'assessment_methods'));
      setCell(kids(row, 'tc')[2], bulletList(inDomain, 'teaching_strategy'));
    });
    repeatHeader(doc, strategies);
    keepRowsWhole(doc, strategies);

    // V. course requirements
    const requirements = findParagraph(body, 'These requirements should be consistent');
    insertAfter(requirements, textBlock(doc, config.requirements, 'Course requirements set by the instructor', { indent: 567, align: 'both' }));

    keepWithNext(doc, findParagraph(body, 'V. Course Requirements'));
    for (let node = findParagraph(body, 'VIII. Classroom Policies'); node && !flat(node).startsWith('Academic Integrity'); node = node.nextSibling) {
      if (node.nodeType === 1 && node.localName === 'p') keepWithNext(doc, node);
    }

    // VI. schedule of assessment (rows are added when there are more than the template's four)
    const assessment = findTable(body, 'Proportion of Final Assessment');
    const entries = (config.assessments || []).filter(a => clean(a.task) || clean(a.week) || clean(a.percent));
    let rows = kids(assessment, 'tr').slice(1);
    for (let i = rows.length; i < entries.length; i += 1) {
      const clone = rows[rows.length - 1].cloneNode(true);
      assessment.appendChild(clone);
      rows.push(clone);
    }
    rows.forEach((row, index) => {
      const entry = entries[index] || {};
      const cells = kids(row, 'tc');
      setCell(cells[0], [paragraph(doc, [run(doc, String(index + 1))], { after: 0, align: 'center' })]);
      setCell(cells[1], [paragraph(doc, clean(entry.task) ? [run(doc, clean(entry.task))] : (index < Math.max(entries.length, 1) ? [run(doc, '[Assessment task]', { placeholder: true })] : []), { after: 0 })]);
      setCell(cells[2], [paragraph(doc, clean(entry.week) ? [run(doc, `Week ${clean(entry.week)}`)] : (index < entries.length || (!entries.length && !index) ? [run(doc, '[Week]', { placeholder: true })] : []), { after: 0, align: 'center' })]);
      setCell(cells[3], [paragraph(doc, clean(entry.percent) !== '' ? [run(doc, `${clean(entry.percent)}%`)] : (index < entries.length || (!entries.length && !index) ? [run(doc, '[%]', { placeholder: true })] : []), { after: 0, align: 'center' })]);
    });
    repeatHeader(doc, assessment);
    keepRowsWhole(doc, assessment);

    // VII. learning resources and facilities
    const references = findParagraph(body, 'A. References');
    // a final syllabus drops an empty list rather than showing a placeholder (finalIssues requires one of the two)
    const block = (heading, items, placeholder) => (final && !items.length ? [] : [
      paragraph(doc, [run(doc, heading, { bold: true })], { indent: 567, after: 20, keepNext: true }),
      ...(items.length ? items.map(item => paragraph(doc, [run(doc, `• ${item}`)], { indent: 851, after: 20 }))
        : [paragraph(doc, [run(doc, `[${placeholder}]`, { placeholder: true })], { indent: 851 })])
    ]);
    insertAfter(references, [...block('Required textbook(s):', textbooksOf(course, config), 'Required textbook'), ...block('References:', referencesOf(course, config), 'References')]);
    const facilities = findParagraph(body, 'B. Facilities Required');
    insertAfter(facilities, textBlock(doc, config.facilities, 'Facilities required for this course', { indent: 426, align: 'both' }));

    // VIII. policies: institutional wording untouched; only the two instructor-specific places are filled
    if (clean(config.attendance_hours)) {
      const attendance = kids(body, 'p').find(p => flat(p).startsWith('The University attendance policy'));
      const target = attendance && all(attendance, 't').find(t => t.textContent.includes('(insert number here'));
      if (!target) throw new ValidationError('the attendance-policy placeholder was not found in the template');
      target.textContent = clean(config.attendance_hours);
      const rPr = all(target.parentNode, 'color')[0];
      if (rPr) rPr.setAttributeNS(W_NS, 'w:val', '000000');
    }
    const homework = findParagraph(body, 'Homework Submission Policy');
    insertAfter(homework, textBlock(doc, config.homework_policy, 'Homework submission policy for this course', { indent: 567, align: 'both' }));
    // keep the AI-policy headings with the table they introduce (layout only; wording untouched)
    for (let node = findParagraph(body, 'AI usage policy'); node && node.localName !== 'tbl'; node = node.nextSibling) {
      if (node.nodeType === 1 && node.localName === 'p') keepWithNext(doc, node);
    }
    const aiTable = findTable(body, 'Stakeholder');
    keepRowsWhole(doc, aiTable);
    kids(aiTable, 'tr').slice(0, -1).forEach(row => all(row, 'p').forEach(p => keepWithNext(doc, p)));

    // IX. optional assumptions
    const assumptions = findParagraph(body, '(This is a section where the instructor');
    if (clean(config.assumptions)) insertAfter(assumptions, textBlock(doc, config.assumptions, '', { align: 'both' }));

    // the form title and, when asked, the template's notes to authors
    const title = findParagraph(body, 'INSTITUTIONAL COURSE SYLLABUS');
    removeText(title, ' TEMPLATE');
    if (!config.include_guidance) {
      removeText(findParagraph(body, 'Homework Submission Policy'), '(policy depends');
      removeText(findParagraph(body, 'I. Course Description'), '(A brief summary');
      removeText(findParagraph(body, 'II. Course Learning Outcomes'), '(A list of');
      const second = findParagraph(body, 'II. Course Learning Outcomes');
      second.appendChild(run(doc, 'On the successful completion of this course, students will be able to demonstrate the following:'));
      removeText(findParagraph(body, 'III. Tentative Weekly'), '(Should mention');
      ['Assessment Task (Indicate', 'Teaching Strategies: (Please'].forEach(prefix => { const p = findParagraph(body, prefix); p.parentNode.removeChild(p); });
      removeText(findParagraph(body, 'V. Course Requirements'), '[Whatever');
      const tail = findParagraph(body, 'These requirements should be consistent'); tail.parentNode.removeChild(tail);
      removeText(findParagraph(body, 'VI. Schedule of Assessment'), '(Specify');
      removeText(findParagraph(body, 'A. References'), ' - required text');
      removeText(findParagraph(body, 'B. Facilities Required'), ' – (online');
      assumptions.parentNode.removeChild(assumptions);
    }
    compactSpacers(body);
  }

  function patchHeader(doc, config) {
    all(doc, 'p').forEach(p => {
      const text = flat(p);
      let replacement = null;
      if (text === 'College/ Department') replacement = [value(doc, config.department, 'College / Department', { bold: true })];
      else if (text.includes('Semester 20__')) {
        const years = clean(config.year_from) && clean(config.year_to);
        replacement = [clean(config.semester) && years
          ? run(doc, `${clean(config.semester)} Semester ${clean(config.year_from)} - ${clean(config.year_to)}`)
          : run(doc, '___ Semester 20__ - 20__', { placeholder: true })];
      }
      if (!replacement) return;
      kids(p).filter(c => c.localName !== 'pPr').forEach(c => p.removeChild(c));
      replacement.forEach(r => p.appendChild(r));
    });
  }

  function parse(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new ValidationError('the syllabus template XML could not be parsed');
    return doc;
  }
  const serialize = doc => new XMLSerializer().serializeToString(doc);

  async function generateDocxBlob(course, program, config, templateUrl, mode = 'draft', indicators = {}) {
    if (!global.JSZip) throw new ValidationError('the local DOCX ZIP library is unavailable');
    const final = mode === 'final';
    const check = validateConfig(config, course, { mode, program });
    if (check.errors.length) throw new ValidationError(check.errors.join('; '));
    const response = await fetch(templateUrl, { credentials: 'same-origin' });
    if (!response.ok) throw new ValidationError(`could not load the syllabus template (${response.status})`);
    const zip = await global.JSZip.loadAsync(await response.arrayBuffer());
    const documentXml = parse(await zip.file('word/document.xml').async('string'));
    patchBody(documentXml, course, program, config, final, indicators);
    const unfinished = doc => all(doc, 'highlight').length > 0;
    if (final && unfinished(documentXml)) throw new ValidationError('the final syllabus still contains unfilled placeholders');
    zip.file('word/document.xml', serialize(documentXml));
    const headers = Object.keys(zip.files).filter(n => /^word\/header\d+\.xml$/.test(n));
    for (const name of headers) {
      const header = parse(await zip.file(name).async('string'));
      patchHeader(header, config);
      if (final && unfinished(header)) throw new ValidationError('the final syllabus header still contains unfilled placeholders');
      zip.file(name, serialize(header));
    }
    const blob = await zip.generateAsync({ type: 'blob', mimeType: DOCX_MIME, compression: 'DEFLATE' });
    const term = clean(config.term) ? `_T${clean(config.term).replace(/[^A-Za-z0-9]/g, '')}` : '';
    return { blob, filename: `${String(course.course_code).replace(/[^A-Za-z0-9]/g, '')}_Course_Syllabus${term}${final ? '' : '_Draft'}.docx`, warnings: check.warnings };
  }

  const api = { CONFIG_SCHEMA, WEEKS, DOMAINS, ValidationError, defaultConfig, curriculumSnapshot, staleReferences, validateConfig, finalIssues, suggestSchedule, suggestedClos, applySuggestions, outcomeMapping, allocateWeeks, validWeeks, topicChanges, blankTopic, curriculumHours, scheduleHasContent, teachingWeeks, textbooksOf, referencesOf, generateDocxBlob, cloCode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.psuSyllabusGenerator = api;
}(typeof window !== 'undefined' ? window : globalThis));
