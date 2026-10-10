#!/usr/bin/env python3
"""Generate data/ee-assessment-design-rules.json from assessment_rule_content.py.

Validates every rule against the official QAC rubric library (data/ee-qac-rubrics.json, read-only):
each rule must cover exactly the criteria of its PI, and each component is linked to the rubric
cells it is derived from. No QAC text is copied into the rule library.

    python -B scripts/generate_assessment_design_rules.py           # write
    python -B scripts/generate_assessment_design_rules.py --check   # exit 1 if stale
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from assessment_rule_content import (CLASSIFICATION_POLICY, FAMILY_GROUPS, INDIVIDUAL_ACTIVITIES, INDIVIDUAL_MECHANISMS, RULES)  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
OUT = DATA / 'ee-assessment-design-rules.json'
SCHEMA_VERSION = '1.0'


def _component(rid, pi, c):
    suffix, csuf, st, ev = c[:4]
    status, basis = (c[4], c[5]) if len(c) > 4 else ('required', ['meet_descriptor', 'checklist'])
    return {'component_id': '%s.%s' % (rid, suffix), 'evidence_key': '%s.%s.%s' % (pi, csuf, suffix),
            'criterion_id': '%s.%s' % (pi, csuf), 'statement_template': st, 'expected_evidence': ev,
            'requirement_status': status, 'official_basis_levels': basis, 'mandatory': status == 'required'}


def build():
    rubric_lib = json.loads((DATA / 'ee-qac-rubrics.json').read_text(encoding='utf-8'))
    crit = {}
    for r in rubric_lib['rubrics']:
        for c in r['criteria']:
            crit[c['criterion_id']] = (r, c)
    rules = []
    for spec in RULES:
        pi = spec['pi']
        pi_criteria = sorted(cid for cid in crit if cid.startswith(pi + '.'))
        for group in spec['groups']:
            comps = spec['exam_components'] if group == 'exam' else spec['components']
            covered = sorted({'%s.%s' % (pi, c[1]) for c in comps})
            if covered != pi_criteria:
                raise ValueError('%s/%s covers %s but the QAC rubric has %s' % (pi, group, covered, pi_criteria))
            rid = 'R-%s-%s' % (pi, group)
            rubric, first = crit[pi_criteria[0]]
            basis = []
            for cid in pi_criteria:
                r, c = crit[cid]
                cells = {'descriptor_cells': [d['cell'] for d in c['descriptors'].values()],
                         'checklist_cells': [cl['cell'] for cl in c['checklists'] if group != 'exam' or cl['role'] == 'exam' or True]}
                if group == 'exam':
                    exam_cells = [cl['cell'] for cl in c['checklists'] if cl['role'] == 'exam']
                    if not exam_cells:
                        raise ValueError('%s has no QAC exam checklist; an exam rule would be unsupported' % cid)
                    cells['checklist_cells'] = exam_cells
                basis.append({'criterion_id': cid, 'rubric_id': r['rubric_id'], 'template_id': r['template_id'],
                              'sheet': r['source']['sheet'], **cells})
            fg = FAMILY_GROUPS[group]
            rule = {
                'rule_id': rid,
                'pi': pi,
                'so': first['so'],
                'method_group': group,
                'method_families': fg['families'],
                'supported_classifications': fg['classifications'],
                'criterion_ids': pi_criteria,
                'observable_student_actions': spec['observable_actions'],
                'preconditions': [{'id': i, 'template': t} for i, t in spec['preconditions']],
                'components': [_component(rid, pi, c) for c in comps],
                'question_structure': fg['structure'],
                'individual_verification': [] if group == 'exam' else [
                    {'criterion_id': '%s.%s' % (pi, csuf), 'prompt_template': prompt} for csuf, prompt in spec['verification']],
                'optional_support': {
                    'include_clo_profile_resources': True,
                    'design_context_dimensions': spec['themes']['design_dimensions'],
                    'stakeholders': spec['themes']['stakeholders'],
                    'ethical_codes': spec['themes']['ethical_codes'],
                },
                'qac_basis': basis,
                'justification': ('Components cover every QAC criterion of %s (%s). Components marked required rest on the Meet-level descriptor and the QAC checklist; '
                                  'components marked optional_guidance rest only on the Above-level descriptor and are CIP guidance. '
                                  'Wording is CIP guidance; the rubric text itself stays in ee-qac-rubrics.json.' % (pi, ', '.join(pi_criteria))),
                'course_specific': False,
            }
            rules.append(rule)
    return {
        'schema_version': SCHEMA_VERSION,
        'description': ('Reusable, course-independent CIP guidance rules that turn the evidence required by the official QAC '
                        'rubric criteria into assessment task components. Rules are keyed by PI and method-family group. '
                        'They contain no QAC rubric wording, no course data and no technical content of any CLO; the engine '
                        'fills the {work} slot and instructor placeholders from approved CIP data and CLO semantic profiles.'),
        'authority': {
            'qac_rubrics': 'data/ee-qac-rubrics.json (official, unchanged)',
            'method_to_family': 'data/ee_alignment_evidence.json#assessment_method_profiles (artifact_family)',
            'status': 'curated CIP instructional guidance; pending academic review',
        },
        'method_family_groups': FAMILY_GROUPS,
        'classification_policy': CLASSIFICATION_POLICY,
        'individual_evidence': {
            'principle': 'A shared group mark does not establish individual PI attainment. Group assessments therefore include individual evidence; one activity may support several criteria, and every supported criterion stays explicit. QAC scoring rules are not changed.',
            'activities': [dict(a, segments=[{'criterion_id': c, 'text': t} for c, t in a['segments']]) for a in INDIVIDUAL_ACTIVITIES],
            'mechanisms': INDIVIDUAL_MECHANISMS,
        },
        'unsupported_by_design': ['Families outside the groups above (lab_practical, demonstration, oral_presentation, peer_team_assessment, progress_assessment, employer_assessment, indirect_survey) have no rules yet.',
                                  'PIs without an official QAC rubric (SO5-SO7) have no rules.',
                                  'exam_item rules exist only for PIs whose QAC workbook provides an exam checklist (PI11-PI13, PI41, PI42).'],
        'rules': rules,
    }


if __name__ == '__main__':
    text = json.dumps(build(), indent=2, ensure_ascii=False) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            print('Stale:', OUT.name)
            sys.exit(1)
    else:
        OUT.write_text(text, encoding='utf-8', newline='\n')
        print('wrote', OUT.relative_to(ROOT))
