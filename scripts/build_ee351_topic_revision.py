"""Build the EE 351 topic revision change record and the syllabus page's suggested topic-CLO alignment.

The original topics, CLOs and SO/PI definitions are read from the curriculum as published in release r000000000007
(git commit SOURCE_COMMIT), never retyped, so the before-and-after comparison stays fixed when the curriculum changes.
The draft and proposed topics, alignments, grouping and evidence notes below are the only hand-entered content.
Run: python scripts/build_ee351_topic_revision.py [--check]
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'data' / 'ee351_topic_revision_term_261.json'
SUGGESTIONS = ROOT / 'data' / 'topic_clo_suggestions.json'
SOURCE_COMMIT = '832dbcf'
SOURCE_PATH = 'data/ee_curriculum.json'
COURSE = 'EE 351'

# The instructor's first draft, kept so the changes made in the evidence review stay visible: (title, contact hours).
DRAFT = [
    ('Introduction to Communication Systems and Signal Representations', 6),
    ('Fourier Analysis, Signal Transmission, Filtering, and Bandwidth', 10),
    ('Amplitude Modulation: AM, DSB-SC, SSB, and VSB', 10),
    ('Angle Modulation: FM and PM, Generation, Detection, and Bandwidth', 10),
    ('FM Broadcasting Systems: Stereo Multiplexing, RDS, and Receivers', 10),
    ('Digital Television Broadcasting and Digital Modulation Principles', 8),
    ('Digital Modulation: BPSK, Signal Representation, and Detection', 8),
    ('Noise in Communication Systems and Performance Analysis', 8),
    ('Software-Defined Radio: Communication-System Simulation and Measurement', 10),
    ('SDR Communication-System Design, Implementation, and Verification', 10),
]

# The reviewed proposal. `supported` alignments rest on an assessment, the project brief or a course requirement;
# `suggested` ones are judgement only. `evidence` is (teaching materials, exams and quizzes, laboratory, design project).
PROPOSED = [
    {'title': DRAFT[0][0], 'hours': 8, 'supported': ['1.1'], 'suggested': [],
     'evidence': ('Week 1 (signals, LTI systems, spectra) and Week 2 (communication chain, AM radio example).',
                  'Quiz 1, Quiz 2, Final Q1.', 'None located.', 'Not a project subject.'),
     'why': 'Weeks 1 and 2 serve topics 1 and 2 together, so the pair receives 16 hours.'},
    {'title': DRAFT[1][0], 'hours': 8, 'supported': ['2.1'], 'suggested': ['1.1'],
     'evidence': ('Week 1 (convolution, FFT, frequency domain) and Week 4 (filtering for SSB). No lecture section on channel distortion was identified.',
                  'Quiz 2 (LTI, FFT); Final Q3 (band-pass filter).', 'None located.', 'RDS filter design.'),
     'why': 'Shares Weeks 1 and 2 with topic 1. Less than the draft because no separate unit on transmission and distortion was identified.'},
    {'title': DRAFT[2][0], 'hours': 14, 'supported': ['1.1', '2.2', '2.3', '2.6'], 'suggested': ['2.5'],
     'evidence': ('Weeks 3 and 4; VSB in Week 7; AM visualizer; MATLAB scripts.',
                  'Quiz 1, Quiz 2, Major Exams 1 and 2, Final Q1 to Q3.', 'AM experiment (graded column in the gradebook; sheet not located).', 'Not a project subject.'),
     'why': 'Two full lectures, a laboratory experiment and the largest share of exam questions.'},
    {'title': DRAFT[3][0], 'hours': 10, 'supported': ['1.1', '2.2', '2.3', '2.6'], 'suggested': ['2.5'],
     'evidence': ("Week 6 (FM and PM, spectrum, Carson's rule).",
                  'Major Exams 1 and 2, Final Q4 and Q6.', 'FM experiment (graded column in the gradebook; sheet not located).', 'Deviation and bandwidth of the FM transmitter.'),
     'why': 'One full lecture, a laboratory experiment and repeated exam questions. Unchanged from the draft.'},
    {'title': DRAFT[4][0], 'hours': 10, 'supported': ['1.1', '2.2', '2.3', '2.4', '2.5', '2.6'], 'suggested': ['2.1'],
     'evidence': ('Week 5 (stereo multiplex, RDS, Pluto and Simulink receiver and transmitter).',
                  'Major Exam 2, Final Q5 and Q7.', 'Pluto and Simulink path in Week 5: mono, stereo, RDS.', 'Part I RDS receiver and decoder; Part II FM and RDS transmitter.'),
     'why': 'The longest FM lecture, with laboratory and project work. Unchanged from the draft.'},
    {'title': 'Television Broadcasting: Analog and Digital Television', 'hours': 10, 'supported': ['1.1'], 'suggested': ['2.1', '2.2'],
     'evidence': ('Week 7 (analog television, VSB, 6 MHz channel) and Week 8 (digital television: sampling, compression, broadcasting), with study articles and practice sheets.',
                  'No television question found in the Term 261 papers checked.', 'None located.', 'Not a project subject.'),
     'why': 'Two lectures. The draft title named only digital television and left the analog television lecture without a topic.'},
    {'title': 'Digital Modulation: BPSK, QPSK, QAM, and Signal Detection', 'hours': 6, 'supported': ['1.1'], 'suggested': ['2.3'],
     'evidence': ('Digital Modulation lecture (BPSK, QPSK, QAM, constellations, OFDM), article and practice.',
                  'Final Q1 and Q7.', 'None located.', 'RDS data recovery.'),
     'why': 'One lecture, presented in Week 8, with few exam items. The title now matches the lecture, which goes beyond BPSK.'},
    {'title': DRAFT[7][0], 'hours': 6, 'supported': ['2.1'], 'suggested': ['1.1', '2.3'],
     'evidence': ('Noise and Communication Reliability lecture (SNR, Eb/N0, bit-error rate, Monte Carlo) and MATLAB script.',
                  'Major Exams 1 and 2 (noise in AM and FM); Final Q1, Q6 and Q7.', 'None located.', 'Noise statistics questions in the project submission quiz.'),
     'why': 'One lecture, presented in Week 8. Noise also appears inside the AM and FM topics.'},
    {'title': DRAFT[8][0], 'hours': 8, 'supported': ['2.3', '2.5', '2.6'], 'suggested': ['2.4'],
     'evidence': ('Week 5 SDR receiver slides and the course SDR reference book.',
                  'Final Q8 (Pluto SDR results).', 'Pluto and Simulink path in Week 5.', 'SDR reception and measurements.'),
     'why': 'Part of the SDR laboratory time is already counted in topic 5.'},
    {'title': DRAFT[9][0], 'hours': 10, 'supported': ['2.4', '2.5', '2.6'], 'suggested': ['2.3'],
     'evidence': ('Week 5 transmitter path.',
                  'Term project assessment quiz; Final Q8.', 'None located.', 'Team design, implementation, verification, report, video and demonstration.'),
     'why': 'The design project carries 15% of the course assessment. Unchanged from the draft.'},
]

# Suggested alignment for the topics the active curriculum holds today, in their recorded order (judgement only).
ORIGINAL_ALIGNMENT = [['1.1'], ['1.1'], ['1.1', '2.1'], ['2.1'], ['2.1'], ['1.1', '2.2', '2.3', '2.5', '2.6'],
                      ['1.1', '2.2'], ['1.1', '2.2', '2.3'], ['2.2'], ['1.1', '2.2', '2.3', '2.5', '2.6']]

CLO_NOTES = {
    '1.1': 'Principles and techniques are explained in every theory lecture, including television and digital modulation.',
    '2.1': 'Channel modelling, filtering and bandwidth appear in topics 2 and 8. Distortion itself is weakly evidenced.',
    '2.2': 'AM and FM analysis, demodulation, multiplexing and reception: topics 3 to 5.',
    '2.3': 'Simulation and laboratory measurement: the AM, FM and SDR experiments and the project verification.',
    '2.4': 'The design project requires an SDR FM and RDS transmitter and receiver meeting stated requirements and standards.',
    '2.5': 'Teamwork belongs to laboratory and project work as a whole, not to one topic. Lab teamwork is suggested; project teamwork is in the brief.',
    '2.6': 'Written and oral communication runs through weekly lab reports, the project report, demonstration and video.',
}

# Reading of the topic titles used to show where the hours moved: (area, original topic numbers, proposed topic numbers).
GROUPS = [
    ('Foundations, signals, Fourier analysis and transmission', [1, 2, 3, 4, 5], [1, 2]),
    ('Amplitude modulation', [6, 7, 8], [3]),
    ('Angle modulation, broadcasting and receivers', [9, 10], [4, 5]),
    ('Television, digital modulation and noise', [], [6, 7, 8]),
    ('Software-defined radio: measurement, design and verification', [], [9, 10]),
]

RATIONALE = [
    'CLOs 2.3 to 2.6 require simulation and SDR measurements, a designed SDR system, teamwork and technical communication. No original topic names software-defined radio, laboratory work or a design project.',
    'The course teaches FM broadcasting with stereo and RDS, analog and digital television, digital modulation and noise. The original topics name none of these.',
    'Every original topic carries 9 contact hours, and topics 2 to 5 overlap on signals, Fourier analysis and transmission.',
    'The title of original topic 10 begins "False true,", which is an error in the recorded text.',
]

SOURCES = [
    'Teaching materials: the EMXplore Teaching repository, communication-systems (Weeks 1 to 8, Digital Modulation, Noise and Communication Reliability, AM visualizer, MATLAB scripts).',
    'Week 8 comprised three presentations: digital television, digital modulation and noise analysis (instructor statement).',
    'Assessments: Term 261 quizzes, major exams, final examination, project brief and submission quizzes. Student work was not used.',
    'Laboratory: the Week 5 Pluto and Simulink slides and the AM and FM experiment columns of the Term 261 gradebook. Laboratory sheets were not located, which does not mean the work was not done.',
    'Lecture presence shows that material was prepared, not how many hours it took. The proposed hours are a judgement from the material, accepted by the course instructor; they are not an attendance or timetable record.',
]

# Kept apart from the topic revision: nothing here is part of it or applied.
RELATED_CHANGES = [
    'Course description (separate change, not applied): it covers analog continuous-wave modulation only. A sentence such as "The course also introduces analog and digital television, digital modulation, noise effects, and software-defined-radio design" would match the proposed topics.',
    'CLO wording and CLO-SO-PI mappings: no change proposed.',
]

DECISIONS = [
    'Record the College Curriculum Committee minute and approval date; neither is recorded here.',
    'Television was taught but no Term 261 assessment on it was found. Decide whether it should be assessed.',
    'Channel distortion is named in CLO 2.1 but was not identified in the lectures checked.',
    'Laboratory sheets for the AM and FM experiments are needed to confirm the CLO 2.3, 2.5 and 2.6 alignments of topics 3 and 4.',
    'The Term 261 syllabus, the teaching website and the final examination use earlier CLO numbering or wording. Align them next term.',
    'Check overlap of topics 6 to 8 with the elective EE 424 Digital Communications.',
    'The CLO records carry their own open confirmations (teaching and assessment methods for CLOs 2.1 and 2.5; PI52, PI61 and PI11/PI13 choices).',
]


def build():
    raw = subprocess.run(['git', 'show', f'{SOURCE_COMMIT}:{SOURCE_PATH}'], cwd=ROOT, check=True, capture_output=True).stdout
    data = json.loads(raw.decode('utf-8-sig'))
    course = next(c for c in data['curriculum']['courses'] if c['course_code'] == COURSE)
    pis = data['abet']['performance_indicators']
    original = course['course_topics']
    proposed = [{'topic_number': i + 1, 'topic_title': t['title'], 'contact_hours': t['hours'],
                 'supported_clos': t['supported'], 'suggested_clos': t['suggested'], 'justification': t['why'],
                 'evidence': dict(zip(('materials', 'assessed', 'laboratory', 'project'), t['evidence']))}
                for i, t in enumerate(PROPOSED)]
    known = {f"{c['clo_number']:.1f}" for c in course['clos']}
    for t in proposed:
        both = t['supported_clos'] + t['suggested_clos']
        assert set(both) <= known and len(both) == len(set(both)), f"bad alignment on topic {t['topic_number']}"
    assert known == set(CLO_NOTES) == {c for t in proposed for c in t['supported_clos']}, 'every CLO needs a supported topic'
    assert sum(t['contact_hours'] for t in proposed) == sum(h for _, h in DRAFT) == course['total_topic_contact_hours'] == 90
    for side, rows in (('original', original), ('proposed', proposed)):
        used = [n for g in GROUPS for n in g[1 if side == 'original' else 2]]
        assert sorted(used) == [t['topic_number'] for t in rows], f'{side} topics must appear in exactly one group'
    record = {
        'schema': 'cip-course-topic-revision',
        'schema_version': 2,
        'title': 'EE351 — Course Topics and CLO Alignment Revision (Term 261)',
        'course_code': COURSE,
        'course_title': course['course_title'],
        'term': '261',
        'status': {'state': 'Approved', 'approved': True, 'basis': "Course instructor's direction, 13 December 2026",
                   'note': 'Treated as approved on the direction of the course instructor, and applied to the active curriculum. No committee minute or approval date is recorded.'},
        'source': {'release': 'r000000000007', 'commit': SOURCE_COMMIT, 'path': SOURCE_PATH,
                   'sha256_lf': hashlib.sha256(raw.replace(b'\r\n', b'\n')).hexdigest()},
        'original_topics': original,
        'draft_topics': [{'topic_number': i + 1, 'topic_title': t, 'contact_hours': h} for i, (t, h) in enumerate(DRAFT)],
        'proposed_topics': proposed,
        'hour_groups': [{'area': a, 'original': o, 'proposed': p} for a, o, p in GROUPS],
        'clos': [{key: clo[key] for key in ('clo_number', 'nqf_domain', 'clo_text', 'mapped_sos', 'pi_codes')} for clo in course['clos']],
        'performance_indicators': {code: pis[code] for clo in course['clos'] for code in clo['pi_codes']},
        'clo_notes': CLO_NOTES,
        'changed_fields': [
            {'field': 'course_topics', 'change': f'{len(original)} topics replaced by {len(proposed)} revised topics with new titles and contact-hour allocation'}],
        'unchanged_fields': ['total_topic_contact_hours', 'clos (wording, NQF domains, SO and PI mappings, teaching strategies, assessment methods)',
                             'pi_levels', 'course_description', 'course_objectives', 'credit_hours', 'prerequisites', 'corequisites',
                             'textbooks', 'references'],
        'rationale': RATIONALE,
        'sources': SOURCES,
        'related_changes': RELATED_CHANGES,
        'outstanding_decisions': DECISIONS,
    }
    # Initial CLO ticks for the syllabus page, for today's topics and for the proposed ones, matched by exact title.
    assert len(ORIGINAL_ALIGNMENT) == len(original)
    pairs = [(t['topic_title'], c) for t, c in zip(original, ORIGINAL_ALIGNMENT)]
    pairs += [(t['topic_title'], sorted(t['supported_clos'] + t['suggested_clos'])) for t in proposed]
    suggestions = {
        'schema': 'cip-topic-clo-suggestions', 'schema_version': 1,
        'note': 'Suggested topic-CLO alignment for instructors to edit. Not an approved curriculum mapping.',
        'courses': {COURSE: {
            'clos': {f"{c['clo_number']:.1f}": c['clo_text'] for c in course['clos']},
            'topics': [{'title': title, 'clos': clos} for title, clos in dict(pairs).items()]}},
    }
    return record, suggestions


def main():
    record, suggestions = build()
    for target, content in ((OUTPUT, record), (SUGGESTIONS, suggestions)):
        text = json.dumps(content, ensure_ascii=False, indent=2) + '\n'
        if '--check' in sys.argv:
            assert target.read_text(encoding='utf-8') == text, f'{target.name} is out of date'
            print(f'{target.name} is up to date')
        else:
            target.write_text(text, encoding='utf-8', newline='\n')
            print(f'wrote {target.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
