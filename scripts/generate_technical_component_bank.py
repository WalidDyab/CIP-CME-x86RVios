#!/usr/bin/env python3
"""Generate data/ee-technical-component-bank.json from technical_component_content.py.

Validates the authored bank against the approved CLOs, the CLO semantic profiles (and their
fingerprints), the QAC-derived rule library and the existing method-family vocabulary.

    python -B scripts/generate_technical_component_bank.py           # write
    python -B scripts/generate_technical_component_bank.py --check   # exit 1 if stale
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import clo_semantic_profiles as csp  # noqa: E402
from technical_component_content import (COMPONENTS, CORE_TASK_GROUP, INTEGRATED_PAIRS, INTEGRATION_ARTIFACTS, LENS_LABELS,  # noqa: E402
                                         STEP_FAMILIES, STEP_TASK_GROUP, TASK_GROUPS)
import technical_component_content_ee351 as ee351  # noqa: E402

ROOT = csp.ROOT
OUT = ROOT / 'data' / 'ee-technical-component-bank.json'
# course code, authored components, integrated pairs, integration artifact phrases, core-step task groups
COURSES = [('EE 322', COMPONENTS, INTEGRATED_PAIRS, INTEGRATION_ARTIFACTS, CORE_TASK_GROUP),
           ('EE 351', ee351.COMPONENTS, ee351.INTEGRATED_PAIRS, ee351.INTEGRATION_ARTIFACTS, ee351.CORE_TASK_GROUP)]
ALL_TASK_GROUPS = TASK_GROUPS + ee351.NEW_TASK_GROUPS
SCHEMA_VERSION = '1.0'
LENS_KEYS = ['artifact', 'problem_kind', 'variables_kind', 'issues_kind', 'interaction_kind', 'model_kind', 'method_kind',
             'requirements_kind', 'alternatives_kind', 'principles_kind', 'analysis_kind', 'evaluation_basis', 'risk_kind',
             'iteration_trigger', 'constraint_kind', 'standards_kind', 'representations_kind', 'ethics_kind', 'impact_kind']
EG_RE = re.compile(r'\{eg:([a-z_]+)\}')


def build():
    rules = json.loads((ROOT / 'data' / 'ee-assessment-design-rules.json').read_text(encoding='utf-8'))
    keys = {c['evidence_key'] for r in rules['rules'] for c in r['components']}
    families = set(json.loads((ROOT / 'data' / 'ee_alignment_evidence.json').read_text(encoding='utf-8'))['artifact_families'])
    lib = csp.ProfileLibrary()
    group_ids = {t['id'] for t in ALL_TASK_GROUPS}
    if len(group_ids) != len(ALL_TASK_GROUPS):
        raise ValueError('duplicate task group id')
    for sid, gid in list(STEP_TASK_GROUP.items()) + [(k, v) for course in COURSES for k, v in course[4].items()]:
        if gid not in group_ids:
            raise ValueError('unknown task group %s' % gid)
    steps_ = []
    for step in STEP_FAMILIES:
        steps_.append(dict(step, task_group=STEP_TASK_GROUP[step['step_id']]))
        if not set(step['covers']) <= keys:
            raise ValueError('step %s covers unknown evidence keys %s' % (step['step_id'], set(step['covers']) - keys))
        for ref in EG_RE.findall(step['text']) + [k for t in step.get('absorbs', {}).values() for k in EG_RE.findall(t)]:
            if ref not in LENS_KEYS:
                raise ValueError('step %s uses unknown lens %s' % (step['step_id'], ref))
    components, pairs, artifacts = [], [], []
    for COURSE, COMPONENTS, INTEGRATED_PAIRS, INTEGRATION_ARTIFACTS, CORE_TASK_GROUP in COURSES:
      for c in COMPONENTS:
          profile = lib.get_profile(COURSE, c['clo_number'])
          status = lib.staleness(profile)
          if status['is_stale']:
              raise ValueError('profile for CLO %s is stale' % c['clo_number'])
          example_ids = {e['id'] for e in profile['optional_examples']}
          if not set(c['profile_example_ids']) <= example_ids:
              raise ValueError('unknown profile example ids for CLO %s' % c['clo_number'])
          if not set(c['compatible_families']) <= families:
              raise ValueError('unknown family for CLO %s' % c['clo_number'])
          if set(c['lenses']) - set(LENS_KEYS) or not c['lenses'].get('artifact'):
              raise ValueError('lens problem for CLO %s' % c['clo_number'])
          for step in c['core_steps']:
              if not set(step['covers']) <= keys:
                  raise ValueError('core step %s/%s covers unknown keys' % (c['clo_number'], step['step_id']))
              for ref in EG_RE.findall(step['text']):
                  if ref not in LENS_KEYS:
                      raise ValueError('core step uses unknown lens %s' % ref)
          components.append({
              'component_id': 'TC-%s-%s' % (COURSE.replace(' ', ''), c['clo_number']),
              'course_code': COURSE,
              'clo_number': float(c['clo_number']),
              'profile_id': profile['profile_id'],
              'clo_text_fingerprint': profile['source']['text_fingerprint']['value'],
              'requirement_level': 'clo_core',
              'short_title': c['short_title'],
              'technical_action': c['technical_action'],
              'capability_class': c['capability_class'],
              'derived_from': {'clo_verbs': [v['text'] for v in profile['explicit']['action_verbs']],
                               'clo_objects': [o['text'] for o in profile['explicit']['technical_objects'] if o['role'] == 'object'],
                               'stated_contexts': [x['text'] for x in profile['explicit']['stated_contexts']]},
              'compatible_method_families': c['compatible_families'],
              'subject_ref': c['subject_ref'],
              'integrated_ref': c['integrated_ref'],
              'scenario_slots': c['scenario_slots'],
              'expected_artifacts': c['expected_artifacts'],
              'core_steps': [dict(s, requirement_level='clo_core', task_group=CORE_TASK_GROUP[(c['clo_number'], s['step_id'])]) for s in c['core_steps']],
              'lenses': {'note': 'Illustrative only: used inside "(for example ...)" clauses, never compulsory; pending academic review.',
                         'values': c['lenses']},
              'pi_tensions': c['pi_tensions'],
              'profile_example_ids': c['profile_example_ids'],
              'review_status': 'proposed_for_academic_review',
          })
      nums = {c['clo_number'] for c in COMPONENTS}
      for a, b, _ in INTEGRATED_PAIRS:
          if a not in nums or b not in nums:
              raise ValueError('relation names unknown CLO')
      for key in INTEGRATION_ARTIFACTS:
          if not set(key) <= nums:
              raise ValueError('integration artifact names unknown CLO')
      pairs += [{'course_code': COURSE, 'clos': [a, b], 'justification': j} for a, b, j in INTEGRATED_PAIRS]
      artifacts += [{'course_code': COURSE, 'clos': list(k), 'artifact': v} for k, v in INTEGRATION_ARTIFACTS.items()]
    return {
        'schema_version': SCHEMA_VERSION,
        'description': ('Curated technical assessment components for the approved EE 322 and EE 351 CLOs. Core steps follow the wording of each CLO '
                        'and leave everything the CLO does not state to instructor placeholders; illustrative lenses and examples are '
                        'optional and never compulsory. Reusable skeleton steps carry the evidence that the QAC-derived rules require. '
                        'Authored CIP guidance, not official QAC content.'),
        'authority': {'clo_semantic_profiles': 'data/ee-clo-semantic-profiles.json', 'evidence_rules': 'data/ee-assessment-design-rules.json',
                      'status': 'proposed for academic review'},
        'syntax': {'{artifact}': 'lens substitution', '{eg:key}': 'optional "(for example <lens>)" clause', '{n}': 'part index',
                   '[[ID: description]]': 'instructor placeholder'},
        'lens_keys': LENS_KEYS,
        'task_groups': ALL_TASK_GROUPS,
        'lens_labels': LENS_LABELS,
        'step_families': steps_,
        'components': components,
        'integration': {
            'rule': 'Recommendation: CLOs are suggested for one integrated part only if every pair is listed as integrated; all other CLOs are suggested as separate parts. The recommendation never constrains the instructor.',
            'status': 'optional recommendation: the instructor may keep the tasks separate or integrate them regardless',
            'integrated_pairs': pairs,
            'artifact_phrases': artifacts,
        },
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
