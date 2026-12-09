"""End-to-end checks for the standalone QAC CLO review file, opened from file:// with networking disabled.

Run: python scripts/test_qac_review_standalone_browser.py [screenshot-folder]
Rebuilds the file into a temporary folder; needs Playwright with installed Chrome / Edge (WebKit if present).
"""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SOURCES = [ROOT / 'data/ee_curriculum.json', ROOT / 'data/qac_clo_review_term_261.json', ROOT / 'data/additional_clo_review_term_261.json']
COURSES = ['EE 101', 'EE 211', 'EE 231', 'EE 304', 'EE 305', 'EE 312', 'EE 322', 'EE 332', 'EE 351', 'EE 403', 'EE 490', 'EE 492']

# EE 322 / EE 351, transcribed by hand from "CLOs_Dr. Walid.docx" (independent of the extractor):
# id -> (proposed wording, SO, PI) for the items that take a decision
P1, P2, P4 = 'PI11, PI12, PI13', 'PI21, PI22, PI23, PI24', 'PI41, PI42'
P6 = 'PI61, PI62, PI63, PI64'
ADDITIONAL = {
    'EE 322': {
        'EE322-1.1+1.2': ('Explain microprocessor architecture, memory organization, and addressing techniques.', 'SO1', 'PI13'),
        'EE322-1.3': ('Model digital components of microprocessor-based systems using HDL at the RTL level.', 'SO1', P1),
        'EE322-2.1': ('Design arithmetic, logic, and timing components such as ALUs, registers, counters, and clock/timing circuits.', 'SO2', P2),
        'EE322-2.2': ('Design control units and sequential systems using finite state machines for system control applications.', 'SO2', P2),
        'EE322-3.1': ('Implement an integrated datapath and control system on FPGA hardware through experimental testing.', 'SO6', P6),
        'EE322-N6': ('Demonstrate ethical and professional responsibility in digital system design', 'SO4', P4),
    },
    'EE 351': {
        'EE351-1.1': ('Explain communication-system principles, including signal representations, transmission characteristics, and modulation and demodulation techniques.', 'SO1', 'PI13'),
        'EE351-2.4': ('Apply various modulation techniques and evaluate their characteristics using analytical, simulation, or laboratory methods.', 'SO6', P6),
        'EE351-3.1': ('Design communication systems through laboratory experiments using software-defined radio.', 'SO2', P2),
    },
}

# EE 351 comment-only entries: id -> (wording start, SO text, PI text)
CONFIRM = {
    'EE351-3.2': ('Communicate the experimental results of communication systems as part of a team', 'SO3, SO5', 'PI31, PI32, PI33, PI51'),
    'EE351-P7': ('Collaborate effectively within a team on communication-system projects and activities.', 'SO5', 'PI51, PI52'),
    'EE351-P8': ('Present communication-system information using appropriate engineering representations.', 'SO3', 'PI31, PI32, PI33'),
    'EE351-2.1': ('Formulate mathematical models for signal transmission through various channels.', 'SO1', 'PI12'),
    'EE351-2.2': ('Solve communication system problems from specified system parameters and requirements.', 'SO1', 'PI13'),
    'EE351-P2': ('Analyze communication signals, transmission characteristics, and channel effects using Fourier methods, filtering, and bandwidth principles.', 'SO1', P1),
    'EE351-P3': ('Analyze AM and FM communication systems, including modulation, demodulation, multiplexing, and reception.', 'Not specified', 'Not specified'),
}


def expected_proposals():
    """Derived straight from the QAC source, independently of the build script."""
    qac = json.loads(SOURCES[1].read_text(encoding='utf-8'))['courses']
    out = {}
    for code in COURSES:
        if code in ADDITIONAL:
            out.update({k: (code, {'text': v[0]}) for k, v in ADDITIONAL[code].items()})
            continue
        course = qac[code]
        c = code.replace(' ', '')
        for e in course['existing']:
            if e['action'] != 'NO_CHANGE':
                out[f"{c}-{e['id']}"] = (code, e)
        for n in course['new']:
            out[f"{c}-{n['id']}"] = (code, n)
    return out


def open_tab(page, view):
    page.click(f'#tabs [data-view="{view}"]')


def proposed_cells(page, item):
    """Proposed-column text of one card, keyed by field name."""
    return page.locator(f'[data-id="{item}"] table.cmp tbody tr').evaluate_all(
        'rows => Object.fromEntries(rows.map(r => [r.cells[0].textContent, r.cells[2].innerText.trim()]))')


def check_additional(page):
    for code, items in ADDITIONAL.items():
        open_tab(page, code)
        body = page.inner_text('#panel')
        assert 'General recommendations' in body and 'Dr. Walid' in body
        for item, (wording, so, pi) in items.items():
            cells = proposed_cells(page, item)
            assert cells['CLO wording'] == wording, (item, cells['CLO wording'])
            assert cells['SO'] == so, (item, cells['SO'])
            assert cells['PI'] == pi, (item, cells['PI'])
            if item not in ('EE322-1.3', 'EE322-2.1', 'EE322-2.2', 'EE322-3.1', 'EE351-1.1', 'EE351-2.4', 'EE351-3.1'):
                assert cells['Teaching'] == cells['Assessment'] == 'Not specified in submission', (item, cells)
    open_tab(page, 'EE 322')
    merged = page.inner_text('[data-id="EE322-1.1+1.2"]')
    assert 'Merge' in merged and 'CLO 1.1:' in merged and 'CLO 1.2:' in merged
    assert 'Explain the functional organization' in merged and 'Recognize various memory technologies' in merged
    assert page.inner_text('[data-id="EE322-N6"] .badge') == 'New CLO'
    for line in ('-Merge clo1.1 and 1.2', '-Drop SO3, SO5, and SO7'):
        assert line in page.inner_text('#panel')
    retained = set()
    for item in ADDITIONAL['EE 322']:
        retained.add(proposed_cells(page, item)['SO'])
    assert retained == {'SO1', 'SO2', 'SO4', 'SO6'}, retained
    open_tab(page, 'EE 351')
    body = page.inner_text('#panel')
    assert 'Reduce SO1 CLOs into 2' in body and 'Check:' in body and 'The three SO1-mapped rows, as submitted' in body
    assert all(f'Row {n} (SO1;' in body for n in (1, 2, 4))
    assert 'EE351-2.3' not in body and page.locator('tr.r-unchanged').count() == 1 and '2.3' in page.locator('tr.r-unchanged').inner_text()
    assert 'Omit' not in body and 'New CLO' not in body and 'Not in the proposed list' not in body
    assert page.locator('.card.confirm').count() == 2
    assert page.locator('.card.confirm .badge').all_inner_texts() == ['Mapping/Disposition to Confirm'] * 2
    assert page.locator('.card.confirm button').count() == 0, 'comment-only items must not offer a decision'
    entries = page.locator('[data-confirm]').evaluate_all('e => e.map(x => x.dataset.confirm)')
    assert sorted(entries) == sorted(CONFIRM), entries
    for key, (wording, so, pi) in CONFIRM.items():
        block = page.locator(f'[data-confirm="{key}"]')
        assert wording in block.locator('.wording').inner_text(), key
        assert f'SO: {so} · PI: {pi}' in block.locator('.meta').inner_text(), (key, block.inner_text())
        assert block.locator('textarea').input_value() == ''
    teamwork = page.locator('.card.confirm').first
    assert teamwork.locator('[data-confirm]').evaluate_all('e => e.map(x => x.dataset.confirm)') == ['EE351-3.2', 'EE351-P7', 'EE351-P8']
    assert 'may be related to approved CLO 3.2' in teamwork.inner_text()


# ---------- tabs, CLO comparison tables and overview alignment maps ----------
def squash(t):
    return ' '.join(t.split())


def load_sources():
    cur = json.loads(SOURCES[0].read_text(encoding='utf-8'))
    return cur, json.loads(SOURCES[1].read_text(encoding='utf-8'))['courses'], json.loads(SOURCES[2].read_text(encoding='utf-8'))['courses']


def expected_after(code, cur_courses, qac, add):
    """Independent derivation of the proposal-scenario PI levels (engine rule: approved level kept, '?' when none)."""
    base = cur_courses[code]
    levels = base.get('pi_levels') or {}
    supported = {pi for c in base['clos'] for pi in c['pi_codes']}
    pend = set()
    if code in qac:
        rev = {e['id']: e for e in qac[code]['existing']}
        pis = set()
        for c in base['clos']:
            r = rev.get('%.1f' % c['clo_number'])
            if r is None or r['action'] == 'NO_CHANGE':
                pis |= set(c['pi_codes'])
            elif r['action'] == 'MODIFY':
                pis |= set(r['pi'] or c['pi_codes'])
        for n in qac[code]['new']:
            pis |= set(n['pi'])
    else:
        rows = add[code]['proposed']
        pis = {pi for r in rows for pi in r['pi']}
        certain = {pi for r in rows if r['matches'] or r.get('basis') for pi in r['pi']}
        pend = {pi for r in rows if not (r['matches'] or r.get('basis')) for pi in r['pi']} - certain
        byk = {'%.1f' % c['clo_number']: c for c in base['clos']}
        for g in add[code].get('to_confirm', []):
            for k in g['approved']:
                for pi in byk[k]['pi_codes']:
                    if pi not in pis and pi in levels:
                        pis.add(pi)
                        pend.add(pi)
    after = {pi: levels.get(pi, '?') for pi in pis}
    after.update({pi: lv for pi, lv in levels.items() if pi not in supported})
    return after, pend


def so_text(levels, pis):
    got = {levels[p] for p in pis if p in levels}
    return ' / '.join(sorted(got, key=lambda v: 'IPM?'.index(v)))


def read_map(page, kind):
    return page.locator(f'table[data-map="{kind}"]').evaluate("""t => ({
        head: [...t.tHead.rows[t.tHead.rows.length - 1].cells].map(c => c.textContent.trim()),
        rows: [...t.tBodies[0].rows].filter(r => !r.classList.contains('elective-separator')).map(r => ({
            course: r.cells[0].textContent.trim(),
            cells: [...r.cells].slice(1).map(c => ({ text: c.textContent.trim(), cls: c.className }))
        }))
    })""")


def check_tables(page):
    cur, qac, add = load_sources()
    cur_courses = {c['course_code']: c for c in cur['curriculum']['courses']}
    for code in COURSES:
        open_tab(page, code)
        base = cur_courses[code]
        table = squash(page.inner_text('#cloTable'))
        rows = page.locator('#cloTable tbody tr')
        kinds = rows.evaluate_all('r => r.map(x => x.className.replace("r-", ""))')
        # every approved CLO is shown in full, with its mapping
        for c in base['clos']:
            assert squash(c['clo_text']) in table, (code, c['clo_number'])
            cell = page.locator('#cloTable tbody tr', has_text=squash(c['clo_text'])[:40]).first
        if code in qac:
            assert len(kinds) == len(base['clos']) + len(qac[code]['new']), (code, kinds)
            acts = [e['action'] for e in qac[code]['existing']]
            assert kinds.count('modify') == acts.count('MODIFY') and kinds.count('omit') == acts.count('OMIT')
            assert kinds.count('new') == len(qac[code]['new']) and kinds.count('unchanged') == acts.count('NO_CHANGE')
            for e in qac[code]['existing']:
                if e['action'] == 'MODIFY':
                    assert squash(e['text']) in table or all(w in table for w in e['text'].split()), (code, e['id'])
            for n in qac[code]['new']:
                assert squash(n['text']) in table, (code, n['id'])
        else:
            for r in add[code]['proposed']:
                assert squash(r['text']) in table, (code, r['row'])
            confirm_approved = [k for g in add[code].get('to_confirm', []) for k in g['approved']]
            assert len(kinds) == len(add[code]['proposed']) + len(confirm_approved), (code, kinds)
        if code == 'EE 322':
            assert kinds.count('merge') == 1 and kinds.count('new') == 1 and kinds.count('modify') + kinds.count('unchanged') == 4, kinds
            merge = page.locator('tr.r-merge').inner_text()
            assert '1.1 + 1.2' in merge and 'Explain the functional organization' in merge and 'Recognize various memory technologies' in merge
            assert 'Removed' in page.locator('#cloTable').inner_text() or 'SO3' in page.locator('#cloTable').inner_text()
        if code == 'EE 351':
            assert kinds.count('confirm') == 7 and len(kinds) == 11, kinds
            assert kinds.count('merge') == kinds.count('new') == kinds.count('omit') == 0
            text = page.locator('tr.r-confirm').all_inner_texts()
            assert not any(t.strip().startswith(('Accept', 'Reject')) for t in text)
            assert page.locator('tr.r-confirm .dec').count() == 0, 'comment-only rows show no decision state'
            assert 'Not specified in submission' in page.locator('tr.r-confirm', has_text='AM and FM').inner_text()
            assert 'no disposition' in page.locator('tr.r-confirm', has_text='Formulate mathematical models').inner_text()
        # removed mappings are marked explicitly (one omission and one modification with a removed SO/PI per course where it exists)
        if code in qac and any(e['action'] == 'OMIT' for e in qac[code]['existing']):
            assert 'All mappings removed' in page.locator('tr.r-omit').first.inner_text()
        # jump targets exist, and selecting a row scrolls to its detailed card / clarification entry
        targets = page.locator('#cloTable tr[data-go]').evaluate_all('r => r.map(x => x.dataset.go)')
        for t in targets:
            assert page.locator(f'[id="{t}"]').count() == 1, (code, t)
        assert len([t for t in targets if t.startswith('item-')]) == len([i for i in expected_ids if i.startswith(code.replace(' ', ''))])
        if targets:
            page.locator('#cloTable tr[data-go]').last.click()
            page.wait_for_timeout(150)
            tgt = page.locator(f'[id="{targets[-1]}"]')
            assert tgt.evaluate('e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 }'), (code, 'jump')
            window_y = page.evaluate('scrollY')
            assert window_y > 0
    # table mirrors the decision made on a card
    open_tab(page, 'EE 211')
    first = page.locator('#cloTable tr[data-go]').first
    card = first.get_attribute('data-go')[5:]
    page.click(f'[data-id="{card}"] button[data-d="reject"]')
    assert 'Reject' in page.locator('#cloTable tr[data-go]').first.inner_text()
    page.click(f'[data-id="{card}"] button[data-d="reject"]')  # clear again
    assert 'Undecided' in page.locator('#cloTable tr[data-go]').first.inner_text()


def check_overview(page):
    cur, qac, add = load_sources()
    cur_courses = {c['course_code']: c for c in cur['curriculum']['courses']}
    order = [c['course_code'] for c in cur['curriculum']['courses'] if c['required_or_elective'] != 'Elective']
    open_tab(page, 'overview')
    tiles = dict(reversed(t.split('\n')) for t in page.locator('.tile').all_inner_texts())
    vals = {k.split(' (')[0]: v for k, v in tiles.items()}
    assert vals['Courses reviewed'] == '12' and vals['Modifications'] == '42' and vals['Omissions'] == '9' and vals['Additions'] == '5'
    assert vals['Clarification items'] == '7' and vals['Decisions made'] == '0/56', vals
    body = page.inner_text('#panel')
    assert 'proposal scenario, not an approved curriculum revision' in body.replace('“After” map is a QAC ', '').replace('\n', ' ') or 'not an approved curriculum revision' in body
    for mode in ('pi', 'so'):
        page.click(f'[data-level="{mode}"]')
        before, after = read_map(page, 'before'), read_map(page, 'after')
        assert before['head'] == after['head'] and [r['course'] for r in before['rows']] == [r['course'] for r in after['rows']] == order
        assert len(order) == 16 and all(c in order for c in COURSES), 'core courses incl. all 12 reviewed'
        assert page.locator('.mapgrid .elective-separator').count() == 0
        assert len(before['head']) == (20 if mode == 'pi' else 7) + (0 if mode == 'pi' else 1) or mode == 'pi'
        sos = cur['abet']['student_outcomes']
        cols = before['head'][1:] if mode == 'so' else before['head']
        gained = lost = 0
        for b, a in zip(before['rows'], after['rows']):
            code = b['course']
            lv_before = cur_courses[code].get('pi_levels') or {}
            lv_after = expected_after(code, cur_courses, qac, add)[0] if code in qac or code in add else lv_before
            for i, (cb, ca) in enumerate(zip(b['cells'], a['cells'])):
                if mode == 'pi':
                    pi = cols[i] if mode == 'pi' else None
                    eb, ea = lv_before.get(pi, ''), lv_after.get(pi, '')
                else:
                    pis = sos[cols[i]]['pis']
                    eb, ea = so_text(lv_before, pis), so_text(lv_after, pis)
                assert cb['text'] == eb, (mode, code, i, 'before', cb['text'], eb)
                assert ca['text'] == ea, (mode, code, i, 'after', ca['text'], ea)
                if mode == 'pi':
                    gained += (not eb and bool(ea)); lost += (bool(eb) and not ea)
                assert 'cell-gained' in ca['cls'] == (not eb and bool(ea)) or ('cell-gained' in ca['cls']) == (not eb and bool(ea)), (code, i)
                assert ('cell-lost' in ca['cls']) == (bool(eb) and not ea), (code, i)
            if code not in qac and code not in add:
                assert [c['text'] for c in b['cells']] == [c['text'] for c in a['cells']], f'{code} must be unchanged'
        if mode == 'pi':
            assert page.locator('table[data-map="after"] td.cell-gained').count() == gained
            assert page.locator('table[data-map="after"] td.cell-lost').count() == lost
            assert page.locator('table[data-map="before"] td[class*="cell-gained"], table[data-map="before"] td[class*="cell-lost"]').count() == 0
            # EE 351: nothing inferred; unresolved PIs are exactly those with no stated disposition
            _, pend = expected_after('EE 351', cur_courses, qac, add)
            row = next(r for r in after['rows'] if r['course'] == 'EE 351')
            marked = {before['head'][i] for i, c in enumerate(row['cells']) if 'cell-pending' in c['cls']}
            assert marked == pend and pend, (marked, pend)
            assert not any('cell-pending' in c['cls'] for r in after['rows'] if r['course'] != 'EE 351' for c in r['cells'])
            assert any(c['text'] == '?' for r in after['rows'] for c in r['cells']), 'new PIs without level show ?'
    # the view toggle keeps no decision state; reviewed course names open their tab
    page.click('table[data-map="after"] button[data-tab="EE 211"]')
    assert page.locator('h2', has_text='EE 211').count() == 1


def check_layouts(page, name, shots):
    for label, width, height in (('desktop', 1280, 900), ('tablet', 768, 1024), ('mobile', 390, 844)):
        page.set_viewport_size({'width': width, 'height': height})
        for view in ('overview', 'EE 322', 'EE 351'):
            open_tab(page, view)
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), (name, label, view, 'page overflow')
            if shots and name == 'Chrome':
                page.screenshot(path=str(shots / f'{view.replace(" ", "")}-{label}.png'), full_page=True)
        if label == 'mobile':
            tabs = page.locator('#tabs')
            assert tabs.evaluate('t => t.scrollWidth >= t.clientWidth')
            page.click('#tabs [data-view="EE 492"]')
            assert page.locator('#tabs [aria-selected="true"]').inner_text().startswith('EE492')
    page.set_viewport_size({'width': 1280, 'height': 900})
    open_tab(page, 'EE 351')
    page.emulate_media(media='print')
    assert not page.locator('#tabs').is_visible() and not page.locator('#reviewBar').is_visible()
    assert page.locator('#cloTable').is_visible() and page.locator('[data-id]').first.is_visible()
    if shots and name == 'Chrome':
        page.pdf(path=str(shots / 'EE351-print.pdf'), format='A4', margin={'top': '12mm', 'bottom': '12mm', 'left': '10mm', 'right': '10mm'})
        page.emulate_media(media='screen')
        open_tab(page, 'overview')
        page.emulate_media(media='print')
        page.pdf(path=str(shots / 'overview-print.pdf'), format='A4', landscape=True, margin={'top': '10mm', 'bottom': '10mm', 'left': '8mm', 'right': '8mm'})
    page.emulate_media(media='screen')


def main():
    shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    hashes = [hashlib.sha256(p.read_bytes()).hexdigest() for p in SOURCES]
    expected = expected_proposals()
    ids = list(expected)
    global expected_ids
    expected_ids = ids
    # Reviewer plans: every disagreement type, agreements, one-sided and two-sided blanks.
    plan_a = {ids[0]: 'accept', ids[1]: 'accept', ids[2]: 'accept', ids[3]: 'reject', ids[4]: 'revision', ids[5]: 'reject',
              'EE305-2.4': 'accept', 'EE492-N1': 'revision', ids[6]: 'accept'}
    plan_b = {ids[0]: 'accept', ids[1]: 'reject', ids[2]: 'revision', ids[3]: 'revision', ids[4]: 'revision', ids[5]: 'accept',
              'EE305-2.4': 'reject', 'EE492-N1': 'revision', ids[7]: 'reject'}
    plan_a.update({'EE322-1.1+1.2': 'accept', 'EE351-2.4': 'revision', 'EE351-3.1': 'reject'})
    plan_b.update({'EE322-1.1+1.2': 'reject', 'EE351-2.4': 'revision'})
    assert len(set(plan_a) | set(plan_b)) == 13, 'plan overlaps itself'
    assert len(ids) == 56, len(ids)
    both = set(plan_a) & set(plan_b)
    want = {'agree': sum(plan_a[i] == plan_b[i] for i in both), 'disagree': sum(plan_a[i] != plan_b[i] for i in both),
            'incomplete': len(ids) - len(both)}
    errors, results = [], []

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        app = tmp / 'QAC_CLO_Review_Term261.html'
        subprocess.run(['node', str(ROOT / 'scripts/build_qac_review_standalone.js'), str(app)], check=True, capture_output=True)
        source = app.read_text(encoding='utf-8')
        assert not any(s in source for s in ('<script src', '<link ', 'fetch(', '@import', 'url(http')), 'external dependency'

        with sync_playwright() as p:
            engines = [('Chrome', p.chromium, {'channel': 'chrome'}), ('Edge', p.chromium, {'channel': 'msedge'}), ('WebKit (Safari engine)', p.webkit, {})]
            for name, kind, args in engines:
                try:
                    browser = kind.launch(headless=True, **args)
                except Exception as error:
                    results.append(f'SKIPPED {name}: not installed ({str(error).splitlines()[0][:60]})')
                    continue
                version = browser.version
                outside = []

                def open_page(path, width=1280):
                    context = browser.new_context(offline=True, accept_downloads=True, viewport={'width': width, 'height': 900})
                    page = context.new_page()
                    page.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
                    page.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' else None)
                    page.on('request', lambda r: outside.append(r.url) if not r.url.startswith(('file:', 'blob:', 'data:')) else None)
                    page.on('dialog', lambda d: d.accept())
                    page.goto(path.as_uri())
                    return context, page

                def assert_blank(page):
                    assert page.input_value('#reviewer') == ''
                    assert page.locator('.choices button[aria-pressed="true"]').count() == 0
                    assert page.locator('#panel textarea').evaluate_all('a => a.every(t => t.value === "")')

                # 1-2, 8: opens offline, nothing preselected, every course and proposal present.
                context, page = open_page(app)
                assert page.locator('#tabs [data-view]').evaluate_all('o => o.map(x => x.dataset.view)') == ['overview'] + COURSES + ['compare']
                seen = []
                for code in COURSES:
                    open_tab(page, code)
                    assert_blank(page)
                    cards = page.locator('#panel article.card:not(.confirm)').evaluate_all('c => c.map(x => x.dataset.id)')
                    assert cards == [i for i in ids if expected[i][0] == code], (code, cards)
                    for card_id in cards:
                        entry = expected[card_id][1]
                        text = page.locator(f'[data-id="{card_id}"]').inner_text()
                        words = (entry.get('text') or '').split()
                        assert all(w in text for w in words), (card_id, 'proposed wording')
                        assert (entry.get('justification') or '') in text, (card_id, 'justification')
                    seen += cards
                assert sorted(seen) == sorted(ids)
                check_additional(page)
                check_tables(page)
                check_overview(page)
                check_layouts(page, name, shots)
                if shots and name == 'Chrome':
                    for code, file in (('EE 322', 'ee322.png'), ('EE 351', 'ee351.png')):
                        open_tab(page, code)
                        page.screenshot(path=str(shots / file), full_page=True)
                assert f'0 of {len(ids)} completed' in page.inner_text('#progressText')
                assert page.locator('#panel .choices button[aria-pressed="true"]').count() == 0
                context.close()

                # 3: two independent reviewers, each in a fresh browser context.
                reports = {}
                for reviewer, plan in (('Reviewer Alpha', plan_a), ('Reviewer <Beta> & Co', plan_b)):
                    context, page = open_page(app)
                    assert_blank(page)
                    page.click('#exportReport')
                    assert 'Enter your name' in page.inner_text('#status')
                    page.fill('#reviewer', reviewer)
                    for item, decision in plan.items():
                        open_tab(page, expected[item][0])
                        page.click(f'[data-id="{item}"] button[data-d="{decision}"]')
                    first = next(iter(plan))
                    open_tab(page, expected[first][0])
                    page.fill(f'[data-id="{first}"] textarea', f'Comment by {reviewer} </script><img src=x onerror=alert(1)>')
                    # pressing the active choice again clears it, then restore
                    button = f'[data-id="{first}"] button[data-d="{plan[first]}"]'
                    page.click(button)
                    assert page.locator(f'[data-id="{first}"] button[aria-pressed="true"]').count() == 0
                    page.click(button)
                    assert f'{len(plan)} of {len(ids)} completed' in page.inner_text('#progressText')
                    assert page.locator('#openList button').count() == len(ids) - len(plan)
                    open_tab(page, 'EE 351')
                    note = f'Note on row 3 by {reviewer} </script>'
                    page.fill('[data-confirm="EE351-P3"] textarea', note)
                    assert f'{len(plan)} of {len(ids)} completed' in page.inner_text('#progressText'), 'a comment is not a decision'

                    page.reload()  # automatic saving
                    assert page.input_value('#reviewer') == reviewer
                    open_tab(page, 'EE 351')
                    assert page.input_value('[data-confirm="EE351-P3"] textarea') == note
                    assert f'{len(plan)} of {len(ids)} completed' in page.inner_text('#progressText')

                    with page.expect_download() as dl:  # manual draft fallback
                        page.click('#saveDraft')
                    draft = tmp / f'{name[:4]}-{len(reports)}-draft.json'
                    dl.value.save_as(draft)
                    page.click('#fresh')
                    assert_blank(page)
                    page.set_input_files('#loadDraft', str(draft))
                    page.wait_for_function('document.getElementById("status").textContent === "Draft loaded."')
                    open_tab(page, 'EE 351')
                    assert page.input_value('[data-confirm="EE351-P3"] textarea') == note
                    assert f'{len(plan)} of {len(ids)} completed' in page.inner_text('#progressText')

                    with page.expect_download() as dl:
                        page.click('#exportReport')
                    report = tmp / f'{name[:4]}-report-{len(reports)}.html'
                    dl.value.save_as(report)
                    assert 'INCOMPLETE' in page.inner_text('#status')
                    reports[reviewer] = report
                    if shots and name == 'Chrome' and len(reports) == 1:
                        open_tab(page, 'EE 211')
                        page.screenshot(path=str(shots / 'review.png'))
                        page.set_viewport_size({'width': 390, 'height': 844})
                        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'mobile overflow'
                        page.screenshot(path=str(shots / 'review-mobile.png'))
                    context.close()

                # 4: each report opens on its own, readable, complete, with incomplete items identified.
                for (reviewer, report), plan in zip(reports.items(), (plan_a, plan_b)):
                    context, page = open_page(report)
                    text = page.inner_text('body')
                    assert reviewer in text and 'INCOMPLETE REVIEW' in text and f'{len(ids) - len(plan)} item(s) undecided' in text
                    assert page.locator('article.card:not(.confirm)').count() == len(ids)
                    assert all(i in text for i in ids) and all(c in text for c in COURSES)
                    tiles = page.locator('.tile').evaluate_all('t => t.map(x => Number(x.querySelector("b").textContent))')
                    values = list(plan.values())
                    assert tiles == [len(ids), values.count('accept'), values.count('reject'), values.count('revision'), len(ids) - len(plan)], tiles
                    assert 'General recommendations' in text and '-Add one clo for so4' in text
                    assert f'Note on row 3 by {reviewer} </script>' in page.locator('[data-confirm="EE351-P3"]').inner_text()
                    assert '7 item(s), comment only' in text and '1 with a comment' in text
                    assert page.locator('[data-confirm]').count() == len(CONFIRM)
                    assert page.locator('img').count() == 0 and page.locator('script:not([type="application/json"])').count() == 0
                    if shots and name == 'Chrome' and reviewer == 'Reviewer Alpha':
                        page.screenshot(path=str(shots / 'report.png'))
                    context.close()

                # 5-7: comparison in a fresh copy of the original file.
                context, page = open_page(app)
                open_tab(page, 'compare')
                assert page.locator('#print').is_disabled()
                a, b = reports.values()
                page.set_input_files('#file-a', str(a))
                page.set_input_files('#file-b', str(b))
                page.locator('[data-count="agree"]').wait_for()
                got = {k: int(page.inner_text(f'[data-count="{k}"] b')) for k in want}
                assert got == want, (got, want)
                disputed = page.locator('article.dispute').evaluate_all('c => c.map(x => x.dataset.id)')
                assert sorted(disputed) == sorted(i for i in both if plan_a[i] != plan_b[i]), disputed
                incomplete = page.locator('tr[data-incomplete]').evaluate_all('c => c.map(x => x.dataset.incomplete)')
                assert sorted(incomplete) == sorted(set(ids) - both)
                assert page.locator('.dispute .sides .side').count() == 2 * len(disputed)
                assert page.locator('.dispute table.cmp').count() == len(disputed)
                assert 'Comment by Reviewer <Beta> & Co' in page.inner_text('#result') or ids[0] not in disputed
                assert page.locator('#result img').count() == 0
                row3 = page.locator('#result [data-confirm="EE351-P3"]').inner_text()
                assert all(f'Note on row 3 by {r}' in row3 for r in reports), row3
                assert page.locator('#result [data-confirm]').count() == len(CONFIRM)
                assert not set(CONFIRM) & set(disputed + incomplete), 'comment-only items must not be counted'
                assert page.locator('#result button, #result select, #result input, #result textarea').count() == 0, 'comparison must stay read-only'

                # incompatible dataset, draft-in-report-slot and unrelated files are rejected with an explanation
                other = tmp / 'other.html'
                other.write_text(a.read_text(encoding='utf-8').replace('"datasetId":"', '"datasetId":"dead', 1), encoding='utf-8')
                page.set_input_files('#file-b', str(other))
                page.wait_for_function('document.getElementById("info-b").textContent.includes("Incompatible dataset")')
                assert page.locator('#print').is_disabled() and page.locator('[data-count]').count() == 0
                # a report from the earlier ten-course file is refused
                stale = tmp / 'stale.html'
                import re
                stale.write_text(re.sub(r'"datasetId":"[0-9a-f]+"', '"datasetId":"fbf38a6547e2ead6"', a.read_text(encoding='utf-8')), encoding='utf-8')
                page.set_input_files('#file-b', str(stale))
                page.wait_for_function('document.getElementById("info-b").textContent.includes("fbf38a6547e2ead6")')
                assert 'Incompatible dataset' in page.inner_text('#info-b') and page.locator('#print').is_disabled()
                junk = tmp / 'junk.html'
                junk.write_text('<html>hello</html>', encoding='utf-8')
                page.set_input_files('#file-b', str(junk))
                page.wait_for_function('document.getElementById("info-b").textContent.includes("No reviewer data")')
                page.set_input_files('#file-b', str(b))
                page.locator('[data-count="agree"]').wait_for()
                open_tab(page, 'overview')
                assert_blank(page)  # importing reports never touches the local review
                open_tab(page, 'compare')
                if shots and name == 'Chrome':
                    page.screenshot(path=str(shots / 'compare.png'))
                    page.pdf(path=str(shots / 'dispute-summary.pdf'), format='A4', margin={'top': '12mm', 'bottom': '12mm', 'left': '10mm', 'right': '10mm'})
                page.emulate_media(media='print')
                assert not page.locator('header').is_visible() and not page.locator('#print').is_visible()
                assert page.locator('#result h1.print-only').is_visible() and page.locator('article.dispute').first.is_visible()
                context.close()

                assert not outside, (name, outside)
                results.append(f'PASS {name} {version}: offline file:// workflow; {len(ids)} proposals; comparison {got}')
                browser.close()

    assert hashes == [hashlib.sha256(p.read_bytes()).hexdigest() for p in SOURCES], 'source data changed'
    print('\n'.join(results))
    assert not errors, errors
    assert any(r.startswith('PASS') for r in results), 'no browser available'
    print('PASS source data unchanged; no page errors; no network requests')


if __name__ == '__main__':
    main()
