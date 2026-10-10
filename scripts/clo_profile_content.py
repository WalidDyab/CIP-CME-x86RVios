"""Authored semantic content for the EE 322 CLO profiles (Phase 2).

Three strictly separate layers per CLO:
  explicit        - phrases that literally occur in the approved CLO text (spans are computed and verified);
  interpretation  - reasoned reading of the explicit content, each item tied to explicit ids;
  examples        - optional contexts an instructor MAY use; never CLO requirements.
Everything in `interpretation`, `examples` and `uncertainties` is a proposal for academic review.
"""

# Phrases are located in the CLO text by exact, case-sensitive match (each must occur exactly once).
# Item ids are local to the profile ("v1", "o1", ...).

CLO_CONTENT = {
    '1.1': {
        'verbs': [('v1', 'Explain')],
        'objects': [('o1', 'microprocessor components', 'object'),
                    ('o2', 'datapath', 'listed_component'), ('o3', 'control unit', 'listed_component'),
                    ('o4', 'registers', 'listed_component'), ('o5', 'ALU', 'listed_component'),
                    ('o6', 'buses', 'listed_component')],
        'aspects': [('a1', 'functional organization'), ('a2', 'operation')],
        'enumerations': [('e1', 'including', ['o2', 'o3', 'o4', 'o5', 'o6'], 'o1')],
        'contexts': [],
        'conditions': [],
        'not_stated': [
            'No specific microprocessor, architecture or instruction set is named.',
            'The word "including" does not state whether the listed components are exhaustive.',
            'No level of detail (block, register-transfer or gate level) is stated beyond "functional".',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Understand (revised Bloom): the verb "Explain" asks for a reasoned account, not recall or construction.', ['v1'], 'high'),
            ('i2', 'expected_capability', 'The student can explain the functional organization and the operation of the microprocessor components the CLO lists (datapath, control unit, registers, ALU, buses), in the sense in which the assessment context uses "operation".', ['v1', 'a1', 'a2', 'o2', 'o3', 'o4', 'o5', 'o6'], 'medium'),
            ('i3', 'scope', 'The stated component scope is kept as written: no further component is made compulsory, and "operation" is not narrowed to a particular reading (for example instruction execution or per-component behaviour only).', ['a1', 'a2', 'o1'], 'medium'),
        ],
        'topics': [(8, 'title: Computer Architecture Fundamentals')],
        'examples': [
            ('x1', 'scenario', 'A simple single-cycle or multicycle processor block diagram used as the reference architecture (the CLO does not fix an architecture).', {'type': 'course_topic', 'ref': 8}),
            ('x2', 'scenario', 'Following one instruction through the datapath while identifying the role of the control unit and register file.', {'type': 'common_practice', 'ref': None}),
            ('x3', 'scenario', 'The selected microcontroller of the course as the reference processor.', {'type': 'course_description', 'ref': 'course_description'}),
        ],
        'resources': {'standards': [], 'design_context': None},
        'uncertainties': [
            ('u1', 'List scope', 'Is the list "datapath, control unit, registers, ALU, and buses" exhaustive for assessment?', 'P1', 'The stated list is the scope of the CLO. No additional component is compulsory; whether other processor components may also be used is for the assessment context, not a CLO requirement.'),
            ('u2', 'Meaning of "operation"', 'Does "operation" mean the behaviour of each component, or of the whole processor?', 'P1', 'The CLO does not define "operation", so no narrower meaning is assumed; the profile keeps the wording open.'),
        ],
    },
    '1.2': {
        'verbs': [('v1', 'Recognize')],
        'objects': [('o1', 'memory technologies', 'object'), ('o2', 'cache memories', 'object'),
                    ('o3', 'addressing modes', 'object'), ('o4', 'memory mapping', 'object'),
                    ('o5', 'composing memories', 'object')],
        'aspects': [],
        'enumerations': [('e1', None, ['o1', 'o2', 'o3', 'o4', 'o5'], None)],
        'contexts': [],
        'conditions': [('c1', 'various', 'quantity_qualifier')],
        'not_stated': [
            'No specific memory technologies, cache organizations or addressing modes are named.',
            'The processor or instruction set to which "addressing modes" refers is not stated.',
            'No quantitative task (sizing, address decoding, hit-rate calculation) is stated.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Remember/Understand (revised Bloom): "Recognize" asks the student to identify and distinguish the listed topics.', ['v1'], 'high'),
            ('i2', 'expected_capability', 'The student can identify and tell apart the different memory technologies, cache memories, addressing modes and memory-mapping schemes, and composing memories, as the CLO states.', ['v1', 'o1', 'o2', 'o3', 'o4', 'o5'], 'medium'),
            ('i3', 'scope', 'Memory sizing, implementation and any specific processor architecture are not required by the wording; they enter an assessment only if the assessment context specifies them.', ['v1', 'o3', 'o5'], 'medium'),
        ],
        'topics': [(7, 'title: Memory Systems and Architecture')],
        'examples': [
            ('x1', 'component', 'Common memory technologies such as SRAM, DRAM and flash as the set of technologies compared.', {'type': 'course_topic', 'ref': 7}),
            ('x2', 'scenario', 'A memory map of a small system showing address ranges for ROM, RAM and peripherals.', {'type': 'course_topic', 'ref': 7}),
            ('x3', 'component', 'Addressing modes of a reference processor chosen by the instructor (course topic 9 names the 8051); optional, not part of the CLO wording.', {'type': 'course_topic', 'ref': 9}),
        ],
        'resources': {'standards': [], 'design_context': None},
        'uncertainties': [
            ('u1', 'Level of "composing memories"', 'Is "composing memories" a recognition item or a constructive task?', 'P2', 'No sizing or implementation is assumed; the CLO verb is "Recognize" and the demand follows it unless the assessment context states more.'),
            ('u2', 'Meaning of "addressing modes"', 'Are these processor instruction addressing modes or memory-system addressing in general? (No specific processor and no 8051 assembly requirement is assumed.)'),
        ],
    },
    '1.3': {
        'verbs': [('v1', 'Model')],
        'objects': [('o1', 'digital components of microprocessor-based systems', 'object')],
        'aspects': [],
        'enumerations': [],
        'contexts': [('t1', 'HDL', 'language_class'), ('t2', 'RTL level', 'abstraction_level')],
        'conditions': [],
        'not_stated': [
            'No specific HDL (VHDL, Verilog, SystemVerilog) is named.',
            'The digital components to be modeled are not enumerated.',
            'Simulation, synthesis or testing of the model is not mentioned.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Apply (revised Bloom): the student uses a hardware description language to represent a given component; the verb "Model" can also involve creating a description.', ['v1', 't1'], 'medium'),
            ('i2', 'expected_capability', 'The student can write a hardware description of a digital component at the register-transfer level, describing registers and the transfers/operations between them.', ['v1', 'o1', 't1', 't2'], 'medium'),
            ('i3', 'scope', 'The wording names HDL and the RTL level only: no particular HDL, simulation tool or simulation evidence is mandated unless the assessment context requires it.', ['t1', 't2'], 'medium'),
        ],
        'topics': [(4, 'title: Hardware Description and Simulation Tools'), (3, 'title: Programmable Logic Devices')],
        'examples': [
            ('x1', 'component', 'An ALU, register file, counter or simple memory block described in VHDL or Verilog at RTL.', {'type': 'course_topic', 'ref': 4}),
            ('x2', 'tool', 'If the instructor wishes to include simulation: a simulator or tool flow covered by course topic 4 (optional).', {'type': 'course_topic', 'ref': 4}),
            ('x3', 'scenario', 'VHDL as the language, using the standard that the CIP standards library lists for this course.', {'type': 'standard', 'ref': 'IEEE|1076-2019'}),
        ],
        'resources': {'standards': [('IEEE|1076-2019', 'Reference language definition if VHDL is chosen for RTL modeling.'),
                                    ('IEEE|1800-2023', 'Reference language definition if SystemVerilog is chosen.')],
                      'design_context': None},
        'uncertainties': [
            ('u1', 'Language and tools', 'Is a specific HDL or tool chain expected?', 'P3', 'None is mandated; language and tools are determined by the assessment context.'),
            ('u2', 'Evidence of the model', 'Does "model" require demonstrated simulation?', 'P3', 'Simulation evidence is not required by the CLO wording; it is required only if the assessment context says so.'),
        ],
    },
    '2.1': {
        'verbs': [('v1', 'Design')],
        'objects': [('o1', 'arithmetic, logic, and timing components', 'object'),
                    ('o2', 'ALUs', 'illustrative_item'), ('o3', 'registers', 'illustrative_item'),
                    ('o4', 'counters', 'illustrative_item'), ('o5', 'clock/timing circuits', 'illustrative_item')],
        'aspects': [],
        'enumerations': [('e1', 'such as', ['o2', 'o3', 'o4', 'o5'], 'o1')],
        'contexts': [],
        'conditions': [],
        'not_stated': [
            'No design specification, performance target or constraint is stated.',
            'No design medium (schematic, HDL, FPGA, discrete logic) or tool is stated.',
            'No timing parameters (frequency, setup/hold, skew) are stated.',
            '"such as" marks the listed components as examples, not as a closed list.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Create (revised Bloom): "Design" asks the student to produce a new component design.', ['v1'], 'high'),
            ('i2', 'expected_capability', 'The student can produce a design of an arithmetic, logic or timing component that meets a functional (and, for timing components, timing) requirement supplied by the task.', ['v1', 'o1'], 'medium'),
            ('i3', 'scope', 'Physical or HDL implementation is not assumed to be mandatory; the design medium and depth are set by the assessment context. A specification is not stated in the CLO and would be supplied by the task.', ['v1', 'o1'], 'medium'),
        ],
        'topics': [(5, 'title: Design and Implementation of Combinational Circuits'), (6, 'title: Design and Implementation of Sequential Circuits')],
        'examples': [
            ('x1', 'component', 'An n-bit adder/ALU slice, a register with load/enable, or a modulo-N counter.', {'type': 'course_topic', 'ref': 5}),
            ('x2', 'component', 'A clock divider or timing generator for a given clock frequency.', {'type': 'course_topic', 'ref': 6}),
            ('x3', 'scenario', 'Floating-point representation as an optional advanced arithmetic context.', {'type': 'standard', 'ref': 'IEEE|754-2019'}),
        ],
        'resources': {'standards': [('IEEE|754-2019', 'Optional arithmetic-representation context for ALU design (library priority is advanced).'),
                                    ('IEEE|1076-2019', 'Reference if the design is captured in VHDL.')],
                      'design_context': {'factors': ['Welfare'], 'stakeholders': ['Firmware developers'],
                                         'why': 'The EE 322 factor on timing bounds and recovery behavior can contextualize timing components; the stakeholder states the timing assumptions firmware depends on.'}},
        'uncertainties': [
            ('u1', 'Design depth', 'Is a design on paper sufficient, or must it be implemented and tested?', 'P4', 'Implementation is not assumed to be mandatory; the assessment context decides.'),
            ('u2', 'Medium', 'Is HDL/FPGA implied?', 'P4', 'No HDL or physical implementation is assumed for this CLO.'),
        ],
    },
    '2.2': {
        'verbs': [('v1', 'Design')],
        'objects': [('o1', 'control units', 'object'), ('o2', 'sequential systems', 'object')],
        'aspects': [],
        'enumerations': [],
        'contexts': [('t1', 'finite state machines', 'method'), ('t2', 'system control applications', 'application')],
        'conditions': [],
        'not_stated': [
            'FSM style (Moore or Mealy), state encoding and implementation medium are not stated.',
            'The control application is not specified.',
            'Whether "using finite state machines" applies to both control units and sequential systems is not stated by the grammar.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Create (revised Bloom): "Design" asks for a new design.', ['v1'], 'high'),
            ('i2', 'expected_capability', 'The student can derive finite-state-machine behaviour (states, transitions, outputs) for a control or sequential requirement and turn it into a control unit or sequential system.', ['v1', 'o1', 'o2', 't1', 't2'], 'medium'),
            ('i3', 'scope', 'Finite state machines are the stated design approach. FPGA or other physical implementation is not assumed; the application context is "system control", which a processor control unit and other control problems both fit.', ['t1', 't2', 'o1'], 'medium'),
        ],
        'topics': [(6, 'title: Design and Implementation of Sequential Circuits')],
        'examples': [
            ('x1', 'scenario', 'A processor control unit sequencing datapath operations.', {'type': 'course_topic', 'ref': 8}),
            ('x2', 'scenario', 'A small controller such as a traffic-light, vending or handshake controller.', {'type': 'common_practice', 'ref': None}),
            ('x3', 'scenario', 'A controller with a defined safe state on fault or reset, as in the EE 322 safety factor of the design-context library.', {'type': 'design_context', 'ref': 'EE 322|Safety'}),
        ],
        'resources': {'standards': [('IEEE|1076-2019', 'Reference if the FSM is described in VHDL.')],
                      'design_context': {'factors': ['Safety'], 'stakeholders': ['Embedded-system users'],
                                         'why': 'The EE 322 safety factor (safe output and reset behavior) and stakeholder fit a control-application context.'}},
        'uncertainties': [
            ('u1', 'Grammar', 'Does "using finite state machines" qualify only "sequential systems" or both "control units" and "sequential systems"?'),
            ('u2', 'Implementation', 'Is the FSM design expected to be implemented (HDL/FPGA)?', 'P5', 'FSMs are the stated design approach; FPGA implementation is not assumed and is determined by the assessment context.'),
        ],
    },
    '3.1': {
        'verbs': [('v1', 'Implement'), ('v2', 'verify')],
        'objects': [('o1', 'integrated digital system', 'object'),
                    ('o2', 'datapath', 'component_of_object'), ('o3', 'control components', 'component_of_object')],
        'aspects': [],
        'enumerations': [('e1', 'combining', ['o2', 'o3'], 'o1')],
        'contexts': [('t1', 'FPGA hardware', 'platform')],
        'conditions': [('c1', 'combining datapath and control components', 'composition_requirement')],
        'not_stated': [
            'No FPGA device, board or vendor tool is named.',
            'The function or size of the digital system is not stated.',
            'The verification method and acceptance criteria are not stated.',
            'No HDL is named in this CLO.',
        ],
        'interpretation': [
            ('i1', 'cognitive_demand', 'Create/Apply (implement) and Evaluate (verify) (revised Bloom): two verbs, so two demands.', ['v1', 'v2'], 'medium'),
            ('i2', 'expected_capability', 'The student can implement an integrated digital system that combines datapath and control components on FPGA hardware, and can provide evidence that it meets stated requirements.', ['v1', 'v2', 'o1', 'c1', 't1'], 'medium'),
            ('i3', 'scope', 'Verification means evidence of meeting stated requirements; the exact procedure (for example simulation, on-board test, or both) is determined by the assessment context. "on FPGA hardware" and the combination of datapath and control are stated in the CLO.', ['v2', 't1', 'c1'], 'medium'),
        ],
        'topics': [(3, 'title: Programmable Logic Devices'), (4, 'title: Hardware Description and Simulation Tools'),
                   (5, 'title: Design and Implementation of Combinational Circuits'), (6, 'title: Design and Implementation of Sequential Circuits')],
        'examples': [
            ('x1', 'scenario', 'A small processor subset or a datapath-plus-controller algorithm (e.g. iterative arithmetic) implemented on a course FPGA board.', {'type': 'common_practice', 'ref': None}),
            ('x2', 'scenario', 'One possible verification procedure: simulation followed by on-board observation of outputs against the stated requirements (others are equally valid).', {'type': 'course_topic', 'ref': 4}),
            ('x3', 'scenario', 'Testability and debug access (boundary scan / core test) as an optional verification context.', {'type': 'standard', 'ref': 'IEEE|1500-2022'}),
        ],
        'resources': {'standards': [('IEEE|1500-2022', 'Optional resource. Library teaching use: embedded-core testability as part of digital-system implementation; may contextualize "verify".'),
                                    ('IEEE|1149.7-2022', 'Library teaching use: boundary-scan ideas for hardware debug; advanced optional context.'),
                                    ('IEEE|1076-2019', 'Reference if the system is described in VHDL.')],
                      'design_context': {'factors': ['Safety', 'Economic'], 'stakeholders': ['System integrators', 'Maintenance engineers'],
                                         'why': 'EE 322 factors on hang/reset behavior and diagnostic access, and the stakeholders who integrate and maintain a delivered system.'}},
        'uncertainties': [
            ('u1', 'Verification', 'What counts as "verify"?', 'P6', 'Evidence of meeting stated requirements; the exact procedure is determined by the assessment context.'),
            ('u2', 'System scope', 'Is any integrated datapath-plus-control system acceptable, or a microprocessor-type system specifically?'),
        ],
    },
}

COURSE_LEVEL_OBSERVATIONS = [
    {'id': 'course-1',
     'observation': 'The approved course description, objectives and topic 9 refer to embedded systems, microcontrollers, firmware, interfacing and 8051 assembly programming, but none of the six CLOs mentions programming, assembly, microcontrollers, interfacing or peripherals. No profile adds such requirements.',
     'status': 'open_for_academic_review'},
    {'id': 'course-2',
     'observation': 'CIP has no CLO-to-topic mapping. The course_topic_correspondence entries are title-based proposals and are not approved mappings.',
     'status': 'open_for_academic_review'},
    {'id': 'course-3',
     'observation': 'The CIP ethical-code resource (IEEE Code of Ethics) is associated in the standards library with EE 490 and EE 492 only. No EE 322 profile is associated with an ethical code.',
     'status': 'informational'},
]


# Interpretation principles supplied by the academic reviewer (applied in the final consistency pass).
PRINCIPLES = [
    ('P1', 'CLO 1.1: preserve the stated processor-component scope; add no compulsory components; do not narrow the meaning of "operation".'),
    ('P2', 'CLO 1.2: do not automatically require memory sizing, implementation or a specific processor architecture.'),
    ('P3', 'CLO 1.3: do not mandate an HDL, a simulation tool or simulation evidence unless explicitly required.'),
    ('P4', 'CLO 2.1: do not assume physical or HDL implementation is mandatory.'),
    ('P5', 'CLO 2.2: treat FSMs as the stated design approach without assuming FPGA implementation.'),
    ('P6', 'CLO 3.1: treat verification as evidence of meeting stated requirements; the exact procedure is set by the assessment context.'),
    ('P7', 'Approved NQF classifications are left unchanged and are not queried by the profiles.'),
    ('P8', 'Do not introduce 8051 assembly or embedded programming into a CLO unless its wording supports it.'),
    ('P9', 'Referenced IEEE standards, design contexts and stakeholders are optional resources, never mandatory CLO requirements.'),
]
