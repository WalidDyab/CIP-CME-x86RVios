"""Deterministic assessment design engine (Phase 3 proof of concept).

Standard library only. No AI model, no network, no randomness, no writes.

    engine = AssessmentDesignEngine()
    result = engine.design(course_code, clo_numbers=[...], method='<approved method>',
                           classification='Individual', sos=['SO1'], pis=['PI11', 'PI12'])
    print(render_markdown(result))

Inputs (all authoritative, all read-only):
  data/ee_curriculum.json            approved CLOs, SO/PI mappings, approved assessment methods
  data/ee-assessment.json            assessment cycle
  data/ee-qac-rubrics.json           official QAC rubric criteria and checklists
  data/ee-clo-semantic-profiles.json CLO semantic profiles (via clo_semantic_profiles.py)
  data/ee-assessment-design-rules.json  curated PI / method-family design rules (CIP guidance)
  data/ee_alignment_evidence.json    method -> artifact family
  data/ee-standards.json, data/ee-design-context.json   optional resources

The engine never invents technical detail: anything the CLO profile does not state becomes an
instructor-editable placeholder written [[ID: description]].
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import clo_semantic_profiles as csp

ROOT = csp.ROOT
DATA = csp.DATA
RUBRICS_FILE = DATA / 'ee-qac-rubrics.json'
RULES_FILE = DATA / 'ee-assessment-design-rules.json'
ASSESSMENT_FILE = DATA / 'ee-assessment.json'
ALIGNMENT_FILE = DATA / 'ee_alignment_evidence.json'
BANK_FILE = DATA / 'ee-technical-component-bank.json'
ENGINE_VERSION = '0.2-poc'
PLACEHOLDER_RE = re.compile(r'\[\[([A-Z0-9_]+):\s*(.*?)\]\]', re.S)
EG_RE = re.compile(r'\{eg:([a-z_]+)\}')

_GERUND = {'explain': 'explaining', 'recognize': 'recognizing', 'model': 'modeling', 'design': 'designing',
           'implement': 'implementing', 'verify': 'verifying'}
# Placeholders that belong to the whole assessment and may map to a QAC Main-sheet field per SO.
_MAIN_SHEET_LINK = {'COMPLEX_CHARACTERISTICS': 'complex_problem_characteristics', 'DESIGN_FACTORS': 'design_factors',
                    'AUDIENCE': 'audience', 'IMPACT_SITUATION': 'so4_considerations'}


def gerund(verb):
    v = verb.lower()
    if v in _GERUND:
        return _GERUND[v]
    if v.endswith('e') and not v.endswith('ee'):
        return v[:-1] + 'ing'
    return v + 'ing'


def _read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def _err(code, message, **detail):
    return {'code': code, 'message': message, 'detail': detail}


class AssessmentDesignEngine:
    def __init__(self, curriculum=None, rubrics=None, rules=None, profiles=None, assessment=None,
                 alignment=None, standards=None, design_context=None, bank=None):
        self.curriculum = curriculum if curriculum is not None else _read(csp.CURRICULUM_FILE)
        self.rubrics = rubrics if rubrics is not None else _read(RUBRICS_FILE)
        self.rules_lib = rules if rules is not None else _read(RULES_FILE)
        self.assessment = assessment if assessment is not None else _read(ASSESSMENT_FILE)
        self.alignment = alignment if alignment is not None else _read(ALIGNMENT_FILE)
        self.profiles = profiles if profiles is not None else csp.ProfileLibrary(curriculum=self.curriculum)
        self.standards = standards if standards is not None else _read(csp.STANDARDS_FILE)
        self.design_context = design_context if design_context is not None else _read(csp.DESIGN_CONTEXT_FILE)
        self._bank = bank if bank is not None else _read(BANK_FILE)
        self._bank_components = {(csp.normalize_course_code(c['course_code']), csp.normalize_clo_number(c['clo_number'])): c
                                 for c in self._bank['components']}
        self._integrated_pairs = {(csp.normalize_course_code(p['course_code']), tuple(sorted(csp.normalize_clo_number(x) for x in p['clos'])))
                                  for p in self._bank['integration']['integrated_pairs']}
        self._integration_artifacts = {(csp.normalize_course_code(x['course_code']), tuple(sorted(csp.normalize_clo_number(c) for c in x['clos']))): x['artifact']
                                       for x in self._bank['integration']['artifact_phrases']}
        self._task_groups = {t['id']: t for t in self._bank['task_groups']}
        self._rules = {(r['pi'], r['method_group']): r for r in self.rules_lib['rules']}
        self._criteria = {c['criterion_id']: (r, c) for r in self.rubrics['rubrics'] for c in r['criteria']}
        self._group_of_family = {f: g for g, spec in self.rules_lib['method_family_groups'].items() for f in spec['families']}

    # ------------------------------------------------------------------ helpers
    def _course(self, code):
        want = csp.normalize_course_code(code)
        for c in self.curriculum['curriculum']['courses']:
            if csp.normalize_course_code(c['course_code']) == want:
                return c
        return None

    def method_family(self, method):
        prof = self.alignment['assessment_method_profiles'].get(method)
        return None if prof is None else prof['artifact_family']

    # ------------------------------------------------------------------ public API
    def design(self, course_code, clo_numbers, method, classification, sos, pis, allow_stale=False, integration='recommended'):
        errors, warnings = [], []
        request = {'course_code': course_code, 'clo_numbers': [csp.normalize_clo_number(n) for n in clo_numbers],
                   'method': method, 'classification': classification, 'sos': list(sos), 'pis': list(pis)}
        if integration not in ('recommended', 'integrated', 'separate'):
            errors.append(_err('invalid_integration_mode', "integration must be 'recommended', 'integrated' or 'separate'.", given=integration))
        cls = str(classification).strip().capitalize()
        if cls not in ('Individual', 'Group'):
            errors.append(_err('invalid_classification', 'Individual or Group classification is mandatory.', given=classification))
        course = self._course(course_code)
        if course is None:
            errors.append(_err('unknown_course', 'Course not found in the approved curriculum.', course=course_code))
            return self._rejected(request, errors, warnings)
        clos, seen = [], set()
        for n in request['clo_numbers']:
            key = csp.normalize_clo_number(n)
            clo = next((c for c in course['clos'] if csp.normalize_clo_number(c['clo_number']) == key), None)
            if clo is None:
                errors.append(_err('unknown_clo', 'CLO not found for this course.', clo=n))
            elif key not in seen:
                seen.add(key)
                clos.append(clo)
            else:
                warnings.append(_err('duplicate_clo_removed', 'Duplicate CLO removed.', clo=n))
        if not clos and not any(e['code'] == 'unknown_clo' for e in errors):
            errors.append(_err('no_clo_selected', 'At least one CLO must be selected.'))
        clos.sort(key=lambda c: float(c['clo_number']))
        if errors:
            return self._rejected(request, errors, warnings)

        validation = {}
        # --- assessment methods: intersection of approved methods ---
        per_clo = {str(c['clo_number']): list(c['assessment_methods']) for c in clos}
        inter = sorted(set.intersection(*[set(c['assessment_methods']) for c in clos]))
        validation['methods'] = {'per_clo': per_clo, 'intersection': inter, 'selected': method}
        if not inter:
            errors.append(_err('no_method_intersection', 'The selected CLOs share no approved assessment method.', per_clo=per_clo))
        elif method not in inter:
            errors.append(_err('method_not_approved', 'The method is outside the intersection of approved methods of the selected CLOs.',
                               method=method, intersection=inter, per_clo=per_clo))
        family = self.method_family(method)
        group = self._group_of_family.get(family) if family else None
        if method in inter and family is None:
            errors.append(_err('unknown_method_family', 'No artifact family is defined for this method.', method=method))
        validation['methods'].update(family=family, rule_group=group)

        # --- semantic profiles ---
        profiles = {}
        for c in clos:
            try:
                p = self.profiles.get_profile(course['course_code'], c['clo_number'])
            except csp.ProfileNotFound:
                errors.append(_err('missing_profile', 'No semantic profile for this CLO.', clo=c['clo_number']))
                continue
            st = self.profiles.staleness(p)
            if st['is_stale'] and not allow_stale:
                errors.append(_err('stale_profile', 'The CLO semantic profile no longer matches the approved CLO wording; re-review is required.',
                                   clo=c['clo_number'], status=st['status']))
            if st['mapping_changed']:
                warnings.append(_err('profile_mapping_changed', 'Approved SO/PI/method mapping changed since the profile was reviewed.', clo=c['clo_number']))
            profiles[str(c['clo_number'])] = (p, st)
            comp = self._bank_components.get((csp.normalize_course_code(course['course_code']), csp.normalize_clo_number(c['clo_number'])))
            if comp and comp['clo_text_fingerprint'] != csp.fingerprint_clo_text(c['clo_text']) and not allow_stale:
                errors.append(_err('stale_component_bank', 'The technical component was authored for different CLO wording; re-review is required.', clo=c['clo_number']))

        # --- SOs and PIs ---
        abet = self.curriculum['abet']
        mapped_sos = sorted({s for c in clos for s in c['mapped_sos']})
        sel_sos = sorted({str(s).upper() for s in sos})
        for s in sel_sos:
            if s not in mapped_sos:
                errors.append(_err('so_not_mapped', 'The SO is not mapped to any selected CLO.', so=s, mapped_sos=mapped_sos))
        sel_pis, dup = [], []
        for p in pis:
            p = str(p).upper()
            (dup if p in sel_pis else sel_pis).append(p)
        sel_pis = sorted(sel_pis)
        for p in dup:
            warnings.append(_err('duplicate_pi_removed', 'Duplicate PI removed.', pi=p))
        if not sel_pis:
            errors.append(_err('no_pi_selected', 'At least one PI must be selected.'))
        pi_links = {}
        for p in sel_pis:
            info = abet['performance_indicators'].get(p)
            if info is None:
                errors.append(_err('unknown_pi', 'PI not defined in CIP.', pi=p))
                continue
            if info['so'] not in sel_sos:
                errors.append(_err('pi_not_in_selected_so', 'The PI belongs to an SO that was not selected.', pi=p, so=info['so'], selected_sos=sel_sos))
            linked = [c for c in clos if p in c['pi_codes'] and info['so'] in c['mapped_sos']]
            if not linked:
                errors.append(_err('pi_not_mapped_to_selected_clo', 'The PI is not mapped (with its SO) to any selected CLO.', pi=p, so=info['so']))
            pi_links[p] = linked
        for s in sel_sos:
            if s in mapped_sos and not any(abet['performance_indicators'].get(p, {}).get('so') == s for p in sel_pis):
                warnings.append(_err('so_without_pi', 'No PI of this SO was selected.', so=s))
        for c in clos:
            if not any(c in links for links in pi_links.values()):
                warnings.append(_err('clo_without_selected_pi', 'No selected PI is linked to this CLO.', clo=c['clo_number']))
        validation['pis'] = [{'pi': p, 'so': abet['performance_indicators'].get(p, {}).get('so'),
                              'linked_clos': [c['clo_number'] for c in pi_links.get(p, [])]} for p in sel_pis]

        # --- QAC rubric and design rules ---
        rules = {}
        for p in sel_pis:
            if p not in abet['performance_indicators'] or not pi_links.get(p) or abet['performance_indicators'][p]['so'] not in sel_sos:
                continue
            if not any(cid.startswith(p + '.') for cid in self._criteria):
                errors.append(_err('no_qac_rubric', 'There is no official QAC rubric for this PI, so no design can be derived.', pi=p))
                continue
            if cls not in ('Individual', 'Group') or family is None or method not in inter:
                continue
            if group is None:
                errors.append(_err('no_rule', 'No assessment-design rule exists for this method family.', pi=p, method=method, family=family, group=None))
                continue
            rule = self._rules.get((p, group))
            if rule is None:
                errors.append(_err('no_rule', 'No assessment-design rule exists for this PI and method family.', pi=p, method=method,
                                   family=family, group=group))
                continue
            if cls not in rule['supported_classifications']:
                errors.append(_err('classification_not_supported', 'This method family does not support the classification for this PI.',
                                   pi=p, classification=cls, supported=rule['supported_classifications']))
                continue
            rules[p] = rule
        validation['cycle'] = self._cycle(course, sel_sos, warnings)
        if errors:
            return self._rejected(request, errors, warnings, validation)
        return self._build(course, clos, profiles, method, family, group, cls, sel_sos, sel_pis, pi_links, rules, validation, warnings, integration)

    # ------------------------------------------------------------------ pieces
    def _rejected(self, request, errors, warnings, validation=None):
        return {'engine_version': ENGINE_VERSION, 'status': 'rejected', 'request': request, 'errors': errors,
                'warnings': warnings, 'validation': validation or {}}

    def _cycle(self, course, sels, warnings):
        active = self.assessment.get('active_term')
        status = {}
        for ay in self.assessment.get('roadmap', []):
            for sem in ay['semesters']:
                if sem['term'] == active:
                    status = sem['statuses']
        out = {'active_term': active, 'so_status': {}, 'course_selected_for_so': {}}
        for s in sels:
            st = status.get(s)
            sel = self.assessment['so_course_selection'].get(s, [])
            chosen = csp.normalize_course_code(course['course_code']) in [csp.normalize_course_code(c) for c in sel]
            out['so_status'][s] = st
            out['course_selected_for_so'][s] = chosen
            if st != 'A':
                warnings.append(_err('so_not_assessed_in_term', 'The SO is not scheduled for assessment (status A) in the active term.', so=s, term=active, status=st))
            if not chosen:
                warnings.append(_err('course_not_selected_for_so', 'The course is not selected for this SO in the assessment plan.', so=s, course=course['course_code']))
        return out

    # ------------------------------------------------------------------ technical component bank
    def _component(self, course, clo):
        return self._bank_components.get((csp.normalize_course_code(course['course_code']), csp.normalize_clo_number(clo['clo_number'])))

    def _integrated(self, course, a, b):
        key = tuple(sorted((csp.normalize_clo_number(a), csp.normalize_clo_number(b))))
        return (csp.normalize_course_code(course['course_code']), key) in self._integrated_pairs

    def _recommended_groups(self, course, clos):
        """Greedy clique grouping: a CLO is recommended for a part only if it is integrated with every CLO already in it."""
        groups = []
        for c in clos:
            for g in groups:
                if all(self._integrated(course, c['clo_number'], m['clo_number']) for m in g):
                    g.append(c)
                    break
            else:
                groups.append([c])
        return groups

    def _groups(self, course, clos, mode='recommended'):
        if mode == 'integrated':
            return [list(clos)]
        if mode == 'separate':
            return [[c] for c in clos]
        return self._recommended_groups(course, clos)

    @staticmethod
    def _merge_lens(comps):
        keys = []
        for c in comps:
            for k in c['lenses']['values']:
                if k not in keys:
                    keys.append(k)
        merged = {}
        for k in keys:
            vals = []
            for c in comps:
                v = c['lenses']['values'].get(k)
                if v and v not in vals:
                    vals.append(v)
            merged[k] = '; '.join(vals)
        return merged

    def _artifact_phrase(self, course, group, comps):
        if len(group) == 1:
            return comps[0]['lenses']['values']['artifact'] if comps[0] else 'the work for this CLO'
        key = (csp.normalize_course_code(course['course_code']), tuple(sorted(csp.normalize_clo_number(c['clo_number']) for c in group)))
        if key in self._integration_artifacts:
            return self._integration_artifacts[key]
        return ' and '.join(c['lenses']['values']['artifact'] for c in comps if c) or 'the combined work'

    @staticmethod
    def _tidy(text):
        text = re.sub(r'\s+([,.;:)])', r'\1', text)
        return re.sub(r'  +', ' ', text).strip()

    def _fill(self, text, lens, artifact, n):
        """Student text: example clauses are removed (they become structured considerations)."""
        text = EG_RE.sub('', text)
        text = text.replace('{artifact}', artifact).replace('{n}', str(n))
        text = re.sub(r'\{([a-z_]+)\}', lambda m: lens.get(m.group(1)) or 'the subject of the selected CLO', text)
        return self._tidy(text)

    def _considerations(self, text, group, comps):
        """Optional technical considerations (the old '(for example ...)' clauses) as a structured field."""
        out = []
        for key in EG_RE.findall(text):
            items = []
            for clo, comp in zip(group, comps):
                v = comp['lenses']['values'].get(key) if comp else None
                if v and v not in [i['text'] for i in items]:
                    items.append({'clo': clo['clo_number'], 'text': v})
            if items:
                out.append({'topic': key, 'label': self._bank['lens_labels'].get(key, key), 'optional': True, 'items': items})
        return out

    def _plan_part(self, n, course, group, comps, family, method_group, cls, sel_pis, pi_links, rules, profiles):
        exam = method_group == 'exam'
        clo_nums = [c['clo_number'] for c in group]
        needed = {}
        for p in sel_pis:
            if any(c in group for c in pi_links[p]):
                for comp in rules[p]['components']:
                    needed[comp['evidence_key']] = comp['requirement_status']
        lens = self._merge_lens([c for c in comps if c])
        artifact = self._artifact_phrase(course, group, comps)
        integrated = len(group) > 1
        scenario, seen_slots = [], set()
        if integrated:
            scenario.append(('System', 'SYSTEM_%d' % n, 'the single system or problem for this part, giving %s' % artifact))
        for comp in comps:
            for slot in (comp['scenario_slots'] if comp else []):
                if slot.get('subject') and integrated:
                    continue
                if slot['id'] in seen_slots:
                    continue
                seen_slots.add(slot['id'])
                scenario.append((slot['label'], '%s_%d' % (slot['id'], n), slot['description']))
        scenario_text = ' '.join('%s: [[%s: %s]].' % (label, pid, desc) for label, pid, desc in scenario)
        steps = []
        for clo, comp in zip(group, comps):
            if comp is None:
                continue
            for s in comp['core_steps']:
                if exam and not s.get('exam_ok'):
                    continue
                steps.append(dict(s, source='core', clo=clo['clo_number'], component_id=comp['component_id']))
        covered = set()
        for s in steps:
            covered |= set(s['covers']) & set(needed)
        cand = [dict(s, source='skeleton', clo=None, component_id=None) for s in self._bank['step_families']
                if set(s['covers']) & set(needed) and (not exam or s.get('exam_ok'))]
        for s in sorted(cand, key=lambda x: (x['order'], x['step_id'])):
            req_gain = {k for k in s['covers'] if needed.get(k) == 'required'} - covered
            opt_gain = {k for k in s['covers'] if needed.get(k) == 'optional_guidance'} - covered
            if s.get('optional'):
                if opt_gain and not exam:
                    steps.append(s)
            elif req_gain:
                steps.append(s)
                covered |= set(s['covers']) & set(needed)
        by_id = {s['step_id']: s for s in steps if s['source'] == 'skeleton'}
        for s in list(steps):
            for aid, atext in (s.get('absorbs') or {}).items():
                if s['source'] == 'skeleton' and aid in by_id and by_id[aid] in steps and not by_id[aid].get('optional'):
                    s['text'] = atext
                    s['covers'] = sorted(set(s['covers']) | set(by_id[aid]['covers']))
                    s['absorbed'] = sorted(set(s.get('absorbed', [])) | {aid})
                    steps.remove(by_id[aid])
        steps.sort(key=lambda x: (x['order'] // 10, x.get('clo') or 0, x['order'], x['step_id']))
        covered = set()
        for s in steps:
            if not s.get('optional'):
                covered |= set(s['covers']) & set(needed)
        questions = []
        for s in steps:
            keys = sorted(set(s['covers']) & set(needed)) if s['source'] == 'skeleton' else sorted(set(s['covers']) & set(needed))
            pis = sorted({k.split('.')[0] for k in keys})
            if s['source'] == 'core':
                clos_q = [s['clo']]
            else:
                clos_q = sorted({c['clo_number'] for c in group for p in pis if c in pi_links[p]}) or clo_nums
            qlens = dict(lens)
            comp_of = next((cp for clo, cp in zip(group, comps) if cp and s['source'] == 'core' and clo['clo_number'] == s['clo']), None)
            qlens['subject_ref'] = (comp_of['integrated_ref'] if integrated else comp_of['subject_ref']) if comp_of else 'the work for this CLO'
            questions.append({'text': self._fill(s['text'], qlens, artifact, n), 'source_step': s['step_id'], 'kind': s['source'],
                              'optional': bool(s.get('optional')), 'covers': keys, 'pis': pis, 'clos': clos_q,
                              'deliverable': s.get('artifact'), 'component_id': s.get('component_id'), 'absorbed_steps': s.get('absorbed', []),
                              'task_group': s.get('task_group') or 'solve', 'order': s['order'],
                              'considerations': self._considerations(s['text'] + ' ' + ' '.join((s.get('absorbs') or {}).values()) if s.get('absorbed') else s['text'], group, comps)})
        uncovered = sorted(k for k, st in needed.items() if st == 'required' and k not in covered)
        return {'index': n, 'group': group, 'comps': comps, 'needed': needed, 'lens': lens, 'artifact': artifact, 'scenario': scenario_text,
                'questions': questions, 'uncovered': uncovered}

    # ------------------------------------------------------------------ assembly
    def _build(self, course, clos, profiles, method, family, group, cls, sel_sos, sel_pis, pi_links, rules, validation, warnings, integration='recommended'):
        academic = []
        recommended = self._recommended_groups(course, clos)
        groups = self._groups(course, clos, integration)
        if integration != 'recommended':
            rec_set = sorted(sorted(csp.normalize_clo_number(c['clo_number']) for c in g) for g in recommended)
            used_set = sorted(sorted(csp.normalize_clo_number(c['clo_number']) for c in g) for g in groups)
            if rec_set != used_set:
                warnings.append(_err('integration_differs_from_recommendation', 'The requested integration differs from the engine\'s optional recommendation; the instructor\'s choice is honoured.',
                                     requested=integration, recommended=[[c['clo_number'] for c in g] for g in recommended]))
        plans = []
        for gi, g in enumerate(groups, 1):
            comps = [self._component(course, c) for c in g]
            for c, comp in zip(g, comps):
                if comp is None:
                    warnings.append(_err('no_technical_component', 'No technical component in the bank for this CLO; its task stem is built from the CLO wording only.', clo=c['clo_number']))
                elif family not in comp['compatible_method_families']:
                    warnings.append(_err('method_not_natural_for_component', 'The bank does not list this method family as compatible with the CLO\'s technical component.',
                                         clo=c['clo_number'], family=family))
            plans.append(self._plan_part(gi, course, g, comps, family, group, cls, sel_pis, pi_links, rules, profiles))
        placeholders = {}

        def note_ph(text, where):
            for m in PLACEHOLDER_RE.finditer(text):
                ph = placeholders.setdefault(m.group(1), {'id': m.group(1), 'description': m.group(2), 'used_in': [], 'required': True})
                if where not in ph['used_in']:
                    ph['used_in'].append(where)

        # --- tasks (logical groups of questions), numbering, fallbacks
        t_no = 0
        e_no = 0
        parts, question_trace, evidence_cov = [], [], {}
        rule_comp = {c['evidence_key']: (rules[p], c) for p in sel_pis for c in rules[p]['components']}
        fallback_keys = []
        for plan in plans:
            part_id = chr(64 + plan['index'])
            grp = plan['group']
            part = {'part_id': part_id, 'title': ' and '.join(c['short_title'] for c in plan['comps'] if c) or 'CLO-based tasks',
                    'clos': [c['clo_number'] for c in grp], 'integration': None, 'tasks': [], 'optional_questions': []}
            part['scenario'] = plan['scenario']
            note_ph(plan['scenario'], 'part:' + part_id)
            if len(grp) > 1:
                names_ = {csp.normalize_clo_number(c['clo_number']) for c in grp}
                just = [p['justification'] for p in self._bank['integration']['integrated_pairs']
                        if csp.normalize_course_code(p['course_code']) == csp.normalize_course_code(course['course_code'])
                        and {csp.normalize_clo_number(x) for x in p['clos']} <= names_]
                all_pairs = all(self._integrated(course, a['clo_number'], b['clo_number']) for i, a in enumerate(grp) for b in grp[i + 1:])
                part['integration'] = {'integrated': True, 'shared_subject': plan['artifact'], 'justification': just,
                                       'recommended_by_bank': all_pairs, 'optional': True}
                if not all_pairs:
                    warnings.append(_err('integration_not_recommended', 'Not every CLO pair in this part is listed as naturally related; the shared subject is the instructor\'s choice.',
                                         part=part_id, clos=[c['clo_number'] for c in grp]))
            else:
                part['integration'] = {'integrated': False}
            by_group = {}
            for q in plan['questions']:
                if q['optional']:
                    e_no += 1
                    q.update(q_id='E%d' % e_no, task_id=None)
                else:
                    by_group.setdefault(q['task_group'], []).append(q)
            ordered = sorted(by_group.items(), key=lambda kv: (self._task_groups[kv[0]]['order'], min(x['order'] for x in kv[1])))
            for gid, qs in ordered:
                t_no += 1
                task = {'task_id': 'T%d' % t_no, 'group': gid, 'title': self._task_groups[gid]['title'], 'questions': []}
                for i, q in enumerate(sorted(qs, key=lambda x: (x['order'], x.get('source_step') or ''))):
                    q.update(q_id=task['task_id'] if len(qs) == 1 else '%s.%s' % (task['task_id'], chr(97 + i)), task_id=task['task_id'])
                    task['questions'].append(q)
                part['tasks'].append(task)
            if plan['uncovered']:
                t_no += 1
                subs = []
                for k in plan['uncovered']:
                    rule, comp = rule_comp[k]
                    subs.append(comp['statement_template'].replace('{work}', plan['artifact']))
                task = {'task_id': 'T%d' % t_no, 'group': 'additional', 'title': 'Additional required evidence', 'questions': []}
                for i, (k, t) in enumerate(zip(plan['uncovered'], subs)):
                    q = {'text': t, 'source_step': None, 'kind': 'generic_fallback', 'optional': False, 'covers': [k], 'pis': [k.split('.')[0]],
                         'clos': sorted({c['clo_number'] for c in grp if c in pi_links[k.split('.')[0]]}) or [c['clo_number'] for c in grp],
                         'deliverable': 'additional evidence', 'component_id': None, 'absorbed_steps': [], 'considerations': [],
                         'q_id': task['task_id'] if len(subs) == 1 else '%s.%s' % (task['task_id'], chr(97 + i)), 'task_id': task['task_id']}
                    task['questions'].append(q)
                    fallback_keys.append(k)
                    warnings.append(_err('generic_fallback_used', 'No technical step in the component bank carries this evidence; a generic rule statement was used.',
                                         evidence_key=k, part=part_id))
                part['tasks'].append(task)
            all_q = [q for t in part['tasks'] for q in t['questions']] + [q for q in plan['questions'] if q['optional']]
            for q in all_q:
                q['part_id'] = part_id
                note_ph(q['text'], q['q_id'])
                public = {k: q[k] for k in ('q_id', 'text', 'optional', 'deliverable', 'considerations')}
                if q['optional']:
                    part['optional_questions'].append(public)
                else:
                    t = next(t for t in part['tasks'] if t['task_id'] == q['task_id'])
                    t.setdefault('public', []).append(public)
                question_trace.append({'q_id': q['q_id'], 'task_id': q['task_id'], 'part_id': part_id, 'kind': q['kind'], 'source_step': q['source_step'],
                                       'optional': q['optional'], 'clos': q['clos'], 'pis': q['pis'],
                                       'criteria': sorted({k.rsplit('.', 1)[0] for k in q['covers']}), 'evidence_keys': q['covers'],
                                       'component_id': q['component_id'], 'absorbed_steps': q['absorbed_steps']})
                for k in q['covers']:
                    evidence_cov.setdefault(k + ('#optional' if q['optional'] else ''), []).append(q['q_id'])
            for t in part['tasks']:
                t['questions'] = t.pop('public')
            parts.append(part)
        # --- group instructions and individual evidence
        policy = self.rules_lib['classification_policy'][cls]
        ie = self.rules_lib['individual_evidence']
        selected_criteria = {cid: p for p in sel_pis for cid in rules[p]['criterion_ids']}
        underlying = {v['criterion_id']: v for p in sel_pis for v in rules[p]['individual_verification']}
        work = "your team's work" if len(plans) == 1 else "your team's work in the relevant part"
        if cls == 'Individual':
            work = 'your work'
        activities = []
        for act in ie['activities']:
            segs = [s for s in act['segments'] if s['criterion_id'] in selected_criteria]
            base_ok = act.get('base_criterion') in selected_criteria if act.get('base_criterion') else False
            if not segs and not base_ok:
                continue
            romans = ['i', 'ii', 'iii', 'iv', 'v', 'vi']
            items = ['(%s) %s' % (romans[i], s['text']) for i, s in enumerate(segs)]
            prompt = act['base'].replace('{work}', work) + '.' + ((' Include ' + '; '.join(items) + '.') if items else '')
            supports = ([{'criterion_id': act['base_criterion'], 'pi': selected_criteria[act['base_criterion']]}] if base_ok else []) + \
                       [{'criterion_id': s['criterion_id'], 'pi': selected_criteria[s['criterion_id']]} for s in segs]
            activities.append({'activity_id': 'I%d' % (len(activities) + 1), 'kind': act['id'], 'title': act['title'], 'prompt': prompt,
                               'mandatory': cls == 'Group', 'supports': supports,
                               'underlying_qac_derived_prompts': [{'criterion_id': s['criterion_id'], 'prompt': underlying[s['criterion_id']]['prompt_template'].replace('{work}', work)}
                                                                  for s in supports if s['criterion_id'] in underlying]})
        mech = {m['id']: m for m in ie['mechanisms']}
        if cls == 'Group':
            instructions = {'classification': 'Group',
                            'text': [policy['collaboration'], 'Team size: [[TEAM_SIZE: team size]]. Allocation of parts to members: [[PART_ALLOCATION: how identified parts are allocated]].'],
                            'shared_mark_warning': policy['individual_contribution'],
                            'individual_evidence': {'recommended_mechanism': mech['individual_explanation'], 'activities': activities,
                                                    'contribution_record': mech['contribution_record'],
                                                    'alternative_mechanisms': [m for m in ie['mechanisms'] if m['id'] not in ('individual_explanation', 'contribution_record')],
                                                    'note': 'One activity may support several criteria; every supported criterion is listed. The instructor may replace the recommended mechanism by an alternative that still evidences each listed criterion for each student.'}}
            for t in instructions['text']:
                note_ph(t, 'group_instructions')
            for a in activities:
                note_ph(a['prompt'], a['activity_id'])
        else:
            instructions = {'classification': 'Individual', 'text': [policy['evidence_expectation']],
                            'individual_evidence': {'activities': [], 'optional_walkthroughs': [dict(a, mandatory=False) for a in activities]}}
        # --- deliverables
        names = {'design_project': 'Project report with the sections requested above', 'simulation_assignment': 'Report with the submitted model/source files and results',
                 'lab_report': 'Laboratory report', 'written_report': 'Written report', 'homework': 'Completed assignment', 'exam_item': 'Written answers'}
        artifacts = []
        for part in parts:
            for t in part['tasks']:
                for q in t['questions']:
                    if q['deliverable'] and q['deliverable'] not in artifacts:
                        artifacts.append(q['deliverable'])
        per = 'student' if cls == 'Individual' else 'team'
        deliverables = [{'id': 'D1', 'title': names.get(family, 'Submission'), 'per': per, 'contents': artifacts, 'mandatory': True}]
        if cls == 'Group':
            deliverables.append({'id': 'D2', 'title': 'Contribution record (optional; who produced which part)', 'per': 'team', 'contents': [], 'mandatory': False})
            deliverables.append({'id': 'D3', 'title': 'Individual explanation (one per student)', 'per': 'student', 'contents': [a['activity_id'] for a in activities], 'mandatory': True})
        # --- objective and title
        phrases = [c['clo_text'].rstrip('. ') for c in clos]
        phrases = [p[0].lower() + p[1:] for p in phrases]
        objective = 'Demonstrate that you can ' + '; and '.join(phrases) + '.'
        title = '%s: %s' % (method, '; '.join(pt['title'] for pt in parts))
        # --- resources, preconditions, warnings
        resources = self._resources(course, clos, profiles, sel_pis, rules)
        preconditions, seen_pre = [], {}
        for p in sel_pis:
            for pre in rules[p]['preconditions']:
                if pre['template'] in seen_pre:
                    seen_pre[pre['template']]['pis'].append(p)
                else:
                    seen_pre[pre['template']] = {'id': pre['id'], 'text': pre['template'], 'pis': [p]}
                    preconditions.append(seen_pre[pre['template']])
                    note_ph(pre['template'], 'precondition:' + pre['id'])
        for plan in plans:
            for comp in plan['comps']:
                if comp is None:
                    continue
                for t in comp['pi_tensions']:
                    hit = [p for p in t['pis'] if p in sel_pis and any(c['clo_number'] == comp['clo_number'] for c in pi_links[p])]
                    if hit:
                        academic.append({'code': 'verb_pi_tension', 'clo': comp['clo_number'], 'pis': hit, 'message': t['note']})
        for c in clos:
            for u in profiles[str(c['clo_number'])][0]['uncertainties']:
                if u['status'] == 'open':
                    academic.append({'code': 'open_profile_question', 'clo': c['clo_number'], 'message': u['question']})
        # --- evidence table
        evidence = []
        for p in sel_pis:
            rule = rules[p]
            for comp in rule['components']:
                k = comp['evidence_key']
                cov = evidence_cov.get(k, [])
                optional_cov = evidence_cov.get(k + '#optional', [])
                fb = k in fallback_keys
                evidence.append({'evidence_key': k, 'pi': p, 'criterion_id': comp['criterion_id'], 'rule_id': rule['rule_id'],
                                 'requirement_status': comp['requirement_status'], 'official_basis_levels': comp['official_basis_levels'],
                                 'expected_evidence': comp['expected_evidence'],
                                 'covered_by': cov or optional_cov,
                                 'coverage': ('generic_fallback' if fb else ('technical_step' if (cov or optional_cov) else 'not_included')),
                                 'included_in_assessment': bool(cov or optional_cov)})
        required = [e for e in evidence if e['requirement_status'] == 'required']
        coverage = {'required_evidence': len(required), 'covered_required': sum(1 for e in required if e['included_in_assessment']),
                    'uncovered_required': sorted(e['evidence_key'] for e in required if not e['included_in_assessment']),
                    'generic_fallback': sorted(set(fallback_keys)),
                    'optional_guidance_included': sorted(e['evidence_key'] for e in evidence if e['requirement_status'] != 'required' and e['included_in_assessment']),
                    'optional_guidance_not_included': sorted(e['evidence_key'] for e in evidence if e['requirement_status'] != 'required' and not e['included_in_assessment'])}
        qac_ref = self._qac_reference(sel_pis, rules, group)
        for fk in sorted(set(fallback_keys)):
            academic.append({'code': 'generic_fallback_used', 'evidence_key': fk, 'message': 'Technical specialization missing for this evidence; the generic rule statement is used and should be edited by the instructor.'})
        if any(not e['included_in_assessment'] for e in evidence if e['requirement_status'] != 'required'):
            academic.append({'code': 'optional_guidance_available', 'message': 'Some Above-level (optional guidance) evidence is not included; it is not required by the official Meet-level criteria.'})
        qac_questions = [
            {'id': 'QAC-08', 'status': 'open', 'text': 'How QAC intends the Team checklist to apply to a wholly Individual work product, and whether SO1/SO3/SO4 need Group variants, is unresolved.'},
            {'id': 'QAC-13', 'status': 'partially_resolved', 'text': 'How several assessments for one SO are delimited in the Main sheet is undefined; this request describes one assessment.'},
            {'id': 'QAC-LEVEL', 'status': 'open', 'text': 'Required evidence rests on the Meet-level descriptor and the QAC checklist; whether QAC also requires Above-level evidence (marked optional guidance here) is not stated.'},
        ]
        framework = {
            'title': title, 'objective': objective,
            'course_code': course['course_code'], 'method': method, 'classification': cls,
            'parts': parts, 'deliverables': deliverables, 'classification_instructions': instructions,
            'optional_considerations': {'optional': True, 'resources': resources,
                                        'illustrative_examples': [dict(ex, optional=True, clo=comp['clo_number']) for plan in plans for comp in plan['comps'] if comp
                                                                  for ex in self._examples(profiles, comp)]},
            'instructor_placeholders': sorted(placeholders.values(), key=lambda x: x['id']),
        }
        traceability = {
            'pi_to_questions': self._invert(question_trace, 'pis'), 'clo_to_questions': self._invert(question_trace, 'clos'),
            'criterion_to_questions': self._invert(question_trace, 'criteria'),
            'question_to_clos': {q['q_id']: q['clos'] for q in question_trace}, 'question_to_criteria': {q['q_id']: q['criteria'] for q in question_trace},
            'question_to_pis': {q['q_id']: q['pis'] for q in question_trace},
        }
        record = {
            'selected': {'course_code': course['course_code'], 'method': method, 'method_family': family, 'classification': cls,
                         'clos': [{'clo_number': c['clo_number'], 'clo_text': c['clo_text'], 'mapped_sos': c['mapped_sos'],
                                   'profile_id': profiles[str(c['clo_number'])][0]['profile_id'],
                                   'profile_staleness': profiles[str(c['clo_number'])][1]['status'],
                                   'bank_component': (self._component(course, c) or {}).get('component_id')} for c in clos],
                         'sos': sel_sos, 'pis': sel_pis},
            'integration': {'mode': integration,
                            'note': 'The shared-system relationship is an optional recommendation; the instructor may integrate the tasks or keep them separate.',
                            'recommended_parts': [[c['clo_number'] for c in g] for g in recommended],
                            'used_parts': [{'part': pt['part_id'], 'clos': pt['clos'], 'integrated': pt['integration']['integrated'],
                                            'recommended_by_bank': pt['integration'].get('recommended_by_bank', pt['integration']['integrated'] is False),
                                            'justification': pt['integration'].get('justification', [])} for pt in parts]},
            'individual_evidence_trace': ([{'activity_id': a['activity_id'], 'title': a['title'], 'supports': a['supports'],
                                            'underlying_qac_derived_prompts': a['underlying_qac_derived_prompts'], 'mandatory': a['mandatory']} for a in activities]
                                          if True else []),
            'qac_reference': qac_ref,
            'preconditions': preconditions,
            'required_evidence': evidence,
            'question_trace': question_trace,
            'traceability': traceability,
            'coverage': coverage,
            'missing_evidence': {'uncovered_required': coverage['uncovered_required'], 'generic_fallback': coverage['generic_fallback']},
            'academic_warnings': academic,
            'qac_interpretation_questions': qac_questions,
            'instructor_inputs': framework['instructor_placeholders'],
            'main_sheet_links': {ph['id']: _MAIN_SHEET_LINK[ph['id']] for ph in placeholders.values() if ph['id'] in _MAIN_SHEET_LINK},
            'provenance': {'rules': sorted({rules[p]['rule_id'] for p in sel_pis}),
                           'bank_components': sorted({c['component_id'] for pl in plans for c in pl['comps'] if c}),
                           'profiles': [profiles[str(c['clo_number'])][0]['profile_id'] for c in clos]},
        }
        return {'engine_version': ENGINE_VERSION, 'status': 'ok',
                'request': {'course_code': course['course_code'], 'clo_numbers': [c['clo_number'] for c in clos], 'method': method,
                            'classification': cls, 'sos': sel_sos, 'pis': sel_pis},
                'errors': [], 'warnings': warnings, 'validation': validation,
                'instructor_framework': framework, 'requirements_record': record, 'traceability': traceability, 'coverage': coverage}

    @staticmethod
    def _invert(trace, key):
        out = {}
        for q in trace:
            for v in q[key]:
                out.setdefault(v, []).append(q['q_id'])
        return out

    def _examples(self, profiles, comp):
        prof = profiles[str(comp['clo_number'])][0]
        ids = set(comp['profile_example_ids'])
        return [{'id': e['id'], 'text': e['text'], 'basis': e['basis']} for e in prof['optional_examples'] if e['id'] in ids]

    def _qac_reference(self, sel_pis, rules, group):
        out = []
        for p in sel_pis:
            for cid in rules[p]['criterion_ids']:
                r, c = self._criteria[cid]
                ctxs = ('exam_written',) if group == 'exam' else ('team_evidence', 'individual_verification')
                checklist = []
                for cl in c['checklists']:
                    if group == 'exam' and cl['role'] != 'exam':
                        continue
                    for seg in cl['segments']:
                        if seg['context'] in ctxs or seg['context'] == 'unspecified':
                            checklist.append({'context': seg['context'], 'cell': cl['cell'], 'text': seg['text']})
                out.append({'criterion_id': cid, 'pi': p, 'rubric_id': r['rubric_id'], 'template_id': r['template_id'], 'sheet': r['source']['sheet'],
                            'label': c['label'], 'label_cell': c['label_cell'], 'descriptor_cells': [d['cell'] for d in c['descriptors'].values()],
                            'checklist': checklist, 'official_qac_text': True})
        return out

    def _resources(self, course, clos, profiles, sel_pis, rules):
        """Optional resources only; each entry is a read-through reference into an existing CIP library."""
        out = {'standards': {}, 'design_context': {'factors': {}, 'stakeholders': {}}, 'ethical_codes': {}}
        by_ref = {'%s|%s' % (s['organization'], s['identifier']): s for s in self.standards['standards']}
        code_norm = csp.normalize_course_code(course['course_code'])
        for c in clos:
            prof = profiles[str(c['clo_number'])][0]
            for ref in prof['resources']['standards']:
                s = by_ref.get(ref['ref'])
                if s is None:
                    continue
                e = out['standards'].setdefault(ref['ref'], {'ref': ref['ref'], 'title': s['title'], 'access_type': s['accessType'],
                                                              'optional': True, 'reasons': []})
                e['reasons'].append({'clo': c['clo_number'], 'why': ref['why']})
        dc_entry = next((d for d in self.design_context['courses'] if csp.normalize_course_code(d['code']) == code_norm), None)
        for p in sel_pis:
            sup = rules[p]['optional_support']
            if dc_entry:
                for f in dc_entry['factors']:
                    if f['dimension'] in sup['design_context_dimensions']:
                        e = out['design_context']['factors'].setdefault(f['dimension'], {'dimension': f['dimension'], 'entry': f, 'optional': True, 'for_pis': []})
                        e['for_pis'].append(p)
            if sup['ethical_codes']:
                for s in self.standards['standards']:
                    if 'ethic' in (s.get('classification') or '').lower():
                        ref = '%s|%s' % (s['organization'], s['identifier'])
                        e = out['ethical_codes'].setdefault(ref, {'ref': ref, 'title': s['title'], 'optional': True, 'for_pis': [],
                                                                  'associated_with_course_in_library': code_norm in [csp.normalize_course_code(x['courseCode']) for x in s['courses']]})
                        e['for_pis'].append(p)
        # profile-referenced design context (stakeholders / factors chosen for the CLO)
        for c in clos:
            dc = profiles[str(c['clo_number'])][0]['resources']['design_context']
            if dc and dc_entry:
                for f in dc_entry['factors']:
                    if f['dimension'] in dc['factors']:
                        out['design_context']['factors'].setdefault(f['dimension'], {'dimension': f['dimension'], 'entry': f, 'optional': True, 'for_pis': []})
                for s in dc_entry['stakeholders']:
                    if s['name'] in dc['stakeholders']:
                        out['design_context']['stakeholders'].setdefault(s['name'], {'entry': s, 'optional': True, 'for_pis': []})
        return {'optional': True,
                'note': 'Optional supporting resources read from existing CIP libraries; none is a requirement of a CLO, PI or rubric criterion.',
                'standards': [out['standards'][k] for k in sorted(out['standards'])],
                'ethical_codes': [out['ethical_codes'][k] for k in sorted(out['ethical_codes'])],
                'design_context_factors': [out['design_context']['factors'][k] for k in sorted(out['design_context']['factors'])],
                'stakeholders': [out['design_context']['stakeholders'][k] for k in sorted(out['design_context']['stakeholders'])]}


# ---------------------------------------------------------------------- plain-text rendering for review
def render_framework_markdown(r):
    """Output A: the instructor-editable assessment framework (concise student-facing text plus instructor material)."""
    if r['status'] != 'ok':
        return render_rejection(r)
    f = r['instructor_framework']
    L = ['# ' + f['title'], '',
         '*%s • %s • %s assessment*' % (f['course_code'], f['method'], f['classification']), '',
         '## Objective', f['objective'], '']
    considerations = []
    for part in f['parts']:
        L.append('## Part %s — %s' % (part['part_id'], part['title']))
        integ = part['integration']
        if integ['integrated']:
            L.append('*Suggested shared subject (optional recommendation; the instructor may instead keep the tasks separate): %s.*' % integ['shared_subject'])
        elif len(f['parts']) > 1:
            L.append('*This part is independent of the other parts; no common system is required.*')
        L.append('')
        L.append('**Scenario.** ' + part['scenario'])
        L.append('')
        for task in part['tasks']:
            L.append('### %s — %s' % (task['task_id'], task['title']))
            if len(task['questions']) == 1:
                q = task['questions'][0]
                L.append(q['text'])
                if q['considerations']:
                    considerations.append(q)
            else:
                for q in task['questions']:
                    L.append('(%s) %s' % (q['q_id'].split('.')[-1], q['text']))
                    if q['considerations']:
                        considerations.append(q)
            L.append('')
        if part['optional_questions']:
            L.append('### Optional extension questions')
            for q in part['optional_questions']:
                L.append('- **%s.** %s' % (q['q_id'], q['text']))
            L.append('')
    L.append('## Expected deliverables')
    for d in f['deliverables']:
        L.append('- **%s** %s (per %s)%s' % (d['id'], d['title'], d['per'], (': ' + '; '.join(d['contents'])) if d['contents'] and d['id'] == 'D1' else ''))
    L.append('')
    ci = f['classification_instructions']
    L.append('## %s assessment instructions' % ci['classification'])
    for t in ci['text']:
        L.append('- ' + t)
    ie = ci['individual_evidence']
    if ci['classification'] == 'Group':
        L.append('- **' + ci['shared_mark_warning'] + '**')
        L.append('')
        L.append('### Individual explanation (each student)')
        L.append('*Recommended mechanism: %s. %s*' % (ie['recommended_mechanism']['title'], ie['recommended_mechanism']['description']))
        L.append('')
        for a in ie['activities']:
            L.append('- **%s.** %s' % (a['activity_id'], a['prompt']))
    L.append('')
    if considerations:
        L.append('## Instructor considerations (optional; not part of the student text)')
        for q in considerations:
            L.append('- **%s**' % q['q_id'])
            for c in q['considerations']:
                L.append('  - %s: %s' % (c['label'], '; '.join(i['text'] for i in c['items'])))
        L.append('')
    oc = f['optional_considerations']
    res = oc['resources']
    L.append('## Optional standards, contexts and stakeholders (none is a requirement)')
    any_ = False
    for s in res['standards']:
        any_ = True
        L.append('- Standard `%s`: %s' % (s['ref'], s['reasons'][0]['why']))
    for s in res['ethical_codes']:
        any_ = True
        L.append('- Ethical code `%s`%s' % (s['ref'], '' if s['associated_with_course_in_library'] else ' (not associated with this course in the library)'))
    for x in res['design_context_factors']:
        any_ = True
        L.append('- Design context — %s: %s' % (x['dimension'], x['entry']['consideration']))
    for x in res['stakeholders']:
        any_ = True
        L.append('- Stakeholder — %s: %s' % (x['entry']['name'], x['entry']['need']))
    for x in oc['illustrative_examples']:
        any_ = True
        L.append('- Illustrative context (CLO %s): %s' % (x['clo'], x['text']))
    if not any_:
        L.append('- none')
    L.append('')
    L.append('## Instructor-defined placeholders')
    for i in f['instructor_placeholders']:
        L.append('- `%s` — %s' % (i['id'], i['description']))
    return '\n'.join(L) + '\n'


def render_requirements_markdown(r):
    """Output B: requirements, evidence and traceability record (internal; not for students)."""
    if r['status'] != 'ok':
        return render_rejection(r)
    rec = r['requirements_record']
    sel = rec['selected']
    L = ['# Requirements and traceability record', '',
         '| Item | Value |', '|---|---|',
         '| Course / method | %s — %s (family %s) |' % (sel['course_code'], sel['method'], sel['method_family']),
         '| Classification | %s |' % sel['classification'],
         '| SOs / PIs | %s / %s |' % (', '.join(sel['sos']), ', '.join(sel['pis'])),
         '| Approved-method intersection | %s |' % '; '.join(r['validation']['methods']['intersection']), '',
         '## Selected CLOs']
    for c in sel['clos']:
        L.append('- **CLO %s** (%s, bank component %s): %s' % (c['clo_number'], c['profile_id'], c['bank_component'], c['clo_text']))
    integ = rec['integration']
    L += ['', '## Integration (optional recommendation)', '- Mode requested: %s. %s' % (integ['mode'], integ['note']),
          '- Engine recommendation: %s' % '; '.join('[%s]' % ', '.join(str(x) for x in g) for g in integ['recommended_parts'])]
    for u in integ['used_parts']:
        L.append('- Part %s (CLOs %s): %s%s' % (u['part'], ', '.join(str(x) for x in u['clos']), 'integrated' if u['integrated'] else 'separate',
                                                 (' — ' + ' '.join(u['justification'])) if u['justification'] else ''))
    L += ['', '## Applicable QAC rubric criteria (official)']
    for q in rec['qac_reference']:
        L.append('- `%s` %s (%s, sheet "%s")' % (q['criterion_id'], q['label'].strip(), q['rubric_id'], q['sheet']))
    L += ['', '## Required evidence components',
          '| Evidence key | Status | Basis | Expected student evidence | Carried by | Coverage |', '|---|---|---|---|---|---|']
    for e in rec['required_evidence']:
        L.append('| %s | %s | %s | %s | %s | %s |' % (e['evidence_key'], e['requirement_status'], ', '.join(e['official_basis_levels']), e['expected_evidence'],
                                                  ', '.join(e['covered_by']) or '—', e['coverage']))
    L += ['', '## Student task to CLO / PI / criterion mapping',
          '| Question | Task | Kind | CLOs | PIs | Criteria | Evidence keys |', '|---|---|---|---|---|---|---|']
    for q in rec['question_trace']:
        L.append('| %s%s | %s | %s | %s | %s | %s | %s |' % (q['q_id'], ' (optional)' if q['optional'] else '', q['task_id'] or 'optional', q['kind'],
                                                           ', '.join(str(x) for x in q['clos']), ', '.join(q['pis']), ', '.join(q['criteria']), ', '.join(q['evidence_keys'])))
    if rec['individual_evidence_trace']:
        L += ['', '## Individual evidence: activity to criteria',
              '| Activity | Mandatory | Supports (criterion) | Underlying QAC-derived prompts |', '|---|---|---|---|']
        for a in rec['individual_evidence_trace']:
            L.append('| %s %s | %s | %s | %s |' % (a['activity_id'], a['title'], 'yes' if a['mandatory'] else 'optional', ', '.join(s['criterion_id'] for s in a['supports']),
                                                 ' / '.join('%s: %s' % (u['criterion_id'], u['prompt']) for u in a['underlying_qac_derived_prompts'])))
    cov = rec['coverage']
    L += ['', '## Coverage', '- Required evidence components: %d; covered: %d; uncovered: %s' % (cov['required_evidence'], cov['covered_required'], cov['uncovered_required'] or 'none'),
          '- Generic fallback used for: %s' % (', '.join(cov['generic_fallback']) or 'none'),
          '- Optional guidance included: %s; not included: %s' % (', '.join(cov['optional_guidance_included']) or 'none', ', '.join(cov['optional_guidance_not_included']) or 'none')]
    if rec['preconditions']:
        L += ['', '## Preconditions on the set problem']
        for p in rec['preconditions']:
            L.append('- (%s) %s' % (', '.join(p['pis']), p['text']))
    L += ['', '## Academic warnings']
    for w in rec['academic_warnings'] or [{'code': 'none', 'message': 'none'}]:
        L.append('- **%s**%s: %s' % (w['code'], (' CLO %s' % w['clo']) if 'clo' in w else '', w['message']))
    L += ['', '## Unresolved QAC interpretation questions']
    for q in rec['qac_interpretation_questions']:
        L.append('- %s (%s): %s' % (q['id'], q['status'], q['text']))
    if r['warnings']:
        L += ['', '## Engine warnings']
        for w in r['warnings']:
            L.append('- %s: %s %s' % (w['code'], w['message'], json.dumps(w['detail'], ensure_ascii=False)))
    return '\n'.join(L) + '\n'


def render_rejection(r):
    lines = ['# Request rejected', '']
    for e in r['errors']:
        lines.append('- **%s**: %s' % (e['code'], e['message']))
    return '\n'.join(lines) + '\n'


def render_markdown(r):
    if r['status'] != 'ok':
        return render_rejection(r)
    return render_framework_markdown(r) + '\n---\n\n' + render_requirements_markdown(r)
