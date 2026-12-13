"""End-to-end checks of the PSU Course Syllabus page and generator.
Run: python scripts/test_psu_syllabus_browser.py [folder-for-sample-docx] [--curriculum data/other.json]
The optional curriculum is served to the page in place of data/ee_curriculum.json; no file is changed.
Uses Chrome and Edge via Playwright and a local static server; no network."""
import base64
import json
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

from lxml import etree
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
TEMPLATE = ROOT / 'templates' / 'PSU-Course-Syllabus-Template.docx'
ARGS = sys.argv[1:]
CURRICULUM = ROOT / 'data' / 'ee_curriculum.json'
if '--curriculum' in ARGS:
    i = ARGS.index('--curriculum')
    CURRICULUM = (ROOT / ARGS[i + 1]).resolve()
    del ARGS[i:i + 2]
DATA = json.loads(CURRICULUM.read_text(encoding='utf-8'))
COURSES = {c['course_code']: c for c in DATA['curriculum']['courses']}
INDICATORS = DATA['abet']['performance_indicators']
SUGGESTIONS = json.loads((ROOT / 'data' / 'topic_clo_suggestions.json').read_text(encoding='utf-8'))['courses']
SECTIONS = ['I. Course Description', 'II. Course Learning Outcomes', 'III. Tentative Weekly Course Schedule', 'IV. Student Assessment & Teaching Strategies',
            'V. Course Requirements', 'VI. Schedule of Assessment', 'VII. Learning Resources', 'VIII. Classroom Policies', 'IX. My Assumptions']


def flat(el):
    return ' '.join(''.join(t.text or '' for t in el.iter(W + 't')).split())


def body_of(path_or_bytes, part='word/document.xml'):
    with zipfile.ZipFile(path_or_bytes) as z:
        root = etree.fromstring(z.read(part))
    return root


def tables(root):
    return root.find(W + 'body').findall(W + 'tbl')


def table(root, marker):
    return next(t for t in tables(root) if marker in flat(t.findall(W + 'tr')[0]))


def rows(tbl):
    return [[flat(c) for c in r.findall(W + 'tc')] for r in tbl.findall(W + 'tr')]


def paragraphs(root):
    return [flat(p) for p in root.find(W + 'body').findall(W + 'p')]


def check_common(docx, course, label):
    root = body_of(docx)
    text = paragraphs(root)
    joined = ' '.join(text)
    for heading in SECTIONS:
        assert any(p.startswith(heading) for p in text), (label, 'section missing', heading)
    # institutional policy wording and the AI table are exactly the template's
    template = body_of(TEMPLATE)
    start = next(i for i, p in enumerate(paragraphs(template)) if p.startswith('VIII. Classroom Policies'))
    end = next(i for i, p in enumerate(paragraphs(template)) if p.startswith('IX. My Assumptions'))
    for p in paragraphs(template)[start:end]:
        if p and '(insert number here' not in p and not p.startswith('Homework Submission Policy'):
            assert p in text, (label, 'policy wording lost', p[:60])
    assert any(p.startswith('Homework Submission Policy') for p in text), (label, 'homework heading')
    for heading in ('EDU-HUB Platform', 'Writing and Tutoring Center', 'Examsoft'):
        assert heading in joined
    assert rows(table(root, 'Stakeholder')) == rows(table(template, 'Stakeholder')), (label, 'AI usage table changed')
    info = ' '.join(' '.join(r) for r in rows(table(root, 'Course Code:')))
    assert course['course_code'] in info and course['course_title'] in info, (label, info)
    # Section II: one row per CLO and mapped SO, each SO beside its own indicators, wording only on a CLO's first row
    outcome = rows(table(root, 'Course Learning Outcomes'))
    assert outcome[0] == ['CLO', 'NQF Domain', 'Course Learning Outcomes', 'SO', 'Performance Indicator(s)'], (label, outcome[0])
    assert outcome[1:] == outcome_rows(course), (label, outcome[1:], outcome_rows(course))
    assert table(root, 'Course Learning Outcomes').find(f'{W}tr/{W}trPr/{W}tblHeader') is not None, (label, 'header does not repeat')
    methods = rows(table(root, 'Teaching Strategy'))
    for clo in course['clos']:
        row = {'Knowledge': 1, 'Skills': 2, 'Values': 3}[clo['nqf_domain']]
        assert all(a in methods[row][1] for a in clo['assessment_methods']), (label, 'assessment', clo['clo_number'])
        assert all(t in methods[row][2] for t in clo['teaching_strategy']), (label, 'teaching', clo['clo_number'])
    schedule = rows(table(root, 'UNIT/ TOPIC'))
    assert schedule[0][:3] == ['WEEK(S)', 'TOPIC NO.', 'UNIT/ TOPIC'] and all(len(r) == 6 for r in schedule), (label, schedule[0])
    assert 'continued' not in ' '.join(' '.join(r) for r in schedule), label
    for book in course.get('textbooks') or []:
        assert ' '.join(book.split()) in joined, (label, 'textbook')
    assert 'TEMPLATE' not in text[0] and 'INSERT MISSION' not in joined
    with zipfile.ZipFile(docx) as z, zipfile.ZipFile(TEMPLATE) as t:
        assert z.namelist() and set(z.namelist()) >= set(t.namelist()), (label, 'package parts lost')
        for part in t.namelist():
            if part != 'word/document.xml' and not part.startswith('word/header'):
                assert z.read(part) == t.read(part), (label, 'changed part', part)
        headers = ' '.join(flat(etree.fromstring(z.read(n))) for n in z.namelist() if n.startswith('word/header') and n.endswith('.xml'))
    assert 'Prince Sultan University' in headers
    return root, headers


def outcome_rows(course):
    out = []
    for clo in course['clos']:
        sos = clo.get('mapped_sos') or []
        for i, so in enumerate(sos or ['']):
            pis = [p for p in clo.get('pi_codes') or [] if INDICATORS[p]['so'] == so]
            first = [f"{clo['clo_number']:.1f}", clo['nqf_domain'], ' '.join(clo['clo_text'].split())] if i == 0 else ['', '', '']
            out.append(first + [so or '\u2014', ', '.join(pis) or '\u2014'])
    return out


def suggested(code, title):
    """The suggestion for a topic, from the data file, while the CLO wording still matches it."""
    entry = SUGGESTIONS.get(code)
    if not entry:
        return []
    wording = {f"{c['clo_number']:.1f}": ' '.join(c['clo_text'].split()) for c in COURSES[code]['clos']}
    match = next((t for t in entry['topics'] if t['title'] == title), None)
    return sorted(c for c in match['clos'] if wording.get(c) == ' '.join(entry['clos'][c].split())) if match else []


FILL = {'year_from': '2026', 'year_to': '2027', 'email': 'instructor@example.edu', 'office': 'Office E-000 (test)', 'office_hours': 'Sun 10-11 (test)',
        'location': 'Room T-100 (test)', 'attendance_hours': '18', 'requirements': 'Test requirement line one.\nTest requirement line two.',
        'facilities': 'Test laboratory', 'homework_policy': 'Test homework policy.', 'assumptions': 'Test assumption.'}
ASSESSMENTS = [('Test quiz', '5', '20'), ('Test midterm', '8', '30'), ('Test project', '14', '20'), ('Test lab', '15', '10'), ('Test final', '16', '20')]
GUIDANCE = ['(A brief summary', '(A list of', '(Should mention', 'Assessment Task (Indicate', 'Teaching Strategies: (Please', '[Whatever',
            'These requirements should be consistent', '(Specify the schedule', '- required text', '– (online', '(This is a section where', '(policy depends']


def open_all(page):
    page.evaluate("document.querySelectorAll('details.syl-section').forEach(d => { d.open = true; })")


def codes_of(code):
    return [f"{c['clo_number']:.1f}" for c in COURSES[code]['clos']]


def weekly(page):
    return page.evaluate("""() => [...document.querySelectorAll('#weekly tbody tr')].map(r => ({
        topic: r.querySelector('[data-w="topic"]').value, hours: r.querySelector('[data-w="hours"]').value,
        tasks: r.querySelector('[data-w="tasks"]').value, clos: [...r.querySelectorAll('[data-clo]:checked')].map(i => i.dataset.clo) }))""")


def expected_rows(code, weeks=15, courses=None):
    """The documented allocation, computed independently of the page: non-overlapping week ranges from cumulative hours."""
    topics = (courses or COURSES)[code].get('course_topics') or []
    units = [round(t['contact_hours'] * 100) for t in topics]
    total, done, taken, out = sum(units), 0, 0, []
    for t, u in zip(topics, units):
        done += u
        last = max(1, min(weeks, -(-done * weeks // total)))
        first = min(taken + 1, last) if u else last
        if u:
            taken = last
        out.append({'weeks': str(first) if first == last else f'{first}\u2013{last}', 'number': str(t['topic_number']), 'title': t['topic_title'],
                    'hours': str(t['contact_hours']), 'tasks': '', 'clos': suggested(code, t['topic_title']) if courses is None else []})
    return out


def schedule(page):
    return page.evaluate("""() => [...document.querySelectorAll('#schedule tbody tr')].map(r => ({
        weeks: r.querySelector('[data-t="weeks"]').value, number: r.querySelector('[data-t="number"]').value,
        title: r.querySelector('[data-t="title"]').value, hours: r.querySelector('[data-t="hours"]').value,
        tasks: r.querySelector('[data-t="tasks"]').value, clos: [...r.querySelectorAll('[data-clo]:checked')].map(i => i.dataset.clo) }))""")


def cell(page, row, key):
    return page.locator(f'#schedule tr[data-row="{row}"] [data-t="{key}"]')


def word_rows(docx):
    return rows(table(body_of(docx), 'UNIT/ TOPIC'))[1:]


def as_word(state):
    return [[r['weeks'], r['number'], ' '.join(r['title'].split()), ', '.join(sorted(r['clos'])), r['tasks'], r['hours']] for r in state]


def fill_details(page):
    open_all(page)
    page.select_option('[data-f="semester"]', 'First')
    page.select_option('[data-f="delivery"]', 'On campus')
    for name, v in FILL.items():
        page.fill(f'[data-f="{name}"]', v)
    for i, (task, week, pct) in enumerate(ASSESSMENTS):
        if i >= page.locator('#assessments tbody tr').count():
            page.click('#addAssessment')
        r = page.locator(f'#assessments tr[data-row="{i}"]')
        r.locator('[data-a="task"]').fill(task)
        r.locator('[data-a="week"]').fill(week)
        r.locator('[data-a="percent"]').fill(pct)


def align_clos(page, code):
    codes = codes_of(code)
    for i in range(page.locator('#schedule tbody tr').count()):
        page.locator(f'#schedule tr[data-row="{i}"] [data-clo="{codes[i % len(codes)]}"]').check()


def generate(page, target, mode='draft'):
    page.check(f'input[name="mode"][value="{mode}"]')
    page.evaluate("document.getElementById('status').textContent = ''")
    with page.expect_download() as dl:
        page.click('#generate')
    dl.value.save_as(target)
    page.locator('#status', has_text='Downloaded').wait_for()
    return dl.value.suggested_filename


def refused(page, mode):
    page.check(f'input[name="mode"][value="{mode}"]')
    page.evaluate("document.getElementById('status').textContent = ''")
    page.click('#generate')
    page.locator('#status', has_text='Could not generate').wait_for()
    return page.inner_text('#status') + ' ' + page.inner_text('#problems')


def everything(docx):
    root = body_of(docx)
    return ' '.join(paragraphs(root)) + ' ' + ' '.join(' '.join(r) for t in tables(root) for r in rows(t))


def highlights(docx):
    with zipfile.ZipFile(docx) as z:
        return sum(z.read(n).count(b'<w:highlight') for n in z.namelist() if n == 'word/document.xml' or n.startswith('word/header'))


def main():
    keep = Path(ARGS[0]) if ARGS else None
    port = 8143
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    base = f'http://127.0.0.1:{port}/undergraduate-ee'
    results = []
    try:
        with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            out = keep or tmp
            out.mkdir(parents=True, exist_ok=True)
            for name, args in (('Chrome', {'channel': 'chrome'}), ('Edge', {'channel': 'msedge'})):
                browser = p.chromium.launch(**args)
                context = browser.new_context(accept_downloads=True, viewport={'width': 1280, 'height': 900})
                served = [CURRICULUM]
                context.route('**/data/ee_curriculum.json', lambda route: route.fulfill(path=str(served[0]), content_type='application/json'))
                page = context.new_page()
                errors, outside, dialogs, answer = [], [], [], [True]
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
                page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 and not r.url.endswith('/favicon.ico') else None)
                page.on('request', lambda r: outside.append(r.url) if not r.url.startswith((f'http://127.0.0.1:{port}', 'blob:', 'data:')) else None)
                page.on('dialog', lambda d: (dialogs.append(d.message), d.accept() if answer[0] else d.dismiss()))

                # entry point on the course dashboard, next to the specification button
                page.goto(f'{base}/course-dashboard.html?course=EE%20351')
                page.wait_for_selector('#syllabusOpen')
                assert page.inner_text('#syllabusOpen') == 'Generate Course Syllabus'
                assert page.locator('.course-actions button', has_text='Generate NCAAA CS').count() == 1
                page.click('#syllabusOpen')
                page.wait_for_selector('#done1')
                assert page.input_value('#courseSelect') == 'EE 351'

                # five collapsible sections with completion indicators
                assert page.locator('details.syl-section').count() == 5
                assert page.locator('details.syl-section[open]').count() == 1
                names = page.locator('.syl-name').all_inner_texts()
                assert [n.split('.')[0] for n in names] == ['1', '2', '3', '4', '5'], names
                assert 'to complete' in page.inner_text('#done1') and page.inner_text('#done2') == 'Complete'
                page.locator('details[data-section="2"] > summary').click()
                assert COURSES['EE 351']['clos'][0]['clo_text'] in page.inner_text('details[data-section="2"]')

                # a new term: exactly one row per curriculum topic, as recorded, with the documented week ranges
                page.fill('#term', '261'); page.press('#term', 'Tab')
                for code in ('EE 322', 'EE 351'):
                    page.select_option('#courseSelect', code)
                    open_all(page)
                    assert schedule(page) == expected_rows(code), (code, schedule(page))
                weeks_select = page.locator('[data-f="teaching_weeks"]')
                assert weeks_select.input_value() == '15'

                # changing teaching weeks: silent while the weeks are the calculated ones, otherwise asks
                dialogs.clear()
                for n in (16, 14, 15):
                    weeks_select.select_option(str(n))
                    assert schedule(page) == expected_rows('EE 351', n), (n, schedule(page))
                assert not dialogs
                cell(page, 0, 'weeks').fill('1')
                cell(page, 0, 'title').fill('My own wording')
                answer[0] = False
                weeks_select.select_option('16')
                assert len(dialogs) == 1 and weeks_select.input_value() == '15' and schedule(page)[0]['weeks'] == '1'
                answer[0] = True
                weeks_select.select_option('16')
                assert [r['weeks'] for r in schedule(page)] == [r['weeks'] for r in expected_rows('EE 351', 16)]
                assert schedule(page)[0]['title'] == 'My own wording'
                weeks_select.select_option('15')

                # suggested CLO alignment: pre-ticked for EE 351, editable, restored only after confirmation
                original = expected_rows('EE 351')
                assert all(r['clos'] for r in original) and schedule(page)[5]['clos'] == original[5]['clos']
                page.locator('#schedule tr[data-row="2"] [data-clo="2.4"]').check()
                cell(page, 1, 'title').fill('A topic of my own')
                page.locator('#schedule tr[data-row="1"] [data-clo="2.2"]').check()
                edited = schedule(page)
                page.reload(); page.wait_for_selector('#done1'); open_all(page)
                assert schedule(page) == edited, 'edited alignment did not survive reopening'
                dialogs.clear(); answer[0] = False
                page.click('#resetClos')
                assert len(dialogs) == 1 and schedule(page) == edited
                answer[0] = True
                page.click('#resetClos')
                now = schedule(page)
                # suggestion restored on an unrenamed topic; renamed topics (rows 0 and 1) keep the instructor's ticks
                assert now[2]['clos'] == original[2]['clos'] != edited[2]['clos'] and now[0] == edited[0] and now[1] == edited[1]
                assert [r['weeks'] for r in now] == [r['weeks'] for r in edited]
                cell(page, 1, 'title').fill(original[1]['title'])

                # reset asks first, then restores the curriculum rows with suggested CLOs and no tasks
                page.locator('#schedule tr[data-row="1"] [data-clo="2.2"]').check()
                cell(page, 1, 'tasks').fill('to be cleared')
                before = schedule(page)
                dialogs.clear(); answer[0] = False
                page.click('#resetTopics')
                assert len(dialogs) == 1 and schedule(page) == before
                answer[0] = True
                page.click('#resetTopics')
                assert schedule(page) == expected_rows('EE 351')

                # untouched details: a draft has highlighted placeholders, no notes to authors, and the catalogue rows
                blank = out / f'{name}-EE351-blank.docx'
                assert generate(page, blank) == 'EE351_Course_Syllabus_T261_Draft.docx'
                root, headers = check_common(blank, COURSES['EE 351'], f'{name} blank')
                assert highlights(blank)
                assert word_rows(blank) == as_word(expected_rows('EE 351')), word_rows(blank)
                joined = everything(blank)
                for marker in ('[Instructor email]', '[Office hours]', '[Assessment task]', '(insert number here based on the number of credit hours)'):
                    assert marker in joined, marker
                assert not [g for g in GUIDANCE if g in joined], [g for g in GUIDANCE if g in joined]
                assert 'Semester 20__' in headers
                page.check('[data-f="include_guidance"]')
                noted = tmp / f'{name}-noted.docx'
                generate(page, noted)
                assert not [g for g in GUIDANCE if g not in everything(noted)], [g for g in GUIDANCE if g not in everything(noted)]
                page.uncheck('[data-f="include_guidance"]')

                # preview identifies what is missing and jumps to it
                page.click('#previewOpen')
                preview = page.inner_text('#previewBody')
                assert 'required item(s) missing' in preview and '[Instructor email]' in preview and 'Schedule row 1: CLO alignment' not in preview
                assert 'Performance Indicator(s)' in page.inner_text('#previewBody') or 'PERFORMANCE INDICATOR(S)' in preview
                page.locator('#previewBody .syl-jump', has_text='Instructor email').first.click()
                assert not page.locator('#preview').evaluate('d => d.open')
                assert page.evaluate('document.activeElement.dataset.f') == 'email'

                # final is refused while essentials are missing; percentages are checked in both modes
                for box in page.locator('#schedule tr[data-row="0"] [data-clo]:checked').all():
                    box.uncheck()
                message = refused(page, 'final')
                assert 'Semester' in message and 'Schedule row 1: CLO alignment' in message and 'At least one assessment' in message
                fill_details(page)
                page.fill('#assessments tr[data-row="4"] [data-a="percent"]', '10')
                assert 'must total 100' in refused(page, 'draft')
                assert 'not 100%' in refused(page, 'final')
                page.fill('#assessments tr[data-row="4"] [data-a="percent"]', '20')
                align_clos(page, 'EE 351')

                # week ranges are validated
                for bad in ('17', '5-3', 'soon'):
                    cell(page, 0, 'weeks').fill(bad)
                    assert 'not a week or week range' in refused(page, 'draft'), bad
                cell(page, 0, 'weeks').fill('1-2')

                # edit, add, remove and reorder; a different hour total warns but never blocks
                rows_now = schedule(page)
                cell(page, 0, 'title').fill('Edited topic title')
                cell(page, 0, 'number').fill('1a')
                cell(page, 0, 'hours').fill('6')
                cell(page, 0, 'tasks').fill('Quiz and reading')
                page.click('#addTopic')
                new = len(rows_now)
                cell(page, new, 'weeks').fill('15')
                cell(page, new, 'title').fill('Added review session')
                cell(page, new, 'hours').fill('2')
                page.locator(f'#schedule tr[data-row="{new}"] [data-clo="{codes_of("EE 351")[0]}"]').check()
                page.click('#schedule tr[data-row="2"] [data-move="-1"]')
                page.click('#schedule tr[data-row="3"] [data-delete]')
                state = schedule(page)
                assert len(state) == len(rows_now)
                assert state[0]['title'] == 'Edited topic title' and state[0]['number'] == '1a' and state[-1]['title'] == 'Added review session'
                assert state[1]['title'] == rows_now[2]['title'] and state[2]['title'] == rows_now[1]['title']
                assert rows_now[3]['title'] not in [r['title'] for r in state]
                total = page.inner_text('#hoursTotal')
                assert 'Curriculum: 90' in total and 'Difference: -10' in total and 'bad' in page.get_attribute('#hoursTotal', 'class'), total
                for i in range(1, 6):
                    assert page.inner_text(f'#done{i}') == 'Complete', (i, page.inner_text(f'#done{i}'))

                page.click('#previewOpen')
                preview = page.inner_text('#previewBody')
                assert 'All required items' in preview and 'Edited topic title' in preview and 'Added review session' in preview and FILL['email'] in preview
                assert page.locator('#previewBody mark').count() == 0, page.locator('#previewBody mark').all_inner_texts()
                if keep:
                    page.locator('#preview').screenshot(path=str(keep / f'{name}-preview.png'))
                page.click('#previewClose')

                final = out / f'{name}-EE351.docx'
                assert generate(page, final, 'final') == 'EE351_Course_Syllabus_T261.docx'
                assert 'schedule contact hours total 80' in page.inner_text('#status')
                root, headers = check_common(final, COURSES['EE 351'], f'{name} final')
                assert highlights(final) == 0
                assert word_rows(final) == as_word(state), (word_rows(final), as_word(state))
                assert 'First Semester 2026 - 2027' in headers and 'Communications and Networks Engineering' in headers
                info = ' '.join(' '.join(r) for r in rows(table(root, 'Course Code:')))
                for key in ('email', 'office', 'office_hours', 'location'):
                    assert FILL[key] in info, key
                plan = rows(table(root, 'Proportion of Final Assessment'))
                assert [r[1] for r in plan[1:]] == [a[0] for a in ASSESSMENTS] and [r[3] for r in plan[1:]] == [f'{a[2]}%' for a in ASSESSMENTS]
                text = paragraphs(root)
                assert 'the absence of 18 hours results in a Denied Notice' in ' '.join(' '.join(text).split())
                for wanted in ('Test requirement line one.', 'Test requirement line two.', 'Test laboratory', 'Test homework policy.', 'Test assumption.'):
                    assert wanted in text, wanted
                assert not [g for g in GUIDANCE if g in everything(final)]

                # save and reopen: exactly the saved version, without any question
                page.click('#saveDraft')
                assert page.inner_text('#status').startswith('Draft saved')
                dialogs.clear()
                page.reload(); page.wait_for_selector('#done1'); open_all(page)
                assert schedule(page) == state and page.input_value('[data-f="email"]') == FILL['email'] and not dialogs
                assert page.locator('#topicsChanged').is_hidden()

                # export, clear, import
                with page.expect_download() as dl:
                    page.click('#exportConfig')
                exported = tmp / f'{name}-config.json'
                dl.value.save_as(exported)
                cfg = json.loads(exported.read_text(encoding='utf-8'))
                assert cfg['schema'] == 'cip-syllabus-config' and cfg['term'] == '261' and cfg['schedule_source'] == 'custom' and len(cfg['topics']) == len(state)
                page.click('#resetConfig')
                open_all(page)
                assert page.input_value('[data-f="email"]') == '' and schedule(page) == expected_rows('EE 351')
                page.set_input_files('#importConfig', str(exported))
                page.locator('#status', has_text='Semester details imported.').wait_for()
                open_all(page)
                assert schedule(page) == state

                # renumbered and reworded CLOs: nothing is silently reused
                stale = json.loads(exported.read_text(encoding='utf-8'))
                first_text = stale['curriculum']['clos'][0]['text']
                first_code = stale['curriculum']['clos'][0]['code']
                stale['curriculum']['clos'][0] = {'code': '9.9', 'text': first_text}
                stale['curriculum']['clos'][1]['text'] = 'Wording the CLO no longer has'
                second_code = stale['curriculum']['clos'][1]['code']
                for row in stale['topics']:
                    row['clos'] = []
                stale['topics'][0]['clos'] = ['9.9']
                stale['topics'][1]['clos'] = [second_code]
                changed = tmp / f'{name}-stale.json'
                changed.write_text(json.dumps(stale), encoding='utf-8')
                page.set_input_files('#importConfig', str(changed))
                page.wait_for_selector('#stale:not([hidden]) li')
                assert page.locator('#stale li').count() == 2
                assert page.locator('#stale li[data-code="9.9"] select').input_value() == first_code
                assert 'review them' in refused(page, 'draft')
                open_all(page)
                page.fill('[data-f="office"]', 'edited while stale')
                assert page.locator('#stale li').count() == 2
                page.click('#resolveStale')
                assert page.locator('#stale').is_hidden()
                open_all(page)
                assert page.locator(f'#schedule tr[data-row="0"] [data-clo="{first_code}"]').is_checked()
                generate(page, tmp / f'{name}-resolved.docx')

                # the curriculum's topic list changes after the schedule was saved
                mine = schedule(page)
                revised = json.loads(CURRICULUM.read_text(encoding='utf-8'))
                topics = next(c for c in revised['curriculum']['courses'] if c['course_code'] == 'EE 351')['course_topics']
                topics[0]['topic_title'] = 'Revised first topic'
                topics[1]['contact_hours'] = 12
                topics.append({'topic_number': 11, 'topic_title': 'Brand new topic', 'contact_hours': 3})
                revision = tmp / f'{name}-revised.json'
                revision.write_text(json.dumps(revised), encoding='utf-8')
                served[0] = revision
                page.reload(); page.wait_for_selector('#done1'); open_all(page)
                notice = page.inner_text('#topicsChanged')
                for wanted in ('title changed', 'Revised first topic', 'contact hours changed from 8 to 12', 'was added', 'Brand new topic'):
                    assert wanted in notice, (wanted, notice)
                assert schedule(page) == mine
                page.fill('[data-f="office"]', 'still pending')
                page.reload(); page.wait_for_selector('#done1'); open_all(page)
                assert not page.locator('#topicsChanged').is_hidden() and schedule(page) == mine
                page.click('#keepSchedule')
                assert page.locator('#topicsChanged').is_hidden() and schedule(page) == mine
                served[0] = CURRICULUM
                page.reload(); page.wait_for_selector('#done1'); open_all(page)
                assert not page.locator('#topicsChanged').is_hidden()                              # changed back: reported again
                dialogs.clear()
                page.click('#resetFromChange')
                open_all(page)
                assert len(dialogs) == 1 and schedule(page) == expected_rows('EE 351') and page.locator('#topicsChanged').is_hidden()
                page.fill('[data-f="office"]', 'edited while stale')

                # a draft from the earlier 16-week form keeps what was typed
                page.evaluate("""() => { const s = JSON.parse(localStorage.getItem('cip.syllabus.v1'));
                    s.records['EE 351|998'] = { schema: 'cip-syllabus-config', version: 1, course_code: 'EE 351', term: '998', schedule_source: 'custom',
                        weekly: [{ topic: 'Old week one', clos: [], tasks: 't', hours: '6' }, { topic: '', clos: [], tasks: '', hours: '' }] };
                    localStorage.setItem('cip.syllabus.v1', JSON.stringify(s)); }""")
                page.fill('#term', '998'); page.press('#term', 'Tab')
                open_all(page)
                assert schedule(page) == [{'weeks': '1', 'number': '', 'title': 'Old week one', 'hours': '6', 'tasks': 't', 'clos': []}]
                page.fill('#term', '261'); page.press('#term', 'Tab')

                # second representative course, drafted then finalised
                page.select_option('#courseSelect', 'EE 322')
                fill_details(page)
                align_clos(page, 'EE 322')
                sample = out / f'{name}-EE322.docx'
                assert generate(page, sample, 'final') == 'EE322_Course_Syllabus_T261.docx'
                check_common(sample, COURSES['EE 322'], f'{name} EE322')
                assert highlights(sample) == 0 and word_rows(sample) == as_word(schedule(page))
                if keep:
                    page.screenshot(path=str(keep / f'{name}-page.png'), full_page=True)
                page.select_option('#courseSelect', 'EE 351')
                open_all(page)
                assert page.input_value('[data-f="office"]') == 'edited while stale'

                # a course without topics: an empty, editable schedule and nothing invented
                page.select_option('#courseSelect', 'EE 415')
                open_all(page)
                assert schedule(page) == [] and page.is_disabled('#resetTopics') and page.is_disabled('#recalcWeeks')
                assert 'No curriculum-derived schedule is available' in page.inner_text('details[data-section="3"]')
                message = refused(page, 'final')
                assert 'At least one topic' in message and 'A textbook or reference' in message
                page.click('#addTopic')
                cell(page, 0, 'title').fill('Instructor topic (test)')
                page.fill('[data-f="extra_textbooks"]', 'Instructor textbook (test)')
                assert 'A textbook or reference' not in refused(page, 'final')
                added = tmp / f'{name}-415.docx'
                generate(page, added)
                assert 'Instructor textbook (test)' in everything(added) and word_rows(added)[0][2] == 'Instructor topic (test)'

                every = page.evaluate("""async () => {
                    const g = window.psuSyllabusGenerator, data = await (await fetch('../data/ee_curriculum.json')).json(), out = {};
                    for (const course of data.curriculum.courses) {
                        try {
                            const config = g.defaultConfig(course, '261');
                            const table = await (await fetch('../data/topic_clo_suggestions.json')).json();
                            config.topics = g.suggestSchedule(course, '15', table);
                            const r = await g.generateDocxBlob(course, data.program_identity, config, '../templates/PSU-Course-Syllabus-Template.docx', 'draft', data.abet.performance_indicators);
                            const bytes = new Uint8Array(await r.blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
                            out[course.course_code] = btoa(s);
                        } catch (e) { out[course.course_code] = 'ERROR ' + e.message; }
                    }
                    return out;
                }""")
                for code, payload in every.items():
                    assert not payload.startswith('ERROR'), (code, payload)
                    path = tmp / f'{name}-all-{code.replace(" ", "")}.docx'
                    path.write_bytes(base64.b64decode(payload))
                    check_common(path, COURSES[code], f'{name} {code}')
                    if COURSES[code].get('course_topics'):
                        assert word_rows(path) == as_word(expected_rows(code)), (code, word_rows(path))

                page.set_viewport_size({'width': 390, 'height': 844})
                page.select_option('#courseSelect', 'EE 351')
                open_all(page)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'mobile overflow'
                page.click('#previewOpen')
                assert page.locator('#preview').evaluate('d => d.scrollWidth <= d.clientWidth + 1'), 'mobile preview overflow'
                assert not errors, errors
                assert not outside, outside
                results.append(f'PASS {name} {browser.version} [{CURRICULUM.name}]: topic schedule, weeks, edit/reorder, reset, preview, draft/final, save/reopen, export/import, stale-CLO and changed-topic guards, {len(every)} courses')
                browser.close()
    finally:
        server.terminate()
    print('\n'.join(results))


if __name__ == '__main__':
    main()
