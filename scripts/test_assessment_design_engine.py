"""Structural checks for the assessment design engine, rule library and technical component bank.

    python -B -m unittest discover -s scripts -p test_assessment_design_engine.py

These tests establish structural correctness only (validation, coverage, traceability, determinism,
data preservation). They do not establish academic validity; see the Phase 3 reports for the
academic evaluation, which is a separate human judgment.
"""
import copy
import hashlib
import json
import re
import subprocess
import unittest
from pathlib import Path

import assessment_design_engine as ade
import clo_semantic_profiles as csp
import generate_assessment_design_rules as rulegen
import generate_technical_component_bank as bankgen
import run_phase3_scenarios as scen

ROOT = ade.ROOT
DATA = ade.DATA
PHASE1_COMMIT = 'd3abefa'


def load(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True, encoding='utf-8')


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


CUR = load(csp.CURRICULUM_FILE)
RUBRICS = load(ade.RUBRICS_FILE)
RULES = load(ade.RULES_FILE)
BANK = load(ade.BANK_FILE)
ENGINE = ade.AssessmentDesignEngine()
A = dict(course_code='EE 322', clo_numbers=['1.3'], method='Simulation/Computational Assignments', classification='Individual',
         sos=['SO1'], pis=['PI11', 'PI12', 'PI13'])


def run(engine=None, **over):
    req = dict(A)
    req.update(over)
    return (engine or ENGINE).design(**req)


def codes(result, key='errors'):
    return [e['code'] for e in result[key]]


def questions(r, optional=None):
    out = []
    for part in r['instructor_framework']['parts']:
        for task in part['tasks']:
            for q in task['questions']:
                if optional is None or q['optional'] == optional:
                    out.append(q)
        for q in part['optional_questions']:
            if optional is None or q['optional'] == optional:
                out.append(q)
    return out


def rec(r):
    return r['requirements_record']


def strip_examples(text):
    """Remove every '(for example ...)' clause (the only place illustrative lenses may appear)."""
    return re.sub(r'\(for example [^()]*\)', '', text)


class RuleLibraryTests(unittest.TestCase):
    def test_file_is_current_and_rules_cover_every_qac_criterion_of_their_pi(self):
        self.assertEqual((DATA / 'ee-assessment-design-rules.json').read_text(encoding='utf-8'),
                         json.dumps(rulegen.build(), indent=2, ensure_ascii=False) + '\n')
        crit = {c['criterion_id'] for r in RUBRICS['rubrics'] for c in r['criteria']}
        for rule in RULES['rules']:
            with self.subTest(rule=rule['rule_id']):
                self.assertTrue(set(rule['criterion_ids']) <= crit)
                self.assertEqual({c['criterion_id'] for c in rule['components']}, set(rule['criterion_ids']))
                self.assertEqual({b['criterion_id'] for b in rule['qac_basis']}, set(rule['criterion_ids']))
                self.assertTrue(any(c['requirement_status'] == 'required' for c in rule['components']))

    def test_qac_basis_cells_exist_in_rubric_library(self):
        cells = {c['criterion_id']: c for r in RUBRICS['rubrics'] for c in r['criteria']}
        for rule in RULES['rules']:
            for b in rule['qac_basis']:
                c = cells[b['criterion_id']]
                self.assertEqual(b['descriptor_cells'], [d['cell'] for d in c['descriptors'].values()])
                self.assertTrue(set(b['checklist_cells']) <= {cl['cell'] for cl in c['checklists']})

    def test_qac_text_is_not_copied_and_rules_are_course_independent(self):
        blob = json.dumps(RULES, ensure_ascii=False)
        for r in RUBRICS['rubrics']:
            for c in r['criteria']:
                self.assertNotIn(c['label'].strip(), blob)
                for d in c['descriptors'].values():
                    self.assertNotIn(d['text'], blob)
        for word in ('EE 322', 'EE322', 'VHDL', 'Verilog', 'FPGA', 'microprocessor', 'datapath'):
            self.assertNotIn(word, blob)

    def test_method_families_come_from_existing_cip_library(self):
        families = set(load(ade.ALIGNMENT_FILE)['artifact_families'])
        for spec in RULES['method_family_groups'].values():
            self.assertTrue(set(spec['families']) <= families)

    def test_exam_rules_exist_only_where_qac_has_an_exam_checklist(self):
        self.assertEqual(sorted(r['pi'] for r in RULES['rules'] if r['method_group'] == 'exam'), ['PI11', 'PI12', 'PI13', 'PI41', 'PI42'])


class RubricFidelityTests(unittest.TestCase):
    """Official (Meet-level + checklist) requirements are separated from optional CIP guidance; no thresholds."""

    def test_no_compulsory_thresholds_in_rules(self):
        for rule in RULES['rules']:
            for comp in rule['components']:
                t = comp['statement_template']
                self.assertNotRegex(t, r'\[\[(?:PI\d\d_)?N_[A-Z]')
                self.assertNotRegex(t.lower(), r'\bat least\b')
                self.assertNotRegex(t.lower(), r'\b(two|three|\d+)\b')

    def test_above_level_extensions_are_optional_guidance(self):
        status = {c['evidence_key']: c['requirement_status'] for r in RULES['rules'] for c in r['components']}
        self.assertEqual({k for k, v in status.items() if v != 'required'}, {'PI12.C1.b', 'PI13.C1.b'})
        for r in RULES['rules']:
            for c in r['components']:
                if c['requirement_status'] != 'required':
                    self.assertEqual(c['official_basis_levels'], ['above_descriptor'])
                    self.assertFalse(c['mandatory'])
                else:
                    self.assertIn('checklist', c['official_basis_levels'])

    def test_optional_guidance_never_counts_as_required_coverage(self):
        r = run()
        by_key = {e['evidence_key']: e for e in rec(r)['required_evidence']}
        self.assertEqual(by_key['PI12.C1.b']['requirement_status'], 'optional_guidance')
        self.assertTrue(all(q['q_id'].startswith('E') for q in questions(r, True)))
        self.assertNotIn('PI12.C1.b', rec(r)['coverage']['uncovered_required'])
        self.assertEqual(rec(r)['coverage']['required_evidence'], 4)

    def test_required_questions_contain_no_thresholds(self):
        for req in scen.SCENARIOS.values():
            r = ENGINE.design(**req)
            for q in questions(r, False):
                self.assertNotRegex(q['text'].lower(), r'\bat least\b')
                self.assertNotRegex(q['text'], r'\[\[(?:PI\d\d_)?N_[A-Z]')

    def test_qac_interpretation_questions_remain_marked(self):
        ids = {q['id']: q['status'] for q in rec(run())['qac_interpretation_questions']}
        self.assertEqual(ids['QAC-08'], 'open')
        self.assertIn('QAC-LEVEL', ids)

    def test_qac_reference_stays_official_and_separate(self):
        r = run()
        for q in rec(r)['qac_reference']:
            self.assertIs(q['official_qac_text'], True)
            self.assertTrue(q['checklist'])
        student = json.dumps(r['instructor_framework'], ensure_ascii=False)
        for q in rec(r)['qac_reference']:
            self.assertNotIn(q['label'].strip(), student)


class TechnicalComponentBankTests(unittest.TestCase):
    def test_bank_file_is_current(self):
        self.assertEqual((DATA / 'ee-technical-component-bank.json').read_text(encoding='utf-8'),
                         json.dumps(bankgen.build(), indent=2, ensure_ascii=False) + '\n')

    def test_one_core_component_per_approved_ee322_clo(self):
        course = next(c for c in CUR['curriculum']['courses'] if c['course_code'] == 'EE 322')
        comps = [c for c in BANK['components'] if c['course_code'] == 'EE 322']
        self.assertEqual(sorted(c['clo_number'] for c in comps), sorted(c['clo_number'] for c in course['clos']))
        for comp in comps:
            clo = next(c for c in course['clos'] if c['clo_number'] == comp['clo_number'])
            prof = ENGINE.profiles.get_profile('EE 322', comp['clo_number'])
            self.assertEqual(comp['profile_id'], prof['profile_id'])
            self.assertEqual(comp['clo_text_fingerprint'], csp.fingerprint_clo_text(clo['clo_text']))
            self.assertEqual(comp['requirement_level'], 'clo_core')
            self.assertEqual(comp['derived_from']['clo_verbs'], [v['text'] for v in prof['explicit']['action_verbs']])
            self.assertTrue(comp['expected_artifacts'] and comp['compatible_method_families'] and comp['core_steps'])

    def test_core_steps_keep_the_clo_stated_conditions(self):
        keyword = {'HDL': 'HDL', 'RTL level': 'RTL level', 'finite state machines': 'finite state machine',
                   'system control applications': 'control application', 'FPGA hardware': 'FPGA hardware'}
        for comp in [c for c in BANK['components'] if c['course_code'] == 'EE 322']:
            text = ' '.join(s['text'] for s in comp['core_steps']) + ' ' + ' '.join(sl['label'] + ' ' + sl['description'] for sl in comp['scenario_slots'])
            for ctx in comp['derived_from']['stated_contexts']:
                self.assertIn(keyword[ctx].lower(), text.lower(), (comp['clo_number'], ctx))

    def test_illustrative_lenses_never_appear_in_student_question_text(self):
        r_all = [ENGINE.design(**req) for req in scen.SCENARIOS.values()]
        r_all.append(run(clo_numbers=['3.1'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21', 'PI22', 'PI23', 'PI24']))
        r_all.append(run(clo_numbers=['2.1'], method='Design Project Assignment', sos=['SO4'], pis=['PI41', 'PI42']))
        lens_values = {v for c in BANK['components'] for k, v in c['lenses']['values'].items() if v and len(v) > 12 and k != 'artifact'}
        for r in r_all:
            for q in questions(r):
                self.assertNotIn('for example', q['text'])
                for v in lens_values:
                    self.assertNotIn(v, q['text'], q['q_id'])

    def test_skeleton_steps_contain_no_course_specific_vocabulary(self):
        blob = json.dumps(BANK['step_families'])
        for word in ('HDL', 'RTL', 'FPGA', 'datapath', 'processor', 'register', 'ALU', 'VHDL'):
            self.assertNotIn(word, blob)

    def test_all_step_coverage_keys_exist_in_the_rule_library(self):
        keys = {c['evidence_key'] for r in RULES['rules'] for c in r['components']}
        for s in BANK['step_families'] + [s for c in BANK['components'] for s in c['core_steps']]:
            self.assertTrue(set(s['covers']) <= keys, s['step_id'])
        self.assertEqual({k for s in BANK['step_families'] for k in s['covers']}, keys, 'every evidence key must have a skeleton step')

    def test_compatibility_and_stale_bank(self):
        r = run(clo_numbers=['2.1'], method='Homework and Classwork Assignments', sos=['SO2'], pis=['PI21'])
        self.assertEqual(r['status'], 'ok')
        r = run(clo_numbers=['2.1'], method='Design Project Assignment', sos=['SO2'], pis=['PI21'])
        self.assertNotIn('method_not_natural_for_component', codes(r, 'warnings'))
        bank = copy.deepcopy(BANK)
        bank['components'][2]['compatible_method_families'] = ['design_project']
        eng = ade.AssessmentDesignEngine(bank=bank)
        self.assertIn('method_not_natural_for_component', codes(eng.design(**A), 'warnings'))
        bank = copy.deepcopy(BANK)
        bank['components'][2]['clo_text_fingerprint'] = '0' * 64
        self.assertEqual(codes(ade.AssessmentDesignEngine(bank=bank).design(**A)), ['stale_component_bank'])


class SingleCloTests(unittest.TestCase):
    def test_scenario_a_is_a_coherent_technical_assessment(self):
        r = run()
        self.assertEqual((r['status'], r['errors']), ('ok', []))
        f = r['instructor_framework']
        self.assertEqual(len(f['parts']), 1)
        self.assertIn('Component to model', f['parts'][0]['scenario'])
        text = ' '.join(q['text'] for q in questions(r, False))
        for must in ('HDL', 'RTL level', 'HDL source', 'specification'):
            self.assertIn(must, text)
        self.assertEqual(f['objective'], 'Demonstrate that you can model digital components of microprocessor-based systems using HDL at the RTL level.')
        self.assertEqual(rec(r)['coverage']['uncovered_required'], [])
        self.assertEqual(rec(r)['coverage']['generic_fallback'], [])
        self.assertEqual(f['deliverables'][0]['per'], 'student')

    def test_no_technical_detail_is_invented(self):
        r = run()
        required = re.sub(r'\[\[.*?\]\]', '', ' '.join(strip_examples(q['text']) for q in questions(r, False)) + r['instructor_framework']['parts'][0]['scenario'])
        for word in ('VHDL', 'Verilog', 'SystemVerilog', 'ALU', 'counter', 'Quartus', 'Vivado', 'ModelSim', 'simulation'):
            self.assertNotIn(word, required)
        ph = {i['id'] for i in r['instructor_framework']['instructor_placeholders']}
        self.assertTrue({'COMPONENT_1', 'SPEC_1', 'HDL_CHOICE_1', 'EVIDENCE_METHOD_1'} <= ph)

    def test_every_clo_has_a_task_that_keeps_its_verb(self):
        for clo in ('1.1', '1.2', '1.3', '2.1', '2.2', '3.1'):
            comp = next(c for c in BANK['components'] if c['clo_number'] == float(clo))
            self.assertTrue(comp['core_steps'])
            first = comp['core_steps'][0]['text'].lower()
            verb = comp['derived_from']['clo_verbs'][0].lower()
            if clo != '1.2':
                self.assertIn(verb.rstrip('e'), first, clo)

    def test_gerund_helper(self):
        self.assertEqual([ade.gerund(v) for v in ('Explain', 'Recognize', 'Model', 'Design', 'Implement', 'verify')],
                         ['explaining', 'recognizing', 'modeling', 'designing', 'implementing', 'verifying'])


class MethodIntersectionTests(unittest.TestCase):
    def test_intersection_across_selected_clos(self):
        r = run(clo_numbers=['1.1', '1.3'], method='Design Project Assignment', classification='Group')
        self.assertEqual(r['status'], 'ok')
        self.assertEqual(r['validation']['methods']['intersection'], ['Design Project Assignment', 'Homework and Classwork Assignments'])

    def test_method_outside_intersection_is_rejected(self):
        r = run(clo_numbers=['1.1', '1.3'], method='Simulation/Computational Assignments')
        self.assertEqual((r['status'], codes(r)), ('rejected', ['method_not_approved']))
        self.assertEqual(codes(run(clo_numbers=['1.1'], method='Quizzes')), ['method_not_approved'])

    def test_empty_intersection_is_rejected(self):
        cur = copy.deepcopy(CUR)
        course = next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 322')
        course['clos'][0]['assessment_methods'] = ['Quizzes']
        course['clos'][2]['assessment_methods'] = ['Major and Final Exams']
        eng = ade.AssessmentDesignEngine(curriculum=cur)
        r = eng.design('EE 322', ['1.1', '1.3'], 'Quizzes', 'Individual', ['SO1'], ['PI11'], allow_stale=True)
        self.assertIn('no_method_intersection', codes(r))

    def test_unknown_course_clo_and_invalid_classification(self):
        self.assertEqual(codes(run(course_code='EE 999')), ['unknown_course'])
        self.assertEqual(codes(run(clo_numbers=['9.9'])), ['unknown_clo'])
        self.assertIn('invalid_classification', codes(run(classification='Pair')))
        self.assertIn('invalid_classification', codes(run(classification='')))


class PiValidationTests(unittest.TestCase):
    def test_invalid_clo_pi_so_associations(self):
        self.assertIn('pi_not_mapped_to_selected_clo', codes(run(sos=['SO2'], pis=['PI22'])))
        self.assertIn('pi_not_in_selected_so', codes(run(pis=['PI11', 'PI21'])))
        self.assertIn('so_not_mapped', codes(run(sos=['SO3'], pis=['PI11'])))
        self.assertIn('unknown_pi', codes(run(pis=['PI99'])))
        self.assertIn('no_pi_selected', codes(run(pis=[])))

    def test_duplicate_pis_are_eliminated(self):
        r = run(pis=['PI12', 'PI11', 'PI12', 'pi11', 'PI13'])
        self.assertEqual(r['status'], 'ok')
        self.assertEqual(r['request']['pis'], ['PI11', 'PI12', 'PI13'])
        self.assertEqual(codes(r, 'warnings').count('duplicate_pi_removed'), 2)
        keys = [e['evidence_key'] for e in rec(r)['required_evidence']]
        self.assertEqual(len(keys), len(set(keys)))

    def test_pi_mapped_via_the_clos_own_so_only(self):
        cur = copy.deepcopy(CUR)
        course = next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 322')
        course['clos'][2]['mapped_sos'] = ['SO2']
        eng = ade.AssessmentDesignEngine(curriculum=cur)
        r = eng.design('EE 322', ['1.3'], 'Simulation/Computational Assignments', 'Individual', ['SO1', 'SO2'], ['PI11'], allow_stale=True)
        self.assertIn('pi_not_mapped_to_selected_clo', codes(r))

    def test_merged_pis_across_clos_keep_traceability(self):
        r = run(clo_numbers=['1.1', '1.3'], method='Design Project Assignment', classification='Group')
        self.assertEqual([p['linked_clos'] for p in r['validation']['pis']], [[1.1, 1.3]] * 3)
        tr = rec(r)['question_trace']
        self.assertTrue(all(q['clos'] for q in tr))
        self.assertEqual({c for q in tr for c in q['clos']}, {1.1, 1.3})


class MultipleCloIntegrationTests(unittest.TestCase):
    def test_natural_pairs_are_integrated_into_one_part(self):
        for clos, sos, pis in ((['2.1', '2.2'], ['SO2'], ['PI21']), (['1.1', '1.3'], ['SO1'], ['PI11']), (['1.3', '3.1'], ['SO2'], ['PI21'])):
            r = run(clo_numbers=clos, method='Design Project Assignment', sos=sos, pis=pis)
            parts = r['instructor_framework']['parts']
            self.assertEqual(len(parts), 1, clos)
            self.assertTrue(parts[0]['integration']['integrated'])
            self.assertTrue(parts[0]['integration']['justification'])
            self.assertIn('SYSTEM_1', {i['id'] for i in r['instructor_framework']['instructor_placeholders']})

    def test_unrelated_clos_become_separate_parts_without_a_shared_system(self):
        r = run(clo_numbers=['1.1', '1.2', '1.3'], method='Homework and Classwork Assignments')
        parts = r['instructor_framework']['parts']
        self.assertEqual([p['clos'] for p in parts], [[1.1, 1.3], [1.2]])
        self.assertTrue(parts[0]['integration']['integrated'])
        self.assertFalse(parts[1]['integration']['integrated'])
        self.assertNotIn('SYSTEM_2', {i['id'] for i in r['instructor_framework']['instructor_placeholders']})
        self.assertNotIn('shared subject', json.dumps(parts[1]))

    def test_clos_without_direct_relation_are_never_forced_together(self):
        r = run(clo_numbers=['1.2', '2.1'], method='Homework and Classwork Assignments', sos=['SO1', 'SO2'], pis=['PI11', 'PI21'])
        self.assertEqual(len(r['instructor_framework']['parts']), 2)
        self.assertEqual([u['integrated'] for u in rec(r)['integration']['used_parts']], [False, False])

    def test_questions_in_integrated_part_are_traced_to_their_own_clos(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21'])
        tr = {q['q_id']: q for q in rec(r)['question_trace']}
        core = [q for q in tr.values() if q['kind'] == 'core']
        self.assertEqual(sorted(q['clos'][0] for q in core), [2.1, 2.2])
        self.assertTrue(all(set(q['clos']) == {2.1, 2.2} for q in tr.values() if q['kind'] == 'skeleton'))


class CoverageAndRepetitionTests(unittest.TestCase):
    def test_pi21_accounts_for_all_eight_criteria(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21'])
        want = ['PI21.C%d' % i for i in range(1, 9)]
        cov = rec(r)['coverage']
        self.assertEqual((cov['required_evidence'], cov['covered_required'], cov['uncovered_required']), (8, 8, []))
        self.assertEqual(sorted(rec(r)['traceability']['criterion_to_questions']), want)
        self.assertEqual([q['criterion_id'] for q in rec(r)['qac_reference']], want)
        acts = r['instructor_framework']['classification_instructions']['individual_evidence']['activities']
        self.assertLess(len(acts), 8)
        self.assertEqual(sorted(x['criterion_id'] for a in acts for x in a['supports']), want)

    def test_every_required_evidence_component_is_carried_by_a_question(self):
        for req in scen.SCENARIOS.values():
            r = ENGINE.design(**req)
            for e in rec(r)['required_evidence']:
                if e['requirement_status'] == 'required':
                    self.assertTrue(e['covered_by'], e['evidence_key'])
            qids = {q['q_id'] for q in questions(r)}
            self.assertEqual(qids, {q['q_id'] for q in rec(r)['question_trace']})

    def test_overlapping_requirements_are_merged_not_repeated(self):
        r = run(sos=['SO1', 'SO2'], pis=['PI11', 'PI21'])
        tr = rec(r)['question_trace']
        merged = [q for q in tr if 'PI11.C1.a' in q['evidence_keys'] and 'PI21.C1.1' in q['evidence_keys']]
        self.assertEqual(len(merged), 1)
        self.assertEqual(merged[0]['absorbed_steps'], ['an1'])
        required_q = [q for q in tr if not q['optional']]
        self.assertLess(len(required_q), rec(r)['coverage']['required_evidence'])
        self.assertEqual(rec(r)['coverage']['uncovered_required'], [])

    def test_student_text_does_not_expose_rubric_codes(self):
        for req in scen.SCENARIOS.values():
            r = ENGINE.design(**req)
            text = ade.render_framework_markdown(r)
            self.assertNotRegex(text, r'PI\d\d')
            self.assertNotRegex(text, r'C\d\.[a-z0-9]')

    def test_generic_fallback_when_the_bank_has_no_step(self):
        bank = copy.deepcopy(BANK)
        bank['step_families'] = [s for s in bank['step_families'] if s['step_id'] not in ('an5', 'ds4')]
        eng = ade.AssessmentDesignEngine(bank=bank)
        r = eng.design(**dict(A, clo_numbers=['1.1'], method='Design Project Assignment'))
        self.assertEqual(r['status'], 'ok')
        self.assertEqual(rec(r)['coverage']['generic_fallback'], ['PI13.C1.a'])
        self.assertIn('generic_fallback_used', codes(r, 'warnings'))
        self.assertTrue(any(w['code'] == 'generic_fallback_used' for w in rec(r)['academic_warnings']))
        self.assertEqual(rec(r)['coverage']['uncovered_required'], [])
        self.assertTrue([e for e in rec(r)['required_evidence'] if e['coverage'] == 'generic_fallback'])

    def test_clo_without_bank_component_degrades_with_warning(self):
        bank = copy.deepcopy(BANK)
        bank['components'] = [c for c in bank['components'] if c['clo_number'] != 1.3]
        eng = ade.AssessmentDesignEngine(bank=bank)
        r = eng.design(**A)
        self.assertEqual(r['status'], 'ok')
        self.assertIn('no_technical_component', codes(r, 'warnings'))
        self.assertEqual(rec(r)['coverage']['uncovered_required'], [])


class ClassificationTests(unittest.TestCase):
    def test_group_adds_collaboration_and_clustered_individual_evidence(self):
        g, i = run(classification='Group'), run(classification='Individual')
        gi, ii = g['instructor_framework']['classification_instructions'], i['instructor_framework']['classification_instructions']
        ev = gi['individual_evidence']
        self.assertEqual(len(ev['activities']), 1)
        self.assertEqual(sorted(x['criterion_id'] for x in ev['activities'][0]['supports']), ['PI11.C1', 'PI12.C1', 'PI13.C1'])
        self.assertTrue(all(a['mandatory'] for a in ev['activities']))
        self.assertIn('does not establish an individual', gi['shared_mark_warning'])
        self.assertEqual([d['per'] for d in g['instructor_framework']['deliverables']], ['team', 'team', 'student'])
        self.assertEqual(ii['individual_evidence']['activities'], [])
        self.assertTrue(ii['individual_evidence']['optional_walkthroughs'])
        self.assertTrue(all(not a['mandatory'] for a in ii['individual_evidence']['optional_walkthroughs']))
        self.assertEqual([d['per'] for d in i['instructor_framework']['deliverables']], ['student'])
        self.assertEqual([q['text'] for q in questions(g)], [q['text'] for q in questions(i)])

    def test_exam_items_are_individual_only_and_compact(self):
        ok = run(clo_numbers=['1.2'], method='Quizzes', classification='Individual', sos=['SO1'], pis=['PI11'])
        self.assertEqual(ok['status'], 'ok')
        self.assertEqual([q['q_id'] for q in rec(ok)['question_trace']], ['T1', 'T2'])
        self.assertEqual(questions(ok, True), [])
        self.assertEqual(ok['instructor_framework']['deliverables'][0]['title'], 'Written answers')
        self.assertEqual(codes(run(clo_numbers=['1.2'], method='Quizzes', classification='Group', sos=['SO1'], pis=['PI11'])), ['classification_not_supported'])

    def test_no_scoring_or_attainment_content(self):
        text = json.dumps(run(classification='Group')['instructor_framework'], ensure_ascii=False).lower()
        for word in ('attainment is', 'weight', 'percent', 'mark scheme', 'grade'):
            self.assertNotIn(word, text.replace('shared group mark', ''))


class UnsupportedTests(unittest.TestCase):
    def test_pi_without_qac_rubric(self):
        self.assertIn('no_qac_rubric', codes(run(clo_numbers=['1.2'], method='Quizzes', sos=['SO7'], pis=['PI71'])))

    def test_method_family_without_rule(self):
        r = run(clo_numbers=['2.1'], method='Laboratory Practical Assessment', sos=['SO2'], pis=['PI21'])
        self.assertEqual(codes(r), ['no_rule'])
        self.assertEqual(r['errors'][0]['detail']['family'], 'lab_practical')

    def test_exam_for_pi_without_exam_checklist(self):
        self.assertEqual(codes(run(clo_numbers=['2.1'], method='Major and Final Exams', sos=['SO2'], pis=['PI21'])), ['no_rule'])

    def test_missing_rule_in_library(self):
        rules = copy.deepcopy(RULES)
        rules['rules'] = [r for r in rules['rules'] if not (r['pi'] == 'PI12' and r['method_group'] == 'document')]
        self.assertEqual(codes(ade.AssessmentDesignEngine(rules=rules).design(**A)), ['no_rule'])

    def test_rejected_results_have_no_design(self):
        r = run(method='Quizzes', clo_numbers=['1.1'])
        self.assertEqual(r['status'], 'rejected')
        for key in ('instructor_framework', 'requirements_record'):
            self.assertNotIn(key, r)
        self.assertIn('Request rejected', ade.render_markdown(r))


class ResourceTests(unittest.TestCase):
    def resources(self, r):
        return r['instructor_framework']['optional_considerations']['resources']

    def test_resources_are_optional_references_and_never_change_requirements(self):
        r = run(clo_numbers=['3.1'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21', 'PI22', 'PI23', 'PI24'])
        res = self.resources(r)
        self.assertIs(res['optional'], True)
        self.assertIn('IEEE|1500-2022', [s['ref'] for s in res['standards']])
        for group in ('standards', 'ethical_codes', 'design_context_factors', 'stakeholders'):
            for item in res[group]:
                self.assertIs(item['optional'], True)
        required = ' '.join(q['text'] for q in questions(r, False))
        for s in res['standards']:
            self.assertNotIn(s['title'], required)
            self.assertNotIn(s['ref'], required)

    def test_stakeholders_are_filtered_to_profile_references(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', sos=['SO2'], pis=['PI21'])
        names = {s['entry']['name'] for s in self.resources(r)['stakeholders']}
        self.assertEqual(names, {'Firmware developers', 'Embedded-system users'})

    def test_clo_without_resources_yields_empty_optional_lists(self):
        res = self.resources(run(clo_numbers=['1.2'], method='Quizzes', sos=['SO1'], pis=['PI11']))
        self.assertEqual((res['standards'], res['ethical_codes'], res['design_context_factors'], res['stakeholders']), ([], [], [], []))

    def test_ethical_code_offered_for_so4_without_forcing_a_course_association(self):
        r = run(clo_numbers=['2.1'], method='Design Project Assignment', sos=['SO4'], pis=['PI41', 'PI42'])
        self.assertEqual(r['status'], 'ok')
        codes_ = self.resources(r)['ethical_codes']
        self.assertTrue(codes_)
        self.assertTrue(all(c['associated_with_course_in_library'] is False for c in codes_))
        self.assertTrue(any(w['code'] == 'verb_pi_tension' for w in rec(r)['academic_warnings']))


class AcademicWarningTests(unittest.TestCase):
    def test_verb_pi_tensions_are_reported_not_hidden(self):
        r = run(clo_numbers=['1.1'], method='Design Project Assignment', pis=['PI11', 'PI12', 'PI13'])
        w = [x for x in rec(r)['academic_warnings'] if x['code'] == 'verb_pi_tension']
        self.assertEqual(len(w), 1)
        self.assertIn('Explain', w[0]['message'])
        r = run(clo_numbers=['1.2'], method='Homework and Classwork Assignments', pis=['PI12'])
        self.assertIn('Recognize', [x for x in rec(r)['academic_warnings'] if x['code'] == 'verb_pi_tension'][0]['message'])
        self.assertEqual([x for x in rec(run())['academic_warnings'] if x['code'] == 'verb_pi_tension'], [])

    def test_open_profile_questions_surface(self):
        r = run(clo_numbers=['2.2'], method='Design Project Assignment', sos=['SO2'], pis=['PI21'])
        self.assertTrue([w for w in rec(r)['academic_warnings'] if w['code'] == 'open_profile_question'])


class StaleProfileAndCycleTests(unittest.TestCase):
    def test_stale_profile_blocks_generation_unless_explicitly_allowed(self):
        cur = copy.deepcopy(CUR)
        course = next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 322')
        course['clos'][2]['clo_text'] = course['clos'][2]['clo_text'].replace('RTL level', 'gate level')
        eng = ade.AssessmentDesignEngine(curriculum=cur)
        r = eng.design(**A)
        self.assertEqual((r['status'], sorted(codes(r))), ('rejected', ['stale_component_bank', 'stale_profile']))
        self.assertEqual(eng.design(**A, allow_stale=True)['status'], 'ok')

    def test_missing_profile(self):
        lib = copy.deepcopy(load(csp.LIBRARY_FILE))
        lib['profiles'] = [p for p in lib['profiles'] if p['clo']['clo_number'] != 1.3]
        eng = ade.AssessmentDesignEngine(profiles=csp.ProfileLibrary(library=lib))
        self.assertEqual(codes(eng.design(**A)), ['missing_profile'])

    def test_assessment_cycle_warnings(self):
        r = run()
        self.assertEqual(r['validation']['cycle']['so_status'], {'SO1': 'A'})
        self.assertEqual(r['validation']['cycle']['course_selected_for_so'], {'SO1': True})
        r2 = run(clo_numbers=['1.1'], method='Design Project Assignment', sos=['SO3'], pis=['PI31'])
        self.assertIn('course_not_selected_for_so', codes(r2, 'warnings'))


class DeterminismAndPreservationTests(unittest.TestCase):
    def test_reproducible_across_instances(self):
        self.assertEqual(json.dumps(run()), json.dumps(ade.AssessmentDesignEngine().design(**A)))

    def test_clo_order_and_duplicates_do_not_change_output(self):
        x = run(clo_numbers=['1.3', '1.1', 1.3], method='Design Project Assignment', classification='Group')
        y = run(clo_numbers=['1.1', '1.3'], method='Design Project Assignment', classification='Group')
        self.assertEqual(json.dumps(x['instructor_framework']), json.dumps(y['instructor_framework']))
        self.assertEqual(json.dumps(x['requirements_record']), json.dumps(y['requirements_record']))

    def test_stored_demonstrations_match_the_engine(self):
        for name, text in scen.build().items():
            self.assertEqual((scen.OUT / name).read_text(encoding='utf-8'), text, name)

    def test_demonstrations_use_only_approved_mappings(self):
        course = next(c for c in CUR['curriculum']['courses'] if c['course_code'] == 'EE 322')
        for name, req in scen.SCENARIOS.items():
            clos = [c for c in course['clos'] if str(c['clo_number']) in req['clo_numbers']]
            self.assertEqual(len(clos), len(req['clo_numbers']))
            self.assertTrue(all(req['method'] in c['assessment_methods'] for c in clos), name)
            for p in req['pis']:
                self.assertTrue(any(p in c['pi_codes'] for c in clos), name)

    def test_engine_does_not_modify_authoritative_files(self):
        files = [csp.CURRICULUM_FILE, ade.RUBRICS_FILE, csp.LIBRARY_FILE, ade.RULES_FILE, ade.BANK_FILE, ade.ASSESSMENT_FILE, ade.ALIGNMENT_FILE,
                 csp.STANDARDS_FILE, csp.DESIGN_CONTEXT_FILE]
        before = {str(f): sha(f) for f in files}
        for req in scen.SCENARIOS.values():
            ENGINE.design(**req)
        run(method='Quizzes')
        self.assertEqual({str(f): sha(f) for f in files}, before)
        src = (ROOT / 'scripts' / 'assessment_design_engine.py').read_text(encoding='utf-8')
        for token in ('write_text', 'open(', 'urllib', 'requests', 'socket', 'import random', 'openai', 'anthropic'):
            self.assertNotIn(token, src)

    def test_curriculum_qac_and_templates_unchanged_since_phase1(self):
        if git('rev-parse', '--verify', PHASE1_COMMIT + '^{commit}').returncode != 0:
            self.skipTest('Phase 1 commit not available')
        for path in ('data/ee_curriculum.json', 'data/ee-qac-rubrics.json', 'data/ee-qac-templates.json',
                     'data/ee-qac-main-sheet-mapping.json', 'data/ee-qac-review-issues.json', 'data/ee-assessment.json',
                     'data/ee_alignment_evidence.json', 'data/ee-standards.json', 'data/ee-design-context.json',
                     'templates/qac-so-assessment'):
            with self.subTest(path=path):
                self.assertEqual(git('diff', '--quiet', PHASE1_COMMIT, '--', path).returncode, 0)

    def test_new_files_are_not_in_runtime_allowlist(self):
        allow = load(ROOT / 'packaging' / 'desktop-runtime-files.json')
        # Phase 4: rules and bank are runtime data for the browser engine; generated demonstrations and Python tooling are not.
        self.assertEqual([p for p in allow if 'design-rules' in p or 'component-bank' in p], ['data/ee-assessment-design-rules.json', 'data/ee-technical-component-bank.json'])
        self.assertFalse([p for p in allow if 'phase3' in p or p.startswith('scripts/') or p.startswith('docs/')])


class RenderingTests(unittest.TestCase):
    def test_framework_and_requirements_outputs_are_distinct(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21'])
        fw, rq = ade.render_framework_markdown(r), ade.render_requirements_markdown(r)
        for heading in ('## Objective', '## Part A', '**Scenario.**', '### T1', '## Expected deliverables', '## Group assessment instructions',
                        '### Individual explanation (each student)', '## Instructor considerations', '## Optional standards, contexts and stakeholders',
                        '## Instructor-defined placeholders'):
            self.assertIn(heading, fw)
        for heading in ('## Selected CLOs', '## Integration (optional recommendation)', '## Applicable QAC rubric criteria (official)', '## Required evidence components',
                        '## Student task to CLO / PI / criterion mapping', '## Individual evidence: activity to criteria', '## Coverage', '## Academic warnings',
                        '## Unresolved QAC interpretation questions'):
            self.assertIn(heading, rq)
        self.assertNotIn('Required evidence components', fw)
        self.assertNotRegex(fw, r'PI\d\d')
        self.assertIn('optional recommendation', fw)


class ReadabilityTests(unittest.TestCase):
    def test_student_questions_are_concise_and_free_of_example_lists(self):
        for req in scen.SCENARIOS.values():
            r = ENGINE.design(**req)
            for q in questions(r):
                self.assertNotIn('for example', q['text'])
                self.assertLessEqual(len(re.sub(r'\[\[.*?\]\]', '[[x]]', q['text'])), 330, q['q_id'])

    def test_examples_are_structured_optional_considerations(self):
        r = run()
        by_id = {q['q_id']: q for q in questions(r)}
        self.assertEqual({c['topic'] for c in by_id['T1.a']['considerations']}, {'variables_kind', 'issues_kind'})
        for q in questions(r):
            for c in q['considerations']:
                self.assertIs(c['optional'], True)
                self.assertTrue(c['label'] and c['items'] and all(i['text'] and i['clo'] for i in c['items']))
        self.assertEqual(by_id['T2']['considerations'][0]['label'], 'Model basis')

    def test_considerations_are_kept_per_clo_not_concatenated(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21'])
        alt = next(q for q in questions(r) if q['considerations'] and q['considerations'][0]['topic'] == 'alternatives_kind')
        self.assertEqual([i['clo'] for i in alt['considerations'][0]['items']], [2.1, 2.2])

    def test_related_questions_are_grouped_into_logical_tasks_with_traceability(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21'])
        tasks = [t for p in r['instructor_framework']['parts'] for t in p['tasks']]
        self.assertLess(len(tasks), len(questions(r, False)))
        self.assertEqual([t['task_id'] for t in tasks], ['T%d' % (i + 1) for i in range(len(tasks))])
        order = {t['id']: t['order'] for t in BANK['task_groups']}
        self.assertEqual([order[t['group']] for t in tasks], sorted(order[t['group']] for t in tasks))
        tr = {q['q_id']: q for q in rec(r)['question_trace']}
        for t in tasks:
            self.assertTrue(t['title'])
            for q in t['questions']:
                self.assertEqual(tr[q['q_id']]['task_id'], t['task_id'])
                self.assertTrue(tr[q['q_id']]['evidence_keys'] and tr[q['q_id']]['criteria'] and tr[q['q_id']]['clos'])
                self.assertTrue(q['q_id'] == t['task_id'] or q['q_id'].startswith(t['task_id'] + '.'))
        self.assertEqual(rec(r)['coverage']['uncovered_required'], [])


class IndividualEvidenceTests(unittest.TestCase):
    def evidence(self, r):
        return r['instructor_framework']['classification_instructions']['individual_evidence']

    def test_one_activity_supports_several_criteria_with_explicit_traceability(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI21'])
        ev = self.evidence(r)
        self.assertEqual([a['kind'] for a in ev['activities']], ['decision', 'evaluation'])
        self.assertEqual([len(a['supports']) for a in ev['activities']], [4, 4])
        under = {u['criterion_id'] for a in rec(r)['individual_evidence_trace'] for u in a['underlying_qac_derived_prompts']}
        self.assertEqual(under, {'PI21.C%d' % i for i in range(1, 9)})
        for a in ev['activities']:
            self.assertEqual(a['prompt'].count('?'), 0)
            self.assertLessEqual(len(a['prompt']), 420)

    def test_activities_only_include_criteria_that_were_selected(self):
        r = run(clo_numbers=['3.1'], method='Design Project Assignment', classification='Group', sos=['SO2'], pis=['PI22', 'PI24'])
        acts = self.evidence(r)['activities']
        self.assertEqual(len(acts), 1)
        self.assertEqual(sorted(x['criterion_id'] for x in acts[0]['supports']), ['PI22.C1', 'PI24.C1'])
        self.assertNotIn('requirement behind it', acts[0]['prompt'])

    def test_mechanisms_are_proposals_and_attribution_is_not_attainment(self):
        ev = self.evidence(run(classification='Group'))
        self.assertEqual(ev['recommended_mechanism']['id'], 'individual_explanation')
        self.assertEqual(ev['contribution_record']['evidence_value'], 'attribution only')
        self.assertEqual({m['id'] for m in ev['alternative_mechanisms']}, {'individually_evaluated_section', 'individual_demonstration'})
        self.assertIn('instructor may replace', ev['note'])

    def test_no_new_qac_scoring_rules_and_group_mark_caveat_kept(self):
        r = run(classification='Group')
        text = json.dumps(r['instructor_framework']['classification_instructions'], ensure_ascii=False).lower()
        for word in ('score', 'weight', 'percent', 'marks out of'):
            self.assertNotIn(word, text)
        self.assertIn('does not establish an individual', text)


class IntegrationFlexibilityTests(unittest.TestCase):
    def test_default_follows_the_recommendation_and_records_it(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', sos=['SO2'], pis=['PI21'])
        integ = rec(r)['integration']
        self.assertEqual((integ['mode'], integ['recommended_parts'], [u['clos'] for u in integ['used_parts']]), ('recommended', [[2.1, 2.2]], [[2.1, 2.2]]))
        self.assertIn('optional recommendation', integ['note'])
        self.assertIs(r['instructor_framework']['parts'][0]['integration']['optional'], True)

    def test_instructor_may_choose_separate_tasks_for_a_recommended_pair(self):
        r = run(clo_numbers=['2.1', '2.2'], method='Design Project Assignment', sos=['SO2'], pis=['PI21'], integration='separate')
        self.assertEqual(r['status'], 'ok')
        parts = r['instructor_framework']['parts']
        self.assertEqual([p['clos'] for p in parts], [[2.1], [2.2]])
        self.assertTrue(all(not p['integration']['integrated'] for p in parts))
        self.assertNotIn('SYSTEM', ' '.join(i['id'] for i in r['instructor_framework']['instructor_placeholders']))
        self.assertIn('integration_differs_from_recommendation', codes(r, 'warnings'))
        self.assertEqual(rec(r)['coverage']['uncovered_required'], [])

    def test_instructor_may_integrate_unrelated_clos_with_a_warning(self):
        r = run(clo_numbers=['1.1', '1.2'], method='Homework and Classwork Assignments', integration='integrated')
        self.assertEqual(r['status'], 'ok')
        self.assertEqual(len(r['instructor_framework']['parts']), 1)
        self.assertIn('integration_not_recommended', codes(r, 'warnings'))
        self.assertIs(r['instructor_framework']['parts'][0]['integration']['recommended_by_bank'], False)
        self.assertEqual(rec(r)['coverage']['uncovered_required'], [])

    def test_every_mode_covers_all_required_evidence_and_is_deterministic(self):
        for mode in ('recommended', 'integrated', 'separate'):
            for clos in (['1.1', '1.3'], ['1.3', '3.1']):
                a = run(clo_numbers=clos, method='Design Project Assignment', sos=['SO1', 'SO2'], pis=['PI11', 'PI21'], integration=mode)
                b = run(clo_numbers=clos, method='Design Project Assignment', sos=['SO1', 'SO2'], pis=['PI11', 'PI21'], integration=mode)
                self.assertEqual(a['status'], 'ok', (mode, clos, a.get('errors')))
                self.assertEqual(rec(a)['coverage']['uncovered_required'], [], (mode, clos))
                self.assertEqual(json.dumps(a), json.dumps(b))

    def test_invalid_mode_rejected(self):
        self.assertIn('invalid_integration_mode', codes(run(integration='merge')))


class ExtensibilityTests(unittest.TestCase):
    """A second course needs only data (curriculum, profiles, bank entries); the engine code is unchanged."""

    def synthetic(self):
        cur = copy.deepcopy(CUR)
        course = copy.deepcopy(next(c for c in cur['curriculum']['courses'] if c['course_code'] == 'EE 322'))
        course.update(course_code='XX 101', course_id=999, course_title='Synthetic Course')
        cur['curriculum']['courses'].append(course)
        lib = copy.deepcopy(load(csp.LIBRARY_FILE))
        for p in [x for x in lib['profiles'] if x['course']['course_code'] == 'EE 322']:
            q = copy.deepcopy(p)
            q['course']['course_code'] = 'XX 101'
            q['course']['course_id'] = 999
            q['profile_id'] = q['profile_id'].replace('EE322', 'XX101')
            lib['profiles'].append(q)
        bank = copy.deepcopy(BANK)
        for c in [x for x in bank['components'] if x['course_code'] == 'EE 322']:
            d = copy.deepcopy(c)
            d['course_code'] = 'XX 101'
            d['component_id'] = d['component_id'].replace('EE322', 'XX101')
            d['profile_id'] = d['profile_id'].replace('EE322', 'XX101')
            bank['components'].append(d)
        for key in ('integrated_pairs', 'artifact_phrases'):
            for x in [y for y in bank['integration'][key] if y['course_code'] == 'EE 322']:
                y = copy.deepcopy(x)
                y['course_code'] = 'XX 101'
                bank['integration'][key].append(y)
        return ade.AssessmentDesignEngine(curriculum=cur, profiles=csp.ProfileLibrary(library=lib, curriculum=cur), bank=bank)

    def test_a_new_course_works_without_engine_changes(self):
        eng = self.synthetic()
        for req in scen.SCENARIOS.values():
            ee = ENGINE.design(**req)
            xx = eng.design(**dict(req, course_code='XX 101'))
            self.assertEqual(xx['status'], 'ok', xx.get('errors'))
            self.assertEqual(json.dumps(ee['instructor_framework']['parts']), json.dumps(xx['instructor_framework']['parts']))
            self.assertEqual(rec(xx)['selected']['clos'][0]['bank_component'].split('-')[1], 'XX101')

    def test_integration_pairs_are_per_course(self):
        bank = copy.deepcopy(BANK)
        bank['integration']['integrated_pairs'] = [dict(p, course_code='YY 000') for p in bank['integration']['integrated_pairs']]
        eng = ade.AssessmentDesignEngine(bank=bank)
        r = eng.design(**dict(A, clo_numbers=['2.1', '2.2'], method='Design Project Assignment', sos=['SO2'], pis=['PI21']))
        self.assertEqual(len(r['instructor_framework']['parts']), 2)

    def test_engine_code_contains_no_course_or_clo_specific_content(self):
        src = (ROOT / 'scripts' / 'assessment_design_engine.py').read_text(encoding='utf-8')
        for token in ('EE 322', 'EE322', 'EE 3', 'HDL', 'FPGA', 'datapath', 'RTL', "'1.1'", "'1.3'", "'2.1'", "'3.1'"):
            self.assertNotIn(token, src)
        for step in BANK['step_families']:
            self.assertNotIn(step['text'][:40], src)
        for t in BANK['task_groups']:
            if len(t['title']) > 12:
                self.assertNotIn(t['title'], src)


if __name__ == '__main__':
    unittest.main()
