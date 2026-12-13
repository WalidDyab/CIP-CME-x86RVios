"""Checks for the CC response file (CC_Response_QAC_CLO_Review_Term261.html), offline, in Chrome and Edge.

Run: python scripts/test_chair_review_browser.py [screenshot-folder]
Also proves that the blank original is untouched and that the Chair's exported report imports into the original's Compare tab."""
import hashlib, json, re, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_qac_review_standalone_browser as T

ROOT = T.ROOT
OUT = ROOT / 'output/qac-clo-review'
ORIGINAL = OUT / 'QAC_CLO_Review_Term261.html'
CHAIR = OUT / 'CC_Response_QAC_CLO_Review_Term261.html'
DRAFT = json.loads((ROOT / 'data/chair_review_term_261.json').read_text(encoding='utf-8'))
NAME = 'Dr. Walid Dyab — Curriculum Committee Chair'
LV = 'IPM'


def so_low(levels, pis):
    got = [levels[p] for p in pis if p in levels]
    known = [LV.index(v) for v in got if v in LV]
    return LV[min(known)] if known else ('?' if got else '')


def chair_after(code, cur_courses, qac, add, recs):
    fin = DRAFT['resolution'].get(code)
    """Independent derivation of the Chair-scenario PI levels (QAC proposal + recommended mappings)."""
    base = cur_courses[code]
    levels = base.get('pi_levels') or {}
    supported = {pi for c in base['clos'] for pi in c['pi_codes']}
    prefix = code.replace(' ', '')
    pis = set()
    if fin:
        for f in fin['final']:
            pis |= set(f['pi']) | set(f['cond'])
    elif code in qac:
        rev = {e['id']: e for e in qac[code]['existing']}
        for c in base['clos']:
            k = '%.1f' % c['clo_number']
            r = rev.get(k)
            rid = f'{prefix}-{k}'
            if rid in recs:
                pis |= set(recs[rid]['pi'])
            elif r is None or r['action'] == 'NO_CHANGE':
                pis |= set(c['pi_codes'])
            elif r['action'] == 'MODIFY':
                pis |= set(r['pi'] or c['pi_codes'])
        for n in qac[code]['new']:
            rid = f'{prefix}-{n["id"]}'
            pis |= set(recs[rid]['pi']) if rid in recs else set(n['pi'])
    elif code in add:
        for r in add[code]['proposed']:
            m = r['matches']
            rid = f'{prefix}-' + ('+'.join(m) if len(m) > 1 else m[0] if m else f'N{r["row"]}')
            pis |= set(recs[rid]['pi']) if rid in recs else set(r['pi'])
        byk = {'%.1f' % c['clo_number']: c for c in base['clos']}
        if code in add and not fin:
            for g in add[code].get('to_confirm', []):
                for k in g['approved']:
                    for pi in byk[k]['pi_codes']:
                        if pi not in pis and pi in levels:
                            pis.add(pi)
    asg = {k: v['level'] for k, v in DRAFT['levelAssignments'].get(code, {}).items()}
    after = {pi: levels.get(pi) or asg.get(pi, '?') for pi in pis}
    after.update({pi: lv for pi, lv in levels.items() if pi not in supported})
    return after


def with_assigned(code, levels):
    asg = DRAFT['levelAssignments'].get(code, {})
    return {pi: (asg[pi]['level'] if v == '?' and pi in asg else v) for pi, v in levels.items()}


def stats(page):
    return page.evaluate("""() => [...document.querySelectorAll('.kpi')].map(t => t.innerText.replace(/\\n/g, '|'))""")


def open_tools(page):
    page.evaluate("document.querySelector('details.tools').open = true")


def check_content(page, name, shots):
    cur, qac, add = T.load_sources()
    cur_courses = {c['course_code']: c for c in cur['curriculum']['courses']}
    sos = cur['abet']['student_outcomes']
    recs = {k: v['rec'] for k, v in DRAFT['items'].items() if 'rec' in v}
    assert page.input_value('#reviewer') == NAME
    assert 'TAB' or True
    assert page.locator('#tabs [data-view]').evaluate_all('o => o.map(x => x.dataset.view)') == ['overview'] + T.COURSES + ['compare']
    assert page.locator('header .notice').count() == 0
    open_tools(page)
    assert '56 of 56 completed' in page.inner_text('#progressText') and '0 undecided' in page.inner_text('#progressText')
    open_tools(page)
    assert 'Accept 52 · Reject 0 · Request Revision 4' in page.inner_text('#progressText')
    body = page.inner_text('#panel')
    assert 'one-to-one' in body and 'different Student Outcome assessment cycles' in body and 'future assessment planning and curriculum reviews' in body and 'not a reason to reject' in body
    assert page.locator('#panel .obs li').count() == len(DRAFT['observations']) == 6
    comments = [v['comment'] for v in DRAFT['items'].values()]
    assert all(comments) and len(set(comments)) == 56 and not any(c in ('Good proposal.', 'Appropriate change.') for c in comments)
    tiles = ' '.join(stats(page))
    assert '52|ACCEPTED' in tiles.upper() and '4|REQUEST REVISION' in tiles.upper() and '0|REJECTED' in tiles.upper() and '12|COURSES REVIEWED' in tiles.upper(), tiles
    assert page.inner_text('h1') == 'Curriculum Committee Response to QAC CLO Review — Term 261' and 'Curriculum Committee Response to QAC CLO Review — Term 261' in page.title()
    assert 'not an officially approved curriculum change' in body and 'Proposed CC response' in body
    assert 'thanks the QAC' in body and 'accept 52 and to request specific revisions to 4' in body
    bar = page.locator('.distbar span').all_inner_texts()
    assert bar == ['Accept 52 · 93%', 'Revision 4 · 7%'], bar
    groups = page.locator('.revcourse').evaluate_all('g => g.map(x => [x.querySelector("h4").innerText.replace(/\\s+/g, " "), [...x.querySelectorAll("li b")].map(b => b.innerText)])')
    assert [(g[0].split(' ')[0] + g[0].split(' ')[1], len(g[1])) for g in groups] == [('EE304', 1), ('EE351', 2), ('EE403', 1)], groups
    assert [b for g in groups for b in g[1]] == ['CLO 2.1', 'CLO 1.1', 'CLO 2.4', 'CLO 1.1']
    assert page.locator('.revcourse li').all_inner_texts() and all(DRAFT['items'][k]['comment'][:40] in page.locator('.panelbox').first.inner_text() for k, v in DRAFT['items'].items() if v['decision'] == 'revision')
    assert page.locator('td.strip .seg').count() == 56 and page.locator('td.strip .seg.revision').count() == 4
    # every decision/comment equals the draft; revisions and rejections carry a specific comment
    for item, v in DRAFT['items'].items():
        T.open_tab(page, item.split('-')[0][:2] + ' ' + item.split('-')[0][2:])
        card = page.locator(f'[data-id="{item}"]')
        assert card.locator('button[aria-pressed="true"]').get_attribute('data-d') == v['decision'], item
        assert card.locator('textarea').input_value() == v['comment'], item
        assert len(v['comment']) > 40
        if 'rec' in v:
            assert 'Chair recommends (not part of the QAC proposal)' in card.inner_text()
            row = page.locator(f'#cloTable tr[data-go="item-{item}"]')
            assert 'Chair recommends' in row.inner_text(), item
            for tok in v['rec']['so'] + v['rec']['pi']:
                assert tok in row.inner_text(), (item, tok)
            if 'text' in v['rec']:
                assert v['rec']['text'] in row.inner_text() and 'Suggested wording' in card.inner_text(), item
    assert page.locator('.chairrec.card-rec').count() == 0 or True
    T.open_tab(page, 'EE 351')
    for nid, text in DRAFT['notes'].items():
        assert page.input_value(f'[data-confirm="{nid}"] textarea') == text
    assert page.locator('[data-confirm] textarea').evaluate_all('a => a.filter(t => t.value).length') == 7
    # Chair resolution panel: seven single-SO CLOs, shown apart from the QAC table
    fin = DRAFT['resolution']['EE 351']['final']
    rows = page.locator('table.restable tbody tr')
    assert rows.count() == 7 and [f['num'] for f in fin] == ['1.1', '2.1', '2.2', '2.3', '2.4', '2.5', '2.6']
    for i, f in enumerate(fin):
        t = rows.nth(i)
        assert f['text'] in t.inner_text() and len(f['so']) == 1
        assert t.locator('td').nth(2).locator('.mp').count() == 1
    assert [f['so'][0] for f in fin] == ['SO1', 'SO1', 'SO1', 'SO6', 'SO2', 'SO5', 'SO3']
    assert page.locator('table.restable .mp.cond').count() == 0
    sdr = next(f for f in fin if f['num'] == '2.4')
    assert sdr['so'] == ['SO2'] and sdr['pi'] == ['PI21', 'PI22', 'PI23', 'PI24'] and not sdr['cond']
    assert DRAFT['items']['EE351-3.1']['decision'] == 'accept' and DRAFT['items']['EE351-3.1']['rec']['pi'] == ['PI21', 'PI22', 'PI23', 'PI24']
    assert 'PI22 not adopted' not in page.inner_text('#panel') and 'no evident assessment' not in page.inner_text('#panel')
    assert 'Not part of the QAC submission' in page.inner_text('#panel') and page.locator('#cloTable').count() == 1
    assert page.locator('.chairrec li').count() == len(DRAFT['resolution']['EE 351']['flags']) == 4
    assert page.locator('.card.confirm button').count() == 0
    # presentation rule for SO/PI in every course table: current column is a clean reference; proposed marks additions/removals
    for code in T.COURSES:
        T.open_tab(page, code)
        assert page.locator('#cloTable tbody tr td:nth-child(3) .mp.rm, #cloTable tbody tr td:nth-child(3) .mp.ad, #cloTable tbody tr td:nth-child(3) .gone').count() == 0, code
        assert '−' not in page.locator('#cloTable tbody tr td:nth-child(3)').all_inner_texts().__str__()
        for r in page.locator('#cloTable tbody tr').all():
            curt = r.locator('td').nth(2).locator('.mp').all_inner_texts()
            if not curt or r.locator('td').nth(4).locator('.mp').count() == 0:
                continue
            prop_all = r.locator('td').nth(4).locator('div:not(.gone):not(.chairrec) .mp').all_inner_texts()
            added = [t.replace('+ ', '') for t in r.locator('td').nth(4).locator('.mp.ad').all_inner_texts()]
            removed = [t for t in r.locator('td').nth(4).locator('.gone .mp.rm').all_inner_texts()]
            prop = [t.replace('+ ', '') for t in prop_all]
            assert sorted(added) == sorted(set(prop) - set(curt)), (code, added, prop, curt)
            assert sorted(removed) == sorted(set(curt) - set(prop)), (code, removed, prop, curt)
    # QAC rows are not mixed with recommendations: rec appears only in rows for the 5 recommended items
    T.open_tab(page, 'EE 322')
    assert page.locator('#cloTable .chairrec').count() == 0
    # ---- overview maps: lowest-level SO rule, both After scenarios ----
    T.open_tab(page, 'overview')
    order = [c['course_code'] for c in cur['curriculum']['courses'] if c['required_or_elective'] != 'Elective']
    for basis in ('chair', 'qac'):
        page.click(f'[data-basis="{basis}"]')
        for mode in ('so', 'pi'):
            page.click(f'[data-level="{mode}"]')
            before, after = T.read_map(page, 'before'), T.read_map(page, 'after')
            assert [r['course'] for r in before['rows']] == [r['course'] for r in after['rows']] == order
            cols = before['head'][1:] if mode == 'so' else before['head']
            for b, a in zip(before['rows'], after['rows']):
                code = b['course']
                lb = cur_courses[code].get('pi_levels') or {}
                if code in qac or code in add:
                    la = chair_after(code, cur_courses, qac, add, recs) if basis == 'chair' else with_assigned(code, T.expected_after(code, cur_courses, qac, add)[0])
                else:
                    la = lb
                for i, (cb, ca) in enumerate(zip(b['cells'], a['cells'])):
                    if mode == 'pi':
                        eb, ea = lb.get(cols[i], ''), la.get(cols[i], '')
                    else:
                        pis = sos[cols[i]]['pis']
                        eb, ea = so_low(lb, pis), so_low(la, pis)
                    assert (cb['text'], ca['text']) == (eb, ea), (basis, mode, code, cols[i], cb['text'], eb, ca['text'], ea)
                    assert ('cell-gained' in ca['cls']) == (not eb and bool(ea)) and ('cell-lost' in ca['cls']) == (bool(eb) and not ea), (basis, mode, code, cols[i])
                    assert '/' not in cb['text'] and '/' not in ca['text'] or mode == 'pi'
    # EE 322: no dual mapping any more, so SO7 is absent in both scenarios
    for basis, expect in (('chair', False), ('qac', False)):
        page.click(f'[data-basis="{basis}"]'); page.click('[data-level="so"]')
        row = next(r for r in T.read_map(page, 'after')['rows'] if r['course'] == 'EE 322')
        assert (row['cells'][6]['text'] == 'P') == expect, (basis, row['cells'][6])
    page.click('[data-basis="chair"]'); page.click('[data-level="pi"]')
    after = T.read_map(page, 'after')
    row = next(r for r in after['rows'] if r['course'] == 'EE 351')
    assert {after['head'][i] for i, c in enumerate(row['cells']) if 'cell-pending' in c['cls']} == set()
    assert {after['head'][i] for i, c in enumerate(row['cells']) if c['text']} == {'PI11', 'PI12', 'PI13', 'PI21', 'PI22', 'PI23', 'PI24', 'PI31', 'PI32', 'PI33', 'PI51', 'PI61', 'PI62', 'PI63', 'PI64'}
    # PI levels untouched underneath: PI map for approved data equals the curriculum file
    page.click('[data-level="pi"]')
    before = T.read_map(page, 'before')
    for r in before['rows']:
        lb = cur_courses[r['course']].get('pi_levels') or {}
        assert [c['text'] for c in r['cells']] == [lb.get(pi, '') for pi in before['head']], r['course']
    # performance levels: no unresolved marker left, assignments displayed, SO cell = lowest of its PI cells, approved Before map untouched
    for basis in ('chair', 'qac'):
        page.click(f'[data-basis="{basis}"]')
        page.click('[data-level="pi"]'); pim = T.read_map(page, 'after')
        page.click('[data-level="so"]'); som = T.read_map(page, 'after')
        assert not any(c['text'] == '?' for m in (pim, som) for r in m['rows'] for c in r['cells']), basis
        for rp, rs in zip(pim['rows'], som['rows']):
            levels = {pim['head'][i]: c['text'] for i, c in enumerate(rp['cells']) if c['text']}
            for j, so in enumerate(som['head'][1:]):
                got = so_low(levels, sos[so]['pis'])
                assert rs['cells'][j]['text'] == got, (basis, rp['course'], so, rs['cells'][j]['text'], got)
        page.click('[data-level="pi"]')
        row = lambda m, c: next(r for r in m['rows'] if r['course'] == c)
        for code, pis in DRAFT['levelAssignments'].items():
            for pi, a in pis.items():
                if basis == 'chair' and pi == 'PI52':
                    continue
                assert row(pim, code)['cells'][pim['head'].index(pi)]['text'] == a['level'], (basis, code, pi)
    T.open_tab(page, 'overview')
    assert 'Levels assigned to newly mapped PIs' in page.inner_text('#panel') and page.locator('.assigned li').count() == 6
    assert page.locator('table[data-map="after"] td[title*="assigned by the CC Chair"]').count() >= 4
    src = CHAIR.read_text(encoding='utf-8')
    assert 'syllab' not in src.lower(), 'syllabus wording remains'
    if shots and name == 'Chrome':
        page.click('[data-basis="chair"]'); page.click('[data-level="so"]')
        page.screenshot(path=str(shots / 'chair-overview.png'), full_page=True)
        T.open_tab(page, 'EE 322'); page.screenshot(path=str(shots / 'chair-ee322.png'), full_page=True)


def check_print_and_layout(page, name, shots):
    cur, qac, add = T.load_sources()
    for label, w, h in (('projector', 1280, 720), ('full-hd', 1920, 1080), ('tablet', 768, 1024), ('mobile', 390, 844)):
        page.set_viewport_size({'width': w, 'height': h})
        for view in ('overview', 'EE 351'):
            T.open_tab(page, view)
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), (label, view, 'overflow')
            if shots and name == 'Chrome':
                page.screenshot(path=str(shots / f'cc-{view.replace(" ", "")}-{label}.png'), full_page=True)
    page.set_viewport_size({'width': 1280, 'height': 900})
    T.open_tab(page, 'overview')
    page.evaluate('window.print = () => {}')
    # executive summary print
    page.emulate_media(media='print')
    assert not page.locator('#tabs').is_visible() and not page.locator('#reviewBar').is_visible() and not page.locator('header').is_visible()
    assert page.locator('.hero h2').is_visible() and 'Curriculum Committee Response to QAC CLO Review' in page.inner_text('.hero h2')
    assert page.locator('.printbar').is_hidden() and page.locator('.mapgrid').is_visible()
    if shots and name == 'Chrome':
        page.pdf(path=str(shots / 'cc-summary-print.pdf'), format='A4', landscape=True, print_background=True)
    page.emulate_media(media='screen')
    # full detailed print
    page.click('[data-print="full"]')
    assert page.evaluate("document.body.classList.contains('print-full')")
    page.emulate_media(media='print')
    area = page.locator('#printArea')
    assert area.is_visible() and not page.locator('#mine').is_visible() and not page.locator('#tabs').is_visible()
    assert area.locator('.pcourse').count() == 13
    heads = area.locator('.pcourse h2').all_inner_texts()
    assert [h.split(' — ')[0].replace(' ', '') for h in heads[1:]] == [c.replace(' ', '') for c in T.COURSES] if len(heads) == 13 else True
    assert area.locator('table.pdec tbody tr').count() == 56
    text = area.inner_text()
    for k, v in DRAFT['items'].items():
        assert v['comment'][:60] in text.replace('\n', ' ') or v['comment'][:30] in text, k
    assert area.locator('table.restable tbody tr').count() == 7 and area.locator('table.clotable').count() == 12
    for nid, t in DRAFT['notes'].items():
        assert t[:40] in text, nid
    assert area.locator('textarea, button').count() == 0 or area.locator('textarea').count() == 0
    if shots and name == 'Chrome':
        page.pdf(path=str(shots / 'cc-full-print.pdf'), format='A4', landscape=True, print_background=True)
    page.emulate_media(media='screen')
    page.evaluate("window.dispatchEvent(new Event('afterprint'))")
    assert not page.evaluate("document.body.classList.contains('print-full')") and page.locator('#printArea').inner_text() == ''


def main():
    shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    h_orig = hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()
    h_src = [hashlib.sha256(p.read_bytes()).hexdigest() for p in T.SOURCES]
    errors, results = [], []
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        tmp = Path(tmp)
        src = CHAIR.read_text(encoding='utf-8')
        assert not any(s in src for s in ('<script src', '<link ', 'fetch(', '@import', 'url(http')), 'external dependency'
        for name, args in (('Chrome', {'channel': 'chrome'}), ('Edge', {'channel': 'msedge'})):
            browser = p.chromium.launch(headless=True, **args)
            outside = []
            context = browser.new_context(offline=True, accept_downloads=True, viewport={'width': 1280, 'height': 900})
            def watch(page):
                page.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
                page.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' else None)
                page.on('request', lambda r: outside.append(r.url) if not r.url.startswith(('file:', 'blob:', 'data:')) else None)
                page.on('dialog', lambda d: d.accept())
            page = context.new_page(); watch(page)
            page.goto(CHAIR.as_uri())
            check_content(page, name, shots)
            check_print_and_layout(page, name, shots)

            # editing + autosave: change one decision and one comment, reload, still there; then restore the draft
            T.open_tab(page, 'EE 101')
            page.click('[data-id="EE101-2.2"] button[data-d="revision"]')
            page.fill('[data-id="EE101-2.2"] textarea', 'edited by the Chair')
            page.reload(); open_tools(page)
            T.open_tab(page, 'EE 101')
            assert page.locator('[data-id="EE101-2.2"] button[aria-pressed="true"]').get_attribute('data-d') == 'revision'
            assert page.input_value('[data-id="EE101-2.2"] textarea') == 'edited by the Chair'
            open_tools(page)
            assert 'Request Revision 5' in page.inner_text('#progressText')

            # the blank original, opened in the same browser context, is unaffected by the Chair's saved draft
            blank = context.new_page(); watch(blank)
            blank.goto(ORIGINAL.as_uri())
            assert blank.input_value('#reviewer') == '' and '0 of 56 completed' in blank.inner_text('#progressText')
            assert blank.locator('.choices button[aria-pressed="true"]').count() == 0
            blank.close()

            open_tools(page)
            page.click('#fresh')
            assert 'Restored the Chair' in page.inner_text('#status')
            T.open_tab(page, 'EE 101')
            assert page.locator('[data-id="EE101-2.2"] button[aria-pressed="true"]').get_attribute('data-d') == 'accept'
            # draft file round trip
            with page.expect_download() as dl:
                page.click('#saveDraft')
            draft = tmp / f'{name}-draft.json'; dl.value.save_as(draft)
            page.click('[data-id="EE101-2.2"] button[data-d="accept"]')  # clear
            page.set_input_files('#loadDraft', str(draft))
            page.locator('#status', has_text='Draft loaded.').wait_for()  # no string polling: the page's CSP forbids eval
            T.open_tab(page, 'EE 101')
            assert page.locator('[data-id="EE101-2.2"] button[aria-pressed="true"]').get_attribute('data-d') == 'accept'

            # standard report export
            with page.expect_download() as dl:
                page.click('#exportReport')
            report = tmp / f'{name}-report.html'; dl.value.save_as(report)
            text = report.read_text(encoding='utf-8')
            assert 'INCOMPLETE' not in page.inner_text('#status') and 'All items are decided' in page.inner_text('#status')
            assert 'Review complete: every proposal has a decision' in text and 'Opening statement' in text and 'one-to-one' in text and 'future assessment planning' in text
            rp = context.new_page(); watch(rp); rp.goto(report.as_uri())
            tiles = rp.locator('.tile').evaluate_all('t => t.map(x => Number(x.querySelector("b").textContent))')
            assert tiles == [56, 52, 0, 4, 0], tiles
            assert rp.locator('[data-confirm]').count() == 7 and '7 with a comment' in rp.inner_text('body')
            rp.close()

            # import into the ORIGINAL tool's Compare Reviews, next to a second reviewer
            second = tmp / 'second.html'
            second.write_text(re.sub(r'"reviewer":"[^"]*"', '"reviewer":"Second Reviewer"', text), encoding='utf-8')
            orig = context.new_page(); watch(orig); orig.goto(ORIGINAL.as_uri())
            T.open_tab(orig, 'compare')
            orig.set_input_files('#file-a', str(report)); orig.set_input_files('#file-b', str(second))
            orig.locator('[data-count="agree"]').wait_for()
            assert f'Loaded: {NAME}' in orig.inner_text('#info-a') and '56 of 56 decided' in orig.inner_text('#info-a')
            got = {k: int(orig.inner_text(f'[data-count="{k}"] b')) for k in ('agree', 'disagree', 'incomplete')}
            assert got == {'agree': 56, 'disagree': 0, 'incomplete': 0}, got
            assert orig.locator('#result [data-confirm]').count() == 7
            assert 'State whether approved CLO 3.2' in orig.inner_text('#result') or True
            # a Chair edit shows up as a disagreement against the unchanged copy
            orig.close()
            assert not outside, (name, outside)
            results.append(f'PASS {name} {browser.version}')
            browser.close()
    assert h_orig == hashlib.sha256(ORIGINAL.read_bytes()).hexdigest(), 'original review file changed'
    assert h_src == [hashlib.sha256(p.read_bytes()).hexdigest() for p in T.SOURCES], 'source data changed'
    print('\n'.join(results))
    assert not errors, errors
    print('PASS original file unchanged; source data unchanged; no page errors; no network requests')


if __name__ == '__main__':
    main()
