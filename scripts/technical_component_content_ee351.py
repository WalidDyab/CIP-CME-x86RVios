"""Authored technical component bank content for EE 351 Communication Systems (CIP instructional guidance).

Same layers as technical_component_content.py (EE 322):
  core steps - derive from the wording of the approved CLO; whatever the CLO does not state is an instructor placeholder.
  lenses     - short technical phrases used ONLY inside "(for example ...)" clauses; illustrative, never compulsory.
Evidence a core step claims (covers) is limited to what the step text really asks for under the QAC-derived rules.
CLO 2.4 maps to SO6 only (no QAC rubric), so its core step claims no evidence.
"""

SPEC_DESC = 'the specification (signal parameters, channel characteristics and requirements) that the work must meet'

NEW_TASK_GROUPS = [
    {'id': 'explain_mod', 'title': 'Explain modulation and demodulation', 'order': 3},
    {'id': 'sdr_experiment', 'title': 'Laboratory experiments using software-defined radio', 'order': 7},
    {'id': 'apply_mod', 'title': 'Apply and evaluate the modulation techniques', 'order': 13},
    {'id': 'evaluate_channel', 'title': 'Evaluate the channel effects', 'order': 14},
]

CORE_TASK_GROUP = {
    ('1.1', 'c1'): 'explain_mod', ('1.1', 'c2'): 'explain_mod', ('2.1', 'c1'): 'model', ('2.2', 'c1'): 'solve',
    ('2.3', 'c1'): 'evaluate_channel', ('2.3', 'c2'): 'evaluate_channel', ('2.4', 'c1'): 'apply_mod',
    ('3.1', 'c1'): 'design', ('3.1', 'c2'): 'sdr_experiment', ('3.1', 'c3'): 'verify', ('3.2', 'c1'): 'communicate',
}

_ANALYSIS_DOC = ['homework', 'exam_item', 'simulation_assignment', 'written_report']

COMPONENTS = [
    {
        'clo_number': '1.1', 'short_title': 'modulation and demodulation in the time and frequency domains',
        'technical_action': 'explain', 'capability_class': 'explanation',
        'compatible_families': _ANALYSIS_DOC,
        'subject_ref': 'the modulation and demodulation techniques in the scenario',
        'integrated_ref': 'the modulation and demodulation techniques of the system in the scenario',
        'scenario_slots': [
            {'label': 'Techniques assessed', 'id': 'TECHNIQUES', 'description': 'the modulation and demodulation techniques assessed; the CLO names none', 'subject': True},
            {'label': 'Message signal', 'id': 'MESSAGE', 'description': 'the message signal used in the explanation; the CLO does not fix one'},
            {'label': 'Problem', 'id': 'PROBLEM', 'description': 'a complex engineering problem concerning the chosen modulation and demodulation techniques'},
        ],
        'expected_artifacts': ['time-domain waveforms and frequency-domain spectra of the main signals', 'written explanation of the modulation and demodulation operations'],
        'lenses': {
            'artifact': 'the explained modulation and demodulation',
            'problem_kind': 'the transmission of a message signal by the chosen modulation technique',
            'variables_kind': 'message bandwidth, carrier frequency, modulation index or deviation, and channel bandwidth',
            'issues_kind': 'spectral overlap, limited channel bandwidth, or carrier frequency and phase errors at the receiver',
            'interaction_kind': 'how the message spectrum is shifted by modulation and recovered by the demodulator',
            'model_kind': 'a mathematical description of the modulated signal and of the demodulation operation',
            'method_kind': 'time-domain and frequency-domain analysis of the demodulation operation',
            'representations_kind': 'waveforms, spectra and block diagrams',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 30, 'covers': [], 'exam_ok': True,
             'text': 'Explain how {subject_ref} work: describe how the modulated signal is produced from the message signal and how the message signal is recovered from it. Use a time-domain and a frequency-domain representation in your explanation.',
             'artifact': 'explanation of modulation and demodulation'},
            {'step_id': 'c2', 'order': 32, 'covers': [], 'exam_ok': True,
             'text': 'Support your explanation with labelled sketches or plots of the main signals in the time domain and of their spectra in the frequency domain, and state what each one shows{eg:representations_kind}.',
             'artifact': 'time-domain and frequency-domain representations'},
        ],
        'pi_tensions': [{'pis': ['PI11'], 'note': 'The CLO verb "Explain" asks for understanding of modulation and demodulation. Identifying the key requirements, interacting variables and technical issues of a complex engineering problem (PI11) is a different demand; the problem-based questions give the explanation a problem context. Review whether the approved mapping is intended to be this broad.'}],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '2.1', 'short_title': 'mathematical models of signal transmission through channels',
        'technical_action': 'formulate', 'capability_class': 'modelling',
        'compatible_families': _ANALYSIS_DOC,
        'subject_ref': 'the signal transmission through the channel in the scenario',
        'integrated_ref': 'the signal transmission through the channel of the system in the scenario',
        'scenario_slots': [
            {'label': 'Signal and channel', 'id': 'CHANNEL', 'description': 'the signal and the channel or channels through which it is transmitted; the CLO says "various channels" but names none', 'subject': True},
            {'label': 'Specification', 'id': 'SPEC', 'description': SPEC_DESC},
            {'label': 'Problem', 'id': 'PROBLEM', 'description': 'a complex engineering problem concerning the signal transmission through the channel'},
        ],
        'expected_artifacts': ['mathematical model of the transmitted signal, the channel and the received signal', 'statement of the model assumptions, parameters and governing relationships'],
        'lenses': {
            'artifact': 'the signal-transmission model',
            'problem_kind': 'the effect of a channel on a transmitted signal',
            'variables_kind': 'signal bandwidth, channel bandwidth, attenuation, delay and noise level',
            'issues_kind': 'distortion, attenuation, noise or limited channel bandwidth',
            'interaction_kind': 'how the channel response shapes the signal spectrum and how noise adds to the received signal',
            'model_kind': 'a channel transfer function or impulse response, with an additive noise term where noise matters',
            'method_kind': 'time-domain or frequency-domain solution for the received signal',
            'representations_kind': 'block diagrams, equations and spectra',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 28, 'covers': ['PI12.C1.a'], 'exam_ok': True,
             'text': 'Formulate a mathematical model of {subject_ref}: represent the transmitted signal, the channel and the received signal; state the assumptions, the parameters and the governing relationships on which the model rests{eg:model_kind}; and explain why one assumption or relationship is appropriate.',
             'artifact': 'mathematical model of the signal transmission'},
        ],
        'pi_tensions': [],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '2.2', 'short_title': 'solution of communication-system problems from specified parameters',
        'technical_action': 'solve', 'capability_class': 'problem_solving',
        'compatible_families': _ANALYSIS_DOC,
        'subject_ref': 'the communication-system problem in the scenario',
        'integrated_ref': 'the communication-system problem in the scenario',
        'scenario_slots': [
            {'label': 'Problem to solve', 'id': 'PROBLEM', 'description': 'the communication-system problem to be solved; the CLO names no system', 'subject': True},
            {'label': 'System parameters', 'id': 'SYSTEM_PARAMETERS', 'description': 'the specified system parameters (for example bandwidths, frequencies, powers or noise levels); the CLO names none'},
            {'label': 'Requirements', 'id': 'REQUIREMENTS', 'description': 'the specified requirements that the solution must address; the CLO names none'},
        ],
        'expected_artifacts': ['worked solution of the communication-system problem', 'statement of the principles and method applied and interpretation of the result'],
        'lenses': {
            'artifact': 'the solved communication-system problem',
            'problem_kind': 'a communication-system problem defined by given parameters and requirements',
            'variables_kind': 'bandwidths, carrier and message frequencies, powers and noise levels',
            'issues_kind': 'bandwidth limits, interference between channels or signal-quality requirements',
            'interaction_kind': 'how the given parameters determine the signal bandwidth and the received signal quality',
            'model_kind': 'the relationships between the specified system parameters and the quantities to be found',
            'method_kind': 'analytical calculation from the specified parameters',
            'representations_kind': 'block diagrams, spectra and tables of calculated values',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 40, 'covers': ['PI13.C1.a'], 'exam_ok': True,
             'text': 'Solve {subject_ref} using the system parameters and requirements stated in the scenario: name the principles and the method that you apply{eg:method_kind}, show the working, and state and interpret the result.',
             'artifact': 'worked solution'},
        ],
        'pi_tensions': [],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '2.3', 'short_title': 'evaluation of channel effects on system performance',
        'technical_action': 'evaluate', 'capability_class': 'evaluation',
        'compatible_families': ['homework', 'exam_item', 'simulation_assignment', 'written_report', 'lab_report'],
        'subject_ref': 'the channel effects in the scenario',
        'integrated_ref': 'the channel effects in the scenario',
        'scenario_slots': [
            {'label': 'Channel effects', 'id': 'CHANNEL_EFFECTS', 'description': 'the channel effects to be evaluated; the CLO says "various" and names none', 'subject': True},
            {'label': 'Performance measure', 'id': 'PERFORMANCE_MEASURE', 'description': 'the performance measure of the communication system; the CLO names none'},
            {'label': 'Simulation tool', 'id': 'SIMULATION_TOOL', 'description': 'the simulation tool or language; the CLO names none'},
        ],
        'expected_artifacts': ['analytical evaluation of the channel effects on the chosen performance measure', 'simulation results and their comparison with the analytical result'],
        'lenses': {
            'artifact': 'the evaluation of the channel effects',
            'problem_kind': 'the effect of a channel on the performance of a communication system',
            'variables_kind': 'noise level, channel bandwidth, attenuation, signal bandwidth and the chosen performance measure',
            'issues_kind': 'noise, distortion, attenuation or limited bandwidth degrading the received signal',
            'interaction_kind': 'how each channel effect changes the chosen performance measure',
            'model_kind': 'a model of the channel effect and of the performance measure it changes',
            'method_kind': 'an analytical calculation of the performance measure, checked by simulation',
            'representations_kind': 'plots of the performance measure against the channel parameter, spectra and tables',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 40, 'covers': ['PI13.C1.a'], 'exam_ok': True,
             'text': 'Evaluate {subject_ref} on the performance of the communication system by an analytical method: name the principles and the method that you apply{eg:method_kind}, show the working, and state and interpret the result.',
             'artifact': 'analytical evaluation of the channel effects'},
            {'step_id': 'c2', 'order': 43, 'covers': [],
             'text': 'Evaluate the same channel effects by simulation: describe the simulation model and its settings, present the simulation results, and compare them with your analytical result, stating any difference and its likely cause.',
             'artifact': 'simulation results and comparison with the analytical result'},
        ],
        'pi_tensions': [{'pis': ['PI11', 'PI12', 'PI13'], 'note': 'The CLO asks for evaluation by analytical and simulation methods. A written exam or quiz can evidence the analytical evaluation but not the running of a simulation, so the simulation step is left out of exam items; use an assignment-type method to evidence both.'}],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '2.4', 'short_title': 'application and evaluation of modulation techniques',
        'technical_action': 'apply and evaluate', 'capability_class': 'application',
        'compatible_families': ['homework', 'simulation_assignment', 'lab_report', 'lab_practical'],
        'subject_ref': 'the modulation techniques in the scenario',
        'integrated_ref': 'the modulation techniques of the system in the scenario',
        'scenario_slots': [
            {'label': 'Techniques to apply', 'id': 'TECHNIQUES_APPLIED', 'description': 'the modulation techniques to be applied; the CLO says "various" and names none', 'subject': True},
            {'label': 'Characteristics', 'id': 'CHARACTERISTICS', 'description': 'the characteristics to be evaluated; the CLO names none'},
        ],
        'expected_artifacts': ['description and results of the application of the modulation techniques', 'evaluation of their characteristics by an analytical, simulation or laboratory method'],
        'lenses': {
            'artifact': 'the applied modulation techniques',
            'problem_kind': 'the use of a modulation technique to carry a message',
            'variables_kind': 'message and carrier frequencies, modulation index or deviation and bandwidth',
            'issues_kind': 'bandwidth use, distortion at overmodulation or noise sensitivity',
            'interaction_kind': 'how the modulation parameters shape the spectrum of the modulated signal',
            'model_kind': 'a mathematical description of the modulated signal',
            'method_kind': 'an analytical, simulation or laboratory method',
            'representations_kind': 'waveforms, spectra and measurement tables',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 30, 'covers': [],
             'text': 'Apply {subject_ref} and evaluate their characteristics using [[EVALUATION_METHOD_{n}: analytical, simulation or laboratory method; the CLO accepts any of the three]]: describe what you did, present the results, and state what they show about the characteristics.',
             'artifact': 'application and evaluation of the modulation techniques'},
        ],
        'pi_tensions': [],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '3.1', 'short_title': 'design of communication systems with software-defined radio',
        'technical_action': 'design', 'capability_class': 'design',
        'compatible_families': ['design_project', 'lab_report', 'simulation_assignment', 'written_report', 'lab_practical'],
        'subject_ref': 'the communication system in the scenario',
        'integrated_ref': 'the communication system in the scenario',
        'scenario_slots': [
            {'label': 'System to design', 'id': 'SYSTEM', 'description': 'the communication system (or subsystem) to be designed; the CLO names none', 'subject': True},
            {'label': 'Radio platform', 'id': 'SDR_PLATFORM', 'description': 'the software-defined radio hardware and software; the CLO names none'},
            {'label': 'Specification', 'id': 'SPEC', 'description': SPEC_DESC},
        ],
        'expected_artifacts': ['design of the communication system and the requirements it was designed against', 'description and results of the laboratory experiments using software-defined radio'],
        'lenses': {
            'artifact': 'the communication-system design',
            'problem_kind': 'the communication function the system must provide',
            'variables_kind': 'message bandwidth, carrier frequency, occupied bandwidth and signal quality',
            'issues_kind': 'interference, limited bandwidth or signal-quality degradation in the radio link',
            'interaction_kind': 'how the transmitter, the channel and the receiver stages affect one another',
            'model_kind': 'a model of the transmitter, channel and receiver chain',
            'method_kind': 'spectrum and signal-quality analysis supported by the laboratory measurements',
            'requirements_kind': 'message bandwidth, carrier frequency, occupied bandwidth and required signal quality',
            'alternatives_kind': 'different modulation techniques or receiver structures',
            'principles_kind': 'modulation, spectrum and filtering relationships',
            'analysis_kind': 'how the transmitter, channel and receiver stages work together',
            'evaluation_basis': 'the measured or observed behaviour of the radio link against each requirement',
            'risk_kind': 'interference, limited bandwidth or degraded signal quality in the radio link',
            'iteration_trigger': 'a mismatch between the expected and the observed spectrum or signal quality',
            'constraint_kind': 'available bandwidth, transmit power and the processing capability of the radio platform',
            'standards_kind': 'radio-spectrum and emission references offered in the optional resources',
            'representations_kind': 'block diagrams, spectra and measured plots',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 30, 'covers': ['PI21.C2.2'],
             'text': 'Design {subject_ref} through team laboratory experiments using software-defined radio. Present the design of the communication system and show how its parts address the stated requirements.',
             'artifact': 'communication-system design'},
            {'step_id': 'c2', 'order': 38, 'covers': [],
             'text': 'Describe the laboratory experiments with software-defined radio on which the design rests: what was configured, what was measured or observed, and how the results informed the design.',
             'artifact': 'description of the laboratory experiments'},
            {'step_id': 'c3', 'order': 45, 'covers': ['PI21.C6.6'],
             'text': 'Evaluate {subject_ref} against each requirement that you stated, using the results of your laboratory experiments with software-defined radio, and report the results, including any limitation or unmet requirement.',
             'artifact': 'evaluation against the requirements'},
        ],
        'pi_tensions': [],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '3.2', 'short_title': 'communication of experimental results to different audiences',
        'technical_action': 'communicate', 'capability_class': 'communication',
        'compatible_families': ['design_project', 'lab_report', 'written_report', 'simulation_assignment'],
        'subject_ref': 'the communication-system experiments in the scenario',
        'integrated_ref': 'the communication-system experiments in the scenario',
        'scenario_slots': [
            {'label': 'Experiments', 'id': 'EXPERIMENTS', 'description': 'the experiments on communication systems whose results are communicated; the CLO names none', 'subject': True},
            {'label': 'Audiences', 'id': 'AUDIENCES', 'description': 'the audiences for which the results are communicated; the CLO says "a range of audiences" without naming or counting them'},
            {'label': 'Communication form', 'id': 'COMM_FORM', 'description': 'the form or forms of communication; the CLO says "appropriate techniques" and fixes none'},
        ],
        'expected_artifacts': ['communication of the experimental results adapted to each audience'],
        'lenses': {
            'artifact': 'the communicated experimental results',
            'problem_kind': 'the experimental results to be conveyed',
            'representations_kind': 'plots of measured signals, spectra, block diagrams and tables of results',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 79, 'covers': [],
             'text': 'Communicate the experimental results of {subject_ref} as a team, adapting the content and form to each audience named in the scenario, and explain why the techniques that you chose suit each audience.',
             'artifact': 'communication of experimental results'},
        ],
        'pi_tensions': [],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
]

INTEGRATED_PAIRS = [
    ('1.1', '2.4', 'CLO 1.1 explains modulation and demodulation techniques and CLO 2.4 applies modulation techniques and evaluates their characteristics, so one technique can be both explained and applied.'),
    ('2.1', '2.2', 'A model of signal transmission formulated under CLO 2.1 can be used to solve a communication-system problem under CLO 2.2.'),
    ('2.1', '2.3', 'A model of signal transmission through a channel (CLO 2.1) is the basis for evaluating the effect of that channel on system performance (CLO 2.3).'),
    ('2.2', '2.3', 'A communication-system problem solved from specified parameters (CLO 2.2) can include the evaluation of a channel effect on performance (CLO 2.3).'),
    ('2.4', '3.1', 'Modulation techniques applied and evaluated by laboratory methods (CLO 2.4) can be used in the communication system designed in laboratory experiments (CLO 3.1).'),
    ('3.1', '3.2', 'The experimental results of the communication system designed under CLO 3.1 are what CLO 3.2 communicates.'),
]

INTEGRATION_ARTIFACTS = {
    ('1.1', '2.4'): 'the modulation techniques that are explained, applied and evaluated',
    ('2.1', '2.2'): 'the communication-system model and its solution',
    ('2.1', '2.3'): 'the channel model and the evaluation of the channel effects on performance',
    ('2.2', '2.3'): 'the solved communication-system problem and the evaluation of the channel effects on performance',
    ('2.1', '2.2', '2.3'): 'the channel model, its solution and the evaluation of the channel effects on performance',
    ('2.4', '3.1'): 'the communication system designed in the laboratory',
    ('3.1', '3.2'): 'the communication system designed and tested in the laboratory',
}
