#!/usr/bin/env python3
"""Generate the three EE 322 demonstration frameworks (Phase 3) into docs/phase3-demonstrations/.

    python -B scripts/run_phase3_scenarios.py          # write
    python -B scripts/run_phase3_scenarios.py --check  # exit 1 if the stored outputs are stale

Scenarios use only approved EE 322 mappings and approved assessment methods.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import assessment_design_engine as ade  # noqa: E402

OUT = ade.ROOT / 'docs' / 'phase3-demonstrations'
SCENARIOS = {
    'scenario-A-single-clo': dict(course_code='EE 322', clo_numbers=['1.3'], method='Simulation/Computational Assignments',
                                  classification='Individual', sos=['SO1'], pis=['PI11', 'PI12', 'PI13']),
    'scenario-B-multiple-clos': dict(course_code='EE 322', clo_numbers=['1.1', '1.3'], method='Design Project Assignment',
                                     classification='Group', sos=['SO1'], pis=['PI11', 'PI12', 'PI13']),
    'scenario-C-multiple-criteria': dict(course_code='EE 322', clo_numbers=['2.1', '2.2'], method='Design Project Assignment',
                                         classification='Group', sos=['SO2'], pis=['PI21']),
}


ALTERNATIVES = {
    # The same request as scenario B, but the instructor keeps the two CLOs as separate tasks (integration is only a recommendation).
    'scenario-B-alt-separate-tasks': dict(SCENARIOS['scenario-B-multiple-clos'], integration='separate'),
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
