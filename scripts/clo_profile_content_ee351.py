"""Authored semantic content for the EE 351 (Communication Systems) CLO profiles.

Same schema and the same three strictly separate layers as the EE 322 profiles (clo_profile_content.py):
  explicit        - phrases that literally occur in the approved CLO text (spans are computed and verified);
  interpretation  - reasoned reading of the explicit content, each item tied to explicit ids;
  examples        - optional contexts an instructor MAY use; never CLO requirements.
Everything in `interpretation`, `examples` and `uncertainties` is a proposal for academic review. Unlike the EE 322
profiles, no reviewer-supplied interpretation principles exist for EE 351, so every question that the wording leaves
open stays OPEN; nothing here is "resolved by principle".

course_topic correspondence: (topic number, None) - the basis text is derived from the approved topic title.
"""

CLO_CONTENT = {
    '1.1': {
        'verbs': [('v1', 'Explain')],
        'objects': [('o1', 'modulation and demodulation techniques', 'object')],
        'aspects': [],
        'enumerations': [],
        'contexts': [('t1', 'time- and frequency-domain representations', 'representation_domain')],
        'conditions': [],
        'not_stated': [
            'No particular modulation or demodulation technique (amplitude, angle, pulse, analog or digital) is named.',
            'No derivation, calculation or numerical result is mentioned.',
            'The wording does not say whether both representations must appear in every explanation of every technique.',
            'No software, instrument or measurement is mentioned.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Understand (revised Bloom): the verb "Explain" asks for a reasoned account of how modulation and demodulation work, not recall or construction.', ['v1'], 'high'),
            ('i2', 'expected_capability', 'The student can explain how a message signal is carried by a modulated signal and how the message is recovered by demodulation, using time-domain and frequency-domain representations in the explanation.', ['v1', 'o1', 't1'], 'medium'),
            ('i3', 'scope', 'The wording names no particular modulation or demodulation technique, so none is made compulsory; the techniques explained are set by the assessment context. The two representations are the means of explanation that the CLO names; no separate derivation or calculation is assumed.', ['o1', 't1'], 'medium'),
        ],
        'topics': [(3, None), (6, None), (7, None), (8, None), (10, None)],
        'examples': [
            ('x1', 'scenario', 'A single-tone message amplitude-modulated onto a carrier, with the waveform and the spectrum shown side by side (course topic 6 covers amplitude modulation).', {'type': 'course_topic', 'ref': 6}),
            ('x2', 'scenario', 'Demodulation of a double-sideband suppressed-carrier signal by multiplication with a local carrier followed by low-pass filtering, explained in both domains (course topic 7).', {'type': 'course_topic', 'ref': 7}),
            ('x3', 'scenario', 'An angle-modulated signal compared with its message in the time and frequency domains (course topic 10 covers angle-modulated waves).', {'type': 'course_topic', 'ref': 10}),
        ],
        'resources': {'standards': [('ITU-R|BS.450-4', 'Optional resource. Library teaching use: FM deviation and pre-emphasis taken from a real broadcast specification; relevant only if FM is the technique chosen.')],
                      'design_context': None},
        'uncertainties': [
            ('u1', 'Techniques in scope', 'Which modulation and demodulation techniques are expected (for example amplitude modulation variants, angle modulation, others)? The CLO names none.'),
            ('u2', 'Use of both representations', 'Must every explanation use both the time-domain and the frequency-domain representation, or may the choice be made per technique by the assessment context?'),
        ],
    },
    '2.1': {
        'verbs': [('v1', 'Formulate')],
        'objects': [('o1', 'mathematical models', 'object'), ('o2', 'signal transmission', 'subject'), ('o3', 'channels', 'channel')],
        'aspects': [],
        'enumerations': [],
        'contexts': [],
        'conditions': [('c1', 'various', 'quantity_qualifier')],
        'not_stated': [
            'No channel type (for example distorting, noisy, attenuating, band-limited or fading) is named.',
            'No signal type (analog or digital) and no modulation technique is named.',
            'The wording does not say that the models are to be solved, simulated or validated.',
            'No mathematical formalism or software is named.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Apply/Create (revised Bloom): "Formulate" asks the student to construct a mathematical description of the transmission, not to recall one.', ['v1'], 'medium'),
            ('i2', 'expected_capability', 'The student can write mathematical relationships (for example equations, transfer functions or block-level models) that relate the transmitted signal to the signal that emerges from a channel, for more than one kind of channel.', ['v1', 'o1', 'o2', 'o3', 'c1'], 'medium'),
            ('i3', 'scope', 'The channels are not enumerated and no channel type is compulsory; which channels, signals and level of model detail are used is set by the assessment context. Solving, simulating or validating the model is not assumed.', ['o1', 'o3', 'c1'], 'medium'),
        ],
        'topics': [(1, None), (4, None), (5, None)],
        'examples': [
            ('x1', 'scenario', 'A linear time-invariant channel represented by a transfer function or an impulse response acting on the transmitted signal (course topic 5 covers signal transmission and distortion).', {'type': 'course_topic', 'ref': 5}),
            ('x2', 'scenario', 'A channel that adds noise to the transmitted signal, written as received signal equal to transmitted signal plus noise.', {'type': 'common_practice', 'ref': None}),
            ('x3', 'scenario', 'A channel of limited bandwidth modelled as an ideal or a practical filter (course topic 5 compares ideal and practical filters).', {'type': 'course_topic', 'ref': 5}),
        ],
        'resources': {'standards': [('ITU-R|P.525-5', 'Optional resource. Library teaching use: free-space attenuation in link-budget examples; relevant only if a free-space radio channel is chosen.')],
                      'design_context': None},
        'uncertainties': [
            ('u1', 'Channel types', 'Which channels are expected (for example distortion-only, noisy or attenuating)? "Various" is not defined.'),
            ('u2', 'Deterministic or random models', 'Is a deterministic model sufficient, or are models that include random (noise) terms expected?'),
        ],
    },
    '2.2': {
        'verbs': [('v1', 'Solve')],
        'objects': [('o1', 'communication system problems', 'object'), ('o2', 'system parameters', 'given_input'), ('o3', 'requirements', 'given_input')],
        'aspects': [],
        'enumerations': [('e1', 'and', ['o2', 'o3'], None)],
        'contexts': [],
        'conditions': [('c1', 'specified', 'given_data')],
        'not_stated': [
            'No communication system (analog, digital, wired, wireless) and no modulation technique is named.',
            'No solution method (analytical, computational or experimental) and no tool is named.',
            'No particular system parameter (bandwidth, frequency, power, noise level) and no requirement is named.',
            'The wording does not say whether numerical answers are required.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Apply (revised Bloom): "Solve" asks the student to carry a problem through to a result from given data.', ['v1'], 'high'),
            ('i2', 'expected_capability', 'The student can work from the given system parameters and requirements to a solution of a communication-system problem.', ['v1', 'o1', 'o2', 'o3', 'c1'], 'medium'),
            ('i3', 'scope', 'No particular system, parameter, requirement or solution method is made compulsory; they are set by the assessment context.', ['o1', 'o2', 'o3'], 'medium'),
        ],
        'topics': [(5, None), (6, None), (9, None), (10, None)],
        'examples': [
            ('x1', 'scenario', 'The bandwidth and power of an amplitude-modulated signal obtained from the message bandwidth and the modulation parameters (course topics 6 and 8 cover amplitude modulation).', {'type': 'course_topic', 'ref': 6}),
            ('x2', 'scenario', 'The bandwidth of an angle-modulated wave obtained from the frequency deviation and the message bandwidth (course topic 10).', {'type': 'course_topic', 'ref': 10}),
            ('x3', 'scenario', 'The choice of intermediate and image frequencies for a superheterodyne receiver that must cover a stated band (course topic 9 covers the superheterodyne receiver).', {'type': 'course_topic', 'ref': 9}),
        ],
        'resources': {'standards': [], 'design_context': None},
        'uncertainties': [
            ('u1', 'Method of solution', 'Are the problems expected to be solved analytically only, or may they require simulation or measurement? The CLO states no method.'),
        ],
    },
    '2.3': {
        'verbs': [('v1', 'Evaluate')],
        'objects': [('o1', 'channel effects', 'object'), ('o2', 'communication system performance', 'performance_measure'),
                    ('o3', 'analytical', 'method'), ('o4', 'simulation methods', 'method')],
        'aspects': [],
        'enumerations': [('e1', 'and', ['o3', 'o4'], None)],
        'contexts': [],
        'conditions': [('c1', 'various', 'quantity_qualifier')],
        'not_stated': [
            'No particular channel effect (for example noise, distortion, attenuation, fading or interference) is named.',
            'No performance measure (for example bandwidth, signal-to-noise ratio or error rate) is named.',
            'No analytical technique and no simulation tool or language is named.',
            'The wording does not say whether every channel effect must be evaluated by both kinds of method.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Evaluate (revised Bloom): "Evaluate" asks for a judgement of how much each effect changes system performance, supported by evidence, not only a description.', ['v1'], 'high'),
            ('i2', 'expected_capability', 'The student can judge how channel effects change the performance of a communication system, using analytical methods and simulation methods, which the CLO joins with "and".', ['v1', 'o1', 'o2', 'o3', 'o4', 'e1'], 'medium'),
            ('i3', 'scope', 'No particular channel effect, performance measure, analytical technique or simulation tool is made compulsory; they are set by the assessment context.', ['o1', 'o2', 'c1'], 'medium'),
        ],
        'topics': [(1, None), (5, None)],
        'examples': [
            ('x1', 'scenario', 'The effect of additive noise on the output signal quality of a demodulated signal, obtained analytically and compared with a simulated result.', {'type': 'common_practice', 'ref': None}),
            ('x2', 'scenario', 'The effect of channel distortion or limited bandwidth on a modulated signal (course topic 5 covers signal distortion and practical filters).', {'type': 'course_topic', 'ref': 5}),
            ('x3', 'scenario', 'A free-space link in which attenuation is calculated and the effect on received power is judged.', {'type': 'standard', 'ref': 'ITU-R|P.525-5'}),
        ],
        'resources': {'standards': [('ITU-R|P.525-5', 'Optional resource. Library teaching use: free-space attenuation in link-budget examples; relevant only if a free-space radio channel is chosen.')],
                      'design_context': None},
        'uncertainties': [
            ('u1', 'Both kinds of method', 'Must each evaluation use both analytical and simulation methods, or may different effects be evaluated by different methods within one assessment?'),
            ('u2', 'Performance measure', 'Which performance measures are expected? The CLO names none.'),
        ],
    },
    '2.4': {
        'verbs': [('v1', 'Apply'), ('v2', 'evaluate')],
        'objects': [('o1', 'modulation techniques', 'object'), ('o2', 'characteristics', 'evaluated_property'),
                    ('o3', 'analytical', 'method'), ('o4', 'simulation', 'method'), ('o5', 'laboratory methods', 'method')],
        'aspects': [],
        'enumerations': [('e1', ', or', ['o3', 'o4', 'o5'], None)],
        'contexts': [],
        'conditions': [('c1', 'various', 'quantity_qualifier')],
        'not_stated': [
            'No particular modulation technique is named.',
            'No characteristic (for example bandwidth, power efficiency or noise behaviour) is named.',
            'No equipment, software or measurement procedure is named.',
            'The wording does not say how many of the three kinds of method are expected.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Apply and Evaluate (revised Bloom): "Apply" asks for use of the modulation techniques and "evaluate" for judging their characteristics.', ['v1', 'v2'], 'medium'),
            ('i2', 'expected_capability', 'The student can use various modulation techniques and judge their characteristics, with the evidence coming from analytical, simulation or laboratory methods.', ['v1', 'v2', 'o1', 'o2', 'o3', 'o4', 'o5', 'c1'], 'medium'),
            ('i3', 'scope', 'The wording joins the methods with "or": no single method is made compulsory, and no technique or characteristic is named.', ['e1', 'o1', 'o2'], 'medium'),
        ],
        'topics': [(6, None), (7, None), (8, None), (10, None)],
        'examples': [
            ('x1', 'scenario', 'The modulation index and bandwidth of an amplitude-modulated signal determined from a simulated or measured spectrum (course topic 6).', {'type': 'course_topic', 'ref': 6}),
            ('x2', 'scenario', 'An amplitude-modulated and an angle-modulated signal carrying the same message, compared in bandwidth (course topics 6 and 10).', {'type': 'course_topic', 'ref': 10}),
            ('x3', 'scenario', 'Modulation quality of a transmitted signal judged with the error vector magnitude concept.', {'type': 'standard', 'ref': 'IEEE|1765-2022'}),
        ],
        'resources': {'standards': [('IEEE|1765-2022', 'Optional resource. Library teaching use: error vector magnitude as a bridge between modulation theory and measurements; relevant only if modulation quality is measured.')],
                      'design_context': None},
        'uncertainties': [
            ('u1', 'Meaning of "or"', 'Is one kind of method sufficient for each technique, or are all three kinds expected across the course?'),
            ('u2', 'Characteristics', 'Which characteristics of a modulation technique are expected to be evaluated? The CLO names none.'),
        ],
    },
    '3.1': {
        'verbs': [('v1', 'Design')],
        'objects': [('o1', 'communication systems', 'object')],
        'aspects': [],
        'enumerations': [],
        'contexts': [('t1', 'team-based laboratory experiments', 'working_mode'), ('t2', 'software-defined radio', 'platform')],
        'conditions': [],
        'not_stated': [
            'No software-defined radio hardware, software or tool flow is named.',
            'No particular communication system (analog or digital, transmitter, receiver or link) is named.',
            'No specification, requirement or performance target is stated.',
            'Team size and the way an individual contribution is evidenced are not stated.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Create/Apply (revised Bloom): "Design" asks for producing a communication-system design, here through laboratory work.', ['v1'], 'medium'),
            ('i2', 'expected_capability', 'The student contributes, as part of a team, to the design of communication systems through laboratory experiments that use software-defined radio.', ['v1', 'o1', 't1', 't2'], 'medium'),
            ('i3', 'scope', 'No software-defined radio platform, tool, communication-system type or specification is made compulsory; they are set by the assessment context. Team-based laboratory work is stated by the CLO; how each student\'s contribution is evidenced is an assessment decision.', ['o1', 't1', 't2'], 'medium'),
        ],
        'topics': [(1, None)],
        'examples': [
            ('x1', 'scenario', 'An analog modulator and demodulator pair implemented on a software-defined radio platform and checked over a short link between two radios.', {'type': 'common_practice', 'ref': None}),
            ('x2', 'scenario', 'A team dividing a laboratory communication-system design into transmitter, channel and receiver parts and integrating them.', {'type': 'common_practice', 'ref': None}),
            ('x3', 'scenario', 'Reception of an FM broadcast signal with a software-defined radio, with the design choices related to the broadcast transmission parameters.', {'type': 'standard', 'ref': 'ITU-R|BS.450-4'}),
        ],
        'resources': {'standards': [('IEEE|1765-2022', 'Optional resource. Library teaching use: error vector magnitude as a bridge between modulation theory and transmitter/receiver measurements.'),
                                    ('ITU-R|SM.329-13', 'Optional resource. Library teaching use: unwanted emissions of transmitters; relevant if laboratory radios transmit.')],
                      'design_context': {'factors': ['Safety', 'Global'], 'stakeholders': ['Spectrum regulators', 'Nearby spectrum users'],
                                         'why': 'EE 351 factors on interference and spectrum allocation that matter when laboratory radios transmit, and the stakeholders affected by unwanted emissions.'}},
        'uncertainties': [
            ('u1', 'Team basis and Individual classification', 'The CLO states team-based experiments. Is an Individual classification acceptable for an assessment of this CLO?'),
            ('u2', 'Scope of "design"', 'Is the design of a complete communication system expected, or of subsystems (for example a modulator, demodulator or filter)?'),
        ],
    },
    '3.2': {
        'verbs': [('v1', 'Communicate')],
        'objects': [('o1', 'experimental results', 'object'), ('o2', 'communication systems', 'subject')],
        'aspects': [],
        'enumerations': [],
        'contexts': [('t1', 'as part of a team', 'working_mode')],
        'conditions': [('c1', 'appropriate techniques', 'quality_qualifier'), ('c2', 'adapted to a range of audiences', 'audience_adaptation')],
        'not_stated': [
            'No form of communication (written report, oral presentation, poster, demonstration) is named.',
            'The audiences are neither named nor counted.',
            'No particular experiment or measurement is named.',
            'The way an individual share of the team communication is evidenced is not stated.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Apply (revised Bloom): "Communicate" asks the student to convey experimental results in a form suited to the audience.', ['v1'], 'medium'),
            ('i2', 'expected_capability', 'The student can present the results of experiments on communication systems, together with a team, using techniques adapted to different audiences.', ['v1', 'o1', 'o2', 't1', 'c1', 'c2'], 'medium'),
            ('i3', 'scope', 'No communication form, audience or experiment is made compulsory, and "a range of audiences" does not say how many or which; the experimental results come from the assessment context.', ['o1', 'c1', 'c2'], 'medium'),
        ],
        'topics': [],
        'examples': [
            ('x1', 'scenario', 'A short team presentation of measured modulation results to fellow students.', {'type': 'common_practice', 'ref': None}),
            ('x2', 'scenario', 'A written laboratory summary for a non-specialist reader on the effect of a channel on a received signal.', {'type': 'common_practice', 'ref': None}),
            ('x3', 'scenario', 'A brief for a technical reviewer with plots and measurement tables from one experiment.', {'type': 'common_practice', 'ref': None}),
        ],
        'resources': {'standards': [], 'design_context': None},
        'uncertainties': [
            ('u1', 'Audience range', 'How many audiences, and which, are expected in an assessment of this CLO?'),
            ('u2', 'Team and individual', 'How is each student\'s share of the team communication evidenced?'),
        ],
    },
}

COURSE_LEVEL_OBSERVATIONS = [
    {'id': 'ee351-1',
     'observation': 'CLO 2.4 maps to SO6 only, CLO 3.1 to SO2, SO5 and SO6, and CLO 3.2 to SO3 and SO5. QAC rubrics exist only for SO1-SO4, so no assessment design or QAC evidence is derived for SO5 and SO6; only the SO2 mapping of CLO 3.1 and the SO3 mapping of CLO 3.2 can be prepared with the QAC workbooks.',
     'status': 'open_for_academic_review'},
    {'id': 'ee351-2',
     'observation': 'CLO 2.4 refers to laboratory methods and CLO 3.1 to team-based laboratory experiments with software-defined radio, but the approved course description and course topics mention neither laboratory work nor software-defined radio. No profile adds content beyond the CLO wording.',
     'status': 'open_for_academic_review'},
    {'id': 'ee351-3',
     'observation': 'CIP has no CLO-to-topic mapping. The course_topic_correspondence entries are title-based proposals, not approved mappings. The wording of approved topic 10 ("False true, ...") is used verbatim.',
     'status': 'open_for_academic_review'},
    {'id': 'ee351-4',
     'observation': 'The CIP ethical-code resource (IEEE Code of Ethics) is associated in the standards library with EE 490 and EE 492 only. No EE 351 profile is associated with an ethical code.',
     'status': 'informational'},
]
