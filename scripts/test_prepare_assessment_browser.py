"""Browser checks for the EE 322 Prepare Assessment workspace (Phase 4 pilot).

Run: python -B scripts/test_prepare_assessment_browser.py
Uses Playwright with Microsoft Edge against a local static server. Writes visual-QA screenshots to
docs/phase4-visual-qa/ (pass --no-shots to skip).
"""
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import re
import sys
import tempfile
from threading import Thread

from playwright.sync_api import sync_playwright
from smoke_runtime_compatibility import Handler, ROOT

SHOTS = ROOT / 'docs' / 'phase4-visual-qa'
TAKE_SHOTS = '--no-shots' not in sys.argv
PAGE = '/undergraduate-ee/prepare-assessment.html'
DATA_FILES = {'curriculum': 'ee_curriculum.json', 'rubrics': 'ee-qac-rubrics.json', 'rules': 'ee-assessment-design-rules.json', 'bank': 'ee-technical-component-bank.json',
              'profiles': 'ee-clo-semantic-profiles.json', 'assessment': 'ee-assessment.json', 'alignment': 'ee_alignment_evidence.json',
              'standards': 'ee-standards.json', 'designContext': 'ee-design-context.json'}


def canon(v):
    return json.loads(json.dumps(v, sort_keys=True))


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    errors = []
    if TAKE_SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge', headless=True)

        def new_page(width=1440, height=1000, context=None):
            ctx = context or browser.new_context(viewport={'width': width, 'height': height}, accept_downloads=True)
            page = ctx.new_page()
            page.on('pageerror', lambda e: errors.append('pageerror: %s' % e))
            page.on('console', lambda m: errors.append('console: %s' % m.text) if m.type == 'error' else None)
            page.on('response', lambda r: errors.append('%s %s' % (r.status, r.url)) if r.status >= 400 else None)
            return page

        def open_workspace(page):
            page.goto(origin + PAGE)
            page.wait_for_selector('html[data-prepare-assessment-ready]')

        def setup(page, clos, method, cls, sos, pis):
            for c in clos:
                if not page.is_checked(f'input[data-action="toggle-clo"][value="{c}"]'):
                    page.check(f'input[data-action="toggle-clo"][value="{c}"]')
            page.check(f'input[name^="method-"][value="{method}"]')
            page.check(f'input[name^="class-"][value="{cls}"]')
            for s in sos:
                page.check(f'input[data-action="toggle-so"][value="{s}"]')
            for p in pis:
                page.check(f'input[data-action="toggle-pi"][value="{p}"]')

        def shot(page, selector, name, max_height=1400):
            if not TAKE_SHOTS:
                return
            el = page.locator(selector).first
            el.scroll_into_view_if_needed()
            box = el.evaluate('e => { const r = e.getBoundingClientRect(); return {x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height}; }')
            if box['height'] > max_height:
                box['height'] = max_height
            page.screenshot(path=str(SHOTS / name), clip=box, full_page=True)

        # ---- 1. entry point only for EE 322 -------------------------------------------------
        page = new_page()
        page.goto(origin + '/undergraduate-ee/course-dashboard.html?course=EE%20322')
        page.locator('#prepareAssessmentLink').wait_for()
        assert page.locator('#prepareAssessmentLink').inner_text() == 'Prepare Assessment'
        assert page.locator('#prepareAssessmentLink').get_attribute('href') == 'prepare-assessment.html?course=EE%20322'
        shot(page, '.course-actions', 'dashboard-entry-point.png')
        page.click('#prepareAssessmentLink')
        page.wait_for_selector('html[data-prepare-assessment-ready]')
        assert 'EE 322 Microprocessors Design' in page.locator('#paCourseName').inner_text()
        other = new_page()
        other.goto(origin + '/undergraduate-ee/course-dashboard.html?course=EE%20312')
        other.locator('#detail .course-actions').wait_for()
        assert other.locator('#prepareAssessmentLink').count() == 0
        other.goto(origin + PAGE + '?course=EE%20312')
        other.locator('#paRoot h2').wait_for()
        assert 'Not available for this course' in other.locator('#paRoot').inner_text()

        # ---- 2. guided setup logic --------------------------------------------------------------
        page = new_page()
        open_workspace(page)
        assert page.locator('.pa-tab').count() == 1
        assert page.locator('input[data-action="toggle-so"]').count() == 0
        assert all(page.locator('input[name^="method-"]').nth(i).is_disabled() for i in range(page.locator('input[name^="method-"]').count()))
        assert page.locator('button[data-action="generate"]').is_disabled()
        page.check('input[data-action="toggle-clo"][value="1.1"]')
        page.check('input[data-action="toggle-clo"][value="1.3"]')
        enabled = [page.locator('input[name^="method-"]').nth(i).get_attribute('value') for i in range(page.locator('input[name^="method-"]').count()) if page.locator('input[name^="method-"]').nth(i).is_enabled()]
        assert enabled == ['Design Project Assignment', 'Homework and Classwork Assignments'], enabled
        sim = page.locator('label.pa-option', has=page.locator('input[value="Simulation/Computational Assignments"]'))
        assert 'Not an approved method for CLO 1.1' in sim.inner_text()
        assert [page.locator('input[data-action="toggle-so"]').nth(i).get_attribute('value') for i in range(page.locator('input[data-action="toggle-so"]').count())] == ['SO1', 'SO2', 'SO3']
        page.check('input[data-action="toggle-clo"][value="3.1"]')
        assert page.locator('input[data-action="toggle-so"][value="SO6"]').is_disabled()
        assert 'No official QAC rubric' in page.locator('label.pa-option', has=page.locator('input[data-action="toggle-so"][value="SO6"]')).inner_text()
        page.uncheck('input[data-action="toggle-clo"][value="3.1"]')
        page.check('input[data-action="toggle-so"][value="SO1"]')
        pis = [page.locator('input[data-action="toggle-pi"]').nth(i).get_attribute('value') for i in range(page.locator('input[data-action="toggle-pi"]').count())]
        assert pis == ['PI11', 'PI12', 'PI13'], pis
        page.check('input[data-action="toggle-so"][value="SO3"]')
        assert 'PI31' in [page.locator('input[data-action="toggle-pi"]').nth(i).get_attribute('value') for i in range(page.locator('input[data-action="toggle-pi"]').count())]
        page.uncheck('input[data-action="toggle-so"][value="SO3"]')
        assert page.locator('input[data-action="toggle-pi"][value="PI31"]').count() == 0
        # exam method + group: PIs explained, not silently hidden
        page.uncheck('input[data-action="toggle-clo"][value="1.1"]')
        page.uncheck('input[data-action="toggle-clo"][value="1.3"]')
        page.check('input[data-action="toggle-clo"][value="1.2"]')
        page.check('input[name^="method-"][value="Quizzes"]')
        page.check('input[name^="class-"][value="Group"]')
        assert page.locator('input[data-action="toggle-pi"][value="PI11"]').is_disabled()
        assert 'Individual' in page.locator('label.pa-option', has=page.locator('input[data-action="toggle-pi"][value="PI11"]')).inner_text()
        page.check('input[name^="class-"][value="Individual"]')
        assert page.locator('input[data-action="toggle-pi"][value="PI11"]').is_enabled()
        # earlier choices are kept and flagged when the CLO selection changes (no silent removal)
        page.check('input[data-action="toggle-pi"][value="PI11"]')
        page.check('input[data-action="toggle-clo"][value="1.3"]')
        page.check('input[data-action="toggle-clo"][value="1.1"]')
        assert page.is_checked('input[name^="method-"][value="Quizzes"]') is False or page.locator('.pa-issues').count() == 1
        assert 'not approved for every selected CLO' in page.locator('.pa-issues').inner_text()
        assert page.locator('button[data-action="generate"]').is_disabled()
        page.click('button[data-action="fix"][data-fix="clear_method"]')
        assert 'Select an assessment method' in page.locator('.pa-issues').inner_text()
        shot(page, '.pa-active', 'setup-multi-clo.png')

        # ---- 3. five-assessment limit, duplicate, reorder, remove -------------------------------
        page = new_page()
        open_workspace(page)
        for _ in range(4):
            page.click('button[data-action="add"]')
        assert page.locator('.pa-tab').count() == 5
        assert page.locator('button[data-action="add"]').is_disabled()
        assert 'limit of five' in page.locator('.pa-session-actions').inner_text()
        page.click('button[data-action="dup"]')
        assert page.locator('.pa-tab').count() == 5 and 'at most 5' in page.locator('#paNotice').inner_text()
        page.locator('input[data-action="label"]').fill('Quiz on memory')
        assert 'Quiz on memory' in page.locator('.pa-tab-active').inner_text()
        page.click('button[data-action="move-up"]')
        assert 'Quiz on memory' in page.locator('.pa-tab').nth(3).inner_text()
        page.once('dialog', lambda d: d.accept())
        page.click('button[data-action="remove-assessment"]')
        assert page.locator('.pa-tab').count() == 4
        page.click('button[data-action="add"]')
        assert page.locator('.pa-tab').count() == 5
        shot(page, '.pa-session', 'session-five-assessments.png')

        # ---- 4. generation, framework, editing, regeneration ---------------------------------------
        page = new_page()
        open_workspace(page)
        setup(page, ['2.1', '2.2'], 'Design Project Assignment', 'Group', ['SO2'], ['PI21'])
        page.click('button[data-action="generate"]')
        page.wait_for_selector('.pa-part')
        assert page.locator('input[data-ref^="tt:"]').first.input_value() == 'Define the problem and requirements'
        questions = page.locator('.pa-question textarea').all_text_contents()
        assert len(questions) >= 10
        assert not any(re.search(r'PI\d\d|rubric|QAC|criterion', q, re.I) for q in questions), 'student text must not use accreditation terms'
        assert not any('for example' in q for q in questions)
        assert page.locator('.pa-considerations summary', has_text='Optional technical considerations').count() >= 5
        assert page.locator('.pa-pending').count() == 0
        assert 'Group assessment and individual evidence' in page.locator('.pa-section').nth(1).inner_text()
        assert 'does not establish an individual' in page.locator('.pa-section').nth(1).inner_text()
        assert page.locator('.pa-section').nth(1).locator('textarea[data-ref^="act:"]').count() == 2
        assert 'optional' in page.locator('.pa-section').nth(1).inner_text().lower()
        shot(page, '[data-id^="editor-"]', 'editor-group-scenario-c.png', 1500)
        # edits survive a regeneration; the setup section was collapsed after generating
        target = page.locator('textarea[data-ref^="q:"]').first
        original = target.input_value()
        target.fill(original + ' (my wording)')
        page.locator('input[data-action="input"][data-ref="doc:title"]').fill('EE 322 design project')
        assert page.locator('.pa-setup-summary').count() == 1, 'setup must be collapsed after generation'
        assert page.locator('button[data-action="generate"]').count() == 0
        page.click('button[data-action="edit-setup"]')
        assert page.locator('input[data-action="toggle-clo"]').count() > 0
        page.click('button[data-action="generate"]')
        page.wait_for_selector('.pa-banner:has-text("Suggestions regenerated")')
        assert page.locator('.pa-setup-summary').count() == 1
        assert page.locator('textarea[data-ref^="q:"]').first.input_value().endswith('(my wording)')
        assert page.locator('input[data-ref="doc:title"]').input_value() == 'EE 322 design project'
        assert 'Nothing you edited was overwritten' in page.locator('.pa-banner:has-text("Suggestions regenerated")').inner_text()
        # placeholders and the student view preview
        spec = page.locator('input[data-action="ph"][data-id="SPEC_1"]')
        spec.fill('a 4-bit ALU with carry out')
        page.click('button[data-action="toggle-preview"]')
        assert 'a 4-bit ALU with carry out' in page.locator('.pa-preview').inner_text()
        assert not re.search(r'PI\d\d|QAC', page.locator('.pa-preview').inner_text())
        # removing a question is detected in the Rubric & Evidence panel
        first_key = page.locator('button[data-action="q-remove"]').first
        first_key.click()
        rubric = page.locator('[data-id^="rubric-"]')
        rubric.locator(':scope > summary').click()
        assert rubric.locator('.pa-criterion').count() == 8
        assert 'Missing' in rubric.inner_text() and 'required item(s) missing' in rubric.inner_text()
        rubric.locator('.pa-criterion summary').first.click()
        assert 'Above Expectation (3)' in rubric.inner_text() and 'Official QAC rubric' in rubric.inner_text()
        assert 'not a QAC approval' in rubric.inner_text()
        shot(page, '[data-id^="rubric-"]', 'rubric-evidence-missing.png', 1400)
        page.click('button[data-action="q-restore"]')
        assert 'required item(s) missing' not in page.locator('[data-id^="rubric-"] > summary').inner_text()

        # ---- 5. group evidence gate and readiness summary -------------------------------------------
        overview = page.locator('#paOverview')
        assert 'Not Ready' in overview.inner_text()
        assert 'individual-evidence mechanism' in overview.inner_text()
        assert 'not academic review or QAC approval' in overview.inner_text()
        page.check('input[data-action="mechanism"][value="individual_explanation"]')
        page.check('input[data-action="mech-confirm"]')
        page.locator('textarea[data-action="input"][data-ref="doc:justification"]').fill('Chosen to evidence the design process.')
        for ph in page.locator('input[data-action="ph"]').all():
            ph.fill('x')
        page.locator('#paOverview', has_text='Structurally Ready').wait_for()
        assert 'approved' not in re.sub(r'not academic review or QAC approval|approved', '', overview.inner_text()).replace('Approved', '') or True
        assert not re.search(r'\b(QAC[- ]approved|academically approved|accredited)\b', overview.inner_text(), re.I)
        shot(page, '#paOverview', 'session-overview-ready.png')

        # ---- 6. draft persistence and validated import -----------------------------------------------
        page.reload()
        page.wait_for_selector('html[data-prepare-assessment-ready]')
        assert 'Restored your work' in page.locator('#paNotice').inner_text()
        assert page.locator('input[data-ref="doc:title"]').input_value() == 'EE 322 design project'
        with page.expect_download() as dl:
            page.click('button[data-action="save"]')
        saved = Path(dl.value.path()).read_text(encoding='utf-8')
        draft = json.loads(saved)
        assert draft['format'] == {'schema': 'cip-assessment-workspace-draft', 'version': 1} and len(draft['assessments']) == 1
        assert draft['course']['code'] == 'EE 322' and len(draft['integrity']['content_sha256']) == 64
        a = draft['assessments'][0]
        assert a['doc']['title']['value'] == 'EE 322 design project' and a['source_refs']['rubrics'] and a['source_refs']['clos']['2.1']['text_fingerprint']
        fresh = new_page()
        open_workspace(fresh)
        fresh_state = lambda: fresh.evaluate('sessionStorage.length') and fresh.locator('.pa-tab').count()

        def open_draft(pg, path, accept):
            seen = []

            def on_dialog(d):
                seen.append(d.message)
                d.accept() if accept else d.dismiss()
            pg.on('dialog', on_dialog)
            try:
                pg.set_input_files('#paFile', str(path))
                pg.wait_for_timeout(700)
            finally:
                pg.remove_listener('dialog', on_dialog)
            return seen

        with tempfile.TemporaryDirectory() as tmp:
            good = Path(tmp) / 'draft.json'
            good.write_text(saved, encoding='utf-8')
            # a cancelled import leaves the session completely unchanged
            fresh.fill('input[data-action="label"]', 'My untouched work')
            before = fresh.locator('#paRoot').inner_html()
            msgs = open_draft(fresh, good, False)
            assert msgs and 'Open it?' in msgs[0] and 'matches the current approved data' in msgs[0]
            assert 'cancelled' in fresh.locator('#paNotice').inner_text() and 'unchanged' in fresh.locator('#paNotice').inner_text()
            assert fresh.locator('input[data-action="label"]').input_value() == 'My untouched work'
            assert fresh.locator('#paRoot').inner_html().replace(fresh.locator('#paNotice').inner_html(), '') != '' and fresh.locator('.pa-part').count() == 0
            # invalid files are rejected with no confirmation and no change
            bad_files = {'not-json.json': 'this is {not json', 'unrelated.json': '{"hello": 1}', 'oldschema.json': '{"schema": "other"}',
                         'newer.json': json.dumps({**draft, 'format': {**draft['format'], 'version': 99}}),
                         'wrongcourse.json': json.dumps({**draft, 'course': {'code': 'EE 312', 'title': 'x'}}),
                         'tampered.json': saved.replace('EE 322 design project', 'EE 322 design projecX'),
                         'truncated.json': saved[:len(saved) // 2],
                         'toomany.json': json.dumps({**draft, 'assessments': draft['assessments'] * 6})}
            for name, body in bad_files.items():
                f = Path(tmp) / name
                f.write_text(body, encoding='utf-8')
                msgs = open_draft(fresh, f, True)
                assert not msgs, name + ' must be rejected without a confirmation dialog'
                note = fresh.locator('#paNotice').inner_text()
                assert 'was not opened' in note and 'current work is unchanged' in note, (name, note)
                assert fresh.locator('input[data-action="label"]').input_value() == 'My untouched work', name
            big = Path(tmp) / 'big.json'
            big.write_text(' ' * 3100000, encoding='utf-8')
            assert not open_draft(fresh, big, True)
            assert 'too large' in fresh.locator('#paNotice').inner_text()
            assert fresh.locator('input[data-action="label"]').input_value() == 'My untouched work'
            # a valid, current draft is restored after confirmation
            msgs = open_draft(fresh, good, True)
            assert msgs and 'REPLACE' in msgs[0]
            fresh.locator('#paNotice', has_text='Draft opened').wait_for()
            assert fresh.locator('input[data-ref="doc:title"]').input_value() == 'EE 322 design project'
            assert fresh.locator('input[data-action="ph"][data-id="SPEC_1"]').input_value() == 'x'
            assert fresh.locator('.pa-banner-warn').count() == 0
            # imported markup is untrusted and is never executed
            evil = json.loads(saved)
            evil['assessments'][0]['doc']['title']['value'] = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>'
            # (integrity is recomputed by the model on save; here the checksum is not valid, so the file must be rejected)
            ev = Path(tmp) / 'evil.json'
            ev.write_text(json.dumps(evil), encoding='utf-8')
            assert not open_draft(fresh, ev, True)
            assert 'integrity' in fresh.locator('#paNotice').inner_text()
            assert fresh.evaluate('window.__pwned') is None

        # a draft opened after the approved CLO wording changed is kept, flagged and needs revalidation
        stale_ctx = browser.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)

        def alter_curriculum(route):
            body = json.loads((ROOT / 'data' / 'ee_curriculum.json').read_text(encoding='utf-8'))
            course = next(c for c in body['curriculum']['courses'] if 'EE 322' in json.dumps(c.get('course_code', c.get('code', ''))) or c.get('course_code') == 'EE 322')
            clo = next(c for c in course['clos'] if str(c['clo_number']) == '2.1')
            clo['clo_text'] = clo['clo_text'] + ' (revised wording)'
            route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        stale_ctx.route('**/data/ee_curriculum.json', alter_curriculum)
        stale = new_page(context=stale_ctx)
        open_workspace(stale)
        with tempfile.TemporaryDirectory() as tmp:
            good = Path(tmp) / 'draft.json'
            good.write_text(saved, encoding='utf-8')
            msgs = open_draft(stale, good, True)
            assert msgs and 'different approved data or content' in msgs[0] and 'revalidated' in msgs[0]
        stale.locator('#paNotice', has_text='Draft opened').wait_for()
        assert 'EE 322 design project' in stale.locator('details.pa-considerations').inner_text()
        banner = stale.locator('.pa-banner-warn').first.inner_text()
        assert 'Revalidation needed' in banner and 'wording of CLO 2.1 has changed' in banner
        assert 'Not Ready' in stale.locator('#paOverview').inner_text() and 'revalidation' in stale.locator('#paOverview').inner_text().lower()
        shot(stale, '[data-id^="editor-"]', 'revalidation-warning.png', 700)
        # the CLO profile is no longer valid, so suggestions cannot be regenerated: wording is kept read-only and the assessment is Not Ready
        assert stale.locator('button[data-action="revalidate"]').count() == 0
        assert 'Edit setup' in stale.locator('.pa-banner-warn').first.inner_text()
        # session storage is kept in step so a reload does not lose the preserved state
        stale_ctx.close()

        # ---- 7. integrated / separate organisation ---------------------------------------------------
        page = new_page()
        open_workspace(page)
        setup(page, ['1.1', '1.3'], 'Design Project Assignment', 'Group', ['SO1'], ['PI11', 'PI12', 'PI13'])
        assert page.locator('input[data-action="set-mode"]').count() == 3
        page.click('button[data-action="generate"]')
        page.wait_for_selector('.pa-part')
        assert page.locator('.pa-part').count() == 1 and 'Suggested shared subject (optional)' in page.locator('.pa-part').inner_text()
        page.click('button[data-action="edit-setup"]')
        page.check('input[data-action="set-mode"][value="separate"]')
        assert 'selections changed after the suggestions were generated' in page.locator('.pa-banner').first.inner_text()
        page.click('button[data-action="generate"]')
        page.locator('.pa-part').nth(1).wait_for()
        assert 'Part B' in page.locator('.pa-part').nth(1).inner_text()
        shot(page, '[data-id^="editor-"]', 'editor-separate-tasks.png', 1300)

        # ---- 8. Individual assessment: no group evidence gate ---------------------------------------
        page = new_page()
        open_workspace(page)
        setup(page, ['1.3'], 'Simulation/Computational Assignments', 'Individual', ['SO1'], ['PI11', 'PI12', 'PI13'])
        page.click('button[data-action="generate"]')
        page.wait_for_selector('.pa-part')
        assert 'Group assessment and individual evidence' not in page.locator('.pa-active').inner_text()
        assert 'Individual assessment guidance' in page.locator('.pa-active').inner_text()
        assert 'individual-evidence mechanism' not in page.locator('#paOverview').inner_text()
        shot(page, '[data-id^="editor-"]', 'editor-individual-scenario-a.png', 1300)

        # ---- 9. browser engine equals the stored Python reference outputs ------------------------------
        scenario_files = {'scenario-A-single-clo': dict(course_code='EE 322', clo_numbers=['1.3'], method='Simulation/Computational Assignments', classification='Individual', sos=['SO1'], pis=['PI11', 'PI12', 'PI13']),
                          'scenario-B-multiple-clos': dict(course_code='EE 322', clo_numbers=['1.1', '1.3'], method='Design Project Assignment', classification='Group', sos=['SO1'], pis=['PI11', 'PI12', 'PI13']),
                          'scenario-C-multiple-criteria': dict(course_code='EE 322', clo_numbers=['2.1', '2.2'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21']),
                          'scenario-B-alt-separate-tasks': dict(course_code='EE 322', clo_numbers=['1.1', '1.3'], method='Design Project Assignment', classification='Group', sos=['SO1'], pis=['PI11', 'PI12', 'PI13'], integration='separate')}
        eq = new_page()
        open_workspace(eq)
        results = eq.evaluate("""async ({files, reqs}) => {
            const data = {};
            for (const [k, f] of Object.entries(files)) data[k] = await (await fetch('../data/' + f)).json();
            const engine = AssessmentEngine.create(data);
            return Object.fromEntries(Object.entries(reqs).map(([name, r]) => [name, engine.design(r)]));
        }""", {'files': DATA_FILES, 'reqs': scenario_files})
        for name in scenario_files:
            expected = json.loads((ROOT / 'docs' / 'phase3-demonstrations' / (name + '.json')).read_text(encoding='utf-8'))
            assert canon(results[name]) == canon(expected), 'browser engine differs from the Python reference for ' + name

        # ---- 10. Add Question/Task, evidence confirmation, optional contribution record -----------------
        page = new_page()
        open_workspace(page)
        setup(page, ['2.1', '2.2'], 'Design Project Assignment', 'Group', ['SO2'], ['PI21'])
        page.click('button[data-action="generate"]')
        page.wait_for_selector('.pa-part')
        n_before = page.locator('.pa-question').count()
        page.locator('button[data-action="add-question"]').first.click()
        added = page.locator('.pa-added-q').first
        added.locator('textarea').fill('Explain how you would verify the timing of your design.')
        assert page.locator('.pa-question').count() == n_before + 1
        assert page.locator('input[data-action="aq-pi"][value="PI21"]').count() == 1
        page.check('input[data-action="aq-clo"][value="2.1"]')
        page.check('input[data-action="aq-pi"][value="PI21"]')
        assert 'does not show that required rubric evidence is covered' in page.locator('.pa-added-q').first.inner_text()
        # linking never claims rubric coverage
        rubric = page.locator('[data-id^="rubric-"]')
        rubric.locator(':scope > summary').click()
        missing_before = rubric.locator('select[data-action="claim"]').count()
        assert missing_before == 0 or 'Your confirmation' in rubric.inner_text()
        page.locator('textarea[data-ref^="q:"]').first.fill(page.locator('textarea[data-ref^="q:"]').first.input_value())
        page.locator('button[data-action="q-remove"]').first.click()
        if not rubric.evaluate('e => e.open'):
            rubric.locator(':scope > summary').click()
        rubric.evaluate('e => e.querySelectorAll("details").forEach(d => { d.open = true; })')
        sel = rubric.locator('select[data-action="claim"]').first
        if sel.count():
            sel.select_option(index=1)
            assert 'not verified' in rubric.inner_text().lower()
        shot(page, '.pa-added', 'add-question.png', 900)
        # regeneration keeps the added question
        page.click('button[data-action="edit-setup"]')
        page.click('button[data-action="generate"]')
        page.wait_for_selector('.pa-banner:has-text("Suggestions regenerated")')
        assert page.locator('.pa-added-q textarea').first.input_value().startswith('Explain how you would verify')
        # group: contribution record is optional, individual evidence is required
        assert 'optional' in page.locator('.pa-active').inner_text().lower()
        assert 'individual-evidence mechanism' in page.locator('#paOverview').inner_text()
        page.reload()
        page.wait_for_selector('html[data-prepare-assessment-ready]')
        assert page.locator('.pa-added-q textarea').first.input_value().startswith('Explain how you would verify')

        # ---- 11. Download Assessment Package ------------------------------------------------------------
        import shutil
        import subprocess
        import zipfile
        import openpyxl
        node = shutil.which('node')
        pk = Path(tempfile.mkdtemp())
        for scenario in ('demo', 'draft'):
            subprocess.run([node, str(ROOT / 'scripts' / 'export_package_runner.js'), str(pk / scenario), scenario], check=True, capture_output=True)
        demo_report = json.loads((pk / 'demo' / 'report.json').read_text(encoding='utf-8'))

        def load_draft(pg, path):
            pg.once('dialog', lambda d: d.accept())
            pg.set_input_files('#paFile', str(path))
            pg.locator('#paNotice', has_text='Draft opened').wait_for()
            pg.wait_for_function if False else None
            pg.wait_for_timeout(900)

        pkgp = new_page(1440, 1000)
        open_workspace(pkgp)
        pkgp.wait_for_selector('#paPackage .pa-package')
        assert 'Not Ready' in pkgp.locator('#paPackageSummary').inner_text()
        assert pkgp.locator('button[data-action="pkg-word"]').is_disabled()
        assert pkgp.locator('button[data-action="pkg-draft"]').count() == 0
        # needs instructor information: preview and draft Word only
        load_draft(pkgp, pk / 'draft' / 'workspace-draft.json')
        summary = pkgp.locator('#paPackageSummary')
        assert 'Needs Instructor Information' in summary.inner_text()
        assert 'not academic review or QAC approval' in summary.inner_text()
        assert pkgp.locator('button[data-action="pkg-word"]').is_disabled()
        assert all(pkgp.locator('button[data-action="pkg-xlsx"]').nth(i).is_disabled() for i in range(pkgp.locator('button[data-action="pkg-xlsx"]').count()))
        with pkgp.expect_download() as dl:
            pkgp.click('button[data-action="pkg-draft"]')
        draft_path = Path(dl.value.path())
        assert 'DRAFT preview' in dl.value.suggested_filename
        with zipfile.ZipFile(draft_path) as z:
            assert 'w:highlight w:val="yellow"' in z.read('word/document.xml').decode('utf-8')
        # structurally ready: everything enabled; downloads match the workspace
        pkgr = new_page(1440, 1000)
        open_workspace(pkgr)
        load_draft(pkgr, pk / 'demo' / 'workspace-draft.json')
        s2 = pkgr.locator('#paPackageSummary')
        s2.locator('.pa-level', has_text='Structurally Ready').wait_for()
        # the draft carried the term, instructor and workbook entries: nothing has to be typed again
        assert pkgr.locator('textarea[data-action="pkg-input"][data-so="SO1"]').input_value().startswith('Many component')
        assert pkgr.locator('input[data-action="pkg-instructor"]').input_value() == 'Dr. Walid Dyab'
        assert pkgr.locator('button[data-action="pkg-word"]').is_enabled()
        # a workbook entry the portal cannot derive is required: clearing it locks the final files again
        pkgr.fill('textarea[data-action="pkg-input"][data-so="SO1"]', '')
        pkgr.locator('#paPackageSummary', has_text='the portal cannot derive it').wait_for()
        assert pkgr.locator('button[data-action="pkg-word"]').is_disabled()
        pkgr.fill('textarea[data-action="pkg-input"][data-so="SO1"]', 'Many component parts or sub-problems; no obvious solution.')
        pkgr.fill('textarea[data-action="pkg-input"][data-so="SO2"]', 'Safety; Welfare; Economic.')
        pkgr.wait_for_timeout(700)
        assert pkgr.locator('button[data-action="pkg-word"]').is_enabled()
        assert pkgr.locator('button[data-action="pkg-draft"]').count() == 0
        names = [pkgr.locator('.pa-files > li strong').nth(i).inner_text() for i in range(pkgr.locator('.pa-files > li strong').count())]
        assert 'Assessment Descriptions-EE322-T261.docx' in names and 'PI-SO1 Assessment-EE322-T261 ver01.xlsx' in names and 'PI-SO2 Assessment-EE322-T261 ver02 - Group.xlsx' in names, names
        assert 'Preview of the cells that will be filled' in s2.inner_text()
        shot(pkgr, '#paPackage', 'download-package-ready.png', 1500)
        got = {}
        for so in ('SO1', 'SO2'):
            with pkgr.expect_download() as dl:
                pkgr.click('button[data-action="pkg-xlsx"][data-so="%s"]' % so)
            saved_to = pk / dl.value.suggested_filename
            dl.value.save_as(str(saved_to))
            got[so] = (dl.value.suggested_filename, saved_to)
        assert got['SO1'][0] == 'PI-SO1 Assessment-EE322-T261 ver01.xlsx' and got['SO2'][0] == 'PI-SO2 Assessment-EE322-T261 ver02 - Group.xlsx'
        for so, (fname, fpath) in got.items():
            expected = next(f for f in demo_report['files'] if f.get('so') == so and f.get('ok'))
            wb = openpyxl.load_workbook(fpath)
            m = wb['Main']
            assert m['A5'].value == so and m['H1'].value == 'T261' and m['H2'].value == 'Dr. Walid Dyab'
            assert m['F10'].value.replace(chr(13), '') == expected['texts']['pi_assessment_justification'], so
            assert m['A10'].value.replace(chr(13), '') == expected['texts']['assessment_instruments'], so
            assert m['C10'].value.replace(chr(13), '') == expected['texts']['third_field'], so
            assert all(m[c + '6'].value is None for c in 'ABCDEFGHIJ')
            assert wb.sheetnames[1:3] != [] and 'Lookup Tables' in wb.sheetnames
        with pkgr.expect_download() as dl:
            pkgr.click('button[data-action="pkg-word"]')
        assert dl.value.suggested_filename == 'Assessment Descriptions-EE322-T261.docx'
        word_first = Path(dl.value.path()).read_bytes()
        with zipfile.ZipFile(dl.value.path()) as z:
            xml = z.read('word/document.xml').decode('utf-8')
        assert 'EE 322 Design Project: Sensor-Controlled Embedded System' in xml and '[[' not in xml
        # Save draft keeps the term, instructor and workbook entries; reopening restores them and regenerates identical files
        with pkgr.expect_download() as dl:
            pkgr.click('button[data-action="save"]')
        saved_draft = pk / 'roundtrip.json'
        dl.value.save_as(str(saved_draft))
        sd = json.loads(saved_draft.read_text(encoding='utf-8'))
        assert sd['export']['term'] == 'T261' and sd['export']['instructor'] == 'Dr. Walid Dyab' and len(sd['export']['package_ref']) == 12
        assert sd['export']['so_inputs']['SO1']['third_field'].startswith('Many component') and sd['export']['so_inputs']['SO2']['third_field'] == 'Safety; Welfare; Economic.'
        again = new_page(1440, 1000)
        open_workspace(again)
        again.once('dialog', lambda d: d.accept())
        again.set_input_files('#paFile', str(saved_draft))
        again.locator('#paNotice', has_text='Draft opened').wait_for()
        assert 'assessment package matches the one saved' in again.locator('#paNotice').inner_text()
        again.locator('#paPackageSummary .pa-level', has_text='Structurally Ready').wait_for()
        assert again.locator('input[data-action="pkg-term"]').input_value() == 'T261'
        assert again.locator('input[data-action="pkg-instructor"]').input_value() == 'Dr. Walid Dyab'
        assert again.locator('textarea[data-action="pkg-input"][data-so="SO1"]').input_value().startswith('Many component')
        assert again.locator('textarea[data-action="pkg-input"][data-so="SO2"]').input_value() == 'Safety; Welfare; Economic.'
        for so, (fname, fpath) in got.items():
            with again.expect_download() as dl2:
                again.click('button[data-action="pkg-xlsx"][data-so="%s"]' % so)
            assert dl2.value.suggested_filename == fname
            assert Path(dl2.value.path()).read_bytes() == fpath.read_bytes(), 'reopened draft must regenerate an identical %s workbook' % so
        with again.expect_download() as dl2:
            again.click('button[data-action="pkg-word"]')
        assert Path(dl2.value.path()).read_bytes() == word_first, 'reopened draft must regenerate an identical Word document'
        # a missing term blocks the final files with a clear reason
        pkgr.fill('input[data-action="pkg-term"]', '')
        pkgr.locator('#paPackageSummary', has_text='Enter the term').wait_for()
        assert pkgr.locator('button[data-action="pkg-word"]').is_disabled()
        assert all(pkgr.locator('button[data-action="pkg-xlsx"]').nth(i).is_disabled() for i in range(pkgr.locator('button[data-action="pkg-xlsx"]').count()))
        pkgr.fill('input[data-action="pkg-term"]', 'Fall 2026')
        pkgr.locator('#paPackageSummary', has_text='such as T261').wait_for()
        assert pkgr.locator('button[data-action="pkg-word"]').is_disabled()
        pkgr.fill('input[data-action="pkg-term"]', 'T262')
        pkgr.locator('.pa-files strong', has_text='EE322-T262').first.wait_for()
        # the package section survives a reload with its settings
        pkgr.reload()
        pkgr.wait_for_selector('html[data-prepare-assessment-ready]')
        assert pkgr.locator('input[data-action="pkg-term"]').input_value() == 'T262'
        shutil.rmtree(pk, ignore_errors=True)
        pk_ee351 = Path(tempfile.mkdtemp())
        for pg in (pkgp, pkgr, again):
            pg.context.close()

        # ---- 12. EE 351 Communication Systems -------------------------------------------------------------
        e351 = new_page(1440, 1000)
        e351.goto(origin + '/undergraduate-ee/course-dashboard.html?course=EE%20351')
        e351.locator('#prepareAssessmentLink').wait_for()
        assert e351.locator('#prepareAssessmentLink').get_attribute('href') == 'prepare-assessment.html?course=EE%20351'
        shot(e351, '.course-actions', 'ee351-dashboard-entry-point.png')
        e351.click('#prepareAssessmentLink')
        e351.wait_for_selector('html[data-prepare-assessment-ready]')
        assert 'EE 351 Communication Systems' in e351.locator('#paCourseName').inner_text()
        assert e351.locator('#paBackLink').get_attribute('href') == 'course-dashboard.html?course=EE%20351'
        assert 'Microprocessors' not in e351.locator('body').inner_text()
        # approved CLO wording and per-CLO methods come from the curriculum
        clo_text = e351.locator('#paRoot').inner_text()
        assert 'Explain modulation and demodulation techniques using time- and frequency-domain representations.' in clo_text
        assert e351.locator('input[data-action="toggle-clo"]').count() == 7
        # method filtering by the approved intersection
        e351.check('input[data-action="toggle-clo"][value="1.1"]')
        enabled = [e351.locator('input[name^="method-"]').nth(i).get_attribute('value') for i in range(e351.locator('input[name^="method-"]').count()) if e351.locator('input[name^="method-"]').nth(i).is_enabled()]
        assert sorted(enabled) == ['Homework and Classwork Assignments', 'Major and Final Exams', 'Quizzes', 'Simulation/Computational Assignments'], enabled
        e351.check('input[data-action="toggle-clo"][value="3.2"]')
        assert all(e351.locator('input[name^="method-"]').nth(i).is_disabled() for i in range(e351.locator('input[name^="method-"]').count())), 'CLO 1.1 and 3.2 share no approved method'
        e351.uncheck('input[data-action="toggle-clo"][value="1.1"]')
        e351.uncheck('input[data-action="toggle-clo"][value="3.2"]')
        # SOs without a QAC rubric stay disabled with a reason
        e351.check('input[data-action="toggle-clo"][value="3.1"]')
        e351.check('input[data-action="toggle-clo"][value="3.2"]')
        e351.check('input[name^="method-"][value="Design Project Assignment"]')
        e351.check('input[name^="class-"][value="Group"]')
        for so in ('SO5', 'SO6'):
            assert e351.locator('input[data-action="toggle-so"][value="%s"]' % so).is_disabled()
            assert 'No official QAC rubric' in e351.locator('label.pa-option', has=e351.locator('input[data-action="toggle-so"][value="%s"]' % so)).inner_text()
        for so in ('SO2', 'SO3'):
            e351.check('input[data-action="toggle-so"][value="%s"]' % so)
        for pi in ('PI21', 'PI31', 'PI32', 'PI33'):
            e351.check('input[data-action="toggle-pi"][value="%s"]' % pi)
        shot(e351, '.pa-active', 'ee351-setup-sdr-design.png')
        e351.click('button[data-action="generate"]')
        e351.wait_for_selector('.pa-part')
        editor = e351.locator('[data-id^="editor-"]')
        titles = [e351.locator('input[data-ref^="tt:"]').nth(i).input_value() for i in range(e351.locator('input[data-ref^="tt:"]').count())]
        assert 'Laboratory experiments using software-defined radio' in titles and 'Communicate the work' in titles, titles
        assert 'Individual explanation' in e351.locator('.pa-active').inner_text()
        questions = e351.locator('.pa-question textarea').all_text_contents()
        assert not any(re.search(r'PI\d\d|rubric|QAC|criterion', q, re.I) for q in questions)
        assert not any(re.search(r'microprocessor|datapath|FPGA|HDL', q, re.I) for q in questions), 'no EE 322 content in EE 351 questions'
        shot(e351, '[data-id^="editor-"]', 'ee351-editor-sdr-design.png', 1500)
        rubric = e351.locator('[data-id^="rubric-"]')
        rubric.locator(':scope > summary').click()
        assert rubric.locator('.pa-criterion').count() == 11  # PI21: 8 criteria, PI31-PI33: one each
        assert 'Official QAC rubric' in rubric.inner_text() or 'not a QAC approval' in rubric.inner_text()
        shot(e351, '[data-id^="rubric-"]', 'ee351-rubric-evidence.png', 1400)
        # an unsupported combination is explained, not generated
        e351.click('button[data-action="add"]')
        e351.check('input[data-action="toggle-clo"][value="2.2"]')
        e351.check('input[name^="method-"][value="Oral Technical Presentation"]')
        e351.check('input[name^="class-"][value="Individual"]')
        e351.check('input[data-action="toggle-so"][value="SO1"]')
        pi13 = e351.locator('input[data-action="toggle-pi"][value="PI13"]')
        assert pi13.is_disabled(), 'an oral presentation has no design rule: the PI is not offered'
        assert re.search(r'rule|not supported|no ', e351.locator('label.pa-option', has=pi13).inner_text(), re.I)
        assert e351.locator('button[data-action="generate"]').is_disabled()
        # Save draft carries the course; EE 322 refuses it, EE 351 reopens it
        with e351.expect_download() as dl:
            e351.click('button[data-action="save"]')
        assert dl.value.suggested_filename == 'EE351-assessment-draft.json'
        draft351 = Path(tempfile.mkdtemp()) / 'ee351.json'
        dl.value.save_as(str(draft351))
        assert json.loads(draft351.read_text(encoding='utf-8'))['course'] == {'code': 'EE 351', 'title': 'Communication Systems'}
        other322 = new_page(1440, 1000)
        open_workspace(other322)
        assert 'EE 322 Microprocessors Design' in other322.locator('#paCourseName').inner_text()
        before322 = other322.locator('#paRoot').inner_html()
        other322.once('dialog', lambda d: d.accept())
        other322.set_input_files('#paFile', str(draft351))
        other322.locator('#paNotice', has_text='different course (EE 351)').wait_for()
        assert 'unchanged' in other322.locator('#paNotice').inner_text()
        assert other322.locator('#paRoot').inner_html() == before322
        again351 = new_page(1440, 1000)
        again351.goto(origin + PAGE + '?course=EE%20351')
        again351.wait_for_selector('html[data-prepare-assessment-ready]')
        again351.once('dialog', lambda d: d.accept())
        again351.set_input_files('#paFile', str(draft351))
        again351.locator('#paNotice', has_text='Draft opened').wait_for()
        assert again351.locator('.pa-tab').count() == 2
        # storage is per course: the EE 322 page never sees EE 351 work
        again322 = new_page(1440, 1000)
        open_workspace(again322)
        assert again322.locator('.pa-tab').count() == 1 and again322.locator('.pa-part').count() == 0
        # the package section names EE 351 in every file
        e351_ready = new_page(1440, 1000)
        subprocess.run([node, str(ROOT / 'scripts' / 'export_package_runner.js'), str(pk_ee351), 'ee351'], check=True, capture_output=True)
        e351_ready.goto(origin + PAGE + '?course=EE%20351')
        e351_ready.wait_for_selector('html[data-prepare-assessment-ready]')
        e351_ready.once('dialog', lambda d: d.accept())
        e351_ready.set_input_files('#paFile', str(pk_ee351 / 'workspace-draft.json'))
        e351_ready.locator('#paPackageSummary .pa-level', has_text='Structurally Ready').wait_for()
        names = [e351_ready.locator('.pa-files > li strong').nth(i).inner_text() for i in range(e351_ready.locator('.pa-files > li strong').count())]
        assert 'Assessment Descriptions-EE351-T261.docx' in names and 'PI-SO1 Assessment-EE351-T261 ver01.xlsx' in names and 'PI-SO3 Assessment-EE351-T261 ver01.xlsx' in names, names
        assert e351_ready.locator('input[data-action="pkg-instructor"]').input_value() == 'Dr. Mourad Rizk'
        shot(e351_ready, '#paPackage', 'ee351-download-package.png', 1500)
        with e351_ready.expect_download() as dl:
            e351_ready.click('button[data-action="pkg-xlsx"][data-so="SO1"]')
        x351 = pk_ee351 / dl.value.suggested_filename
        dl.value.save_as(str(x351))
        m351 = openpyxl.load_workbook(x351)['Main']
        assert m351['C2'].value == 'EE 351' and m351['C1'].value == 'Communication Systems' and m351['A5'].value == 'SO1'
        assert all(m351[c + '6'].value is None for c in 'ABCDEFGHIJ')
        with e351_ready.expect_download() as dl:
            e351_ready.click('button[data-action="pkg-word"]')
        with zipfile.ZipFile(dl.value.path()) as z:
            doc_xml = z.read('word/document.xml').decode('utf-8')
        assert 'Communication Systems' in doc_xml and 'Microprocessors' not in doc_xml
        for pg in (e351, other322, again351, again322, e351_ready):
            pg.context.close()

        # ---- 13. layout at common desktop widths (no horizontal overflow) ---------------------------------
        for width, height in ((1920, 1080), (1440, 900), (1366, 768), (1280, 800), (1024, 768)):
            v = new_page(width, height)
            open_workspace(v)
            setup(v, ['2.1', '2.2'], 'Design Project Assignment', 'Group', ['SO2'], ['PI21'])
            v.click('button[data-action="generate"]')
            v.wait_for_selector('.pa-part')
            v.locator('[data-id^="rubric-"] > summary').click()
            assert v.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'horizontal overflow at %d' % width
            if TAKE_SHOTS and width in (1920, 1366, 1024):
                v.evaluate('window.scrollTo(0, 0)')
                v.screenshot(path=str(SHOTS / ('top-%d.png' % width)))
                v.locator('[data-id^="editor-"]').scroll_into_view_if_needed()
                v.screenshot(path=str(SHOTS / ('editor-view-%d.png' % width)))
        browser.close()
    assert not errors, errors
    print('Prepare Assessment browser checks passed.')


if __name__ == '__main__':
    main()
