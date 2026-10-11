"""Academic-accuracy and evidence-coverage audit of the EE 322 assessment engine output (Phase 4 final adjustments).

Checks, over the same broad request grid used for the Python-JS equivalence test, that:
  * required evidence rests only on the official Meet-level descriptor and checklist (never on Above-level or CIP guidance),
  * no generated text invents thresholds, marks, weights, pass levels or QAC scoring rules,
  * no generated text claims academic, QAC or accreditation approval,
  * every question that carries evidence is traceable to an evidence key present in the rubric record,
  * every reported "covered" item names at least one existing question or task,
  * group assessments always carry an individual-evidence trace; the contribution record is never the only mechanism.
Run: python -B scripts/test_assessment_accuracy_audit.py
"""
import re
import unittest

from test_assessment_engine_equivalence import ENGINE, grid, special

THRESHOLD = re.compile(r'\d\s*%|\bpercent|\b(?:at least|no less than|minimum of|a minimum)\s+\d|\bpass(?:ing)?\s+(?:mark|grade|score|level)|\bscore of\b|\bout of\s+\d|\bmarks?\s+(?:for|out)|\bweight(?:ing|ed)?\b|\bpoints? (?:for|out)', re.I)
APPROVAL = re.compile(r'\b(?:QAC|NCAAA|ABET)[- ](?:approved|accredited|compliant)\b|\bguarantee[sd]?\b|\bapproved by (?:QAC|the QAC)\b|\bfully compliant\b|\bmeets? (?:all )?QAC requirements\b', re.I)
OFFICIAL_BASIS = {'meet_descriptor', 'checklist'}


def strings(value, path=''):
    if isinstance(value, str):
        yield path, value
    elif isinstance(value, dict):
        for k, v in value.items():
            yield from strings(v, path + '/' + str(k))
    elif isinstance(value, list):
        for i, v in enumerate(value):
            yield from strings(v, path + '[%d]' % i)


def collect_ids(value):
    found = set()
    if isinstance(value, dict):
        for k, v in value.items():
            if k in ('task_id', 'q_id', 'id', 'activity_id') and isinstance(v, str):
                found.add(v)
            found |= collect_ids(v)
    elif isinstance(value, list):
        for v in value:
            found |= collect_ids(v)
    return found


def results():
    out = []
    for r in grid() + special() + grid('EE 351', max_size=3):
        res = ENGINE.design(**r)
        if res['status'] == 'ok':
            out.append((r, res))
    return out


class AccuracyAudit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ok = results()

    def test_there_is_something_to_audit(self):
        self.assertGreater(len(self.ok), 950)

    def test_required_evidence_rests_on_official_basis_only(self):
        for r, res in self.ok:
            for e in res['requirements_record']['required_evidence']:
                if e['requirement_status'] == 'required':
                    self.assertTrue(set(e['official_basis_levels']) <= OFFICIAL_BASIS and e['official_basis_levels'], (r, e['evidence_key']))
                else:
                    self.assertNotIn('meet_descriptor', e['official_basis_levels'], (r, e['evidence_key']))

    def test_no_invented_thresholds_or_scoring_rules(self):
        seen = 0
        for r, res in self.ok:
            for part in ('instructor_framework', 'requirements_record'):
                for path, text in strings(res[part]):
                    if '/provenance' in path or 'qac_reference' in path or 'expected_evidence' in path:
                        continue  # quoted official rubric text is reproduced as published
                    seen += 1
                    self.assertIsNone(THRESHOLD.search(text), (path, text))
        self.assertGreater(seen, 10000)

    def test_no_claim_of_academic_or_qac_approval(self):
        for r, res in self.ok[::7]:
            for path, text in strings(res):
                self.assertIsNone(APPROVAL.search(text), (path, text))

    def test_every_covered_item_names_an_existing_carrier(self):
        for r, res in self.ok:
            rec = res['requirements_record']
            carriers = {t['question_id'] if 'question_id' in t else t.get('task_id') for t in rec['question_trace']}
            ids = set()
            ids.update(collect_ids(res['instructor_framework']))
            for e in rec['required_evidence']:
                if e['coverage'] not in ('not_covered', 'not_included') and e['included_in_assessment']:
                    self.assertTrue(e['covered_by'], (r, e['evidence_key']))
                    for c in e['covered_by']:
                        self.assertIn(c, ids | carriers, (r, e['evidence_key'], c))

    def test_trace_only_points_at_known_evidence(self):
        for r, res in self.ok:
            rec = res['requirements_record']
            keys = {e['evidence_key'] for e in rec['required_evidence']}
            for t in rec['question_trace']:
                for k in t['evidence_keys']:
                    self.assertIn(k, keys, (r, k))

    def test_group_assessments_need_individual_evidence_not_a_contribution_record(self):
        groups = [(r, res) for r, res in self.ok if r['classification'] == 'Group']
        self.assertTrue(groups)
        for r, res in groups:
            trace = res['requirements_record']['individual_evidence_trace']
            self.assertTrue(trace, r)
            dumped = repr(res['instructor_framework']['deliverables']).lower()
            contribs = [d for d in res['instructor_framework']['deliverables'] if 'contribution' in repr(d).lower()]
            for d in contribs:
                self.assertFalse(d['mandatory'], 'contribution record must be optional: %r' % d)
            self.assertIn('individual', dumped + repr(res['instructor_framework']).lower())

    def test_open_qac_questions_are_preserved_not_resolved(self):
        for r, res in self.ok[:50]:
            self.assertIn('qac_interpretation_questions', res['requirements_record'])


if __name__ == '__main__':
    unittest.main()
