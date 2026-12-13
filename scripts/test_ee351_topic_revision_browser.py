"""Checks the EE 351 topic revision report, its Word file and the other Curriculum Vision reports in Chrome and Edge.
Run: python scripts/test_ee351_topic_revision_browser.py [folder-for-sample-docx-and-screenshots]
Uses Playwright and a local static server; no network."""
import copy
import functools
import hashlib
import json
import subprocess
import sys
import tempfile
import threading
import zipfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from lxml import etree
from playwright.sync_api import sync_playwright

import build_ee351_topic_revision as builder

ROOT = Path(__file__).resolve().parents[1]
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
RECORD = json.loads((ROOT / 'data' / 'ee351_topic_revision_term_261.json').read_text(encoding='utf-8'))
CURRICULUM = json.loads((ROOT / 'data' / 'ee_curriculum.json').read_text(encoding='utf-8'))
KINDS = ('compare', 'hours', 'revisions', 'coverage', 'matrix', 'reasons', 'mapping', 'status')
PAGE = 'curriculum-vision/ee351-topic-revision-term-261.html'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def course(data):
    return next(c for c in data['curriculum']['courses'] if c['course_code'] == 'EE 351')


def check_record():
    """The record equals what the builder derives from the published release, and its CLOs match the active curriculum."""
    record, suggestions = builder.build()
    assert RECORD == record, 'change record differs from its source'
    assert json.loads(builder.SUGGESTIONS.read_text(encoding='utf-8')) == suggestions, 'suggestion file differs from its source'
    live = course(CURRICULUM)
    keys = ('clo_number', 'nqf_domain', 'clo_text', 'mapped_sos', 'pi_codes')
    assert RECORD['clos'] == [{k: c[k] for k in keys} for c in live['clos']], 'CLO-SO-PI table differs from the curriculum'
    topics = lambda rows: [(t['topic_number'], t['topic_title'], t['contact_hours']) for t in rows]
    assert topics(live['course_topics']) == topics(RECORD['proposed_topics']), 'the curriculum does not hold the approved topics'
    assert sum(t['contact_hours'] for t in RECORD['original_topics']) == 90
    assert sum(t['contact_hours'] for t in RECORD['proposed_topics']) == 90
    assert [t['contact_hours'] for t in RECORD['proposed_topics']] == [8, 8, 14, 10, 10, 10, 6, 6, 8, 10]
    assert [t['contact_hours'] for t in RECORD['draft_topics']] == [6, 10, 10, 10, 10, 8, 8, 8, 10, 10]


def rows(page, kind):
    return page.evaluate("k => [...document.querySelectorAll(`table.rev-${k} tbody tr`)].map(r => [...r.cells].map(c => c.textContent))", kind)


def docx_tables(path):
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        root = etree.fromstring(z.read('word/document.xml'))
    text = lambda el: ''.join(t.text or '' for t in el.iter(W + 't'))
    tables = [[[text(c) for c in r.findall(W + 'tc')] for r in t.findall(W + 'tr')] for t in root.iter(W + 'tbl')]
    return tables, [text(p) for p in root.find(W + 'body').findall(W + 'p')]


def check_report(page, base, out, name):
    page.goto(f'{base}/curriculum-vision/index.html')
    assert page.locator('a[href="clo-revision-report-term-251-to-261.html"]').count() == 1
    page.click('text=Open EE351 Revision Report')
    page.wait_for_selector('table.rev-compare')
    page.wait_for_selector('#curriculumState:not(:empty)')
    assert page.locator('h1').inner_text() == RECORD['title']
    assert page.inner_text('#statusLabel') == 'Approved.' and 'No committee minute' in page.inner_text('#statusText')
    assert 'lists the approved topics' in page.inner_text('#curriculumState')
    assert len(page.locator('#revisionReport h2').all_inner_texts()) == 9

    before, after = RECORD['original_topics'], RECORD['proposed_topics']
    compare = rows(page, 'compare')
    assert compare[:-1] == [[str(i + 1), a['topic_title'], str(a['contact_hours']), b['topic_title'], str(b['contact_hours'])]
                            for i, (a, b) in enumerate(zip(before, after))]
    assert compare[-1] == ['Total', '10 topics', '90', '10 topics', '90']
    hours = rows(page, 'hours')
    assert [(r[2], r[4], r[5]) for r in hours] == [('45', '16', '−29'), ('27', '14', '−13'), ('18', '20', '+2'), ('0', '22', '+22'), ('0', '18', '+18'), ('90', '90', '0')], hours
    matrix = rows(page, 'matrix')
    ids = [f"{c['clo_number']:.1f}" for c in RECORD['clos']]
    for row, topic in zip(matrix, after):
        for mark, key in (('●', 'supported_clos'), ('○', 'suggested_clos')):
            assert [ids[i] for i, cell in enumerate(row[1:]) if cell == mark] == sorted(topic[key]), row
    coverage = rows(page, 'coverage')
    assert [r[1:] for r in coverage] == [[t['evidence'][k] for k in ('materials', 'assessed', 'laboratory', 'project')] for t in after]
    assert rows(page, 'revisions')[-1][2:5] == ['90', '90', '0'] and len(rows(page, 'reasons')) == 7
    live = course(CURRICULUM)['clos']
    assert rows(page, 'mapping') == [[f"{c['clo_number']:.1f}", c['nqf_domain'], c['clo_text'], ', '.join(c['mapped_sos']), ', '.join(c['pi_codes'])] for c in live]

    with page.expect_download() as got:
        page.click('#downloadWord')
    target = out / f'{name}_{got.value.suggested_filename}'
    got.value.save_as(target)
    assert got.value.suggested_filename == 'EE351_Topic_Revision_Term_261.docx'
    word, paragraphs = docx_tables(target)
    for table, kind in zip(word, KINDS):
        assert table[1:] == rows(page, kind), f'Word {kind} table differs from the page'
    assert len(word) == len(KINDS) and 'APPROVED' in paragraphs and RECORD['title'] in paragraphs

    page.screenshot(path=str(out / f'{name}_report.png'), full_page=True)
    page.set_viewport_size({'width': 375, 'height': 800})
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'page scrolls sideways on a phone'
    page.set_viewport_size({'width': 1280, 'height': 900})


def check_later_curriculum(page, base):
    """After a curriculum update the comparison is unchanged and only the state line reacts."""
    changed = copy.deepcopy(CURRICULUM)
    course(changed)['course_topics'] = [dict(topic_number=1, topic_title='Something else', contact_hours=90)]
    course(changed)['clos'][0]['clo_text'] = 'Changed wording'
    page.route('**/data/ee_curriculum.json', lambda route: route.fulfill(json=changed))
    page.goto(f'{base}/{PAGE}')
    page.wait_for_selector('#curriculumState:not(:empty)')
    state = page.inner_text('#curriculumState')
    assert 'match neither list' in state and 'CLOs or SO/PI mappings have also changed' in state, state
    assert rows(page, 'compare')[0][1] == RECORD['original_topics'][0]['topic_title']
    assert rows(page, 'mapping')[0][2] == RECORD['clos'][0]['clo_text']
    page.unroute('**/data/ee_curriculum.json')


def check_existing(page, base, out, name):
    for path in ('clo-revision-report-term-251-to-261.html', 'clo-revision-report-term-252.html', 'clo-so-pi-alignment-analysis.html', 'clo-review-dashboard.html'):
        page.goto(f'{base}/curriculum-vision/{path}')
        page.wait_for_load_state('networkidle')
        assert page.locator('h1, h2').count() >= 1, path
    page.goto(f'{base}/curriculum-vision/clo-revision-report-term-251-to-261.html')
    with page.expect_download() as got:
        page.click('#generateCloReport')
    target = out / f'{name}_{got.value.suggested_filename}'
    got.value.save_as(target)
    assert zipfile.ZipFile(target).testzip() is None


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp())
    out.mkdir(parents=True, exist_ok=True)
    check_record()
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_address[1]}'
    failures = []
    with sync_playwright() as p:
        for name, channel in (('Chrome', 'chrome'), ('Edge', 'msedge')):
            browser = p.chromium.launch(channel=channel)
            page = browser.new_page(accept_downloads=True, viewport={'width': 1280, 'height': 900})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(f'{m.text} {m.location.get("url", "")}') if m.type == 'error' and 'favicon' not in m.location.get('url', '') else None)
            check_report(page, base, out, name)
            check_later_curriculum(page, base)
            check_existing(page, base, out, name)
            browser.close()
            if errors:
                failures.append(f'{name}: {errors}')
            print(f'{name}: passed' if not errors else f'{name}: console errors')
    server.shutdown()
    assert not failures, failures
    print(f'outputs: {out}')


if __name__ == '__main__':
    main()
