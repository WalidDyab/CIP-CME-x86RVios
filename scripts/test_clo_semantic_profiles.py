"""Phase 2 checks for the EE 322 CLO semantic profiles.

    python -B -m unittest discover -s scripts -p test_clo_semantic_profiles.py
"""
import copy
import json
import subprocess
import unittest
from pathlib import Path

import clo_semantic_profiles as csp
import generate_clo_semantic_profiles as gen

ROOT = csp.ROOT
PHASE1_COMMIT = 'd3abefa'
PHASE2_MAY_MODIFY = {'data/README.md', 'assets/pages/undergraduate-ee-course-dashboard.js', 'packaging/desktop-runtime-files.json',
                      'scripts/test_qac_rubrics.py', 'scripts/test_clo_semantic_profiles.py', 'scripts/test_assessment_design_engine.py',
                      'scripts/package_desktop_release.py'}  # Phase 4/5: allowlist assertions in these tests were updated; Phase 5 lets the packager ship the QAC workbooks as runtime data


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True, encoding='utf-8')


LIB_FULL = load(csp.LIBRARY_FILE)
# These Phase 2 acceptance tests describe the EE 322 profiles; the EE 351 profiles are covered by test_ee351_semantic_profiles.py
LIB = dict(LIB_FULL, profiles=[p for p in LIB_FULL['profiles'] if p['course']['course_code'] == 'EE 322'])
CUR = load(csp.CURRICULUM_FILE)
COURSE = next(c for c in CUR['curriculum']['courses'] if c['course_code'] == 'EE 322')
STANDARDS = load(csp.STANDARDS_FILE)
DESIGN = load(csp.DESIGN_CONTEXT_FILE)
ALIGN = load(ROOT / 'data' / 'ee_alignment_evidence.json')
PROFILES = {csp.normalize_clo_number(p['clo']['clo_number']): p for p in LIB['profiles']}


class CoverageAndLinkTests(unittest.TestCase):
    def test_every_ee322_clo_has_exactly_one_profile(self):
        approved = [csp.normalize_clo_number(c['clo_number']) for c in COURSE['clos']]
        self.assertEqual(len(approved), 6)
        self.assertEqual(sorted(PROFILES), sorted(approved))
        self.assertEqual(len(LIB['profiles']), len(approved))
        self.assertEqual(len({p['profile_id'] for p in LIB['profiles']}), len(approved))

    def test_links_to_curriculum_identifiers(self):
        for p in LIB['profiles']:
            with self.subTest(profile=p['profile_id']):
                self.assertEqual(p['course']['course_code'], COURSE['course_code'])
                self.assertEqual(p['course']['course_id'], COURSE['course_id'])
                clo = csp.ProfileLibrary(LIB, CUR).current_clo('EE 322', p['clo']['clo_number'])
                self.assertIsNotNone(clo)
                self.assertEqual(clo['clo_number'], p['clo']['clo_number'])

    def test_profiles_do_not_duplicate_curriculum_structure(self):
        forbidden = {'mapped_sos', 'pi_codes', 'assessment_methods', 'teaching_strategy', 'nqf_domain', 'clo_text'}
        def walk(node):
            if isinstance(node, dict):
                self.assertFalse(forbidden & set(node), forbidden & set(node))
                for v in node.values():
                    walk(v)
            elif isinstance(node, list):
                for v in node:
                    walk(v)
        for p in LIB['profiles']:
            walk({k: v for k, v in p.items() if k != 'source'})

    def test_generated_file_is_current(self):
        self.assertEqual((ROOT / 'data' / 'ee-clo-semantic-profiles.json').read_text(encoding='utf-8'),
                         json.dumps(gen.build(), indent=2, ensure_ascii=False) + '\n')


class FingerprintTests(unittest.TestCase):
    def test_fingerprints_match_approved_clos(self):
        for clo in COURSE['clos']:
            p = PROFILES[csp.normalize_clo_number(clo['clo_number'])]
            with self.subTest(clo=clo['clo_number']):
                self.assertEqual(p['source']['clo_text_snapshot'], clo['clo_text'])
                self.assertEqual(p['source']['text_fingerprint']['value'], csp.fingerprint_clo_text(clo['clo_text']))
                self.assertEqual(p['source']['mapping_fingerprint']['value'], csp.fingerprint_mapping(clo))
                self.assertEqual(len(p['source']['text_fingerprint']['value']), 64)

    def test_fingerprint_ignores_only_whitespace_and_unicode_form(self):
        base = csp.fingerprint_clo_text('Design  control\nunits.')
        self.assertEqual(base, csp.fingerprint_clo_text(' Design control units. '))
        self.assertNotEqual(base, csp.fingerprint_clo_text('Design control unit.'))
        self.assertEqual(csp.fingerprint_clo_text('café'), csp.fingerprint_clo_text('café'))

    def test_distinct_clos_have_distinct_fingerprints(self):
        values = [p['source']['text_fingerprint']['value'] for p in LIB['profiles']]
        self.assertEqual(len(values), len(set(values)))


class ExplicitLayerTests(unittest.TestCase):
    def all_spans(self, p):
        e = p['explicit']
        for key in ('action_verbs', 'technical_objects', 'aspects', 'stated_contexts', 'stated_conditions'):
            for item in e[key]:
                yield key, item
        for enum in e['enumerations']:
            if enum['marker_span']:
                yield 'enumerations', enum['marker_span']

    def test_every_explicit_phrase_is_verbatim_with_correct_offsets(self):
        for p in LIB['profiles']:
            text = p['source']['clo_text_snapshot']
            for key, item in self.all_spans(p):
                with self.subTest(profile=p['profile_id'], key=key, phrase=item['text']):
                    self.assertEqual(text[item['start']:item['end']], item['text'])
                    self.assertEqual(text.count(item['text']), 1)

    def test_each_clo_has_an_action_verb_and_an_object(self):
        for p in LIB['profiles']:
            self.assertGreaterEqual(len(p['explicit']['action_verbs']), 1)
            self.assertGreaterEqual(len(p['explicit']['technical_objects']), 1)
            self.assertTrue(p['explicit']['not_stated'])
            first_verb = p['explicit']['action_verbs'][0]
            self.assertEqual(first_verb['start'], 0)

    def test_enumeration_references_resolve(self):
        for p in LIB['profiles']:
            ids = {i['id'] for k in ('technical_objects',) for i in p['explicit'][k]}
            for enum in p['explicit']['enumerations']:
                self.assertTrue(set(enum['item_ids']) <= ids)
                self.assertTrue(enum['parent_object_id'] is None or enum['parent_object_id'] in ids)

    def test_stated_contexts_are_only_what_the_clo_says(self):
        expected = {'1.1': [], '1.2': [], '1.3': ['HDL', 'RTL level'], '2.1': [],
                    '2.2': ['finite state machines', 'system control applications'], '3.1': ['FPGA hardware']}
        for key, phrases in expected.items():
            self.assertEqual([c['text'] for c in PROFILES[key]['explicit']['stated_contexts']], phrases, key)

    def test_examples_never_leak_into_explicit_layer(self):
        for p in LIB['profiles']:
            explicit_texts = {i['text'] for k in ('action_verbs', 'technical_objects', 'aspects', 'stated_contexts', 'stated_conditions')
                              for i in p['explicit'][k]}
            for ex in p['optional_examples']:
                self.assertNotIn(ex['text'], explicit_texts)
            self.assertNotIn('optional_examples', p['explicit'])


class SeparationTests(unittest.TestCase):
    def test_interpretation_items_are_tied_to_existing_explicit_ids(self):
        for p in LIB['profiles']:
            ids = {i['id'] for k, v in p['explicit'].items() if isinstance(v, list) for i in v if isinstance(i, dict) and 'id' in i}
            kinds = set()
            for item in p['interpretation']['items']:
                with self.subTest(profile=p['profile_id'], item=item['id']):
                    self.assertTrue(item['basis_explicit_ids'])
                    self.assertTrue(set(item['basis_explicit_ids']) <= ids)
                    self.assertIn(item['confidence'], ('high', 'medium', 'low'))
                    kinds.add(item['kind'])
            self.assertEqual(kinds, {'cognitive_demand', 'expected_capability', 'scope'})
            self.assertEqual(p['interpretation']['status'], 'provisionally_approved')

    def test_examples_are_flagged_optional_and_have_a_basis(self):
        basis_types = {'course_topic', 'course_description', 'standard', 'design_context', 'common_practice'}
        for p in LIB['profiles']:
            self.assertGreaterEqual(len(p['optional_examples']), 1)
            for ex in p['optional_examples']:
                with self.subTest(profile=p['profile_id'], example=ex['id']):
                    self.assertIs(ex['not_a_clo_requirement'], True)
                    self.assertIs(ex['instructor_choice'], True)
                    self.assertIn(ex['basis']['type'], basis_types)
                    self.assertNotIn('?', ex['text'], 'examples must not be assessment questions')

    def test_example_bases_resolve(self):
        topics = {t['topic_number'] for t in COURSE['course_topics']}
        refs = {'%s|%s' % (s['organization'], s['identifier']) for s in STANDARDS['standards']}
        for p in LIB['profiles']:
            for ex in p['optional_examples']:
                b = ex['basis']
                if b['type'] == 'course_topic':
                    self.assertIn(b['ref'], topics)
                elif b['type'] == 'standard':
                    self.assertIn(b['ref'], refs)
                elif b['type'] == 'design_context':
                    code, dim = b['ref'].split('|')
                    entry = next(c for c in DESIGN['courses'] if c['code'] == code)
                    self.assertIn(dim, [f['dimension'] for f in entry['factors']])

    def test_topic_correspondence_uses_real_topics(self):
        topics = {t['topic_number']: t['topic_title'] for t in COURSE['course_topics']}
        for p in LIB['profiles']:
            for t in p['interpretation']['course_topic_correspondence']:
                self.assertIn(t['topic_number'], topics)
                self.assertIn(topics[t['topic_number']], t['basis'])

    def test_demonstration_families_are_cue_based_on_existing_library(self):
        families = ALIGN['demonstration_families']
        for p in LIB['profiles']:
            text = p['source']['clo_text_snapshot'].lower()
            matched = {f['family_id'] for f in p['interpretation']['cue_matched_demonstration_families']['families']}
            expected = {fid for fid, fam in families.items() if any(c in text for c in fam['cues'])}
            self.assertEqual(matched, expected, p['profile_id'])

    def test_uncertainties_and_review_status(self):
        self.assertEqual(LIB['review_status']['by_course']['EE 322'], 'provisionally_approved')
        principles = {x['id'] for x in LIB['interpretation_principles']}
        self.assertEqual(principles, {'P%d' % n for n in range(1, 10)})
        open_items = []
        for p in LIB['profiles']:
            self.assertEqual(p['academic_review']['status'], 'provisionally_approved')
            self.assertGreaterEqual(len(p['uncertainties']), 1)
            for u in p['uncertainties']:
                self.assertTrue(u['question'].strip())
                self.assertIn(u['status'], ('open', 'resolved_by_principle'))
                if u['status'] == 'resolved_by_principle':
                    self.assertIn(u['principle'], principles)
                    self.assertTrue(u['resolution'].strip())
                else:
                    open_items.append((p['clo']['clo_number'], u['id']))
        self.assertEqual(open_items, [(1.2, 'u2'), (2.2, 'u1'), (3.1, 'u2')])

    def test_bundle_lists_only_open_uncertainties(self):
        b = csp.ProfileLibrary().bundle('EE 322', '1.1')
        self.assertEqual(b['open_uncertainties'], [])
        b = csp.ProfileLibrary().bundle('EE 322', '2.2')
        self.assertEqual([u['id'] for u in b['open_uncertainties']], ['u1'])


class InterpretationPrincipleTests(unittest.TestCase):
    """Guard the reviewer's principles against reintroducing unsupported requirements."""

    def text(self, key, layers=('interpretation', 'explicit')):
        p = PROFILES[key]
        return json.dumps({k: p[k] for k in layers}, ensure_ascii=False).lower()

    def test_p1_clo_1_1_scope_preserved(self):
        p = PROFILES['1.1']
        listed = [o['text'] for o in p['explicit']['technical_objects'] if o['role'] == 'listed_component']
        self.assertEqual(listed, ['datapath', 'control unit', 'registers', 'ALU', 'buses'])
        scope = next(i for i in p['interpretation']['items'] if i['kind'] == 'scope')['statement']
        self.assertIn('no further component is made compulsory', scope)
        self.assertNotIn('instruction', json.dumps(p['interpretation']['items']).lower().replace('instruction execution', ''))

    def test_p2_clo_1_2_no_automatic_sizing_or_architecture(self):
        scope = next(i for i in PROFILES['1.2']['interpretation']['items'] if i['kind'] == 'scope')['statement']
        for word in ('sizing', 'implementation', 'architecture'):
            self.assertIn(word, scope)
        self.assertIn('only if the assessment context', scope)

    def test_p3_clo_1_3_no_mandated_hdl_tool_or_simulation(self):
        t = self.text('1.3', ('interpretation',))
        self.assertIn('no particular hdl, simulation tool or simulation evidence is mandated', t)
        self.assertEqual([c['text'] for c in PROFILES['1.3']['explicit']['stated_contexts']], ['HDL', 'RTL level'])
        for u in PROFILES['1.3']['uncertainties']:
            self.assertEqual(u['status'], 'resolved_by_principle')

    def test_p4_clo_2_1_no_mandatory_implementation(self):
        t = self.text('2.1', ('interpretation',))
        self.assertIn('not assumed to be mandatory', t)
        self.assertEqual(PROFILES['2.1']['explicit']['stated_contexts'], [])

    def test_p5_clo_2_2_fsm_is_approach_without_fpga(self):
        scope = next(i for i in PROFILES['2.2']['interpretation']['items'] if i['kind'] == 'scope')['statement']
        self.assertIn('stated design approach', scope)
        self.assertIn('FPGA or other physical implementation is not assumed', scope)
        self.assertNotIn('fpga', json.dumps(PROFILES['2.2']['explicit']).lower().replace('no fpga', ''))

    def test_p6_clo_3_1_verification_is_evidence_set_by_context(self):
        t = self.text('3.1', ('interpretation',))
        self.assertIn('evidence of meeting stated requirements', t)
        self.assertIn('determined by the assessment context', t)
        self.assertEqual([c['text'] for c in PROFILES['3.1']['explicit']['stated_contexts']], ['FPGA hardware'])

    def test_p7_nqf_not_stored_or_queried(self):
        blob = json.dumps(LIB, ensure_ascii=False).lower()
        self.assertNotIn('nqf', blob.replace('"nqf_domain"', '').replace('nqf classifications', ''))
        before = load(ROOT / 'data' / 'ee_curriculum.json')
        self.assertEqual([c['nqf_domain'] for c in COURSE['clos']], ['Knowledge', 'Knowledge', 'Knowledge', 'Skills', 'Skills', 'Values'])
        self.assertEqual(before, CUR)

    def test_p8_no_8051_or_embedded_programming_in_clo_layers(self):
        for key, p in PROFILES.items():
            layers = json.dumps({k: p[k] for k in ('explicit', 'interpretation')}, ensure_ascii=False).lower()
            for word in ('8051', 'assembly', 'firmware', 'embedded programming', 'microcontroller'):
                self.assertNotIn(word, layers, '%s mentions %s outside optional examples' % (key, word))

    def test_p9_resources_are_optional_everywhere(self):
        for p in LIB['profiles']:
            for r in p['resources']['standards']:
                self.assertIs(r['optional'], True)
            if p['resources']['design_context']:
                self.assertIs(p['resources']['design_context']['optional'], True)
            layers = json.dumps({k: p[k] for k in ('explicit', 'interpretation')}).lower()
            for word in ('ieee', 'stakeholder', 'standard'):
                self.assertNotIn(word, layers.replace('standards-library', ''), '%s: %s in requirement layers' % (p['profile_id'], word))
        self.assertIn('never present them as CLO requirements', ' '.join(LIB['usage_rules']))


class ResourceReferenceTests(unittest.TestCase):
    def test_standard_references_resolve_and_belong_to_the_course(self):
        by_ref = {'%s|%s' % (s['organization'], s['identifier']): s for s in STANDARDS['standards']}
        for p in LIB['profiles']:
            for r in p['resources']['standards']:
                with self.subTest(profile=p['profile_id'], ref=r['ref']):
                    self.assertIn(r['ref'], by_ref)
                    self.assertIn('EE 322', [c['courseCode'] for c in by_ref[r['ref']]['courses']])
                    self.assertEqual(set(r), {'ref', 'library', 'optional', 'why'})
                    self.assertIs(r['optional'], True)

    def test_design_context_references_resolve(self):
        entry = next(c for c in DESIGN['courses'] if c['code'] == 'EE 322')
        dims = {f['dimension'] for f in entry['factors']}
        names = {s['name'] for s in entry['stakeholders']}
        for p in LIB['profiles']:
            dc = p['resources']['design_context']
            if dc:
                self.assertTrue(set(dc['factors']) <= dims)
                self.assertTrue(set(dc['stakeholders']) <= names)

    def test_no_resource_is_mandatory_and_libraries_are_not_copied(self):
        self.assertTrue(any(not p['resources']['standards'] and not p['resources']['design_context'] for p in LIB['profiles']),
                        'at least one CLO must stand without any standard, code or stakeholder')
        blob = json.dumps(LIB['profiles'], ensure_ascii=False)
        for s in STANDARDS['standards']:
            self.assertNotIn(s['title'], blob)
        entry = next(c for c in DESIGN['courses'] if c['code'] == 'EE 322')
        for s in entry['stakeholders']:
            self.assertNotIn(s['need'], blob)
        for f in entry['factors']:
            self.assertNotIn(f['assessmentPrompt'], blob)
            self.assertNotIn(f['consideration'], blob)

    def test_ethical_codes_not_forced(self):
        ethics = [s for s in STANDARDS['standards'] if 'Ethics' in s['title']]
        self.assertTrue(ethics)
        for s in ethics:
            self.assertNotIn('EE 322', [c['courseCode'] for c in s['courses']])
        for p in LIB['profiles']:
            self.assertEqual(p['resources']['ethical_codes'], [])


class RetrievalTests(unittest.TestCase):
    def setUp(self):
        self.lib = csp.ProfileLibrary()

    def test_identifier_forms(self):
        a = self.lib.get_profile('EE 322', 1.3)
        for course, clo in (('EE322', '1.3'), ('ee 322', 'CLO 1.3'), ('EE 322', 1.3)):
            self.assertIs(self.lib.get_profile(course, clo), a)
        self.assertEqual(a['profile_id'], 'EE322-CLO-1.3')

    def test_multiple_profiles_ordered_and_deduplicated(self):
        got = self.lib.get_profiles('EE 322', [2.1, 1.1, '2.1'])
        self.assertEqual([p['profile_id'] for p in got], ['EE322-CLO-2.1', 'EE322-CLO-1.1'])

    def test_unknown_course_or_clo(self):
        with self.assertRaises(csp.ProfileNotFound):
            self.lib.get_profile('EE 322', '9.9')
        with self.assertRaises(csp.ProfileNotFound):
            self.lib.get_profile('EE 999', '1.1')
        with self.assertRaises(csp.ProfileNotFound):
            self.lib.get_profiles('EE 322', ['1.1', '4.1'])

    def test_all_profiles_current_against_approved_curriculum(self):
        for p in self.lib.list_profiles('EE322'):
            s = self.lib.staleness(p)
            self.assertEqual((s['status'], s['is_stale'], s['mapping_changed']), ('current', False, False), p['profile_id'])

    def test_wording_change_is_detected(self):
        cur = copy.deepcopy(CUR)
        course = next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 322')
        course['clos'][2]['clo_text'] = course['clos'][2]['clo_text'].replace('RTL level', 'gate level')
        lib = csp.ProfileLibrary(curriculum=cur)
        stale = lib.staleness(lib.get_profile('EE 322', '1.3'))
        self.assertEqual((stale['status'], stale['is_stale'], stale['text_changed']), ('stale_clo_text', True, True))
        self.assertEqual(lib.staleness(lib.get_profile('EE 322', '1.2'))['status'], 'current')
        self.assertEqual(lib.bundle('EE 322', '1.3')['staleness']['status'], 'stale_clo_text')

    def test_whitespace_only_change_is_not_stale_but_mapping_change_is_reported(self):
        cur = copy.deepcopy(CUR)
        course = next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 322')
        course['clos'][0]['clo_text'] = '  ' + course['clos'][0]['clo_text'].replace(' of ', '  of ') + ' '
        course['clos'][0]['pi_codes'] = course['clos'][0]['pi_codes'][:-1]
        lib = csp.ProfileLibrary(curriculum=cur)
        s = lib.staleness(lib.get_profile('EE 322', '1.1'))
        self.assertEqual((s['status'], s['text_changed'], s['mapping_changed']), ('current', False, True))

    def test_removed_clo_is_reported_missing(self):
        cur = copy.deepcopy(CUR)
        course = next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 322')
        course['clos'] = [c for c in course['clos'] if c['clo_number'] != 3.1]
        lib = csp.ProfileLibrary(curriculum=cur)
        s = lib.staleness(lib.get_profile('EE 322', '3.1'))
        self.assertEqual((s['status'], s['is_stale']), ('clo_missing', True))
        self.assertIsNone(lib.bundle('EE 322', '3.1')['approved_clo'])

    def test_bundle_structure_for_phase3(self):
        b = self.lib.bundle('EE 322', '3.1', include_resources=True)
        self.assertEqual(set(b), {'profile_id', 'course_code', 'clo_number', 'staleness', 'academic_review_status', 'approved_clo',
                                  'explicit', 'interpretation', 'optional_examples', 'resource_refs', 'open_uncertainties',
                                  'usage_rules', 'resolved_resources'})
        clo = next(c for c in COURSE['clos'] if c['clo_number'] == 3.1)
        self.assertEqual(b['approved_clo']['clo_text'], clo['clo_text'])
        self.assertEqual(b['approved_clo']['mapped_sos'], clo['mapped_sos'])
        self.assertEqual(b['approved_clo']['assessment_methods'], clo['assessment_methods'])
        self.assertEqual(b['staleness']['status'], 'current')
        resolved = {s['ref']: s for s in b['resolved_resources']['standards']}
        self.assertTrue(all(s['found'] for s in resolved.values()))
        self.assertIn('IEEE|1500-2022', resolved)
        self.assertEqual({s['name'] for s in b['resolved_resources']['design_context']['stakeholders']},
                         {'System integrators', 'Maintenance engineers'})
        self.assertNotIn('resolved_resources', self.lib.bundle('EE 322', '3.1'))

    def test_bundles_and_determinism(self):
        first = json.dumps(self.lib.bundles('EE 322', [1.1, 2.2, 3.1], True), sort_keys=True)
        second = json.dumps(csp.ProfileLibrary().bundles('EE 322', ['1.1', '2.2', '3.1'], True), sort_keys=True)
        self.assertEqual(first, second)
        self.assertEqual(len(json.loads(first)), 3)

    def test_module_helpers(self):
        self.assertEqual(csp.get_profile('EE322', '1.1')['profile_id'], 'EE322-CLO-1.1')
        self.assertEqual(len(csp.get_profiles('EE322', [1.1, 1.2])), 2)
        self.assertEqual(csp.check_staleness('EE322', '2.2')['status'], 'current')
        self.assertEqual(csp.get_bundle('EE322', '1.2')['clo_number'], 1.2)


class ApprovedDataUnchangedTests(unittest.TestCase):
    def setUp(self):
        if git('rev-parse', '--verify', PHASE1_COMMIT + '^{commit}').returncode != 0:
            self.skipTest('Phase 1 commit %s not available' % PHASE1_COMMIT)

    def test_no_tracked_file_modified_except_readme(self):
        result = git('diff', '--name-status', PHASE1_COMMIT)
        self.assertEqual(result.returncode, 0, result.stderr)
        changed = {}
        for line in result.stdout.splitlines():
            status, path = line.split('\t', 1)
            changed[path] = status
        offending = {p: s for p, s in changed.items() if s[0] in 'MDRT' and p not in PHASE2_MAY_MODIFY}
        self.assertEqual(offending, {})

    def test_curriculum_and_qac_assets_identical_to_phase1(self):
        paths = ['data/ee_curriculum.json', 'data/ee-assessment.json', 'data/ee-qac-rubrics.json',
                 'data/ee-qac-templates.json', 'data/ee-qac-main-sheet-mapping.json', 'data/ee-qac-review-issues.json',
                 'data/ee_alignment_evidence.json', 'data/ee-standards.json', 'data/ee-design-context.json',
                 'templates/qac-so-assessment']
        for path in paths:
            with self.subTest(path=path):
                self.assertEqual(git('diff', '--quiet', PHASE1_COMMIT, '--', path).returncode, 0)
                self.assertEqual(git('status', '--porcelain', '--', path).stdout.strip(), '')

    def test_profile_files_are_not_in_runtime_allowlist(self):
        allow = load(ROOT / 'packaging' / 'desktop-runtime-files.json')
        # Phase 4: the profile JSON is runtime data for the Prepare Assessment page; the Python tooling is not.
        self.assertEqual([p for p in allow if 'semantic-profiles' in p or 'clo_semantic' in p], ['data/ee-clo-semantic-profiles.json'])


if __name__ == '__main__':
    unittest.main()
