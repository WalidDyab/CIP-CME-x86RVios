#!/usr/bin/env python3
"""Generate data/ee-clo-semantic-profiles.json (EE 322 pilot).

Reads the approved CLOs from data/ee_curriculum.json (read-only) and the authored content in
clo_profile_content.py; computes exact text spans and fingerprints.

    python -B scripts/generate_clo_semantic_profiles.py           # write
    python -B scripts/generate_clo_semantic_profiles.py --check   # exit 1 if the file is stale
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import clo_semantic_profiles as csp  # noqa: E402
from clo_profile_content import CLO_CONTENT, COURSE_LEVEL_OBSERVATIONS, PRINCIPLES  # noqa: E402

ROOT = csp.ROOT
OUT = csp.LIBRARY_FILE
COURSE_CODE = 'EE 322'
SCHEMA_VERSION = '1.0'


def span(text, phrase):
    count = text.count(phrase)
    if count != 1:
        raise ValueError('Phrase %r occurs %d times in CLO text %r' % (phrase, count, text))
    start = text.index(phrase)
    return {'text': phrase, 'start': start, 'end': start + len(phrase)}


def _uncertainty(u):
    item = {'id': u[0], 'topic': u[1], 'question': u[2]}
    if len(u) > 3:
        item.update(status='resolved_by_principle', principle=u[3], resolution=u[4])
    else:
        item['status'] = 'open'
    return item


def build():
    curriculum = csp._read(csp.CURRICULUM_FILE)
    alignment = csp._read(DATA_ALIGNMENT)
    course = next(c for c in curriculum['curriculum']['courses'] if c['course_code'] == COURSE_CODE)
    topics = {t['topic_number']: t['topic_title'] for t in course['course_topics']}
    clo_numbers = [csp.normalize_clo_number(c['clo_number']) for c in course['clos']]
    if sorted(clo_numbers) != sorted(CLO_CONTENT):
        raise ValueError('Authored content %s does not match approved CLOs %s' % (sorted(CLO_CONTENT), clo_numbers))
    profiles = []
    for clo in course['clos']:
        key = csp.normalize_clo_number(clo['clo_number'])
        text, content = clo['clo_text'], CLO_CONTENT[key]
        explicit = {
            'action_verbs': [dict(id=i, **span(text, p)) for i, p in content['verbs']],
            'technical_objects': [dict(id=i, role=r, **span(text, p)) for i, p, r in content['objects']],
            'aspects': [dict(id=i, **span(text, p)) for i, p in content['aspects']],
            'enumerations': [{'id': i, 'marker': m, 'item_ids': ids, 'parent_object_id': parent,
                              'marker_span': None if m is None else span(text, m)} for i, m, ids, parent in content['enumerations']],
            'stated_contexts': [dict(id=i, kind=k, **span(text, p)) for i, p, k in content['contexts']],
            'stated_conditions': [dict(id=i, kind=k, **span(text, p)) for i, p, k in content['conditions']],
            'not_stated': list(content['not_stated']),
        }
        lowered = text.lower()
        families = []
        for fid, fam in alignment['demonstration_families'].items():
            hits = [cue for cue in fam['cues'] if cue in lowered]
            if hits:
                families.append({'family_id': fid, 'matched_cues': hits})
        interpretation = {
            'status': 'provisionally_approved',
            'items': [{'id': i, 'kind': k, 'statement': s, 'basis_explicit_ids': b, 'confidence': c}
                      for i, k, s, b, c in content['interpretation']],
            'cue_matched_demonstration_families': {'library': 'data/ee_alignment_evidence.json#demonstration_families',
                                                   'families': families},
            'course_topic_correspondence': [{'topic_number': n, 'basis': basis, 'status': 'proposed_for_academic_review'}
                                            for n, basis in content['topics']],
        }
        for t in interpretation['course_topic_correspondence']:
            assert topics[t['topic_number']], t
        examples = [{'id': i, 'kind': k, 'text': t, 'basis': b, 'not_a_clo_requirement': True, 'instructor_choice': True}
                    for i, k, t, b in content['examples']]
        res = content['resources']
        resources = {
            'standards': [{'ref': r, 'library': 'data/ee-standards.json', 'optional': True, 'why': w} for r, w in res['standards']],
            'design_context': None if not res['design_context'] else {
                'library': 'data/ee-design-context.json', 'optional': True, 'course_code': COURSE_CODE,
                'factors': res['design_context']['factors'], 'stakeholders': res['design_context']['stakeholders'],
                'why': res['design_context']['why']},
            'ethical_codes': [],
        }
        profiles.append({
            'profile_id': 'EE322-CLO-%s' % key,
            'course': {'course_code': course['course_code'], 'course_id': course['course_id']},
            'clo': {'clo_number': clo['clo_number'],
                    'curriculum_path': 'data/ee_curriculum.json -> curriculum.courses[course_code=%s].clos[clo_number=%s]' % (COURSE_CODE, clo['clo_number'])},
            'source': {
                'clo_text_snapshot': text,
                'text_fingerprint': {'algorithm': csp.TEXT_FINGERPRINT_ALGORITHM, 'value': csp.fingerprint_clo_text(text)},
                'mapping_fingerprint': {'algorithm': csp.MAPPING_FINGERPRINT_ALGORITHM, 'value': csp.fingerprint_mapping(clo)},
            },
            'explicit': explicit,
            'interpretation': interpretation,
            'optional_examples': examples,
            'resources': resources,
            'uncertainties': [_uncertainty(u) for u in content['uncertainties']],
            'academic_review': {'status': 'provisionally_approved', 'basis': 'Provisional approval by the academic reviewer, subject to the interpretation principles in the library header', 'reviewed_by': None, 'reviewed_on': None},
        })
    return {
        'schema_version': SCHEMA_VERSION,
        'scope': {'program': curriculum['program'], 'course_code': COURSE_CODE, 'pilot': True},
        'description': ('Deterministic semantic profiles for the approved CLOs of EE 322, input to the rule-based assessment '
                        'preparation engine. Profiles reference course and CLO identifiers and carry fingerprints; the approved '
                        'CLO wording, SO/PI mappings and assessment methods remain in ee_curriculum.json.'),
        'curriculum_reference': {'file': 'data/ee_curriculum.json', 'course_code': COURSE_CODE},
        'layers': {
            'explicit': 'Phrases that literally occur in the approved CLO text, each with verified character offsets.',
            'interpretation': 'Reasoned reading of the explicit content; proposals for academic review, each tied to explicit ids.',
            'optional_examples': 'Illustrative contexts an instructor may choose; never CLO requirements.',
        },
        'usage_rules': [
            'Treat only the explicit layer as what the CLO states.',
            'Interpretation is advisory until academic review marks it approved.',
            'Optional examples must not be presented as requirements of the CLO.',
            'Do not use a profile whose staleness status is not "current" without re-review.',
            'Resources (standards, design contexts, stakeholders) are optional references into existing CIP libraries; never present them as CLO requirements.',
            'Apply the interpretation principles P1-P9 when reading a profile.',
        ],
        'fingerprint': {'text': csp.TEXT_FINGERPRINT_ALGORITHM, 'mapping': csp.MAPPING_FINGERPRINT_ALGORITHM},
        'resource_libraries': {
            'standards': 'data/ee-standards.json (reference "organization|identifier")',
            'design_context': 'data/ee-design-context.json (reference course code + factor dimension / stakeholder name)',
            'ethical_codes': 'data/ee-standards.json (IEEE Code of Ethics entry); associated only with EE 490 and EE 492 in the library',
            'demonstration_families': 'data/ee_alignment_evidence.json#demonstration_families',
        },
        'course_level_observations': COURSE_LEVEL_OBSERVATIONS,
        'review_status': {'state': 'provisionally_approved',
                          'note': 'Provisionally approved after the final academic consistency pass; open uncertainties and course-level observations remain for the academic reviewer.'},
        'interpretation_principles': [{'id': i, 'principle': t} for i, t in PRINCIPLES],
        'profiles': profiles,
    }


DATA_ALIGNMENT = ROOT / 'data' / 'ee_alignment_evidence.json'

if __name__ == '__main__':
    text = json.dumps(build(), indent=2, ensure_ascii=False) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            print('Stale:', OUT.name)
            sys.exit(1)
    else:
        OUT.write_text(text, encoding='utf-8', newline='\n')
        print('wrote', OUT.relative_to(ROOT))
