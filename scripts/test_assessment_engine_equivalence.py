"""The browser engine (assets/assessment-engine.js) must equal the Python reference engine.

    python -B -m unittest discover -s scripts -p test_assessment_engine_equivalence.py

Both engines run on the repository data over a broad request grid (every CLO subset, approved and unapproved
methods, both classifications, all integration modes, valid and invalid SO/PI choices, stale-data variants).
Results are compared structurally (JSON, key order ignored). Requires Node.js; skipped if unavailable.
"""
import itertools
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import assessment_design_engine as ade
import clo_semantic_profiles as csp

ROOT = ade.ROOT
NODE = shutil.which('node')
ENGINE = ade.AssessmentDesignEngine()
COURSE = next(c for c in ENGINE.curriculum['curriculum']['courses'] if c['course_code'] == 'EE 322')
CLOS = [c['clo_number'] for c in COURSE['clos']]
ABET = ENGINE.curriculum['abet']
ALL_METHODS = sorted({m for c in COURSE['clos'] for m in c['assessment_methods']})


def canon(value):
    return json.loads(json.dumps(value, sort_keys=True))


def run_python(requests):
    return [canon(ENGINE.design(**r)) for r in requests]


def run_node(requests):
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'requests.json'
        path.write_text(json.dumps(requests), encoding='utf-8')
        out = subprocess.run([NODE, str(ROOT / 'scripts' / 'engine_node_runner.js'), str(path)], capture_output=True, text=True, encoding='utf-8', check=True)
    return [canon(r) for r in json.loads(out.stdout)]


def grid(code='EE 322', max_size=None):
    COURSE = next(c for c in ENGINE.curriculum['curriculum']['courses'] if c['course_code'] == code)
    CLOS = [c['clo_number'] for c in COURSE['clos']]
    reqs = []
    for k in range(1, (max_size or len(CLOS)) + 1):
        for subset in itertools.combinations(CLOS, k):
            mapped = sorted({s for c in COURSE['clos'] if c['clo_number'] in subset for s in c['mapped_sos']})
            sos = [s for s in mapped if s in ('SO1', 'SO2', 'SO3', 'SO4')]
            pis = sorted({p for c in COURSE['clos'] if c['clo_number'] in subset for p in c['pi_codes'] if ABET['performance_indicators'][p]['so'] in sos})
            methods = sorted(set.intersection(*[set(c['assessment_methods']) for c in COURSE['clos'] if c['clo_number'] in subset]))
            picks = methods[:3] + (['Quizzes'] if 'Quizzes' not in methods else [])
            for method in picks:
                for cls in ('Individual', 'Group'):
                    for mode in ('recommended', 'integrated', 'separate'):
                        reqs.append(dict(course_code=code, clo_numbers=[str(c) for c in subset], method=method, classification=cls, sos=sos, pis=pis, integration=mode))
                        if len(pis) > 2:
                            reqs.append(dict(course_code=code, clo_numbers=[str(c) for c in subset], method=method, classification=cls, sos=sos[:1],
                                             pis=[p for p in pis if ABET['performance_indicators'][p]['so'] == sos[0]][:2], integration=mode))
    return reqs


def special():
    base = dict(course_code='EE 322', clo_numbers=['1.3'], method='Simulation/Computational Assignments', classification='Individual', sos=['SO1'], pis=['PI11', 'PI12', 'PI13'])
    return [
        base,
        dict(base, clo_numbers=['1.3', '1.3', 'CLO 1.1'], pis=['PI13', 'pi11', 'PI11']),
        dict(base, classification='group'), dict(base, classification=''), dict(base, classification='Pair'),
        dict(base, course_code='EE 999'), dict(base, clo_numbers=['9.9']), dict(base, clo_numbers=[]),
        dict(base, sos=['SO2'], pis=['PI22']), dict(base, pis=['PI11', 'PI21']), dict(base, sos=['SO3']), dict(base, pis=['PI99']), dict(base, pis=[]),
        dict(base, integration='merge'), dict(base, method='Laboratory Practical Assessment'), dict(base, method='Nonexistent method'),
        dict(base, clo_numbers=['1.2'], method='Quizzes', sos=['SO7'], pis=['PI71']),
        dict(base, clo_numbers=['2.1'], method='Major and Final Exams', sos=['SO2'], pis=['PI21']),
        dict(base, clo_numbers=['2.1'], method='Design Project Assignment', sos=['SO4'], pis=['PI41', 'PI42']),
        dict(base, clo_numbers=['1.1'], method='Design Project Assignment', sos=['SO3'], pis=['PI31', 'PI32', 'PI33'], classification='Group'),
        dict(base, clo_numbers=['3.1'], method='Design Project Assignment', sos=['SO2'], pis=['PI21', 'PI22', 'PI23', 'PI24'], classification='Group'),
        dict(base, allow_stale=True),
    ]


@unittest.skipUnless(NODE, 'Node.js not available')
class EngineEquivalenceTests(unittest.TestCase):
    def compare(self, requests):
        py, js = run_python(requests), run_node(requests)
        self.assertEqual(len(py), len(js))
        for r, a, b in zip(requests, py, js):
            self.assertEqual(a, b, 'engines differ for request %s' % json.dumps(r))
        return py

    def test_special_requests(self):
        results = self.compare(special())
        statuses = {r['status'] for r in results}
        self.assertEqual(statuses, {'ok', 'rejected'})

    def test_broad_request_grid(self):
        reqs = grid()
        self.assertGreater(len(reqs), 800)
        results = self.compare(reqs)
        self.assertGreater(sum(1 for r in results if r['status'] == 'ok'), 100)
        self.assertGreater(sum(1 for r in results if r['status'] == 'rejected'), 100)

    def test_ee351_special_and_grid_requests(self):
        base = dict(course_code='EE 351', clo_numbers=['2.2', '2.3'], method='Homework and Classwork Assignments', classification='Individual', sos=['SO1'], pis=['PI11', 'PI12', 'PI13'])
        special351 = [base, dict(base, method='Quizzes'), dict(base, method='Major and Final Exams'), dict(base, method='Oral Technical Presentation'),
                      dict(base, clo_numbers=['3.1', '3.2'], method='Design Project Assignment', classification='Group', sos=['SO2', 'SO3'], pis=['PI21', 'PI31', 'PI32', 'PI33']),
                      dict(base, clo_numbers=['2.4'], sos=['SO6'], pis=['PI62']), dict(base, clo_numbers=['3.1'], method='Laboratory Practical Assessment', sos=['SO2'], pis=['PI21']),
                      dict(base, clo_numbers=['3.1'], sos=['SO5'], pis=['PI51']), dict(base, clo_numbers=['1.1'], classification='Group'), dict(base, course_code='EE 352')]
        results = self.compare(special351)
        self.assertEqual({r['status'] for r in results}, {'ok', 'rejected'})
        reqs = grid('EE 351', max_size=3)
        self.assertGreater(len(reqs), 400)
        results = self.compare(reqs)
        self.assertGreater(sum(1 for r in results if r['status'] == 'ok'), 100)
        self.assertGreater(sum(1 for r in results if r['status'] == 'rejected'), 50)

    def test_fingerprints_match_python(self):
        texts = ['Model digital components using HDL.', ' Design  control' + chr(10) + 'units ', 'caf' + chr(0xe9) + ' vs cafe' + chr(0x301), 'Recognize ' + chr(0x201c) + 'various' + chr(0x201d) + ' memory technologies']
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'texts.json'
            path.write_text(json.dumps(texts), encoding='utf-8')
            script = ("const E=require('%s');const fs=require('fs');const t=JSON.parse(fs.readFileSync('%s','utf8'));"
                      "console.log(JSON.stringify([t.map(x=>E.fingerprintCloText(x)),E.normalizeCloNumber('CLO 2'),E.normalizeCloNumber(1.30),E.normalizeCloNumber('x')]))"
                      % ((ROOT / 'assets' / 'assessment-engine.js').as_posix(), path.as_posix()))
            out = json.loads(subprocess.run([NODE, '-e', script], capture_output=True, text=True, encoding='utf-8', check=True).stdout)
        self.assertEqual(out[0], [csp.fingerprint_clo_text(t) for t in texts])
        self.assertEqual(out[1:], [csp.normalize_clo_number('CLO 2'), csp.normalize_clo_number(1.30), csp.normalize_clo_number('x')])

    def test_all_stored_curriculum_fingerprints_match(self):
        script = ("const E=require('%s');const fs=require('fs');"
                  "const d=JSON.parse(fs.readFileSync('%s','utf8'));"
                  "const out=[];for(const c of d.curriculum.courses)for(const k of c.clos)out.push([E.fingerprintCloText(k.clo_text),E.fingerprintMapping(k)]);"
                  "console.log(JSON.stringify(out))"
                  % ((ROOT / 'assets' / 'assessment-engine.js').as_posix(), (ROOT / 'data' / 'ee_curriculum.json').as_posix()))
        out = json.loads(subprocess.run([NODE, '-e', script], capture_output=True, text=True, encoding='utf-8', check=True).stdout)
        expected = [[csp.fingerprint_clo_text(k['clo_text']), csp.fingerprint_mapping(k)] for c in ENGINE.curriculum['curriculum']['courses'] for k in c['clos']]
        self.assertEqual(out, expected)


if __name__ == '__main__':
    unittest.main()
