"""NQF domain proposals in the course dashboard's Ask for CLO Review form, in Chrome and Edge.
Run: python scripts/test_clo_review_domains_browser.py [folder-for-sample-files]
Uses Playwright, PyMuPDF and a local static server; no network. The curriculum file is only read."""
import copy
import functools
import hashlib
import json
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import fitz
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CURRICULUM = ROOT / 'data' / 'ee_curriculum.json'
DATA = json.loads(CURRICULUM.read_text(encoding='utf-8'))
COURSE = next(c for c in DATA['curriculum']['courses'] if c['course_code'] == 'EE 351')
NUMBERS = [f"{c['clo_number']:.1f}" for c in COURSE['clos']]
squash = lambda text: ' '.join(text.split())


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def open_review(page, base, code='EE%20351'):
    page.goto(f'{base}/undergraduate-ee/course-dashboard.html?course={code}')
    page.click('#cloReviewOpen')
    page.wait_for_selector('#reviewComparison')


def rows(page):
    return page.evaluate("() => [...document.querySelectorAll('.review-comparison tbody tr')].map(r => [...r.cells].map(c => c.textContent))")


def proposed(page):
    """Current CLO number (or 'New') -> suggested number, in table order."""
    return [(r[0], r[2]) for r in rows(page)]


def domain(page, index, value):
    page.select_option(f'[data-existing-domain="{index}"]', value)


def action(page, index, name):
    page.locator(f'[data-existing-card="{index}"] label.review-choice', has_text=name).click()


def checked_action(page, index):
    return page.locator(f'[data-existing-card="{index}"] input[type=radio]:checked').get_attribute('value')


def add(page, value=None):
    page.click('#addNewClo')
    index = page.locator('[data-new-card]').count() - 1
    if value:
        page.select_option(f'[data-new-domain="{index}"]', value)
    return index


def complete_new(page, index, text):
    page.fill(f'[data-new-text="{index}"]', text)
    page.select_option(f'[data-new-so="{index}"]', ['SO1'])
    page.select_option(f'[data-new-pi="{index}"]', ['PI11'])
    page.fill(f'[data-new-justification="{index}"]', f'Reason for {text}')


def download(page, button, target):
    with page.expect_download() as got:
        page.click(button)
    got.value.save_as(target)
    return got.value.suggested_filename


def pdf_text(path):
    with fitz.open(path) as doc:
        return squash(' '.join(p.get_text() for p in doc))


def open_saved(page, path, expect):
    page.set_input_files('#openReviewData', str(path))
    page.locator('#reviewStatus', has_text=expect).wait_for()
    return page.inner_text('#reviewStatus')


def scenarios(page, base, out, name):
    open_review(page, base)
    # current domains preselected, nothing changed, nothing renumbered
    for i, clo in enumerate(COURSE['clos']):
        assert page.input_value(f'[data-existing-domain="{i}"]') == clo['nqf_domain']
        assert checked_action(page, i) == 'no-change'
    assert page.locator('[data-existing-domain="0"] option').all_inner_texts() == ['Knowledge & Understanding', 'Skills', 'Values']
    assert proposed(page) == [(n, n) for n in NUMBERS] and all(r[4] == 'No change' for r in rows(page))

    # 3. domain only: becomes a proposal, wording and SO/PI untouched; choosing the current domain again undoes it
    domain(page, 4, 'Values')
    assert checked_action(page, 4) == 'modify'
    assert page.input_value('[data-existing-text="4"]') == COURSE['clos'][4]['clo_text']
    chosen = lambda key: page.eval_on_selector(f'[data-existing-{key}="4"]', 's => [...s.selectedOptions].map(o => o.value)')
    assert chosen('so') == COURSE['clos'][4]['mapped_sos'] and chosen('pi') == COURSE['clos'][4]['pi_codes']
    assert 'Domain change: Skills to Values (wording unchanged)' in rows(page)[4][4]
    domain(page, 4, 'Skills')
    assert checked_action(page, 4) == 'no-change' and proposed(page) == [(n, n) for n in NUMBERS]
    # a manual Modify is not undone by the domain selector, and No Change restores the current domain
    action(page, 4, 'Modify'); domain(page, 4, 'Values'); page.fill('[data-existing-text="4"]', 'Reworded')
    domain(page, 4, 'Skills')
    assert checked_action(page, 4) == 'modify'
    domain(page, 4, 'Values'); action(page, 4, 'No Change')
    assert page.input_value('[data-existing-domain="4"]') == 'Skills'
    page.click('#cloReviewClose'); open_review(page, base)

    # 1. a new CLO needs a domain; each domain numbers in sequence
    index = add(page)
    assert 'Select a domain' in page.inner_text(f'[data-suggested="new-{index}"]')
    page.fill('#reviewerName', 'Test Reviewer')
    complete_new(page, index, 'Undecided outcome')
    page.click('#generateReviewPdf')
    assert page.inner_text(f'[data-error="new-{index}-domain"]') == 'Select the NQF domain.'
    page.click(f'[data-remove-new="{index}"]')
    for value in ('Knowledge', 'Skills', 'Values', 'Skills'):
        add(page, value)
    assert proposed(page)[7:] == [('New', '1.2'), ('New', '2.7'), ('New', '3.1'), ('New', '2.8')]

    # 2 and 4. moving, omitting and removing renumber the suggestions, never the current numbers
    domain(page, 4, 'Values')                       # current 2.4 moves to Values, ahead of the new Values CLO
    assert proposed(page)[4:7] == [('2.4', '3.1'), ('2.5', '2.4'), ('2.6', '2.5')]
    assert proposed(page)[7:] == [('New', '1.2'), ('New', '2.6'), ('New', '3.2'), ('New', '2.7')]
    action(page, 2, 'Omit')                         # current 2.2 leaves
    assert [p for _, p in proposed(page)[1:7]] == ['2.1', '—', '2.2', '3.1', '2.3', '2.4']
    page.click('[data-remove-new="1"]')             # the first new Skills CLO
    assert proposed(page)[7:] == [('New', '1.2'), ('New', '3.2'), ('New', '2.5')]
    domain(page, 0, 'Skills')                       # current 1.1 leaves Knowledge
    assert proposed(page)[0] == ('1.1', '2.5') and proposed(page)[7] == ('New', '1.1') and proposed(page)[9] == ('New', '2.6')
    numbers = [p for _, p in proposed(page) if p != '—']
    assert len(numbers) == len(set(numbers))
    for prefix in '123':
        got = sorted(int(n.split('.')[1]) for n in numbers if n.startswith(prefix + '.'))
        assert got == list(range(1, len(got) + 1)), (prefix, got)
    assert [r[0] for r in rows(page)[:7]] == NUMBERS

    for i, text in enumerate(('New knowledge outcome', 'New values outcome', 'New skills outcome')):
        complete_new(page, i, text)
    for i in (0, 4):
        page.fill(f'[data-existing-justification="{i}"]', f'Domain reason {i}')
    page.fill('[data-existing-justification="2"]', 'Omission reason')

    # 6. the PDF shows current and proposed domains, numbers and the changes
    target = out / f'{name}-review.pdf'
    assert download(page, '#generateReviewPdf', target).startswith('EE_351_CLO_Review_Test_Reviewer_')
    text = pdf_text(target)
    for wanted in ('Current NQF Domain: Skills', 'Proposed NQF Domain: Values', 'DOMAIN CHANGE', 'DOMAIN CHANGE: SKILLS TO VALUES (WORDING UNCHANGED)',
                   'DOMAIN CHANGE: KNOWLEDGE & UNDERSTANDING TO SKILLS', 'Suggested CLO No.: 3.1', 'NQF Domains and Numbering', 'New knowledge outcome',
                   'Renumbered 2.3 to 2.2', 'require', 'active curriculum is unchanged'):
        assert squash(wanted).lower() in text.lower(), (wanted, text[:3000])

    # 5. save, close, reopen, open the file: the same proposals come back
    before = rows(page)
    saved = out / f'{name}-review.json'
    assert download(page, '#saveReviewData', saved).endswith('.json')
    record = json.loads(saved.read_text(encoding='utf-8'))
    assert record['schema'] == 'cip-clo-review' and record['course_code'] == 'EE 351' and record['reviewer'] == 'Test Reviewer'
    moved = record['existing'][4]
    assert moved['current']['nqf_domain'] == 'Skills' and moved['proposed']['nqf_domain'] == 'Values' and moved['proposed']['clo_number'] == '3.1'
    assert moved['domain_changed'] and moved['proposed']['mapped_sos'] == moved['current']['mapped_sos'] and moved['proposed']['pi_codes'] == moved['current']['pi_codes']
    assert record['existing'][2]['proposed'] is None and record['existing'][3]['renumbered'] and not record['existing'][3]['domain_changed']
    assert [n['proposed']['nqf_domain'] for n in record['new']] == ['Knowledge', 'Values', 'Skills']
    page.click('#cloReviewClose'); open_review(page, base)
    assert proposed(page) == [(n, n) for n in NUMBERS]
    assert open_saved(page, saved, 'Saved review opened.') == 'Saved review opened.'
    assert rows(page) == before and page.input_value('#reviewerName') == 'Test Reviewer'
    assert page.input_value('[data-existing-justification="4"]') == 'Domain reason 4' and page.input_value('[data-new-text="2"]') == 'New skills outcome'
    again = out / f'{name}-again.json'
    download(page, '#saveReviewData', again)
    assert json.loads(again.read_text(encoding='utf-8')) == record

    # a record without domain fields keeps current domains and asks for the new CLO's domain
    old = copy.deepcopy(record)
    for entry in old['existing']:
        entry['current'].pop('nqf_domain')
        if entry['proposed']:
            entry['proposed'].pop('nqf_domain')
    old['existing'][1].update(action='modify', justification='Kept', proposed={'clo_text': 'Old wording proposal'})
    for entry in old['new']:
        entry['proposed'].pop('nqf_domain')
    older = out / f'{name}-older.json'
    older.write_text(json.dumps(old), encoding='utf-8')
    dialogs = []
    page.once('dialog', lambda d: (dialogs.append(d.message), d.accept()))
    open_saved(page, older, 'Saved review opened.')
    assert dialogs and page.input_value('[data-existing-domain="4"]') == 'Skills' and page.input_value('[data-new-domain="0"]') == ''
    assert page.input_value('[data-existing-text="1"]') == 'Old wording proposal' and page.input_value('[data-new-text="0"]') == 'New knowledge outcome'
    assert page.eval_on_selector('[data-existing-so="1"]', 's => [...s.selectedOptions].map(o => o.value)') == COURSE['clos'][1]['mapped_sos']

    # wrong course and unreadable files are refused without touching the form
    page.on('dialog', lambda d: d.accept())
    held = rows(page)
    other = out / f'{name}-other.json'
    other.write_text(json.dumps(dict(record, course_code='EE 322')), encoding='utf-8')
    open_saved(page, other, 'this review is for EE 322')
    other.write_text('{not json', encoding='utf-8')
    open_saved(page, other, 'not valid JSON')
    assert rows(page) == held

    # the curriculum moved on after saving: proposals follow the wording, and are reported when they cannot
    changed = copy.deepcopy(DATA)
    clos = next(c for c in changed['curriculum']['courses'] if c['course_code'] == 'EE 351')['clos']
    clos[4]['clo_text'] = 'Reworded since the review was saved'
    del clos[0]
    page.route('**/data/ee_curriculum.json', lambda route: route.fulfill(json=changed))
    open_review(page, base)
    status = open_saved(page, saved, 'Saved review opened.')
    assert 'CLO 2.4 has been reworded' in status and 'CLO 1.1 is no longer in the curriculum' in status, status
    assert page.input_value('[data-existing-domain="3"]') == 'Values'
    page.unroute('**/data/ee_curriculum.json')

    assert page.evaluate("Object.keys(localStorage).filter(k => k.includes('clo'))") == []
    open_review(page, base)
    page.set_viewport_size({'width': 390, 'height': 844})
    domain(page, 4, 'Values'); add(page, 'Values')
    assert page.evaluate("(() => { const o = document.getElementById('cloReviewOverlay'); return o.scrollWidth <= o.clientWidth + 1; })()"), 'sideways scroll on a phone'
    page.set_viewport_size({'width': 1280, 'height': 900})
    page.screenshot(path=str(out / f'{name}-form.png'))


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp())
    out.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(CURRICULUM.read_bytes()).hexdigest()
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_address[1]}'
    with sync_playwright() as p:
        for name, channel in (('Chrome', 'chrome'), ('Edge', 'msedge')):
            browser = p.chromium.launch(channel=channel)
            page = browser.new_page(accept_downloads=True, viewport={'width': 1280, 'height': 900})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
            scenarios(page, base, out, name)
            browser.close()
            assert not errors, (name, errors)
            print(f'{name}: passed')
    server.shutdown()
    assert hashlib.sha256(CURRICULUM.read_bytes()).hexdigest() == digest
    print(f'outputs: {out}')


if __name__ == '__main__':
    main()
