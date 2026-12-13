/* Term 261-262 summary and charts. Every number is computed from the revision record the full report uses. */
document.addEventListener('DOMContentLoaded', async () => {
  'use strict';
  const root = document.getElementById('summary');
  let record;
  try {
    const response = await fetch(root.dataset.record, { credentials: 'same-origin' });
    if (!response.ok) throw new Error(response.status);
    record = await response.json();
  } catch (error) {
    document.getElementById('summaryStatus').textContent = 'The revision record could not be loaded.';
    return;
  }

  const { from_term: from, to_term: to, totals, courses, so_coverage: coverage } = record;
  const rows = courses.flatMap(c => c.rows);
  const count = (list, kinds) => list.filter(r => kinds.includes(r.kind)).length;
  // Series in fixed order; renumbered counts as modified and a split counts as new, as the note under the chart says.
  const KINDS = [['Modified', ['modified', 'renumbered']], ['Merged', ['merged']], ['Omitted', ['omitted']], ['New', ['new', 'split']], ['Unchanged', ['unchanged']]];
  const signed = n => (n > 0 ? `+${n}` : String(n).replace('-', '−'));

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function svg(tag, attributes, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attributes || {}).forEach(([key, value]) => node.setAttribute(key, value));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  /* A bar from x, rounded at its far end only when it ends a mark. */
  function bar(x, y, width, height, className, rounded, label) {
    const r = rounded ? Math.min(4, width, height / 2) : 0;
    const path = svg('path', { class: className, d: `M${x} ${y}h${width - r}a${r} ${r} 0 0 1 ${r} ${r}v${height - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${r - width}z` });
    path.appendChild(svg('title', {}, label));
    return path;
  }

  function legend(entries) {
    const list = element('ul', undefined, 'legend');
    entries.forEach(([label, className]) => {
      const item = element('li');
      const key = svg('svg', { width: 12, height: 12, 'aria-hidden': 'true' });
      key.appendChild(svg('rect', { width: 12, height: 12, rx: 3, class: className }));
      item.append(key, element('span', label));
      list.appendChild(item);
    });
    return list;
  }

  function table(caption, head, body) {
    const details = element('details', undefined, 'data-view');
    details.appendChild(element('summary', caption));
    const wrap = element('div', undefined, 'table-scroll'), node = element('table');
    const header = node.createTHead().insertRow();
    head.forEach(text => header.appendChild(element('th', text)));
    const tbody = node.createTBody();
    body.forEach(cells => { const tr = tbody.insertRow(); cells.forEach(text => tr.appendChild(element('td', String(text)))); });
    wrap.appendChild(node);
    details.appendChild(wrap);
    return details;
  }

  function tiles() {
    const box = element('section', undefined, 'tiles');
    box.setAttribute('aria-label', 'Headline figures');
    [['courses', 'Courses revised', String(courses.length), `of ${totals.courses} courses`],
      ['clos', `CLOs in Term ${to}`, String(totals.clos_after), `${totals.clos_before} in Term ${from}`],
      ...KINDS.slice(0, 4).map(([label, kinds], k) => [label.toLowerCase(), `${label} CLOs`, String(count(rows, kinds)),
        [`including ${count(rows, ['renumbered'])} renumbered`, 'combined outcomes', 'removed outcomes', `including ${count(rows, ['split'])} from a split`][k]])
    ].forEach(([id, label, value, note]) => {
      const tile = element('div', undefined, 'tile');
      tile.dataset.tile = id;
      const shown = { modified: 'Modified / Renumbered', new: 'New / Split' }[id] || label;
      tile.append(element('span', shown, 'tile-label'), element('strong', value), element('span', note, 'tile-note'));
      box.appendChild(tile);
    });
    return box;
  }

  const perCourse = courses.map(c => ({ code: c.code, title: c.title, values: KINDS.map(([, kinds]) => count(c.rows, kinds)) }))
    .map(c => Object.assign(c, { changed: c.values.slice(0, 4).reduce((a, b) => a + b, 0), total: c.values.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.changed - a.changed || a.code.localeCompare(b.code));

  const reportFor = code => `curriculum-revision-report-term-261-to-262.html?course=${encodeURIComponent(code)}`;
  const selected = new URLSearchParams(location.search).get('course');

  function drawChanges(host, width) {
    const left = 58, right = 80, row = 28, height = 16;
    const max = Math.max(...perCourse.map(c => c.total)), unit = (width - left - right) / max;
    const chart = svg('svg', { width, height: perCourse.length * row, role: 'group', 'aria-label': 'CLO changes in each revised course; each course opens its comparison' });
    perCourse.forEach((course, i) => {
      const y = i * row + (row - height) / 2, middle = y + height / 2 + 4;
      // the whole row is the link to that course in the full report
      const link = svg('a', { href: reportFor(course.code), class: `course-row${course.code === selected ? ' selected' : ''}`, 'data-course': course.code,
        'aria-label': `${course.code} ${course.title}: ${course.changed} changed. Open the CLO comparison` });
      chart.appendChild(link);
      link.appendChild(svg('rect', { x: 0, y: i * row + 1, width, height: row - 2, rx: 6, class: 'hit' }));
      link.appendChild(svg('text', { x: 0, y: middle, class: 'axis' }, course.code));
      let x = left;
      const last = course.values.reduce((at, v, k) => (v ? k : at), 0);
      course.values.forEach((value, k) => {
        if (!value) return;
        const w = value * unit - (k === last ? 0 : 2);   // 2px of surface between segments
        link.appendChild(bar(x, y, w, height, `series-${k}`, k === last, `${course.code}: ${value} ${KINDS[k][0].toLowerCase()}`));
        if (w >= 16) link.appendChild(svg('text', { x: x + w / 2, y: middle, class: 'in-bar', 'text-anchor': 'middle' }, value));
        x += value * unit;
      });
      link.appendChild(svg('text', { x: x + 6, y: middle, class: 'value' }, `${course.changed} changed`));
    });
    host.replaceChildren(chart);
  }

  function drawCoverage(host, width) {
    const left = 40, right = 70, group = 46, height = 15;
    const max = Math.max(...coverage.map(s => Math.max(s.before, s.after))), unit = (width - left - right) / max;
    const chart = svg('svg', { width, height: coverage.length * group, role: 'img', 'aria-label': `CLOs mapped to each Student Outcome, Term ${from} and Term ${to}` });
    coverage.forEach((s, i) => {
      const y = i * group + 6;
      chart.appendChild(svg('text', { x: 0, y: y + height + 5, class: 'axis' }, s.so));
      [[s.before, 'term-before', from], [s.after, 'term-after', to]].forEach(([value, className, term], k) => {
        const top = y + k * (height + 2), w = value * unit;
        chart.appendChild(bar(left, top, w, height, className, true, `${s.so}, Term ${term}: ${value} CLOs`));
        chart.appendChild(svg('text', { x: left + w + 6, y: top + height - 3, class: 'value' }, k ? `${value}  (${signed(s.after - s.before)})` : value));
      });
    });
    host.replaceChildren(chart);
  }

  function card(title, lead, key, draw, note, data) {
    const section = element('section', undefined, 'panel chart-card');
    section.dataset.chart = key;
    const host = element('div', undefined, 'plot');
    section.append(element('h2', title), element('p', lead, 'chart-lead'));
    section.append(legend(key === 'changes' ? KINDS.map(([label], k) => [label, `series-${k}`]) : [[`Term ${from}`, 'term-before'], [`Term ${to}`, 'term-after']]), host, element('p', note, 'chart-note'), data);
    return { section, host, draw };
  }

  const charts = [
    card('Where the changes are', 'CLOs in each revised course by type of change, most changed first. Select a course to open its CLO comparison.', 'changes', drawChanges,
      'Counts are comparison rows: a merged or split relationship is counted once. A renumbered CLO is shown as modified and a split CLO as new.',
      table('Show as a table', ['Course', 'Title', ...KINDS.map(([label]) => label)], perCourse.map(c => [c.code, c.title, ...c.values]))),
    card('Coverage of Student Outcomes', `CLOs mapped to each Student Outcome across all ${totals.courses} courses.`, 'coverage', drawCoverage,
      'A lower count largely reflects CLOs that were mapped to several outcomes being narrowed or replaced. Every Student Outcome remains covered. A CLO mapped to several outcomes counts once under each.',
      table('Show as a table', ['Student Outcome', `Term ${from}`, `Term ${to}`, 'Change'], coverage.map(s => [s.so, s.before, s.after, signed(s.after - s.before)])))
  ];

  const [changes, outcomes] = charts.map(c => c.section);
  function proposals() {
    const section = element('section', undefined, 'panel chart-card');
    section.dataset.chart = 'proposals';
    section.append(element('h2', 'QAC Proposals Not Implemented Exactly as Proposed'), element('p', 'These were not adopted, or were adopted with changes. Other QAC proposals were implemented exactly as proposed, apart from a spelling correction in EE 312 and two indicators later added to EE 403 CLO 2.2 on the instructor’s confirmation.', 'chart-lead'));
    const wrap = element('div', undefined, 'table-scroll'), node = element('table', undefined, 'proposals');
    const header = node.createTHead().insertRow();
    ['Course', 'QAC proposal', 'Decision', 'Reason'].forEach(text => header.appendChild(element('th', text)));
    const body = node.createTBody();
    record.not_as_proposed.forEach(item => {
      const tr = body.insertRow();
      tr.insertCell().appendChild(element('strong', item.course));
      tr.insertCell().textContent = item.proposal;
      const decision = tr.insertCell();
      decision.append(element('strong', item.decision), element('div', item.result));
      tr.insertCell().textContent = item.reason;
    });
    wrap.appendChild(node);
    section.appendChild(wrap);
    return section;
  }

  root.replaceChildren(tiles(), element('p', `${record.status.review}.`, 'approval'), changes, window.programMappingComparison.section(record, reportFor), outcomes, proposals());
  let drawn = 0;
  const redraw = () => {
    const width = Math.floor(charts[0].host.clientWidth);
    if (width && width !== drawn) { drawn = width; charts.forEach(c => c.draw(c.host, Math.floor(c.host.clientWidth))); }
  };
  redraw();
  window.addEventListener('resize', redraw);
  // returning from a course: bring its row back into view
  const current = root.querySelector('.course-row.selected');
  if (current) { current.scrollIntoView({ block: 'center' }); current.focus({ preventScroll: true }); }
});
