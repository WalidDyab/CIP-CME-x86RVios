"""Deterministic retrieval of CLO semantic profiles (Phase 2).

Standard library only; no network, no randomness, no model calls, no writes.

    lib = ProfileLibrary()
    lib.get_profile('EE322', '1.3')
    lib.get_profiles('EE 322', [1.1, 2.1])
    lib.staleness(profile)                   # compares against the approved CLO text in CIP
    lib.bundle('EE 322', '3.1', include_resources=True)   # structured input for the Phase 3 engine

The approved curriculum (data/ee_curriculum.json) stays authoritative: profiles hold only
identifiers, a text snapshot and fingerprints; the live CLO text, SO/PI mappings and
assessment methods are always read from the curriculum at call time.
"""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
LIBRARY_FILE = DATA / 'ee-clo-semantic-profiles.json'
CURRICULUM_FILE = DATA / 'ee_curriculum.json'
STANDARDS_FILE = DATA / 'ee-standards.json'
DESIGN_CONTEXT_FILE = DATA / 'ee-design-context.json'

TEXT_FINGERPRINT_ALGORITHM = 'sha256:nfc+collapse-whitespace:utf-8:v1'
MAPPING_FINGERPRINT_ALGORITHM = 'sha256:canonical-json(sorted mapped_sos, pi_codes, assessment_methods):v1'

CURRENT, STALE, MISSING = 'current', 'stale_clo_text', 'clo_missing'


class ProfileNotFound(KeyError):
    pass


def normalize_course_code(code):
    return re.sub(r'\s+', '', str(code)).upper()


def normalize_clo_number(number):
    text = str(number).strip()
    text = re.sub(r'^(?i:clo)\s*', '', text)
    try:
        value = float(text)
    except ValueError:
        return text
    return ('%g' % value) if value != int(value) else '%d.0' % value


def normalize_clo_text(text):
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFC', text)).strip()


def fingerprint_clo_text(text):
    return hashlib.sha256(normalize_clo_text(text).encode('utf-8')).hexdigest()


def fingerprint_mapping(clo):
    canonical = {'mapped_sos': sorted(clo.get('mapped_sos', [])), 'pi_codes': sorted(clo.get('pi_codes', [])),
                 'assessment_methods': sorted(clo.get('assessment_methods', []))}
    return hashlib.sha256(json.dumps(canonical, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode('utf-8')).hexdigest()


def _read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


class ProfileLibrary:
    def __init__(self, library=None, curriculum=None, standards=None, design_context=None):
        """Each argument may be a loaded dict (useful for tests); None loads the repository file."""
        self.library = library if library is not None else _read(LIBRARY_FILE)
        self._curriculum = curriculum
        self._standards = standards
        self._design_context = design_context
        self._index = {(normalize_course_code(p['course']['course_code']), normalize_clo_number(p['clo']['clo_number'])): p
                       for p in self.library['profiles']}

    # --- source data (read-only) -------------------------------------------------------
    @property
    def curriculum(self):
        if self._curriculum is None:
            self._curriculum = _read(CURRICULUM_FILE)
        return self._curriculum

    def current_clo(self, course_code, clo_number):
        """The approved CLO record from CIP, or None."""
        want = normalize_course_code(course_code)
        for course in self.curriculum['curriculum']['courses']:
            if normalize_course_code(course['course_code']) == want:
                for clo in course['clos']:
                    if normalize_clo_number(clo['clo_number']) == normalize_clo_number(clo_number):
                        return clo
        return None

    # --- retrieval -----------------------------------------------------------------------
    def get_profile(self, course_code, clo_number):
        key = (normalize_course_code(course_code), normalize_clo_number(clo_number))
        if key not in self._index:
            raise ProfileNotFound('No semantic profile for course %s, CLO %s' % (course_code, clo_number))
        return self._index[key]

    def get_profiles(self, course_code, clo_numbers):
        """Profiles in the order requested, without duplicates; unknown CLOs raise ProfileNotFound."""
        seen, out = set(), []
        for number in clo_numbers:
            profile = self.get_profile(course_code, number)
            if profile['profile_id'] not in seen:
                seen.add(profile['profile_id'])
                out.append(profile)
        return out

    def list_profiles(self, course_code=None):
        wanted = None if course_code is None else normalize_course_code(course_code)
        return [p for (c, _), p in self._index.items() if wanted in (None, c)]

    # --- staleness ---------------------------------------------------------------------
    def staleness(self, profile):
        """Compare the profile's fingerprints with the approved CLO now in CIP."""
        clo = self.current_clo(profile['course']['course_code'], profile['clo']['clo_number'])
        expected_text = profile['source']['text_fingerprint']['value']
        expected_map = profile['source']['mapping_fingerprint']['value']
        if clo is None:
            return {'status': MISSING, 'is_stale': True, 'text_changed': None, 'mapping_changed': None,
                    'expected_text_fingerprint': expected_text, 'actual_text_fingerprint': None}
        actual_text = fingerprint_clo_text(clo['clo_text'])
        text_changed = actual_text != expected_text
        mapping_changed = fingerprint_mapping(clo) != expected_map
        return {'status': STALE if text_changed else CURRENT, 'is_stale': text_changed,
                'text_changed': text_changed, 'mapping_changed': mapping_changed,
                'expected_text_fingerprint': expected_text, 'actual_text_fingerprint': actual_text}

    # --- structured output for the Phase 3 engine ---------------------------------------
    def bundle(self, course_code, clo_number, include_resources=False):
        profile = self.get_profile(course_code, clo_number)
        clo = self.current_clo(profile['course']['course_code'], profile['clo']['clo_number'])
        out = {
            'profile_id': profile['profile_id'],
            'course_code': profile['course']['course_code'],
            'clo_number': profile['clo']['clo_number'],
            'staleness': self.staleness(profile),
            'academic_review_status': profile['academic_review']['status'],
            'approved_clo': None if clo is None else {
                'clo_text': clo['clo_text'], 'nqf_domain': clo['nqf_domain'], 'mapped_sos': list(clo['mapped_sos']),
                'pi_codes': list(clo['pi_codes']), 'assessment_methods': list(clo['assessment_methods'])},
            'explicit': profile['explicit'],
            'interpretation': profile['interpretation'],
            'optional_examples': profile['optional_examples'],
            'resource_refs': profile['resources'],
            'open_uncertainties': [u for u in profile['uncertainties'] if u['status'] == 'open'],
            'usage_rules': self.library['usage_rules'],
        }
        if include_resources:
            out['resolved_resources'] = self.resolve_resources(profile)
        return out

    def bundles(self, course_code, clo_numbers, include_resources=False):
        return [self.bundle(course_code, n, include_resources) for n in
                [p['clo']['clo_number'] for p in self.get_profiles(course_code, clo_numbers)]]

    def resolve_resources(self, profile):
        """Read the referenced library entries (nothing is copied into the profile file)."""
        standards = self._standards if self._standards is not None else _read(STANDARDS_FILE)
        design = self._design_context if self._design_context is not None else _read(DESIGN_CONTEXT_FILE)
        by_ref = {'%s|%s' % (s['organization'], s['identifier']): s for s in standards['standards']}
        refs = profile['resources']
        resolved = {'standards': [], 'design_context': None}
        for item in refs['standards']:
            std = by_ref.get(item['ref'])
            resolved['standards'].append({'ref': item['ref'], 'found': std is not None,
                                          'title': None if std is None else std['title'],
                                          'access_type': None if std is None else std['accessType'],
                                          'course_use': None if std is None else [c['teachingUse'] for c in std['courses']
                                                                              if normalize_course_code(c['courseCode']) == normalize_course_code(profile['course']['course_code'])]})
        dc_ref = refs.get('design_context')
        if dc_ref:
            entry = next((c for c in design['courses'] if normalize_course_code(c['code']) == normalize_course_code(dc_ref['course_code'])), None)
            if entry is not None:
                resolved['design_context'] = {
                    'course_code': entry['code'],
                    'factors': [f for f in entry['factors'] if f['dimension'] in dc_ref['factors']],
                    'stakeholders': [s for s in entry['stakeholders'] if s['name'] in dc_ref['stakeholders']]}
        return resolved


_DEFAULT = None


def _lib():
    global _DEFAULT
    if _DEFAULT is None:
        _DEFAULT = ProfileLibrary()
    return _DEFAULT


def get_profile(course_code, clo_number):
    return _lib().get_profile(course_code, clo_number)


def get_profiles(course_code, clo_numbers):
    return _lib().get_profiles(course_code, clo_numbers)


def check_staleness(course_code, clo_number):
    return _lib().staleness(_lib().get_profile(course_code, clo_number))


def get_bundle(course_code, clo_number, include_resources=False):
    return _lib().bundle(course_code, clo_number, include_resources)
