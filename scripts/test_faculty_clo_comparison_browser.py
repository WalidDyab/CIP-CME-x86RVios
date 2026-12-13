"""Checks the faculty CLO comparison report (output/qac-clo-review/EE_CLO_Comparison_Term261_Faculty.html) in Chrome and Edge,
opened from file:// with networking off, against data/ee_curriculum.json and data/ee_curriculum_term261_proposed.json.
Run: python scripts/test_faculty_clo_comparison_browser.py [screenshot-folder]"""
import json
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / 'output' / 'qac-clo-review' / 'EE_CLO_Comparison_Term261_Faculty.html'
CURRENT = json.loads((ROOT / 'data' / 'ee_curriculum_term261_approved_baseline.json').read_text(encoding='utf-8'))['curriculum']['courses']
PROPOSED = json.loads((ROOT / 'data' / 'ee_curriculum_term261_proposed.json').read_text(encoding='utf-8'))['curriculum']['courses']
COURSES = ['EE 101', 'EE 211', 'EE 231', 'EE 304', 'EE 305', 'EE 312', 'EE 322', 'EE 332', 'EE 351', 'EE 403', 'EE 490', 'EE 492']
FORBIDDEN = ['Accept', 'Reject', 'Request Revision', 'Chair', 'Reviewer', 'Justification', 'justification', 'Export', 'Save draft', 'Load draft', 'Restore', 'Comment (optional)']


def course(data, code):
    return next(c for c in data if c['course_code'] == code)


def squash(text):
    return ' '.join(text.split())


def cells(page, side):
    """Every CLO block on one side: code|number -> wording, NQF, SO pills, PI pills (read from the cell around the block)."""
    return page.evaluate("""side => [...document.querySelectorAll(`[data-${side}]`)].map(el => {
        const td = el.closest('td'), row = td.closest('tr');
        const mapCell = side === 'cur' ? row.cells[2] : [...row.cells].find(c => c.querySelector('.map') && c !== row.cells[2]) || row.cells[row.cells.length - 1];
        const pills = (label) => [...mapCell.querySelectorAll('.map')].filter(m => m.querySelector('b').textContent === label).flatMap(m => [...m.querySelectorAll('.mp')].map(p => p.textContent.replace(/^\\+ /, '')));
        return { id: el.dataset[side], text: el.querySelector('.text').textContent, nqf: el.querySelector('.nqf').textContent, so: pills('SO'), pi: pills('PI'),
                 added: [...mapCell.querySelectorAll('.map .mp.ad')].map(p => p.textContent.replace(/^\\+ /, '')), removed: [...mapCell.querySelectorAll('.gone .mp.rm')].map(p => p.textContent) };
    })""", side)


def main():
    shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    results, errors = [], []
    expected_cur = {f"{c}|{cl['clo_number']:.1f}": cl for c in COURSES for cl in course(CURRENT, c)['clos']}
    expected_prop = {f"{c}|{cl['clo_number']:.1f}": cl for c in COURSES for cl in course(PROPOSED, c)['clos']}
    source = REPORT.read_text(encoding='utf-8')
    assert not any(s in source for s in ('<script src', '<link ', 'http://', 'https://', '@import', 'url(')), 'external dependency'
    with sync_playwright() as p:
        for name, args in (('Chrome', {'channel': 'chrome'}), ('Edge', {'channel': 'msedge'})):
            browser = p.chromium.launch(**args)
            context = browser.new_context(offline=True, viewport={'width': 1440, 'height': 900})
            page = context.new_page()
            outside = []
            page.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
            page.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' else None)
            page.on('request', lambda r: outside.append(r.url) if not r.url.startswith(('file:', 'data:')) else None)
            page.goto(REPORT.as_uri())

            # structure: title, statement, notice, summary, 12 tabs
            assert page.title() == 'Electrical Engineering Curriculum — CLO Comparison, Term 261'
            body = page.inner_text('body')
            assert 'This report presents the current approved Course Learning Outcomes (CLOs) alongside the proposed revised CLOs' in body
            assert 'subject to formal approval' in body
            tabs = page.locator('.tabs [role=tab]').all_inner_texts()
            assert tabs == ['Overview'] + COURSES, tabs
            kpis = page.locator('.kpi b').all_inner_texts()
            assert kpis == ['12', str(len(expected_cur)), str(len(expected_prop))], kpis
            for code in COURSES:
                row = page.locator('table.ov tr', has_text=code).first.inner_text()
                assert course(CURRENT, code)['course_title'] in row

            # every CLO exactly once per side, with exact wording, NQF, SO and PI
            cur, prop = cells(page, 'cur'), cells(page, 'prop')
            assert sorted(x['id'] for x in cur) == sorted(expected_cur), 'current CLOs not represented exactly once'
            assert sorted(x['id'] for x in prop) == sorted(expected_prop), 'proposed CLOs not represented exactly once'
            for x in cur:
                e = expected_cur[x['id']]
                assert (x['text'], x['nqf'], x['so'], x['pi']) == (e['clo_text'], e['nqf_domain'], e['mapped_sos'], e['pi_codes']), x['id']
            for x in prop:
                e = expected_prop[x['id']]
                assert (x['text'], x['nqf'], x['so'], x['pi']) == (e['clo_text'], e['nqf_domain'], e['mapped_sos'], e['pi_codes']), x['id']
            # current side has no change highlighting; proposed additions / removals are consistent with the row's current CLOs
            assert page.locator('table.cmp tbody tr td:nth-child(3) .mp.ad, table.cmp tbody tr td:nth-child(3) .mp.rm').count() == 0
            for code in COURSES:
                page.click(f'.tabs [data-tab="{code.replace(" ", "")}"]')
                panel = page.locator(f'#p-{code.replace(" ", "")}')
                assert panel.is_visible() and squash(course(CURRENT, code)['course_title']) in panel.inner_text()
                kinds = panel.locator('tbody tr').evaluate_all('r => r.map(x => x.className.split(" ")[0].replace("r-", ""))')
                assert all(k in ('unchanged', 'renumbered', 'modified', 'merged', 'omitted', 'new', 'split') for k in kinds), kinds
            # merges, omissions, additions, split
            text = lambda sel: page.locator(sel).first.inner_text()
            page.click('.tabs [data-tab="EE322"]')
            merged = page.locator('#p-EE322 tr.r-merged')
            assert merged.count() == 2 and 'Merges current 1.1 + 1.2' in merged.first.inner_text()
            page.click('.tabs [data-tab="EE231"]')
            assert page.locator('#p-EE231 tr.r-merged').count() == 2, 'EE 231 1.1 + 1.2 merge (QAC record)'
            page.click('.tabs [data-tab="EE351"]')
            assert page.locator('#p-EE351 tr.r-merged').count() == 2 and page.locator('#p-EE351 tr.r-split').count() == 1
            assert 'derived from current 3.1 and 3.2' in page.locator('#p-EE351 tr.r-split').inner_text()
            omitted = page.locator('tr.r-omitted td:nth-child(1)').all_inner_texts()
            assert len(omitted) == 7, omitted  # 8 accepted omissions less EE 231 1.2, which the QAC record calls a merge
            assert page.locator('tr.r-new').count() == 5 and page.locator('tr.r-renumbered').count() >= 1
            # no review content or controls
            assert page.locator('input, textarea, select, form').count() == 0
            assert page.locator('button').count() == len(COURSES) + 2 + len(COURSES)  # tabs, overview, print, overview course links
            visible_text = page.evaluate('document.body.innerText')
            hits = [w for w in FORBIDDEN if w in visible_text]
            assert not hits, hits

            # print: every course, nothing clipped, all text present
            page.emulate_media(media='print')
            assert not page.locator('.tabs').is_visible()
            assert all(page.locator(f'#p-{c.replace(" ", "")}').is_visible() for c in COURSES)
            clipped = page.evaluate("""() => [...document.querySelectorAll('table.cmp')].filter(t => t.scrollWidth > t.parentElement.clientWidth + 1).length""")
            assert clipped == 0, clipped
            with tempfile.TemporaryDirectory() as tmp:
                pdf = Path(tmp) / 'print.pdf'
                page.pdf(path=str(pdf), format='A4', landscape=True, print_background=True, prefer_css_page_size=True)
                import fitz
                doc = fitz.open(str(pdf))
                pages = len(doc)
                pdf_text = squash(' '.join(pg.get_text() for pg in doc))
                widths = {round(pg.rect.width) for pg in doc}
                missing = [k for k, e in {**expected_cur, **expected_prop}.items() if squash(e['clo_text'])[:60] not in pdf_text]
                if shots and name == 'Chrome':
                    for i in (0, 1, 9):
                        doc[i].get_pixmap(dpi=60).save(str(shots / f'faculty-print-p{i + 1}.png'))
                    page.emulate_media(media='screen')
                    page.click('.tabs [data-tab="EE351"]')
                    page.screenshot(path=str(shots / 'faculty-ee351.png'), full_page=True)
                    page.click('.tabs [data-tab="overview"]')
                    page.screenshot(path=str(shots / 'faculty-overview.png'), full_page=True)
                doc.close()
            assert not missing, missing[:5]
            assert widths == {842}, widths  # A4 landscape (842 x 595 pt)
            assert all(c in pdf_text for c in COURSES)
            page.emulate_media(media='screen')
            for width in (1280, 1024):
                page.set_viewport_size({'width': width, 'height': 800})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), width
            assert not outside, outside
            results.append(f'PASS {name} {browser.version}: {len(cur)} current + {len(prop)} proposed CLOs verified; print {pages} A4 landscape pages')
            browser.close()
    print('\n'.join(results))
    assert not errors, errors
    print('PASS offline, no page errors, no network requests')


if __name__ == '__main__':
    main()
