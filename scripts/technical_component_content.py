"""Authored technical component bank for the EE 322 pilot (CIP instructional guidance).

Layers kept apart:
  * core steps      - derive directly from the wording of the approved CLO (its verb, object and stated
                      conditions). Anything the CLO does not state is an instructor placeholder [[ID: ...]].
  * lenses          - short technical phrases used ONLY inside "(for example ...)" clauses. They are
                      illustrative, never compulsory, and are pending academic review.
  * step families   - reusable, course-independent question skeletons that carry the evidence the QAC
                      criteria call for (see ee-assessment-design-rules.json); a skeleton step is
                      included only when it is needed to cover a selected PI.

Text syntax:  {artifact}  plain lens substitution;  {eg:key}  -> " (for example <lens>)" or nothing;
              {n}  index of the part;  [[ID: description]]  instructor placeholder.
Evidence keys are "<criterion_id>.<component suffix>" from the rule library (e.g. PI11.C1.a, PI21.C3.3).
"""

# --------------------------------------------------------------------------------------------
# Reusable skeleton steps. order: position in the assessment. covers: evidence keys.
# absorbs: this step can also carry the evidence of the listed (otherwise separate) step,
# using `absorbed_text`, so the same requirement is not asked twice.
# optional=True: carries only Above-level (optional guidance) evidence.
# --------------------------------------------------------------------------------------------
STEP_FAMILIES = [
    # --- analysis (PI11-PI13)
    {'step_id': 'an1', 'order': 20, 'covers': ['PI11.C1.a'], 'exam_ok': True,
     'text': 'For the problem defined by the scenario above, identify the key requirements, the interacting variables{eg:variables_kind} and the technical issues{eg:issues_kind} that it involves.',
     'artifact': 'problem identification'},
    {'step_id': 'an2', 'order': 21, 'covers': ['PI11.C1.b'], 'exam_ok': True,
     'text': 'Explain why these items matter and how the important variables interact{eg:interaction_kind}.',
     'artifact': 'explanation of significance and interactions'},
    {'step_id': 'an3', 'order': 26, 'covers': ['PI12.C1.a'], 'exam_ok': True,
     'text': 'Formulate a model of the problem: state the assumptions, parameters and governing relationships that you use{eg:model_kind}.',
     'artifact': 'model formulation'},
    {'step_id': 'an4', 'order': 27, 'covers': ['PI12.C1.b'], 'optional': True,
     'text': 'Optional extension: justify the key modelling choices and state what the model does and does not represent.',
     'artifact': 'justification of modelling choices'},
    {'step_id': 'an5', 'order': 40, 'covers': ['PI13.C1.a'], 'exam_ok': True,
     'text': 'Solve the problem with your model: name the engineering, science and mathematics principles and the method that you apply{eg:method_kind}, and show the working.',
     'artifact': 'worked solution'},
    {'step_id': 'an6', 'order': 41, 'covers': ['PI13.C1.b'], 'optional': True,
     'text': 'Optional extension: interpret your solution and explain how you judged it to be correct and complete.',
     'artifact': 'interpretation of the solution'},
    # --- design (PI21-PI24)
    {'step_id': 'ds1', 'order': 20, 'covers': ['PI21.C1.1'],
     'text': 'Define the need that {artifact} must satisfy, the requirements{eg:requirements_kind}, and the stakeholders or other parts of the system that depend on it.',
     'absorbs': {'an1': 'Define the need that {artifact} must satisfy, the requirements{eg:requirements_kind}, the interacting variables and the technical issues it involves, and the stakeholders or other parts of the system that depend on it.'},
     'artifact': 'problem and requirements definition'},
    {'step_id': 'ds2', 'order': 35, 'covers': ['PI21.C2.2'],
     'text': 'Present the design of {artifact} and show how its parts address the requirements.',
     'artifact': 'design description'},
    {'step_id': 'ds3', 'order': 50, 'covers': ['PI21.C3.3'],
     'text': 'Describe the alternatives that you considered{eg:alternatives_kind}, compare them, and justify your selection.',
     'artifact': 'alternatives and justification'},
    {'step_id': 'ds4', 'order': 52, 'covers': ['PI21.C4.4'],
     'text': 'Identify the engineering, science and mathematics principles that you applied{eg:principles_kind} and show where their results support a design decision.',
     'absorbs': {'an5': 'Identify the engineering, science and mathematics principles and the method that you applied{eg:principles_kind}, show the working, and show where the results support a design decision.'},
     'artifact': 'principles, working and links to decisions'},
    {'step_id': 'ds5', 'order': 55, 'covers': ['PI21.C5.5'],
     'text': 'Analyse {artifact} and show how its main elements work together{eg:analysis_kind}.',
     'absorbs': {'an2': 'Analyse {artifact} and show how its main elements work together{eg:analysis_kind}; explain why the important variables matter and how they interact.'},
     'artifact': 'analysis and integration'},
    {'step_id': 'ds6', 'order': 60, 'covers': ['PI21.C6.6'],
     'text': 'Evaluate {artifact} against each requirement that you stated{eg:evaluation_basis}, reporting the results and any limitation or unmet requirement.',
     'artifact': 'requirement-by-requirement evaluation'},
    {'step_id': 'ds7', 'order': 65, 'covers': ['PI21.C7.7'],
     'text': 'Identify the relevant risks{eg:risk_kind} and explain the important trade-offs and how they influenced your decisions.',
     'artifact': 'risks and trade-offs'},
    {'step_id': 'ds8', 'order': 70, 'covers': ['PI21.C8.8'],
     'text': 'Describe a change that you made to {artifact} as a result of evaluation, testing or feedback{eg:iteration_trigger}, and justify it.',
     'artifact': 'design iteration record'},
    {'step_id': 'pf1', 'order': 75, 'covers': ['PI22.C1.a', 'PI22.C1.b'],
     'text': 'Identify which design factors (public health, safety, welfare, global, cultural, social, environmental, economic) are relevant to {artifact}, and explain how they influenced your design decisions.',
     'artifact': 'design-factor analysis'},
    {'step_id': 'cs1', 'order': 76, 'covers': ['PI23.C1.a', 'PI23.C1.b'],
     'text': 'Identify the realistic constraints on {artifact}{eg:constraint_kind}, quantify them where appropriate, and justify how each affected your decisions or trade-offs.',
     'artifact': 'constraints analysis'},
    {'step_id': 'st1', 'order': 77, 'covers': ['PI24.C1.a', 'PI24.C1.b'],
     'text': 'Identify the standards or codes relevant to {artifact}{eg:standards_kind} and show how they guided your design decisions or parameters.',
     'artifact': 'standards and codes application'},
    # --- communication (PI31-PI33)
    {'step_id': 'cm1', 'order': 80, 'covers': ['PI31.C1.a', 'PI31.C1.b'],
     'text': 'In your [[COMMUNICATION_PRODUCT: report, presentation, poster or other]], include the essential engineering information with appropriate technical content, explain the key concepts and results, and support your conclusions with evidence.',
     'artifact': 'communication product'},
    {'step_id': 'cm2', 'order': 81, 'covers': ['PI32.C1.a', 'PI32.C1.b'],
     'text': 'Use suitable engineering representations{eg:representations_kind}; make each readable (labels, units and captions where needed) and explain what it shows.',
     'artifact': 'engineering representations'},
    {'step_id': 'cm3', 'order': 82, 'covers': ['PI33.C1.a', 'PI33.C1.b'],
     'text': 'State your intended audience, adapt the terminology and technical depth to it, and explain the concepts that are unfamiliar to that audience.',
     'artifact': 'audience-adapted explanation'},
    # --- ethics and impact (PI41-PI42)
    {'step_id': 'et1', 'order': 85, 'covers': ['PI41.C1.a', 'PI41.C1.b'], 'exam_ok': True,
     'text': 'Identify the ethical and professional responsibilities that apply to {artifact} and its use{eg:ethics_kind}, and explain how they relate to engineering decisions, actions or consequences.',
     'artifact': 'ethical and professional responsibilities analysis'},
    {'step_id': 'et2', 'order': 86, 'covers': ['PI42.C1.a', 'PI42.C1.b'], 'exam_ok': True,
     'text': 'Identify the applicable global, societal, economic and environmental impacts of {artifact}{eg:impact_kind}, and use them to justify an engineering judgment or recommendation.',
     'artifact': 'impact analysis and judgment'},
]

# --------------------------------------------------------------------------------------------
# Components: one core component per approved EE 322 CLO.
# --------------------------------------------------------------------------------------------
SPEC_DESC = 'the specification (function, interfaces and any timing or other requirements) that the work must meet'
_PROJ_DOC = ['design_project', 'written_report', 'homework', 'lab_report', 'simulation_assignment']

COMPONENTS = [
    {
        'clo_number': '1.1', 'short_title': 'processor component organization and operation',
        'technical_action': 'explain', 'capability_class': 'explanation',
        'compatible_families': ['design_project', 'written_report', 'homework', 'exam_item'],
        'subject_ref': 'the assessed processor components',
        'integrated_ref': 'the processor components of the system in the scenario',
        'scenario_slots': [
            {'label': 'Reference processor', 'id': 'PROCESSOR', 'description': 'the processor or processor subset used as the reference'},
            {'label': 'Components assessed', 'id': 'COMPONENTS', 'description': 'the processor components assessed, chosen from those the CLO lists (datapath, control unit, registers, ALU, buses); none is compulsory', 'subject': True},
            {'label': 'Operation to explain', 'id': 'OPERATION_FOCUS', 'description': 'the operation to be explained; the CLO does not define "operation"'},
            {'label': 'Problem', 'id': 'PROBLEM', 'description': 'a complex engineering problem concerning the interaction of the assessed components'},
        ],
        'expected_artifacts': ['annotated block diagram of the assessed processor components', 'written explanation of their organization and operation'],
        'lenses': {
            'artifact': 'the explained processor components',
            'problem_kind': 'the interaction of the assessed processor components',
            'variables_kind': 'data paths, register contents, control signals and bus transfers',
            'issues_kind': 'conflicts for shared resources or the sequencing of control signals',
            'interaction_kind': 'how control signals determine data movement through the datapath',
            'model_kind': 'a block-level model of data flow and control sequencing',
            'method_kind': 'step-by-step tracing of the model',
            'representations_kind': 'block diagrams, register-transfer tables or control-signal tables',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 30, 'covers': ['PI31.C1.a', 'PI32.C1.a', 'PI32.C1.b'], 'exam_ok': True,
             'text': 'Explain the functional organization of {subject_ref}: the role of each component and how the components are connected. Support your explanation with an annotated block diagram and say what the diagram shows.',
             'artifact': 'annotated block diagram and explanation of organization'},
            {'step_id': 'c2', 'order': 32, 'covers': ['PI31.C1.b'], 'exam_ok': True,
             'text': 'Explain the operation of {subject_ref} working together: describe how the components cooperate to carry out the operation named in the scenario, and justify your explanation from the control and data behaviour involved.',
             'artifact': 'explanation of operation'},
        ],
        'pi_tensions': [{'pis': ['PI11', 'PI12', 'PI13'], 'note': 'The CLO verb "Explain" asks for understanding of component organization and operation. Identifying a complex problem, formulating a model and solving it (PI11-PI13) is not what the verb itself asks; the problem-based questions give the explanation a problem context. Review whether the approved mapping is intended to be this broad.'}],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '1.2', 'short_title': 'memory technologies and organization',
        'technical_action': 'recognize', 'capability_class': 'recognition',
        'compatible_families': ['homework', 'exam_item', 'simulation_assignment', 'written_report'],
        'subject_ref': 'the memory situation described',
        'integrated_ref': 'the memory situation described',
        'scenario_slots': [
            {'label': 'Situation', 'id': 'MEMORY_CONTEXT', 'description': 'a memory-system situation in which the topics occur', 'subject': True},
            {'label': 'Topics assessed', 'id': 'SCOPE', 'description': 'which of memory technologies, cache memories, addressing modes, memory mapping and composing memories are assessed; the CLO names all five and makes none compulsory'},
            {'label': 'Problem', 'id': 'PROBLEM', 'description': 'a complex engineering problem concerning the memory situation'},
        ],
        'expected_artifacts': ['identification of the assessed memory topics (table or short answers)'],
        'lenses': {
            'artifact': 'the memory arrangement considered',
            'problem_kind': 'a memory-system situation involving the topics the CLO names',
            'variables_kind': 'capacity, access time, address ranges and word width',
            'issues_kind': 'address decoding, mapping conflicts or an access-time mismatch',
            'interaction_kind': 'how the address determines which device and location respond',
            'model_kind': 'the relationship between addresses and the locations or devices they select',
            'method_kind': 'address-range reasoning',
            'representations_kind': 'memory maps and address-decoding tables',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 30, 'covers': [], 'exam_ok': True,
             'text': 'For the situation in the scenario and each assessed topic, identify the technology, mode, mapping or arrangement that is shown or described, and state what distinguishes it from the alternatives.',
             'artifact': 'identification of memory topics'},
        ],
        'pi_tensions': [{'pis': ['PI11', 'PI12', 'PI13'], 'note': 'The CLO verb "Recognize" is a recognition-level demand. Formulating a model and solving a complex problem (PI12, PI13) go beyond it. The problem-based questions are optional-scale evidence for those PIs, not part of the CLO itself; review whether the approved mapping is intended.'}],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '1.3', 'short_title': 'RTL modelling of a digital component',
        'technical_action': 'model', 'capability_class': 'modelling',
        'compatible_families': _PROJ_DOC + ['exam_item'],
        'subject_ref': 'the component in the scenario',
        'integrated_ref': 'the digital components of the system in the scenario',
        'scenario_slots': [
            {'label': 'Component to model', 'id': 'COMPONENT', 'description': 'the digital component to be modelled, from the digital components of microprocessor-based systems the CLO refers to', 'subject': True},
            {'label': 'Specification', 'id': 'SPEC', 'description': SPEC_DESC},
            {'label': 'Language and tools', 'id': 'HDL_CHOICE', 'description': 'which HDL and tools; the CLO names none'},
        ],
        'expected_artifacts': ['HDL source of the RTL description', 'statement of the modelling assumptions, parameters and governing relationships'],
        'lenses': {
            'artifact': 'the RTL model',
            'problem_kind': 'the behaviour that the RTL description must reproduce',
            'variables_kind': 'inputs, outputs, register contents and control conditions',
            'issues_kind': 'clocking and reset behaviour, bit widths or concurrent register updates',
            'interaction_kind': 'how register updates and control conditions combine in each clock cycle',
            'model_kind': 'clocking, reset and bit-width assumptions and the register-transfer rules',
            'method_kind': 'tracing the description over a sequence of clock cycles, test cases or simulation',
            'requirements_kind': 'function, interface signals, bit widths and clocking',
            'alternatives_kind': 'different register-transfer organisations of the same function',
            'principles_kind': 'synchronous-design and register-transfer reasoning',
            'analysis_kind': 'how registers, transfers and control conditions interact',
            'evaluation_basis': 'the specified behaviour',
            'risk_kind': 'ambiguous behaviour or reset and timing hazards',
            'iteration_trigger': 'a mismatch found while checking the description',
            'constraint_kind': 'target device resources or clock frequency',
            'standards_kind': 'HDL language standards offered in the optional resources',
            'representations_kind': 'block diagrams, timing diagrams and HDL listings',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 30, 'covers': ['PI12.C1.a', 'PI21.C2.2'], 'exam_ok': True,
             'text': 'Model {subject_ref} using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests{eg:model_kind}, and submit the HDL source.',
             'artifact': 'RTL model and statement of its basis'},
            {'step_id': 'c2', 'order': 45, 'covers': ['PI13.C1.a', 'PI21.C6.6'],
             'text': 'Show that your RTL description produces the behaviour required by the specification, using [[EVIDENCE_METHOD_{n}: reasoned trace, test cases, simulation or another method; the CLO does not mandate one]]. Name the principles and method that you apply, show the working, and say what the outcome shows.',
             'artifact': 'evidence that the model meets the specification'},
        ],
        'pi_tensions': [],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '2.1', 'short_title': 'design of arithmetic, logic and timing components',
        'technical_action': 'design', 'capability_class': 'design',
        'compatible_families': ['design_project', 'written_report', 'homework', 'lab_report', 'exam_item'],
        'subject_ref': 'the component in the scenario',
        'integrated_ref': 'the arithmetic, logic and timing components of the system in the scenario',
        'scenario_slots': [
            {'label': 'Component to design', 'id': 'COMPONENT', 'description': 'an arithmetic, logic or timing component within the CLO\'s scope', 'subject': True},
            {'label': 'Specification', 'id': 'SPEC', 'description': SPEC_DESC},
        ],
        'expected_artifacts': ['design of the arithmetic, logic or timing component in the chosen form', 'statement of the requirements it was designed against'],
        'lenses': {
            'artifact': 'the component design',
            'problem_kind': 'the function and timing the component must provide',
            'variables_kind': 'operand width, delays and clock period',
            'issues_kind': 'worst-case delay, overflow or glitches',
            'interaction_kind': 'how delays in sub-blocks combine along a path',
            'model_kind': 'a logic or timing model of the component',
            'method_kind': 'Boolean reasoning or delay-path analysis',
            'requirements_kind': 'function, operand width, speed or timing, and resource use',
            'alternatives_kind': 'alternative circuit structures, such as different adder or counter organisations',
            'principles_kind': 'Boolean algebra, number representation, propagation-delay and clock-period reasoning',
            'analysis_kind': 'delay paths and the interaction of sub-blocks',
            'evaluation_basis': 'functional correctness and the timing requirement',
            'risk_kind': 'worst-case delay, overflow, glitches or metastability',
            'iteration_trigger': 'a requirement found unmet during analysis',
            'constraint_kind': 'area or resources, speed, power and cost',
            'standards_kind': 'number-representation or HDL standards offered in the optional resources',
            'representations_kind': 'logic diagrams, truth or state tables and timing diagrams',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 30, 'covers': ['PI21.C2.2'],
             'text': 'Design {subject_ref} to meet the specification. Present the design in [[DESIGN_FORM_{n}: schematic, logic diagram, HDL or another form; the CLO does not fix one]] and show how its parts achieve the required behaviour.',
             'artifact': 'component design'},
        ],
        'pi_tensions': [{'pis': ['PI41', 'PI42'], 'note': 'Ethical responsibility and societal/global impact (PI41, PI42) relate only loosely to designing a digital building block; technical relevance depends on a context the instructor supplies.'}],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '2.2', 'short_title': 'FSM-based control design',
        'technical_action': 'design', 'capability_class': 'design',
        'compatible_families': ['design_project', 'written_report', 'homework', 'lab_report', 'exam_item'],
        'subject_ref': 'the controller in the scenario',
        'integrated_ref': 'the control unit of the system in the scenario',
        'scenario_slots': [
            {'label': 'Controller to design', 'id': 'CONTROLLER', 'description': 'the control unit or sequential system', 'subject': True},
            {'label': 'Control application', 'id': 'APPLICATION', 'description': 'the system control application; the CLO names none'},
            {'label': 'Specification', 'id': 'SPEC', 'description': SPEC_DESC},
        ],
        'expected_artifacts': ['state diagram or state table (states, transitions, outputs)', 'description of how the controller produces the required control behaviour'],
        'lenses': {
            'artifact': 'the controller design',
            'problem_kind': 'the control behaviour a system requires',
            'variables_kind': 'inputs, state, outputs and timing of state changes',
            'issues_kind': 'incomplete transitions, unreachable states or behaviour on reset',
            'interaction_kind': 'how inputs and the current state determine the next state and outputs',
            'model_kind': 'a state-transition model of the required control behaviour',
            'method_kind': 'state-transition analysis or tracing input sequences',
            'requirements_kind': 'inputs, outputs, sequencing and reset or safe-state behaviour',
            'alternatives_kind': 'different state encodings or Moore and Mealy formulations',
            'principles_kind': 'state-machine reasoning and state-transition analysis',
            'analysis_kind': 'state transitions and the interaction between the controller and what it controls',
            'evaluation_basis': 'the required output sequence',
            'risk_kind': 'deadlock or unreachable states, incomplete transitions and behaviour on reset or fault',
            'iteration_trigger': 'an unspecified transition or incorrect output sequence found during checking',
            'constraint_kind': 'clock speed, resource use and safe behaviour',
            'standards_kind': 'HDL language standards offered in the optional resources',
            'representations_kind': 'state diagrams, state tables and timing diagrams',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 31, 'covers': ['PI21.C2.2'],
             'text': 'Design {subject_ref} using a finite state machine. Present the state diagram or state table (states, transitions and outputs) and show how it produces the required control behaviour.',
             'artifact': 'finite-state-machine controller design'},
        ],
        'pi_tensions': [{'pis': ['PI41', 'PI42'], 'note': 'Ethical responsibility and societal/global impact (PI41, PI42) relate to a control application only if the instructor supplies a context where control failure or misuse matters.'}],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
    {
        'clo_number': '3.1', 'short_title': 'implementation and verification of an integrated digital system',
        'technical_action': 'implement and verify', 'capability_class': 'implementation',
        'compatible_families': ['design_project', 'simulation_assignment', 'lab_report', 'written_report'],
        'subject_ref': 'the system in the scenario',
        'integrated_ref': 'the system in the scenario',
        'scenario_slots': [
            {'label': 'System to implement', 'id': 'SYSTEM', 'description': 'the integrated digital system', 'subject': True},
            {'label': 'FPGA platform', 'id': 'PLATFORM', 'description': 'FPGA device or board and tool flow; the CLO names none'},
            {'label': 'Specification', 'id': 'SPEC', 'description': SPEC_DESC},
        ],
        'expected_artifacts': ['design sources of the integrated datapath-and-control system', 'verification evidence and outcome'],
        'lenses': {
            'artifact': 'the integrated system',
            'problem_kind': 'the function the integrated system must perform',
            'variables_kind': 'datapath signals, control signals and clock timing',
            'issues_kind': 'datapath-control handshaking, timing or FPGA resource limits',
            'interaction_kind': 'how control signals sequence the datapath operations',
            'model_kind': 'a model of datapath-control interaction and timing',
            'method_kind': 'timing and resource reasoning',
            'requirements_kind': 'function, interfaces, timing and FPGA resource limits',
            'alternatives_kind': 'different partitioning of work between datapath and control',
            'principles_kind': 'synchronous-design, timing and FPGA resource reasoning',
            'analysis_kind': 'the datapath-control handshake and timing',
            'evaluation_basis': 'the stated requirements, as shown by the verification evidence',
            'risk_kind': 'timing failures, resource limits and difficulty observing internal signals during hardware tests',
            'iteration_trigger': 'a failure found during verification',
            'constraint_kind': 'FPGA resources, clock frequency and board limits',
            'standards_kind': 'testability and HDL standards offered in the optional resources',
            'representations_kind': 'block diagrams, timing diagrams and resource-use tables',
            'ethics_kind': '', 'impact_kind': '',
        },
        'core_steps': [
            {'step_id': 'c1', 'order': 30, 'covers': ['PI21.C2.2'],
             'text': 'Implement {subject_ref}, combining datapath and control components, on FPGA hardware. Submit the design sources and describe how the datapath and control components are connected.',
             'artifact': 'implemented integrated system'},
            {'step_id': 'c2', 'order': 45, 'covers': ['PI21.C6.6'],
             'text': 'Verify {subject_ref}: provide evidence that it meets the specification using [[VERIFICATION_PROCEDURE_{n}: the verification procedure; the CLO leaves it to the assessment context]], and report the outcome, including any requirement not met.',
             'artifact': 'verification evidence'},
        ],
        'pi_tensions': [],
        'profile_example_ids': ['x1', 'x2', 'x3'],
    },
]

# --------------------------------------------------------------------------------------------
# Integration judgments between CLO pairs of the same course. Integrated pairs may share one
# problem; every other pair is organised as separate parts with no shared system.
# --------------------------------------------------------------------------------------------
INTEGRATED_PAIRS = [
    ('1.1', '1.3', 'CLO 1.3 models digital components of microprocessor-based systems and CLO 1.1 explains the organization and operation of microprocessor components, so one component can be both explained and modelled.'),
    ('1.3', '2.1', 'A component designed under CLO 2.1 (arithmetic, logic, timing) can be described at the RTL level under CLO 1.3.'),
    ('1.3', '2.2', 'A finite-state-machine controller designed under CLO 2.2 can be modelled in HDL at the RTL level under CLO 1.3.'),
    ('2.1', '2.2', 'Datapath components (CLO 2.1) are sequenced by a finite-state-machine controller (CLO 2.2).'),
    ('1.3', '3.1', 'The RTL model (CLO 1.3) is the description that is implemented on FPGA hardware under CLO 3.1.'),
    ('2.1', '3.1', 'CLO 3.1 combines datapath components of the kind designed under CLO 2.1.'),
    ('2.2', '3.1', 'CLO 3.1 combines control components of the kind designed under CLO 2.2.'),
]

# Artifact phrase for the shared subject of an integrated group (sorted CLO tuple).
INTEGRATION_ARTIFACTS = {
    ('1.1', '1.3'): 'the processor component that is explained and modelled',
    ('1.3', '2.1'): 'the component that is designed and modelled',
    ('1.3', '2.2'): 'the controller that is designed and modelled',
    ('2.1', '2.2'): 'the datapath-and-controller design',
    ('1.3', '3.1'): 'the modelled system that is implemented',
    ('2.1', '3.1'): 'the implemented datapath and its verification',
    ('2.2', '3.1'): 'the implemented controller and its verification',
    ('1.3', '2.1', '2.2'): 'the designed and modelled datapath-and-controller',
    ('2.1', '2.2', '3.1'): 'the integrated datapath-and-control system',
    ('1.3', '2.1', '3.1'): 'the designed, modelled and implemented datapath',
    ('1.3', '2.2', '3.1'): 'the designed, modelled and implemented controller',
    ('1.3', '2.1', '2.2', '3.1'): 'the integrated datapath-and-control system, described in HDL and implemented on FPGA hardware',
}


# --------------------------------------------------------------------------------------------
# Presentation data (kept in the bank so the engine needs no course-specific code).
# --------------------------------------------------------------------------------------------
# Logical assessment tasks: id, title, position.
TASK_GROUPS = [
    {'id': 'recognize', 'title': 'Identify the memory topics', 'order': 1},
    {'id': 'define', 'title': 'Define the problem and requirements', 'order': 2},
    {'id': 'explain', 'title': 'Explain the processor components', 'order': 3},
    {'id': 'model', 'title': 'Formulate the model', 'order': 4},
    {'id': 'design', 'title': 'Design', 'order': 5},
    {'id': 'build', 'title': 'Build the RTL model', 'order': 6},
    {'id': 'implement', 'title': 'Implement the system', 'order': 7},
    {'id': 'analyse', 'title': 'Alternatives, principles and analysis', 'order': 8},
    {'id': 'verify', 'title': 'Verify and evaluate', 'order': 9},
    {'id': 'reflect', 'title': 'Risks, trade-offs and improvement', 'order': 10},
    {'id': 'context', 'title': 'Design context: factors, constraints and standards', 'order': 11},
    {'id': 'communicate', 'title': 'Communicate the work', 'order': 12},
    {'id': 'responsibility', 'title': 'Professional responsibility and impact', 'order': 13},
    {'id': 'solve', 'title': 'Solve the problem', 'order': 14},
]
STEP_TASK_GROUP = {
    'an1': 'define', 'an2': 'define', 'an3': 'model', 'an4': 'model', 'an5': 'solve', 'an6': 'solve',
    'ds1': 'define', 'ds2': 'design', 'ds3': 'analyse', 'ds4': 'analyse', 'ds5': 'analyse', 'ds6': 'verify', 'ds7': 'reflect', 'ds8': 'reflect',
    'pf1': 'context', 'cs1': 'context', 'st1': 'context', 'cm1': 'communicate', 'cm2': 'communicate', 'cm3': 'communicate',
    'et1': 'responsibility', 'et2': 'responsibility',
}
CORE_TASK_GROUP = {
    ('1.1', 'c1'): 'explain', ('1.1', 'c2'): 'explain', ('1.2', 'c1'): 'recognize', ('1.3', 'c1'): 'build', ('1.3', 'c2'): 'verify',
    ('2.1', 'c1'): 'design', ('2.2', 'c1'): 'design', ('3.1', 'c1'): 'implement', ('3.1', 'c2'): 'verify',
}
LENS_LABELS = {
    'variables_kind': 'Interacting variables', 'issues_kind': 'Technical issues', 'interaction_kind': 'Interactions', 'model_kind': 'Model basis',
    'method_kind': 'Solution method', 'requirements_kind': 'Requirements', 'alternatives_kind': 'Alternatives', 'principles_kind': 'Principles',
    'analysis_kind': 'Analysis focus', 'evaluation_basis': 'Evaluation basis', 'risk_kind': 'Risks', 'iteration_trigger': 'Reasons for design change',
    'constraint_kind': 'Constraints', 'standards_kind': 'Standards', 'representations_kind': 'Representations', 'ethics_kind': 'Ethical considerations',
    'impact_kind': 'Impacts', 'problem_kind': 'Problem focus',
}
