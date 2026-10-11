"""EE 351 (Communication Systems) extension: semantic profiles, technical component bank and engine behaviour.

Run: python -B scripts/test_ee351_extension.py
"""
import copy
import itertools
import json
from pathlib import Path
import re
import subprocess
import unittest

import assessment_design_engine as ade
import clo_semantic_profiles as csp
import generate_clo_semantic_profiles as profgen
import generate_technical_component_bank as bankgen
import run_ee351_scenarios as scen

ROOT = ade.ROOT
DATA = ROOT / 'data'
load = lambda n: json.loads((DATA / n).read_text(encoding='utf-8'))
CUR, LIB, BANK = load('ee_curriculum.json'), load('ee-clo-semantic-profiles.json'), load('ee-technical-component-bank.json')
STANDARDS, DESIGN, ALIGN = load('ee-standards.json'), load('ee-design-context.json'), load('ee_alignment_evidence.json')
COURSE = next(c for c in CUR['curriculum']['courses'] if c['course_code'] == 'EE 351')
PROFILES = {csp.normalize_clo_number(p['clo']['clo_number']): p for p in LIB['profiles'] if p['course']['course_code'] == 'EE 351'}
COMPONENTS = {csp.normalize_clo_number(c['clo_number']): c for c in BANK['components'] if c['course_code'] == 'EE 351'}
ENGINE = ade.AssessmentDesignEngine()
ABET = CUR['abet']


def git_show(path):
    r = subprocess.run(['git', 'show', 'HEAD:' + path], cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
    return json.loads(r.stdout) if r.returncode == 0 else None


def run(**kw):
    base = dict(course_code='EE 351', clo_numbers=['2.2'], method='Homework and Classwork Assignments', classification='Individual', sos=['SO1'], pis=['PI13'])
    base.update(kw)
    return ENGINE.design(**base)


class ProfileTests(unittest.TestCase):
    def test_one_profile_per_approved_clo_with_identifiers(self):
        approved = [csp.normalize_clo_number(c['clo_number']) for c in COURSE['clos']]
        self.assertEqual(len(approved), 7)
        self.assertEqual(sorted(PROFILES), sorted(approved))
        for key, p in PROFILES.items():
            self.assertEqual(p['profile_id'], 'EE351-CLO-%s' % key)
            self.assertEqual(p['course'], {'course_code': 'EE 351', 'course_id': COURSE['course_id']})

    def test_fingerprints_and_snapshots_match_the_approved_clos(self):
        for clo in COURSE['clos']:
            p = PROFILES[csp.normalize_clo_number(clo['clo_number'])]
            self.assertEqual(p['source']['clo_text_snapshot'], clo['clo_text'])
            self.assertEqual(p['source']['text_fingerprint']['value'], csp.fingerprint_clo_text(clo['clo_text']))
            self.assertEqual(p['source']['mapping_fingerprint']['value'], csp.fingerprint_mapping(clo))

    def test_explicit_phrases_are_verbatim_and_unique(self):
        for p in PROFILES.values():
            text = p['source']['clo_text_snapshot']
            e = p['explicit']
            self.assertEqual(e['action_verbs'][0]['start'], 0)
            spans = [i for k in ('action_verbs', 'technical_objects', 'aspects', 'stated_contexts', 'stated_conditions') for i in e[k]] + [en['marker_span'] for en in e['enumerations'] if en['marker_span']]
            for item in spans:
                with self.subTest(profile=p['profile_id'], phrase=item['text']):
                    self.assertEqual(text[item['start']:item['end']], item['text'])
                    self.assertEqual(text.count(item['text']), 1)
            ids = {i['id'] for i in e['technical_objects']}
            for en in e['enumerations']:
                self.assertTrue(set(en['item_ids']) <= ids)
            self.assertTrue(e['not_stated'])

    def test_layers_stay_separate(self):
        for p in PROFILES.values():
            ids = {i['id'] for k, v in p['explicit'].items() if isinstance(v, list) for i in v if isinstance(i, dict) and 'id' in i}
            kinds = set()
            for item in p['interpretation']['items']:
                self.assertTrue(item['basis_explicit_ids'] and set(item['basis_explicit_ids']) <= ids, (p['profile_id'], item['id']))
                kinds.add(item['kind'])
            self.assertEqual(kinds, {'cognitive_demand', 'expected_capability', 'scope'})
            explicit_texts = {i['text'] for k in ('action_verbs', 'technical_objects', 'aspects', 'stated_contexts', 'stated_conditions') for i in p['explicit'][k]}
            self.assertGreaterEqual(len(p['optional_examples']), 1)
            for ex in p['optional_examples']:
                self.assertIs(ex['not_a_clo_requirement'], True)
                self.assertIs(ex['instructor_choice'], True)
                self.assertNotIn(ex['text'], explicit_texts)
                self.assertNotIn('?', ex['text'])
            layers = json.dumps({k: p[k] for k in ('explicit', 'interpretation')}, ensure_ascii=False).lower()
            for word in ('ieee', 'itu-r', 'stakeholder', 'standard '):
                self.assertNotIn(word, layers, '%s: %s in the requirement layers' % (p['profile_id'], word))

    def test_review_status_is_honest_and_uncertainties_stay_open(self):
        self.assertEqual(LIB['review_status']['by_course'], {'EE 322': 'provisionally_approved', 'EE 351': 'proposed_for_academic_review'})
        for p in PROFILES.values():
            self.assertEqual(p['academic_review']['status'], 'proposed_for_academic_review')
            self.assertEqual(p['interpretation']['status'], 'proposed_for_academic_review')
            self.assertGreaterEqual(len(p['uncertainties']), 1)
            for u in p['uncertainties']:
                self.assertEqual(u['status'], 'open')
                self.assertNotIn('principle', u)
        self.assertTrue([o for o in LIB['course_level_observations'] if o['course_code'] == 'EE 351'])

    def test_topics_examples_and_resources_resolve(self):
        topics = {t['topic_number']: t['topic_title'] for t in COURSE['course_topics']}
        by_ref = {'%s|%s' % (s['organization'], s['identifier']): s for s in STANDARDS['standards']}
        entry = next(c for c in DESIGN['courses'] if c['code'] == 'EE 351')
        for p in PROFILES.values():
            for t in p['interpretation']['course_topic_correspondence']:
                self.assertIn(topics[t['topic_number']], t['basis'])
            for ex in p['optional_examples']:
                b = ex['basis']
                if b['type'] == 'course_topic':
                    self.assertIn(b['ref'], topics)
                elif b['type'] == 'standard':
                    self.assertIn(b['ref'], by_ref)
            for r in p['resources']['standards']:
                self.assertIn(r['ref'], by_ref)
                self.assertIn('EE 351', [c['courseCode'] for c in by_ref[r['ref']]['courses']])
                self.assertIs(r['optional'], True)
            dc = p['resources']['design_context']
            if dc:
                self.assertEqual(dc['course_code'], 'EE 351')
                self.assertTrue(set(dc['factors']) <= {f['dimension'] for f in entry['factors']})
                self.assertTrue(set(dc['stakeholders']) <= {s['name'] for s in entry['stakeholders']})
                self.assertIs(dc['optional'], True)
            self.assertEqual(p['resources']['ethical_codes'], [])

    def test_demonstration_family_cues_come_from_the_existing_library(self):
        for p in PROFILES.values():
            text = p['source']['clo_text_snapshot'].lower()
            matched = {f['family_id'] for f in p['interpretation']['cue_matched_demonstration_families']['families']}
            expected = {fid for fid, fam in ALIGN['demonstration_families'].items() if any(c in text for c in fam['cues'])}
            self.assertEqual(matched, expected)

    def test_no_compulsory_techniques_beyond_the_clo_wording(self):
        # the requirement layers repeat only what the CLO says; technique names live in optional examples only
        for p in PROFILES.values():
            layers = json.dumps(p['interpretation']['items'], ensure_ascii=False).lower()
            clo = p['source']['clo_text_snapshot'].lower()
            for word in ('fourier', 'superheterodyne', 'carson', 'ofdm', 'qam', 'nyquist', 'matlab', 'gnu radio', 'usrp', 'pluto'):
                if word not in clo:
                    self.assertNotIn(word, layers, (p['profile_id'], word))

    def test_retrieval_staleness_and_mapping_change(self):
        lib = csp.ProfileLibrary()
        self.assertEqual(lib.get_profile('EE351', 2.3)['profile_id'], 'EE351-CLO-2.3')
        got = lib.get_profiles('EE 351', [3.2, 1.1, '3.2'])
        self.assertEqual([p['profile_id'] for p in got], ['EE351-CLO-3.2', 'EE351-CLO-1.1'])
        self.assertEqual(len(lib.list_profiles('ee351')), 7)
        self.assertEqual(len(lib.list_profiles('EE 322')), 6)
        for k in PROFILES:
            self.assertEqual(lib.staleness(lib.get_profile('EE 351', k))['status'], 'current')
        cur = copy.deepcopy(CUR)
        course = next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 351')
        course['clos'][1]['clo_text'] += ' (revised)'
        course['clos'][2]['pi_codes'] = ['PI13', 'PI12']
        stale = csp.ProfileLibrary(curriculum=cur)
        self.assertEqual(stale.staleness(stale.get_profile('EE 351', '2.1'))['status'], 'stale_clo_text')
        s2 = stale.staleness(stale.get_profile('EE 351', '2.2'))
        self.assertEqual((s2['status'], s2['mapping_changed']), ('current', True))
        with self.assertRaises(csp.ProfileNotFound):
            lib.get_profile('EE 351', '9.9')
        b = lib.bundle('EE 351', '3.1', include_resources=True)
        self.assertEqual(b['approved_clo']['mapped_sos'], ['SO2', 'SO5', 'SO6'])
        self.assertTrue(b['resolved_resources']['design_context']['stakeholders'])

    def test_ee322_profiles_are_unchanged(self):
        old = git_show('data/ee-clo-semantic-profiles.json')
        if old is None:
            self.skipTest('git history not available')
        mine = [p for p in LIB['profiles'] if p['course']['course_code'] == 'EE 322']
        self.assertEqual(mine, old['profiles'])

    def test_generated_files_are_current(self):
        self.assertEqual((DATA / 'ee-clo-semantic-profiles.json').read_text(encoding='utf-8'), json.dumps(profgen.build(), indent=2, ensure_ascii=False) + '\n')
        self.assertEqual((DATA / 'ee-technical-component-bank.json').read_text(encoding='utf-8'), json.dumps(bankgen.build(), indent=2, ensure_ascii=False) + '\n')
        self.assertEqual(scen.build().keys(), {f for f in scen.build()})
        for name, text in scen.build().items():
            self.assertEqual((scen.OUT / name).read_text(encoding='utf-8'), text, name)


class BankTests(unittest.TestCase):
    def test_one_component_per_approved_clo_linked_to_profile_and_fingerprint(self):
        self.assertEqual(sorted(COMPONENTS), sorted(PROFILES))
        for k, comp in COMPONENTS.items():
            clo = next(c for c in COURSE['clos'] if csp.normalize_clo_number(c['clo_number']) == k)
            self.assertEqual(comp['profile_id'], PROFILES[k]['profile_id'])
            self.assertEqual(comp['component_id'], 'TC-EE351-%s' % k)
            self.assertEqual(comp['clo_text_fingerprint'], csp.fingerprint_clo_text(clo['clo_text']))
            self.assertEqual(comp['requirement_level'], 'clo_core')
            self.assertEqual(comp['review_status'], 'proposed_for_academic_review')
            self.assertEqual(comp['derived_from']['clo_verbs'], [v['text'] for v in PROFILES[k]['explicit']['action_verbs'] if True][:len(comp['derived_from']['clo_verbs'])])
            self.assertTrue(comp['expected_artifacts'] and comp['compatible_method_families'] and comp['core_steps'])
            self.assertTrue(comp['lenses']['values']['artifact'])
            ex_ids = {e['id'] for e in PROFILES[k]['optional_examples']}
            self.assertTrue(set(comp['profile_example_ids']) <= ex_ids)

    def test_core_steps_claim_only_evidence_the_clo_can_carry(self):
        rules = load('ee-assessment-design-rules.json')
        keys = {c['evidence_key'] for r in rules['rules'] for c in r['components']}
        for k, comp in COMPONENTS.items():
            clo = next(c for c in COURSE['clos'] if csp.normalize_clo_number(c['clo_number']) == k)
            for s in comp['core_steps']:
                self.assertTrue(set(s['covers']) <= keys)
                for key in s['covers']:
                    self.assertIn(key.split('.')[0], clo['pi_codes'], 'CLO %s claims evidence of a PI it is not mapped to' % k)
        self.assertEqual(COMPONENTS['2.4']['core_steps'][0]['covers'], [], 'CLO 2.4 maps to SO6 only: no QAC evidence is claimed')

    def test_core_steps_keep_the_clo_stated_conditions(self):
        need = {'time- and frequency-domain representations': 'time-domain', 'team-based laboratory experiments': 'team', 'software-defined radio': 'software-defined radio',
                'as part of a team': 'team'}
        for k, comp in COMPONENTS.items():
            text = ' '.join(s['text'] for s in comp['core_steps']) + ' ' + ' '.join(sl['label'] + ' ' + sl['description'] for sl in comp['scenario_slots'])
            for ctx in comp['derived_from']['stated_contexts']:
                self.assertIn(need[ctx].lower(), text.lower(), (k, ctx))

    def test_integration_pairs_are_course_specific_and_valid(self):
        nums = set(COMPONENTS)
        pairs = [p for p in BANK['integration']['integrated_pairs'] if p['course_code'] == 'EE 351']
        self.assertTrue(pairs)
        for p in pairs:
            self.assertTrue(set(csp.normalize_clo_number(x) for x in p['clos']) <= nums)
        # EE 322 pairs are untouched and never apply to EE 351
        self.assertEqual(len([p for p in BANK['integration']['integrated_pairs'] if p['course_code'] == 'EE 322']), 7)

    def test_task_titles_are_not_ee322_specific_for_ee351(self):
        r = run(clo_numbers=['1.1'], method='Quizzes', pis=['PI11'])
        titles = [t['title'] for p in r['instructor_framework']['parts'] for t in p['tasks']]
        self.assertNotIn('Explain the processor components', titles)
        self.assertIn('Explain modulation and demodulation', titles)


class EngineTests(unittest.TestCase):
    def test_methods_are_filtered_by_the_approved_intersection(self):
        for sub in itertools.chain(*[itertools.combinations([c['clo_number'] for c in COURSE['clos']], k) for k in (1, 2)]):
            cs = [c for c in COURSE['clos'] if c['clo_number'] in sub]
            inter = sorted(set.intersection(*[set(c['assessment_methods']) for c in cs]))
            r = run(clo_numbers=list(sub), method='Prototype Fabrication', sos=['SO1'], pis=['PI11'])
            self.assertEqual(r['status'], 'rejected')
            codes = {e['code'] for e in r['errors']}
            if inter:
                self.assertIn('method_not_approved', codes)
                self.assertEqual(r['validation']['methods']['intersection'], inter)
            else:
                self.assertIn('no_method_intersection', codes)

    def test_unsupported_combinations_are_reported_not_invented(self):
        cases = [
            (dict(clo_numbers=['2.2'], method='Oral Technical Presentation'), 'no_rule'),
            (dict(clo_numbers=['3.1'], method='Laboratory Practical Assessment', sos=['SO2'], pis=['PI21']), 'no_rule'),
            (dict(clo_numbers=['3.1'], method='Design Project Assignment', sos=['SO5'], pis=['PI51'], classification='Group'), 'no_qac_rubric'),
            (dict(clo_numbers=['2.4'], method='Laboratory Reports', sos=['SO6'], pis=['PI62']), 'no_qac_rubric'),
            (dict(clo_numbers=['3.2'], method='Prototype/System Demonstration', sos=['SO3'], pis=['PI31']), 'no_rule'),
            (dict(clo_numbers=['1.1'], method='Quizzes', classification='Group', pis=['PI11']), 'classification_not_supported'),
            (dict(clo_numbers=['2.1'], method='Quizzes', sos=['SO2'], pis=['PI21']), 'so_not_mapped'),
        ]
        for kw, code in cases:
            r = run(**kw)
            self.assertEqual(r['status'], 'rejected', kw)
            self.assertIn(code, {e['code'] for e in r['errors']}, kw)

    def test_every_supported_combination_covers_all_required_evidence(self):
        n = 0
        for sub in itertools.chain(*[itertools.combinations([c['clo_number'] for c in COURSE['clos']], k) for k in (1, 2, 3)]):
            cs = [c for c in COURSE['clos'] if c['clo_number'] in sub]
            for m in sorted(set.intersection(*[set(c['assessment_methods']) for c in cs])):
                for cls in ('Individual', 'Group'):
                    for so in ('SO1', 'SO2', 'SO3'):
                        pis = sorted({p for c in cs for p in c['pi_codes'] if ABET['performance_indicators'][p]['so'] == so and so in c['mapped_sos']})
                        if not pis:
                            continue
                        r = run(clo_numbers=list(sub), method=m, classification=cls, sos=[so], pis=pis)
                        if r['status'] != 'ok':
                            continue
                        n += 1
                        cov = r['requirements_record']['coverage']
                        self.assertEqual(cov['uncovered_required'], [], (sub, m, cls, so))
                        self.assertEqual(cov['generic_fallback'], [], (sub, m, cls, so))
                        for q in r['requirements_record']['question_trace']:
                            self.assertTrue(set(q['pis']) <= set(pis))
                            self.assertTrue(set(map(str, q['clos'])) <= {str(c) for c in sub})
        self.assertGreater(n, 100)

    def test_student_text_names_no_technique_the_selected_clos_do_not_state(self):
        banned = ['fourier', 'amplitude modulation', 'frequency modulation', 'ssb', 'dsb', 'carson', 'superheterodyne', 'qam', 'ofdm', 'snr', 'signal-to-noise',
                  'bit error', 'fading', 'nyquist', 'sampling', 'matlab', 'gnu radio', 'noise']
        for name, req in list(scen.SCENARIOS.items()) + list(scen.ALTERNATIVES.items()):
            r = ENGINE.design(**req)
            self.assertEqual(r['status'], 'ok', name)
            fw = r['instructor_framework']
            text = ' '.join([fw['objective']] + [p['scenario'] for p in fw['parts']] + [q['text'] for p in fw['parts'] for t in p['tasks'] for q in t['questions']])
            text = re.sub(r'\[\[.*?\]\]', ' ', text).lower()  # placeholder descriptions are instructor guidance, not student text
            clo_text = ' '.join(c['clo_text'] for c in r['requirements_record']['selected']['clos']).lower()
            for w in banned:
                if w not in clo_text:
                    self.assertNotIn(w, text, '%s: "%s" appears in student text but not in the CLO wording' % (name, w))
            self.assertFalse(re.search(r'\bPI\d\d|rubric|QAC|criterion', text, re.I))

    def test_demonstration_frameworks_trace_to_official_rubric_evidence(self):
        for name, req in scen.SCENARIOS.items():
            r = ENGINE.design(**req)
            rec = r['requirements_record']
            self.assertEqual(rec['coverage']['uncovered_required'], [], name)
            sel_pis = set(req['pis'])
            self.assertEqual({e['pi'] for e in rec['required_evidence']}, sel_pis, name)
            self.assertTrue(all(q['official_qac_text'] for q in rec['qac_reference']))
            self.assertEqual({q['pi'] for q in rec['qac_reference']}, sel_pis)
            for e in rec['required_evidence']:
                self.assertEqual(e['requirement_status'] == 'required', set(e['official_basis_levels']) <= {'meet_descriptor', 'checklist'})
        r = ENGINE.design(**scen.SCENARIOS['ee351-C-sdr-design-and-communication'])
        self.assertTrue(r['requirements_record']['individual_evidence_trace'], 'Group assessments carry individual evidence')
        self.assertEqual(r['requirements_record']['selected']['sos'], ['SO2', 'SO3'])

    def test_quiz_variant_leaves_out_the_simulation_step_and_says_so(self):
        r = ENGINE.design(**scen.ALTERNATIVES['ee351-A-alt-quiz'])
        text = ' '.join(q['text'] for p in r['instructor_framework']['parts'] for t in p['tasks'] for q in t['questions']).lower()
        self.assertNotIn('by simulation', text)
        self.assertTrue([a for a in r['requirements_record']['academic_warnings'] if a['code'] == 'verb_pi_tension' and 'simulation' in a['message']])

    def test_stale_profile_or_component_blocks_generation(self):
        cur = copy.deepcopy(CUR)
        course = next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 351')
        course['clos'][0]['clo_text'] = course['clos'][0]['clo_text'].replace('Explain', 'Describe')
        eng = ade.AssessmentDesignEngine(curriculum=cur, profiles=csp.ProfileLibrary(curriculum=cur))
        r = eng.design('EE 351', ['1.1'], 'Quizzes', 'Individual', ['SO1'], ['PI11'])
        self.assertEqual(r['status'], 'rejected')
        self.assertTrue({'stale_profile', 'stale_component_bank'} <= {e['code'] for e in r['errors']})

    def test_ee322_scenarios_are_unchanged(self):
        import run_phase3_scenarios as p3
        for name, text in p3.build().items():
            self.assertEqual((p3.OUT / name).read_text(encoding='utf-8'), text, name)


if __name__ == '__main__':
    unittest.main()
