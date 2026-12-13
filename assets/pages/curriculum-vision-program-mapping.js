/* Before-and-after program SO / PI heatmaps for the Term 261-262 summary page.
 * Same presentation as the Curriculum Committee response to the QAC review: Program Overview colours (portal.css), I/P/M
 * levels, SO cell = lowest mapped PI level, and added / removed / level-changed markers. Cells are computed with the
 * shared engine (assets/clo-review-dashboard-engine.js) from the approved course-level `pi_levels` of both terms, held in
 * the revision record; no proposal or working scenario is read. */
(function (global) {
  'use strict';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  /** The maps and their differences as plain data: { columns, rows: [{course, before, after, marks}], counts }. */
  function compare(record, level, electives) {
    const E = global.CLOReviewEngine;
    const { student_outcomes: soPIs, courses } = record.program_mapping;
    const columns = level === 'so' ? Object.keys(soPIs) : Object.values(soPIs).flat();
    const cell = (levels, column) => {
      if (level === 'pi') return { text: levels[column] || '', details: '' };
      const all = E.soCell(levels, soPIs[column]);            // distinct levels, lowest first
      return { text: all.text.split(' / ')[0], details: all.details };
    };
    const shown = [...courses.filter(c => c.required_or_elective !== 'Elective'), ...(electives ? courses.filter(c => c.required_or_elective === 'Elective') : [])];
    const counts = { gained: 0, lost: 0, modified: 0 };
    const rows = shown.map(course => {
      const before = columns.map(column => cell(course.before, column)), after = columns.map(column => cell(course.after, column));
      const marks = columns.map((column, i) => {
        const a = before[i].text, b = after[i].text;
        const mark = a === b ? '' : !a ? 'gained' : !b ? 'lost' : 'modified';
        if (mark) counts[mark] += 1;
        return mark;
      });
      return { course, before, after, marks };
    });
    return { columns, rows, counts, soPIs };
  }

  function table(model, level, side, revised, reportFor) {
    const wrap = element('div', undefined, 'heatmap-wrap'), node = element('table', undefined, `heatmap-table ${level}`);
    node.dataset.map = side;
    const head = node.createTHead();
    const th = (row, text, className) => row.appendChild(element('th', text, className));
    const first = head.insertRow();
    if (level === 'pi') {
      first.className = 'so-group-row';
      th(first, 'Course', 'course-column').rowSpan = 2;
      Object.entries(model.soPIs).forEach(([so, pis]) => { th(first, so, `so-${so.toLowerCase()}`).colSpan = pis.length; });
      const second = head.insertRow();
      model.columns.forEach(pi => th(second, pi, `pi-${pi.toLowerCase()}`));
    } else {
      th(first, 'Course', 'course-column');
      model.columns.forEach(so => th(first, so, `so-${so.toLowerCase()}`));
    }
    const body = node.createTBody();
    let separated = false;
    model.rows.forEach(row => {
      const { course } = row;
      if (!separated && course.required_or_elective === 'Elective') {
        const cell = body.insertRow();
        cell.className = 'elective-separator';
        cell.appendChild(element('td', 'PROGRAM ELECTIVE COURSES')).colSpan = model.columns.length + 1;
        separated = true;
      }
      const tr = body.insertRow();
      tr.dataset.course = course.code;
      if (revised.has(course.code)) tr.className = 'rev';
      const name = element('td', undefined, 'course-column');
      name.title = course.title;
      const label = element(revised.has(course.code) ? 'a' : 'strong', course.code);
      if (revised.has(course.code)) label.href = reportFor(course.code);
      name.appendChild(label);
      tr.appendChild(name);
      model.columns.forEach((column, i) => {
        const value = row[side][i], mark = side === 'after' ? row.marks[i] : '';
        const td = element('td', value.text, value.text ? `${level}-${column.toLowerCase()}` : 'cell-unmapped');
        if (mark) td.classList.add(`cell-${mark}`);
        const changed = { gained: 'Mapping added', lost: `Mapping removed (was ${row.before[i].text})`, modified: `Level changed from ${row.before[i].text} to ${value.text}` }[mark];
        const tip = [value.details, changed].filter(Boolean).join(' · ');
        if (tip) td.title = tip;
        tr.appendChild(td);
      });
    });
    wrap.appendChild(node);
    return wrap;
  }

  /** The section for the summary page. */
  function section(record, reportFor) {
    const { from_term: from, to_term: to } = record;
    const root = element('section', undefined, 'panel chart-card');
    root.dataset.chart = 'mapping';
    root.appendChild(element('h2', 'Program SO / PI Alignment: Before and After'));
    root.appendChild(element('p', `Approved program mapping in Term ${from} and Term ${to}, with proficiency levels: I Introduced, P Practiced, M Mastered. Revised courses are marked and open their CLO comparison.`, 'chart-lead'));

    const bar = element('div', undefined, 'mapbar');
    const group = element('span', undefined, 'level-toggle');
    group.appendChild(element('strong', 'View:'));
    const buttons = ['so', 'pi'].map(level => {
      const button = element('button', `${level.toUpperCase()} level`);
      button.type = 'button';
      button.dataset.level = level;
      group.appendChild(button);
      return button;
    });
    const toggle = element('label', undefined, 'electives-toggle'), box = element('input');
    box.type = 'checkbox';
    box.id = 'showElectives';
    toggle.append(box, element('span', 'Show program electives'));
    bar.append(group, toggle);
    root.appendChild(bar);

    const legend = element('p', undefined, 'map-legend');
    [['g', '+', 'added'], ['l', '−', 'removed'], ['m', 'Δ', 'level changed']].forEach(([kind, sign, text]) => {
      legend.append(element('span', sign, `lg lg-${kind}`), element('span', text));
    });
    root.appendChild(legend);
    const note = element('p', undefined, 'chart-note'), grid = element('div'), totals = element('p', undefined, 'map-totals');
    root.append(note, grid, totals);

    const revised = new Set(record.courses.map(c => c.code));
    let level = 'so';
    function draw() {
      const model = compare(record, level, box.checked);
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
      note.textContent = level === 'so'
        ? 'Each SO cell shows the lowest level among the course’s mapped indicators (I, then P, then M); hover a cell for each indicator. Markers compare SO cells, so switch to PI level to see changes within an outcome.'
        : 'Each cell shows the approved level of that Performance Indicator in the course.';
      grid.className = `mapgrid ${level}`;
      grid.replaceChildren(...[['before', `Before: Term ${from}`], ['after', `After: Term ${to}`]].map(([side, title]) => {
        const column = element('div');
        column.append(element('h3', title), table(model, level, side, revised, reportFor));
        return column;
      }));
      const { gained, lost, modified } = model.counts;
      totals.textContent = `${level.toUpperCase()}-level cells in the courses shown: ${gained} added, ${lost} removed, ${modified} with a changed level.`;
    }
    buttons.forEach(b => b.addEventListener('click', () => { level = b.dataset.level; draw(); }));
    box.addEventListener('change', draw);
    draw();
    return root;
  }

  global.programMappingComparison = { compare, section };
}(window));
