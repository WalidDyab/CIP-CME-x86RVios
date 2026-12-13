"""Cross-check of the two NCAAA specification generators (Python script and the in-browser JavaScript generator).

For every course in data/ee_curriculum.json both generators build the DOCX; the CLO table of each result is read back and must
(a) contain exactly the course's CLOs (code, wording, SO, teaching strategies, assessment methods) in the right domain block,
(b) contain no unresolved merge fields, and (c) be identical between the two generators.
Run: python scripts/test_ncaaa_cs_generator_browser.py   (Chrome via Playwright, local static server, no network)"""
import base64
import importlib.util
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
spec = importlib.util.spec_from_file_location('generate_ncaaa_cs', ROOT / 'scripts' / 'generate-ncaaa-cs.py')
gen = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = gen
spec.loader.exec_module(gen)


def clo_rows(document_xml: bytes):
    root = etree.fromstring(document_xml)
    out = []
    for table in root.iter(W + 'tbl'):
        rows = table.findall(W + 'tr')
        if not any('Course Learning' in ''.join(r.itertext()) for r in rows[:1]):
            continue
        for row in rows[1:]:
            cells = [''.join(tc.itertext()).strip() for tc in row.findall(W + 'tc')]
            if len(cells) == 5:
                out.append(cells)
    return out


def expected_rows(course):
    return {gen.clo_code(c['clo_number']): [c['clo_text'], ', '.join(c['mapped_sos']), '; '.join(c['teaching_strategy']), '; '.join(c['assessment_methods'])] for c in course['clos']}


def check_table(code, document_xml, course):
    assert b'MERGEFIELD' not in document_xml and '«'.encode() not in document_xml, (code, 'unresolved merge field')
    rows = clo_rows(document_xml)
    seen = {}
    domains = [r[0] for r in rows]
    for cells in rows:
        seen[cells[0]] = cells[1:]
    for clo_code, values in expected_rows(course).items():
        assert clo_code in seen, (code, clo_code, 'row missing')
        assert seen[clo_code] == values, (code, clo_code, seen[clo_code], values)
    # rows stay grouped by domain and ascending; template rows with no CLO stay blank
    order = [tuple(int(x) for x in c.split('.')) for c in domains]
    assert order == sorted(order), (code, 'rows out of order', domains)
    for cells in rows:
        if cells[0] not in expected_rows(course):
            assert cells[1:] == ['', '', '', ''], (code, cells)
    return rows


def main():
    data = json.loads((ROOT / 'data' / 'ee_curriculum.json').read_text(encoding='utf-8'))['curriculum']['courses']
    port = 8137
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    results = {}
    try:
        with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
            browser = p.chromium.launch(channel='chrome')
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{port}/undergraduate-ee/course-dashboard.html')
            page.wait_for_function('window.ncaaaCsGenerator && window.JSZip')
            js = page.evaluate("""async () => {
                const g = window.ncaaaCsGenerator, courses = (await (await fetch('../data/ee_curriculum.json')).json()).curriculum.courses;
                const urls = { cs: '../templates/EE-CS-NCAAA-Template.docx', fes: '../templates/EE-FES-NCAAA-Template.docx' };
                const out = {};
                for (const course of courses) {
                    try {
                        const r = await g.generateDocxBlob(course, urls);
                        const zip = await window.JSZip.loadAsync(r.blob);
                        out[course.course_code] = { ok: true, xml: await zip.file('word/document.xml').async('string'), files: Object.keys(zip.files).length };
                    } catch (e) { out[course.course_code] = { ok: false, error: String(e.message || e) }; }
                }
                return out;
            }""")
            assert not errors, errors
            for course in data:
                code = course['course_code']
                py = gen.generate_course(course, Path(tmp))
                browser_result = js[code]
                if py.status == 'generated':
                    assert browser_result['ok'], (code, 'browser failed', browser_result)
                    with zipfile.ZipFile(Path(tmp) / py.file) as z:
                        py_xml = z.read('word/document.xml')
                    py_rows = check_table(code, py_xml, course)
                    js_rows = check_table(code, browser_result['xml'].encode('utf-8'), course)
                    assert py_rows == js_rows, (code, 'Python and browser generators differ')
                    results[code] = 'generated (both generators agree, %d CLO table rows)' % len(py_rows)
                else:
                    assert not browser_result['ok'], (code, 'Python errored but browser generated')
                    results[code] = 'error in both: ' + '; '.join(py.errors)[:90]
            browser.close()
    finally:
        server.terminate()
    for code, text in results.items():
        print(f'{code}: {text}')
    print('PASS NCAAA generators: CLO tables correct and identical across %d courses' % len(results))


if __name__ == '__main__':
    main()
