"""Complete candidate-specific validation of data/ee_curriculum_term261_proposed.json in isolated copies of the repository.

Two scratch copies are made (nothing in the working tree is touched):
  baseline  = the repository as it is today (approved data/ee_curriculum.json)
  candidate = the same repository with the proposed file simulating promotion (copied over data/ee_curriculum.json)
The same suites run in both; each result is then classified as
  pass | newly introduced (baseline passes, candidate fails) | pre-existing (both fail) | fixed (only the baseline fails).
Usage: python scripts/validate_term261_candidate.py [scratch-dir] [results.json]
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRATCH = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp(prefix='term261-validation-'))
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else SCRATCH / 'validation_results.json'
REVIEWED = ['EE 101', 'EE 211', 'EE 231', 'EE 304', 'EE 305', 'EE 312', 'EE 322', 'EE 332', 'EE 351', 'EE 403', 'EE 490', 'EE 492']
IGNORE = shutil.ignore_patterns('.git', 'output', 'scratch_shots', 'node_modules', 'dist', 'generated', '__pycache__')

SUITES = [
    ('Runtime data validation', [sys.executable, '-X', 'utf8', 'scripts/test_runtime_compatibility.py']),
    ('Reference management', ['node', 'scripts/test-reference-management.js']),
    ('Textbook order (js)', ['node', 'scripts/test-textbook-order.js']),
    ('Textbook order DOCX', [sys.executable, '-X', 'utf8', 'scripts/test_textbook_order_docx.py']),
    ('Alternative textbooks DOCX', [sys.executable, '-X', 'utf8', 'scripts/test_alternative_textbooks_docx.py']),
    ('NCAAA generator unit tests (Python)', [sys.executable, '-X', 'utf8', 'scripts/test_generate_ncaaa_cs.py']),
    ('NCAAA generator unit tests (browser JS)', ['node', 'scripts/test-ncaaa-cs-generator.js']),
    ('NCAAA generators: Python vs browser, all courses', [sys.executable, '-X', 'utf8', 'scripts/test_ncaaa_cs_generator_browser.py']),
    ('QAC review dashboard model (frozen baseline)', ['node', 'scripts/test-clo-review-dashboard.js']),
    ('CLO revision DOCX generator (frozen inputs)', ['node', 'scripts/test-clo-revision-docx-generator.js']),
    ('Standalone QAC review tool (Chrome/Edge)', [sys.executable, '-X', 'utf8', 'scripts/test_qac_review_standalone_browser.py']),
    ('CC Response review tool (Chrome/Edge)', [sys.executable, '-X', 'utf8', 'scripts/test_chair_review_browser.py']),
    ('PSU Course Syllabus generator (Chrome/Edge)', [sys.executable, '-X', 'utf8', 'scripts/test_psu_syllabus_browser.py']),
    ('Desktop packaging rules', [sys.executable, '-X', 'utf8', 'scripts/test_package_desktop_release.py']),
    ('Runtime smoke (inline styles)', [sys.executable, '-X', 'utf8', 'scripts/smoke_runtime_compatibility.py']),
    ('Final reconciliation guard (reconcile_final_curriculum.mjs)', ['node', 'scripts/reconcile_final_curriculum.mjs']),
    ('Term 251-261 report generator on the live curriculum', ['node', 'scripts/generate_clo_revision_report_term_251_to_261.mjs']),
]


def run(cmd, cwd, timeout=600):
    start = time.time()
    try:
        done = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout, encoding='utf-8', errors='replace')
        tail = (done.stdout + done.stderr).strip().splitlines()[-6:]
        return {'ok': done.returncode == 0, 'rc': done.returncode, 'tail': tail, 'seconds': round(time.time() - start, 1)}
    except subprocess.TimeoutExpired:
        return {'ok': False, 'rc': -1, 'tail': ['timeout'], 'seconds': timeout}


def make_copy(name, promote):
    target = SCRATCH / name
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(ROOT, target, ignore=IGNORE)
    if promote:
        shutil.copyfile(ROOT / 'data' / 'ee_curriculum_term261_proposed.json', target / 'data' / 'ee_curriculum.json')
    shutil.copytree(ROOT / 'output' / 'qac-clo-review', target / 'output' / 'qac-clo-review')  # review tools' built HTML files (tests read them)
    subprocess.run(['git', 'init', '-q', '.'], cwd=target, check=True)  # packaging tests ask git about ignored paths
    shutil.copyfile(ROOT / '.gitignore', target / '.gitignore')
    return target


def ncaaa_for_reviewed(copy):
    out = copy / '_ncaaa_out'
    results = {}
    for code in REVIEWED:
        done = subprocess.run([sys.executable, '-X', 'utf8', 'scripts/generate-ncaaa-cs.py', code, '--output-dir', str(out)], cwd=copy, capture_output=True, text=True, encoding='utf-8', errors='replace')
        text = done.stdout + done.stderr
        results[code] = 'generated' if re.search(r'GENERATED', text) else (re.search(r'ERROR: [^\n]*', text).group(0) if re.search(r'ERROR', text) else text.strip()[-80:])
    return results


def browser_checks(copy, port, label):
    from playwright.sync_api import sync_playwright
    pages = ['undergraduate-ee/program-overview.html', 'undergraduate-ee/course-dashboard.html', 'undergraduate-ee/course-syllabus.html', 'undergraduate-ee/so-leader-dashboard.html',
             'undergraduate-ee/clo-methods-review.html', 'undergraduate-ee/teaching-assessment-methods.html', 'curriculum-vision/clo-so-pi-alignment-analysis.html',
             'curriculum-vision/nqf-2026-transition.html', 'curriculum-vision/clo-review-dashboard.html', 'curriculum-vision/clo-revision-report-term-251-to-261.html']
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=copy, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.3)
    res = {'pages': {}, 'heat': {}, 'dashboard': {}, 'review_dashboard': {}}
    curriculum = json.loads((copy / 'data' / 'ee_curriculum.json').read_text(encoding='utf-8'))
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='chrome')
            for pg in pages:
                page = browser.new_page()
                errors = []
                page.on('pageerror', lambda e: errors.append(str(e)[:100]))
                page.on('console', lambda m: errors.append(m.text[:100]) if m.type == 'error' else None)
                page.goto(f'http://127.0.0.1:{port}/{pg}')
                page.wait_for_timeout(1600)
                res['pages'][pg] = {'errors': errors, 'text_chars': len(page.inner_text('body'))}
                if pg.endswith('program-overview.html'):
                    page.click('#toggleHeatmapBtn')
                    page.wait_for_timeout(600)
                    got = page.evaluate("""()=>{const g=id=>{const o={};document.querySelectorAll('#'+id+' tbody tr').forEach(r=>{const c=r.cells;if(c.length>1)o[c[0].innerText.trim()]=[...c].slice(1).map(x=>x.innerText.trim())});return o};return {pi:g('piHeatmapContainer'),so:g('soHeatmapContainer')}}""")
                    pis = list(curriculum['abet']['performance_indicators'])
                    soPIs = {k: v['pis'] for k, v in curriculum['abet']['student_outcomes'].items()}
                    bad = []
                    for c in curriculum['curriculum']['courses']:
                        lv = c['pi_levels']
                        if got['pi'].get(c['course_code']) != [lv.get(x, '') for x in pis]:
                            bad.append(c['course_code'] + ' PI')
                        want_so = [' / '.join(sorted({lv[x] for x in soPIs[s] if x in lv}, key='IPM'.index)) for s in soPIs]
                        if got['so'].get(c['course_code']) != want_so:
                            bad.append(c['course_code'] + ' SO')
                    res['heat'] = {'rows': len(got['pi']), 'mismatches': bad}
                if pg.endswith('course-dashboard.html'):
                    try:
                        select = page.locator('select').first
                        value = next(o for o in select.evaluate("s=>[...s.options].map(o=>o.value)") if '351' in o)
                        select.select_option(value)
                        page.wait_for_timeout(700)
                        text = page.inner_text('body')
                        res['dashboard'] = {'ee351_shows_sdr_design': 'software-defined' in text, 'clo_numbers_found': sorted(set(re.findall(r'\b[123]\.\d\b', text)))}
                    except Exception as exc:  # pragma: no cover
                        res['dashboard'] = {'error': str(exc)[:100]}
                if pg.endswith('clo-review-dashboard.html'):
                    res['review_dashboard'] = {'courses_in_selector': page.locator('#courseSelect option').count(), 'load_error_visible': page.locator('#loadError').is_visible()}
                page.close()
            browser.close()
    finally:
        server.terminate()
    return res


def package_check(copy, candidate):
    release_file = copy / 'packaging' / 'desktop-release-id.txt'
    release_file.write_text('r000000000007\n', encoding='utf-8')
    built = run([sys.executable, '-X', 'utf8', 'scripts/package_desktop_release.py'], copy)
    info = {'build_ok': built['ok'], 'tail': built['tail'][-2:]}
    archives = list((copy / 'dist').rglob('cip-release-*.zip'))
    if archives:
        with zipfile.ZipFile(archives[0]) as z:
            packaged = z.read('site/data/ee_curriculum.json')
            info['files'] = len(z.namelist())
            info['packaged_curriculum_equals_live'] = packaged == (copy / 'data' / 'ee_curriculum.json').read_bytes()
            info['frozen_baseline_packaged'] = 'site/data/ee_curriculum_term261_approved_baseline.json' in z.namelist()
            info['packaged_equals_proposed'] = packaged == (ROOT / 'data' / 'ee_curriculum_term261_proposed.json').read_bytes()
    return info


def main():
    SCRATCH.mkdir(parents=True, exist_ok=True)
    results = {'suites': {}, 'ncaaa_reviewed': {}, 'browser': {}, 'package': {}, 'audit': None}
    audit = run(['node', 'scripts/audit_term261_proposed_curriculum.js', str(SCRATCH / 'audit_results.json'), str(SCRATCH / 'change_log.json')], ROOT)
    # the audit needs the change log from the builder: rebuild it first into the scratch folder
    build = run(['node', 'scripts/build_term261_proposed_curriculum.js', str(SCRATCH / 'rebuilt_candidate.json'), str(SCRATCH / 'change_log.json')], ROOT)
    audit = run(['node', 'scripts/audit_term261_proposed_curriculum.js', str(SCRATCH / 'audit_results.json'), str(SCRATCH / 'change_log.json')], ROOT)
    results['audit'] = {'ok': audit['ok'], 'tail': audit['tail'][-2:], 'rebuild_identical': (SCRATCH / 'rebuilt_candidate.json').read_bytes() == (ROOT / 'data' / 'ee_curriculum_term261_proposed.json').read_bytes(), 'builder_ok': build['ok']}
    for label, promote, port in (('baseline', False, 8161), ('candidate', True, 8162)):
        copy = make_copy(label, promote)
        for name, cmd in SUITES:
            results['suites'].setdefault(name, {})[label] = run(cmd, copy)
        results['ncaaa_reviewed'][label] = ncaaa_for_reviewed(copy)
        results['browser'][label] = browser_checks(copy, port, label)
        results['package'][label] = package_check(copy, promote)
    OUT.write_text(json.dumps(results, indent=1), encoding='utf-8')
    print('\n%-62s %-9s %-10s %s' % ('Suite', 'baseline', 'candidate', 'class'))
    for name, r in results['suites'].items():
        b, c = r['baseline']['ok'], r['candidate']['ok']
        cls = 'pass' if b and c else 'NEWLY INTRODUCED' if b and not c else 'pre-existing' if not b and not c else 'fixed by candidate'
        print('%-62s %-9s %-10s %s' % (name, 'pass' if b else 'FAIL', 'pass' if c else 'FAIL', cls))
    print('\nNCAAA, 12 revised courses:', {k: sum(1 for v in d.values() if v == 'generated') for k, d in results['ncaaa_reviewed'].items()}, '(generated of 12)')
    print('Candidate failures:', {k: v for k, v in results['ncaaa_reviewed']['candidate'].items() if v != 'generated'})
    print('Browser (candidate):', json.dumps({k: v for k, v in results['browser']['candidate'].items() if k != 'pages'}), '| page errors:', {k: v['errors'] for k, v in results['browser']['candidate']['pages'].items() if v['errors']})
    print('Package:', json.dumps(results['package']))
    print('Audit:', results['audit'])
    print('Results saved to', OUT)


if __name__ == '__main__':
    main()
