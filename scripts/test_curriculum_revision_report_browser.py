"""Checks the Term 261 to 262 curriculum revision report and its Word file in Chrome and Edge.
Run: python scripts/test_curriculum_revision_report_browser.py [folder-for-sample-docx-and-screenshots]
Uses Playwright and a local static server; no network."""
import functools
import json
import re
import subprocess
import sys
import tempfile
import threading
import zipfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from lxml import etree
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
load = lambda path: json.loads((ROOT / path).read_text(encoding='utf-8'))
RECORD = load('data/curriculum_revision_term_261_to_262.json')
BEFORE = load('data/ee_curriculum_term261_approved_baseline.json')['curriculum']['courses']
AFTER = load('data/ee_curriculum.json')['curriculum']['courses']
squash = lambda text: ' '.join(text.split())


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_record():
    """Every CLO of every revised course appears exactly once on each side; other courses really are unchanged."""
    subprocess.run(['node', str(ROOT / 'scripts' / 'build_curriculum_revision_term_261_to_262.js'), '--check'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    revised = {c['code']: c for c in RECORD['courses']}
    for old, new in zip(BEFORE, AFTER):
        code = new['course_code']
        if code not in revised:
            assert old['clos'] == new['clos'], code
            continue
        for side, data in (('before', old), ('after', new)):
            got = sorted((c['number'], c['text'], tuple(c['so']), tuple(c['pi'])) for r in revised[code]['rows'] for c in r[side])
            want = sorted((f"{c['clo_number']:.1f}", squash(c['clo_text']), tuple(c['mapped_sos']), tuple(c['pi_codes'])) for c in data['clos'])
            assert got == want, (code, side)
    assert len(revised) == 12 and len(RECORD['unchanged_courses']) == 20


def docx_tables(path):
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        root = etree.fromstring(z.read('word/document.xml'))
    text = lambda el: squash(' '.join(''.join(t.text or '' for t in p.iter(W + 't')) for p in el.iter(W + 'p')))
    return [[[text(c) for c in r.findall(W + 'tc')] for r in t.findall(W + 'tr')] for t in root.iter(W + 'tbl')]


def page_tables(page):
    return page.evaluate("""() => [...document.querySelectorAll('#changeReport table')].map(t => [...t.rows].map(r =>
        [...r.cells].map(c => (c.children.length ? [...c.children].map(d => d.textContent).join(' ') : c.textContent).replace(/\\s+/g, ' ').trim())))""")


def docx_prose(path):
    """Non-table paragraphs, from the first numbered section heading on, plus the title lines above it."""
    with zipfile.ZipFile(path) as z:
        body = etree.fromstring(z.read('word/document.xml')).find(W + 'body')
    lines = [squash(''.join(t.text or '' for t in p.iter(W + 't'))) for p in body.findall(W + 'p')]
    lines = [line for line in lines if line]
    start = next(i for i, line in enumerate(lines) if line.startswith('1. '))
    return lines[:start], lines[start:]


def page_prose(page):
    return [squash(t) for t in page.eval_on_selector_all('#changeReport h2, #changeReport h3, #changeReport p, #changeReport li', 'els => els.map(e => e.textContent)')]


def check_wording(page, target):
    title, prose = docx_prose(target)
    assert prose == page_prose(page), 'Word text differs from the page'
    assert page.inner_text('.title h1') in title and page.inner_text('.title h2') in title, title
    text = ' '.join(prose) + ' ' + ' '.join(' '.join(r) for t in docx_tables(target) for r in t)
    assert 'Approved by the Department Curriculum Committee' in text
    for wrong in (r'\bN[1-9]\b', 'by direction', 'Direction of', 'Treated as', 'Awaiting'):
        assert not re.search(wrong, text), wrong


def download(page, out, name):
    with page.expect_download() as got:
        page.click('#downloadWord')
    target = out / f'{name}_{got.value.suggested_filename}'
    got.value.save_as(target)
    return got.value.suggested_filename, target


def check_summary(page, base, out, name):
    """The summary page shows the record's own numbers, from the second button on the card."""
    page.set_viewport_size({'width': 1280, 'height': 900})
    page.goto(f'{base}/index.html')
    page.click('text=View Summary and Charts')
    page.wait_for_selector('[data-chart="coverage"] svg')
    rationale = squash(page.inner_text('.philosophy'))
    assert rationale.startswith('The curriculum revision was guided') and rationale.endswith('different assessment cycles.')
    assert page.locator('.tile-label').all_inner_texts()[2::3] == ['Modified / Renumbered', 'New / Split']
    rows_all = [r for c in RECORD['courses'] for r in c['rows']]
    count = lambda rows, *kinds: sum(r['kind'] in kinds for r in rows)
    kinds = [('modified', 'renumbered'), ('merged',), ('omitted',), ('new', 'split'), ('unchanged',)]
    tiles = dict(page.eval_on_selector_all('[data-tile]', 'els => els.map(e => [e.dataset.tile, e.querySelector("strong").textContent])'))
    assert tiles == {'courses': '12', 'clos': str(RECORD['totals']['clos_after']), 'modified': str(count(rows_all, *kinds[0])),
                     'merged': str(count(rows_all, *kinds[1])), 'omitted': str(count(rows_all, *kinds[2])), 'new': str(count(rows_all, *kinds[3]))}, tiles
    page.locator('.data-view summary').nth(0).click()
    page.locator('.data-view summary').nth(1).click()
    changes, coverage = page.evaluate("() => [...document.querySelectorAll('.data-view table')].map(t => [...t.tBodies[0].rows].map(r => [...r.cells].map(c => c.textContent)))")
    assert {r[0]: r[2:] for r in changes} == {c['code']: [str(count(c['rows'], *k)) for k in kinds] for c in RECORD['courses']}
    assert [r[:3] for r in coverage] == [[s['so'], str(s['before']), str(s['after'])] for s in RECORD['so_coverage']]
    labels = page.eval_on_selector_all('[data-chart="coverage"] path title', 'els => els.map(e => e.textContent)')
    assert labels == [f"{s['so']}, Term {t}: {s[k]} CLOs" for s in RECORD['so_coverage'] for t, k in (('261', 'before'), ('262', 'after'))]
    segments = page.locator('[data-chart="changes"] path').count()
    assert segments == sum(1 for c in RECORD['courses'] for k in kinds if count(c['rows'], *k))
    page.locator('.data-view summary').nth(0).click()
    page.locator('.data-view summary').nth(1).click()
    page.screenshot(path=str(out / f'{name}_summary.png'), full_page=True)

    # every course bar opens that course's comparison in the full report, and the way back keeps the course
    summary = f'{base}/curriculum-revision-summary-term-261-to-262.html'
    for i, course in enumerate(RECORD['courses']):
        code = course['code']
        page.goto(summary)
        row = page.locator(f'.course-row[data-course="{code}"]')
        if i % 2:
            row.focus()
            page.keyboard.press('Enter')
        else:
            row.click()
        page.wait_for_selector('table.chg-clos')
        assert page.input_value('#reportScope') == code and page.locator('table.chg-clos').count() == 1, code
        assert page.locator('#changeReport h3').inner_text().startswith(code)
        assert page.evaluate("Math.abs([...document.querySelectorAll('#changeReport h2')].find(h => h.textContent.includes('Detailed')).getBoundingClientRect().top) < 80"), code
        assert page.inner_text('#summaryLink') == 'Back to Summary and Charts'
        page.reload()
        page.wait_for_selector('table.chg-clos')
        assert page.input_value('#reportScope') == code
        page.click('#summaryLink')
        page.wait_for_selector('.course-row.selected')
        assert page.get_attribute('.course-row.selected', 'data-course') == code
        assert page.evaluate("document.activeElement.getAttribute('data-course')") == code
    page.goto(f'{base}/curriculum-revision-report-term-261-to-262.html?course=EE%20999')
    page.wait_for_selector('table.chg-clos')
    assert page.input_value('#reportScope') == 'all' and page.locator('table.chg-clos').count() == 12
    assert page.inner_text('#summaryLink') == 'View Summary and Charts'
    assert rationale in page_prose(page)                                    # section 3 matches the summary page (and Word, checked above)
    page.select_option('#reportScope', 'EE 101')
    assert page.url.endswith('?course=EE%20101')
    page.go_back()
    page.goto(summary)
    page.wait_for_selector('[data-chart="coverage"] svg')
    page.set_viewport_size({'width': 375, 'height': 800})
    page.wait_for_timeout(300)
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'summary scrolls sideways on a phone'
    page.screenshot(path=str(out / f'{name}_summary_phone.png'), full_page=True)
    page.set_viewport_size({'width': 1280, 'height': 900})


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp())
    out.mkdir(parents=True, exist_ok=True)
    check_record()
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_address[1]}/curriculum-vision'
    with sync_playwright() as p:
        for name, channel in (('Chrome', 'chrome'), ('Edge', 'msedge')):
            browser = p.chromium.launch(channel=channel)
            page = browser.new_page(accept_downloads=True, viewport={'width': 1280, 'height': 900})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'favicon' not in m.location.get('url', '') else None)
            page.goto(f'{base}/index.html')
            assert page.locator('a[href="clo-revision-report-term-251-to-261.html"]').count() == 1
            page.click('text=View Term 261–262 Revision Report')
            page.wait_for_selector('table.chg-clos')
            assert len(page.locator('#changeReport h2').all_inner_texts()) == 11
            assert page.locator('table.chg-clos').count() == 12
            summary = dict(page.evaluate("[...document.querySelectorAll('table.chg-summary tbody tr')].map(r => [r.cells[0].textContent, r.cells[1].textContent])"))
            assert summary['Term 261 CLOs in revised courses'] == str(sum(c['clos_before'] for c in RECORD['courses'])), summary
            assert summary['Term 262 CLOs in revised courses'] == str(sum(c['clos_after'] for c in RECORD['courses'])), summary

            suggested, target = download(page, out, name)
            assert suggested == 'Curriculum_Revision_Report_Term_261_to_262.docx'
            assert docx_tables(target) == [t for t in page_tables(page)], 'Word tables differ from the page'
            check_wording(page, target)
            page.screenshot(path=str(out / f'{name}_revision.png'), full_page=True)
            if name == 'Chrome':
                page.pdf(path=str(out / 'Chrome_print.pdf'), prefer_css_page_size=True, print_background=True)

            page.select_option('#reportScope', 'EE 351')
            assert page.locator('table.chg-clos').count() == 1
            suggested, target = download(page, out, name)
            assert suggested.startswith('EE351_') and docx_tables(target) == page_tables(page)
            page.select_option('#reportScope', 'all')
            page.set_viewport_size({'width': 375, 'height': 800})
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'page scrolls sideways on a phone'
            check_summary(page, f'http://127.0.0.1:{server.server_address[1]}/curriculum-vision', out, name)
            browser.close()
            assert not errors, (name, errors)
            print(f'{name}: passed')
    server.shutdown()
    print(f'outputs: {out}')


if __name__ == '__main__':
    main()
