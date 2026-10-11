#!/usr/bin/env python3
"""Generate the EE 351 demonstration frameworks into docs/ee351-demonstrations/.

    python -B scripts/run_ee351_scenarios.py          # write
    python -B scripts/run_ee351_scenarios.py --check  # exit 1 if the stored outputs are stale

Scenarios use only approved EE 351 mappings and approved assessment methods.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import assessment_design_engine as ade  # noqa: E402

OUT = ade.ROOT / 'docs' / 'ee351-demonstrations'
SCENARIOS = {
    # communication-system analysis: solve problems from specified parameters and evaluate channel effects (CLO 2.2, 2.3 -> SO1)
    'ee351-A-analysis': dict(course_code='EE 351', clo_numbers=['2.2', '2.3'], method='Homework and Classwork Assignments',
                             classification='Individual', sos=['SO1'], pis=['PI11', 'PI12', 'PI13']),
    # computational: model signal transmission through channels and solve problems by simulation (CLO 2.1, 2.2 -> SO1)
    'ee351-B-computational': dict(course_code='EE 351', clo_numbers=['2.1', '2.2'], method='Simulation/Computational Assignments',
                                  classification='Individual', sos=['SO1'], pis=['PI12', 'PI13']),
    # practical, multiple CLOs and criteria: team SDR laboratory design and communication of its results (CLO 3.1, 3.2 -> SO2, SO3)
    'ee351-C-sdr-design-and-communication': dict(course_code='EE 351', clo_numbers=['3.1', '3.2'], method='Design Project Assignment',
                                                 classification='Group', sos=['SO2', 'SO3'], pis=['PI21', 'PI31', 'PI32', 'PI33']),
}

ALTERNATIVES = {
    # The analysis request as a written quiz: the exam family evidences the analytical evaluation but not running a simulation.
    'ee351-A-alt-quiz': dict(SCENARIOS['ee351-A-analysis'], method='Quizzes'),
}


def build():
    engine = ade.AssessmentDesignEngine()
    out = {}
    for name, req in list(SCENARIOS.items()) + list(ALTERNATIVES.items()):
        result = engine.design(**req)
        if result['status'] != 'ok':
            raise RuntimeError('%s rejected: %s' % (name, result['errors']))
        out[name + '.json'] = json.dumps(result, indent=2, ensure_ascii=False) + '\n'
        out[name + '.framework.md'] = ade.render_framework_markdown(result)
        out[name + '.requirements.md'] = ade.render_requirements_markdown(result)
    return out


if __name__ == '__main__':
    files = build()
    if '--check' in sys.argv:
        stale = [n for n, t in files.items() if not (OUT / n).exists() or (OUT / n).read_text(encoding='utf-8') != t]
        if stale:
            print('Stale:', ', '.join(stale))
            sys.exit(1)
    else:
        OUT.mkdir(parents=True, exist_ok=True)
        for n, t in files.items():
            (OUT / n).write_text(t, encoding='utf-8', newline='\n')
            print('wrote', (OUT / n).relative_to(ade.ROOT))
