# SO Assessment Preparation Tool — Phase 3 Refinement Report (final round)

Technical assessment contextualization, EE 322 pilot. Branch `claude/so-assessment-clo-profiles-ee322`; all Phase 2 and Phase 3 work preserved and **uncommitted**; nothing merged; no interface, exporter or AI; Phase 4 not started. Approved curriculum, CLO profiles, QAC rubrics and QAC templates are unchanged. Earlier outputs are kept for comparison in `docs/phase3-demonstrations/v1/` (first version) and `.../v2/` (previous refinement).

## 1. Changes in this round

### 1.1 Readability
* Student-facing questions are short (longest 298 characters, average 150–205) and contain **no “for example” lists**. The examples are now a structured `considerations` field on each question (label, optional flag, items **per CLO**), shown to the instructor in a separate “Instructor considerations” section.
* Related questions are grouped into **logical tasks** (for example *Define the problem and requirements*, *Build the RTL model*, *Verify and evaluate*, *Risks, trade-offs and improvement*), with sub-questions (a), (b)…. Task titles and order are bank data. Every sub-question keeps its own question id and its CLO/PI/criterion/evidence trace in record B.
* Scenario placeholders, optional extension questions, standards/contexts/stakeholders and illustrative examples remain separate from the question text.

### 1.2 Individual evidence for group assessments
The engine no longer emits one individual question per rubric criterion. Instead it proposes **individual-evidence activities**: short structured walkthroughs, each supporting several criteria and listing them explicitly (rule-library data, `individual_evidence`).

| Activity | May support (only the selected criteria are included) |
|---|---|
| Walkthrough of a key decision | PI21.C2 (decision) with C1 requirement, C3 rejected alternative, C4 principle; PI22 factor, PI23 constraint, PI24 standard |
| Walkthrough of checking and improvement | PI21.C5 interaction, C6 evaluation, C7 risk/trade-off, C8 change |
| Walkthrough of the problem analysis | PI11 interaction/issue, PI12 assumption, PI13 method |
| Explanation of the assigned part | PI31 content, PI32 representation, PI33 audience |
| Reflection on responsibility and impact | PI41, PI42 |

Result: PI21 (8 criteria) needs **2** individual activities instead of 8; PI11–PI13 need **1** instead of 3. The first-version per-criterion QAC-derived prompts are retained in record B (`underlying_qac_derived_prompts`) so traceability stays explicit. The recommended mechanism is an individual explanation (written, or oral at the instructor’s choice); alternatives offered are an individually evaluated section of the team report and an individual demonstration; a contribution record is always recommended but is labelled **attribution only**. The statement that a shared group mark does not establish individual PI attainment is retained; no QAC scoring rule is added; QAC-08 stays open.

### 1.3 Flexible integration, data-driven banks
* Integration is now an **optional recommendation**. `design(..., integration='recommended' | 'integrated' | 'separate')`: the default follows the bank’s recommendation; `integrated` and `separate` honour the instructor whatever the bank says, with a warning (`integration_differs_from_recommendation`, `integration_not_recommended`). Record B states the mode, the recommendation and the parts actually used. Scenario B is also shown below in its **separate-tasks layout** (`scenario-B-alt-separate-tasks`).
* Integration pairs and artifact phrases are now **keyed by course** in the bank. The old fallback stem builder, which contained course-specific wording, was removed from the engine. Task groups, step texts, task titles and example labels all live in the bank JSON. Tests check that (a) a synthetic second course defined only by data (curriculum entry, profiles, bank components and pairs) produces identical frameworks without any engine change, and (b) the engine source contains no course, CLO-number or technical vocabulary.

## 2. Unchanged foundations (summary)
Validation (method intersection, CLO–PI–SO mapping, stale profile/bank rejection), QAC fidelity (required evidence = Meet-level descriptor + QAC checklist; Above-level items optional; no thresholds), full required-evidence coverage with generic fallback and warnings, and the two outputs A (instructor-editable framework) and B (requirements and traceability record). Technical component bank (one core component per EE 322 CLO):

| CLO | Technical component | Action | Expected artifacts | Compatible method families |
|---|---|---|---|---|
| 1.1 | processor component organization and operation | explain | annotated block diagram of the assessed processor components; written explanation of their organization and operation | design_project, written_report, homework, exam_item |
| 1.2 | memory technologies and organization | recognize | identification of the assessed memory topics (table or short answers) | homework, exam_item, simulation_assignment, written_report |
| 1.3 | RTL modelling of a digital component | model | HDL source of the RTL description; statement of the modelling assumptions, parameters and governing relationships | design_project, written_report, homework, lab_report, simulation_assignment, exam_item |
| 2.1 | design of arithmetic, logic and timing components | design | design of the arithmetic, logic or timing component in the chosen form; statement of the requirements it was designed against | design_project, written_report, homework, lab_report, exam_item |
| 2.2 | FSM-based control design | design | state diagram or state table (states, transitions, outputs); description of how the controller produces the required control behaviour | design_project, written_report, homework, lab_report, exam_item |
| 3.1 | implementation and verification of an integrated digital system | implement and verify | design sources of the integrated datapath-and-control system; verification evidence and outcome | design_project, simulation_assignment, lab_report, written_report |

## 3. Regenerated demonstrations

Files: `docs/phase3-demonstrations/` (`.json`, `.framework.md`, `.requirements.md`).

### Scenario A — single CLO (CLO 1.3, Simulation/Computational Assignments, Individual, SO1 PI11–PI13)

#### A. Instructor-editable framework

##### Simulation/Computational Assignments: RTL modelling of a digital component

*EE 322 • Simulation/Computational Assignments • Individual assessment*

###### Objective
Demonstrate that you can model digital components of microprocessor-based systems using HDL at the RTL level.

###### Part A — RTL modelling of a digital component

**Scenario.** Component to model: [[COMPONENT_1: the digital component to be modelled, from the digital components of microprocessor-based systems the CLO refers to]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Language and tools: [[HDL_CHOICE_1: which HDL and tools; the CLO names none]].

####### T1 — Define the problem and requirements
(a) For the problem defined by the scenario above, identify the key requirements, the interacting variables and the technical issues that it involves.
(b) Explain why these items matter and how the important variables interact.

####### T2 — Build the RTL model
Model the component in the scenario using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests, and submit the HDL source.

####### T3 — Verify and evaluate
Show that your RTL description produces the behaviour required by the specification, using [[EVIDENCE_METHOD_1: reasoned trace, test cases, simulation or another method; the CLO does not mandate one]]. Name the principles and method that you apply, show the working, and say what the outcome shows.

####### Optional extension questions
- **E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.
- **E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

###### Expected deliverables
- **D1** Report with the submitted model/source files and results (per student): problem identification; explanation of significance and interactions; RTL model and statement of its basis; evidence that the model meets the specification

###### Individual assessment instructions
- Each student submits their own work; the evidence for every criterion is produced and explained by that student.

###### Instructor considerations (optional; not part of the student text)
- **T1.a**
  - Interacting variables: inputs, outputs, register contents and control conditions
  - Technical issues: clocking and reset behaviour, bit widths or concurrent register updates
- **T1.b**
  - Interactions: how register updates and control conditions combine in each clock cycle
- **T2**
  - Model basis: clocking, reset and bit-width assumptions and the register-transfer rules

###### Optional standards, contexts and stakeholders (none is a requirement)
- Standard `IEEE|1076-2019`: Reference language definition if VHDL is chosen for RTL modeling.
- Standard `IEEE|1800-2023`: Reference language definition if SystemVerilog is chosen.
- Illustrative context (CLO 1.3): An ALU, register file, counter or simple memory block described in VHDL or Verilog at RTL.
- Illustrative context (CLO 1.3): If the instructor wishes to include simulation: a simulator or tool flow covered by course topic 4 (optional).
- Illustrative context (CLO 1.3): VHDL as the language, using the standard that the CIP standards library lists for this course.

###### Instructor-defined placeholders
- `COMPLEX_CHARACTERISTICS` — characteristics that apply, as used on the QAC Main sheet
- `COMPONENT_1` — the digital component to be modelled, from the digital components of microprocessor-based systems the CLO refers to
- `EVIDENCE_METHOD_1` — reasoned trace, test cases, simulation or another method; the CLO does not mandate one
- `HDL_CHOICE_1` — which HDL and tools; the CLO names none
- `SPEC_1` — the specification (function, interfaces and any timing or other requirements) that the work must meet


#### B. Requirements and traceability

###### Integration (optional recommendation)
- Mode requested: recommended. The shared-system relationship is an optional recommendation; the instructor may integrate the tasks or keep them separate.
- Engine recommendation: [1.3]
- Part A (CLOs 1.3): separate

###### Applicable QAC rubric criteria (official)
- `PI11.C1` PI11 Identify the key requirements, interacting variables, and technical issues of a complex engineering problem (qac-so1-ver01-rubric, sheet "Rubric")
- `PI12.C1` PI12  Formulate an engineering or mathematical model of a complex engineering problem using appropriate assumptions, parameters, and governing relationships. (qac-so1-ver01-rubric, sheet "Rubric")
- `PI13.C1` PI13  Solve the formulated complex engineering problem by applying appropriate principles of engineering, science, and mathematics using suitable analytical, computational, or experimental methods. (qac-so1-ver01-rubric, sheet "Rubric")

###### Required evidence components
| Evidence key | Status | Basis | Expected student evidence | Carried by | Coverage |
|---|---|---|---|---|---|
| PI11.C1.a | required | meet_descriptor, checklist | Labelled list or table of requirements, variables and technical issues tied to the stated problem. | T1.a | technical_step |
| PI11.C1.b | required | meet_descriptor, checklist | Explanation naming the important interactions and their effect on the solution. | T1.b | technical_step |
| PI12.C1.a | required | meet_descriptor, checklist | Model description with assumptions, parameters and governing relationships stated explicitly. | T2 | technical_step |
| PI12.C1.b | optional_guidance | above_descriptor | Justification of key modelling choices and a statement of model scope. | E1 | technical_step |
| PI13.C1.a | required | meet_descriptor, checklist | Worked solution or recorded procedure with the principles and method named. | T3 | technical_step |
| PI13.C1.b | optional_guidance | above_descriptor | Interpretation of the result and the stated basis for judging it correct and complete. | E2 | technical_step |

###### Student task to CLO / PI / criterion mapping
| Question | Task | Kind | CLOs | PIs | Criteria | Evidence keys |
|---|---|---|---|---|---|---|
| T1.a | T1 | skeleton | 1.3 | PI11 | PI11.C1 | PI11.C1.a |
| T1.b | T1 | skeleton | 1.3 | PI11 | PI11.C1 | PI11.C1.b |
| T2 | T2 | core | 1.3 | PI12 | PI12.C1 | PI12.C1.a |
| T3 | T3 | core | 1.3 | PI13 | PI13.C1 | PI13.C1.a |
| E1 (optional) | optional | skeleton | 1.3 | PI12 | PI12.C1 | PI12.C1.b |
| E2 (optional) | optional | skeleton | 1.3 | PI13 | PI13.C1 | PI13.C1.b |

###### Individual evidence: activity to criteria
| Activity | Mandatory | Supports (criterion) | Underlying QAC-derived prompts |
|---|---|---|---|
| I1 Walkthrough of the problem analysis | optional | PI11.C1, PI12.C1, PI13.C1 | PI11.C1: Identify one important interaction between variables and one key technical issue in your work and explain their significance. / PI12.C1: Explain one important assumption, parameter or governing relationship in the model for your work and why it is appropriate. / PI13.C1: Explain the method used to solve the problem in your work, why it was appropriate, and one important step in obtaining the solution. |

###### Coverage
- Required evidence components: 4; covered: 4; uncovered: none
- Generic fallback used for: none
- Optional guidance included: PI12.C1.b, PI13.C1.b; not included: none

###### Preconditions on the set problem
- (PI11, PI12, PI13) The problem set by the instructor must be a complex engineering problem. List the complex-problem characteristics it involves: [[COMPLEX_CHARACTERISTICS: characteristics that apply, as used on the QAC Main sheet]].

###### Academic warnings
- **none**: none

###### Unresolved QAC interpretation questions
- QAC-08 (open): How QAC intends the Team checklist to apply to a wholly Individual work product, and whether SO1/SO3/SO4 need Group variants, is unresolved.
- QAC-13 (partially_resolved): How several assessments for one SO are delimited in the Main sheet is undefined; this request describes one assessment.
- QAC-LEVEL (open): Required evidence rests on the Meet-level descriptor and the QAC checklist; whether QAC also requires Above-level evidence (marked optional guidance here) is not stated.


---

### Scenario B — multiple CLOs (CLOs 1.1 + 1.3, Design Project Assignment, Group, SO1 PI11–PI13)

Approved-method intersection: Design Project Assignment and Homework and Classwork Assignments (Simulation/Computational Assignments is rejected for this pair).

#### A. Instructor-editable framework (recommended: integrated)

##### Design Project Assignment: processor component organization and operation and RTL modelling of a digital component

*EE 322 • Design Project Assignment • Group assessment*

###### Objective
Demonstrate that you can explain the functional organization and operation of microprocessor components including datapath, control unit, registers, ALU, and buses; and model digital components of microprocessor-based systems using HDL at the RTL level.

###### Part A — processor component organization and operation and RTL modelling of a digital component
*Suggested shared subject (optional recommendation; the instructor may instead keep the tasks separate): the processor component that is explained and modelled.*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the processor component that is explained and modelled]]. Reference processor: [[PROCESSOR_1: the processor or processor subset used as the reference]]. Operation to explain: [[OPERATION_FOCUS_1: the operation to be explained; the CLO does not define "operation"]]. Problem: [[PROBLEM_1: a complex engineering problem concerning the interaction of the assessed components]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Language and tools: [[HDL_CHOICE_1: which HDL and tools; the CLO names none]].

####### T1 — Define the problem and requirements
(a) For the problem defined by the scenario above, identify the key requirements, the interacting variables and the technical issues that it involves.
(b) Explain why these items matter and how the important variables interact.

####### T2 — Explain the processor components
(a) Explain the functional organization of the processor components of the system in the scenario: the role of each component and how the components are connected. Support your explanation with an annotated block diagram and say what the diagram shows.
(b) Explain the operation of the processor components of the system in the scenario working together: describe how the components cooperate to carry out the operation named in the scenario, and justify your explanation from the control and data behaviour involved.

####### T3 — Build the RTL model
Model the digital components of the system in the scenario using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests, and submit the HDL source.

####### T4 — Verify and evaluate
Show that your RTL description produces the behaviour required by the specification, using [[EVIDENCE_METHOD_1: reasoned trace, test cases, simulation or another method; the CLO does not mandate one]]. Name the principles and method that you apply, show the working, and say what the outcome shows.

####### Optional extension questions
- **E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.
- **E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

###### Expected deliverables
- **D1** Project report with the sections requested above (per team): problem identification; explanation of significance and interactions; annotated block diagram and explanation of organization; explanation of operation; RTL model and statement of its basis; evidence that the model meets the specification
- **D2** Contribution record (who produced which part) (per team)
- **D3** Individual explanation (one per student) (per student)

###### Group assessment instructions
- The team produces one shared deliverable. Each member is assigned an identified part and keeps a short contribution record; the instructor states how the parts are integrated.
- Team size: [[TEAM_SIZE: team size]]. Allocation of parts to members: [[PART_ALLOCATION: how identified parts are allocated]].
- **A shared group mark does not establish an individual student's PI attainment. Each student therefore also provides individual evidence for every selected rubric criterion (see the individual explanation); one activity may support several criteria.**

####### Individual explanation (each student)
*Recommended mechanism: Individual explanation (written, or oral at the instructor's choice). Each student answers the short walkthrough activities listed for the selected criteria, in their own words.*

- **I1.** Walk through how you analysed the problem in your team's work. Include (i) an important interaction between variables and one key technical issue, and why they matter; (ii) one assumption or governing relationship in your model and why it is appropriate; (iii) the method used to solve the problem and one important step in it.

###### Instructor considerations (optional; not part of the student text)
- **T1.a**
  - Interacting variables: data paths, register contents, control signals and bus transfers; inputs, outputs, register contents and control conditions
  - Technical issues: conflicts for shared resources or the sequencing of control signals; clocking and reset behaviour, bit widths or concurrent register updates
- **T1.b**
  - Interactions: how control signals determine data movement through the datapath; how register updates and control conditions combine in each clock cycle
- **T3**
  - Model basis: a block-level model of data flow and control sequencing; clocking, reset and bit-width assumptions and the register-transfer rules

###### Optional standards, contexts and stakeholders (none is a requirement)
- Standard `IEEE|1076-2019`: Reference language definition if VHDL is chosen for RTL modeling.
- Standard `IEEE|1800-2023`: Reference language definition if SystemVerilog is chosen.
- Illustrative context (CLO 1.1): A simple single-cycle or multicycle processor block diagram used as the reference architecture (the CLO does not fix an architecture).
- Illustrative context (CLO 1.1): Following one instruction through the datapath while identifying the role of the control unit and register file.
- Illustrative context (CLO 1.1): The selected microcontroller of the course as the reference processor.
- Illustrative context (CLO 1.3): An ALU, register file, counter or simple memory block described in VHDL or Verilog at RTL.
- Illustrative context (CLO 1.3): If the instructor wishes to include simulation: a simulator or tool flow covered by course topic 4 (optional).
- Illustrative context (CLO 1.3): VHDL as the language, using the standard that the CIP standards library lists for this course.

###### Instructor-defined placeholders
- `COMPLEX_CHARACTERISTICS` — characteristics that apply, as used on the QAC Main sheet
- `EVIDENCE_METHOD_1` — reasoned trace, test cases, simulation or another method; the CLO does not mandate one
- `HDL_CHOICE_1` — which HDL and tools; the CLO names none
- `OPERATION_FOCUS_1` — the operation to be explained; the CLO does not define "operation"
- `PART_ALLOCATION` — how identified parts are allocated
- `PROBLEM_1` — a complex engineering problem concerning the interaction of the assessed components
- `PROCESSOR_1` — the processor or processor subset used as the reference
- `SPEC_1` — the specification (function, interfaces and any timing or other requirements) that the work must meet
- `SYSTEM_1` — the single system or problem for this part, giving the processor component that is explained and modelled
- `TEAM_SIZE` — team size


#### B. Requirements and traceability

###### Integration (optional recommendation)
- Mode requested: recommended. The shared-system relationship is an optional recommendation; the instructor may integrate the tasks or keep them separate.
- Engine recommendation: [1.1, 1.3]
- Part A (CLOs 1.1, 1.3): integrated — CLO 1.3 models digital components of microprocessor-based systems and CLO 1.1 explains the organization and operation of microprocessor components, so one component can be both explained and modelled.

###### Applicable QAC rubric criteria (official)
- `PI11.C1` PI11 Identify the key requirements, interacting variables, and technical issues of a complex engineering problem (qac-so1-ver01-rubric, sheet "Rubric")
- `PI12.C1` PI12  Formulate an engineering or mathematical model of a complex engineering problem using appropriate assumptions, parameters, and governing relationships. (qac-so1-ver01-rubric, sheet "Rubric")
- `PI13.C1` PI13  Solve the formulated complex engineering problem by applying appropriate principles of engineering, science, and mathematics using suitable analytical, computational, or experimental methods. (qac-so1-ver01-rubric, sheet "Rubric")

###### Required evidence components
| Evidence key | Status | Basis | Expected student evidence | Carried by | Coverage |
|---|---|---|---|---|---|
| PI11.C1.a | required | meet_descriptor, checklist | Labelled list or table of requirements, variables and technical issues tied to the stated problem. | T1.a | technical_step |
| PI11.C1.b | required | meet_descriptor, checklist | Explanation naming the important interactions and their effect on the solution. | T1.b | technical_step |
| PI12.C1.a | required | meet_descriptor, checklist | Model description with assumptions, parameters and governing relationships stated explicitly. | T3 | technical_step |
| PI12.C1.b | optional_guidance | above_descriptor | Justification of key modelling choices and a statement of model scope. | E1 | technical_step |
| PI13.C1.a | required | meet_descriptor, checklist | Worked solution or recorded procedure with the principles and method named. | T4 | technical_step |
| PI13.C1.b | optional_guidance | above_descriptor | Interpretation of the result and the stated basis for judging it correct and complete. | E2 | technical_step |

###### Student task to CLO / PI / criterion mapping
| Question | Task | Kind | CLOs | PIs | Criteria | Evidence keys |
|---|---|---|---|---|---|---|
| T1.a | T1 | skeleton | 1.1, 1.3 | PI11 | PI11.C1 | PI11.C1.a |
| T1.b | T1 | skeleton | 1.1, 1.3 | PI11 | PI11.C1 | PI11.C1.b |
| T2.a | T2 | core | 1.1 |  |  |  |
| T2.b | T2 | core | 1.1 |  |  |  |
| T3 | T3 | core | 1.3 | PI12 | PI12.C1 | PI12.C1.a |
| T4 | T4 | core | 1.3 | PI13 | PI13.C1 | PI13.C1.a |
| E1 (optional) | optional | skeleton | 1.1, 1.3 | PI12 | PI12.C1 | PI12.C1.b |
| E2 (optional) | optional | skeleton | 1.1, 1.3 | PI13 | PI13.C1 | PI13.C1.b |

###### Individual evidence: activity to criteria
| Activity | Mandatory | Supports (criterion) | Underlying QAC-derived prompts |
|---|---|---|---|
| I1 Walkthrough of the problem analysis | yes | PI11.C1, PI12.C1, PI13.C1 | PI11.C1: Identify one important interaction between variables and one key technical issue in your team's work and explain their significance. / PI12.C1: Explain one important assumption, parameter or governing relationship in the model for your team's work and why it is appropriate. / PI13.C1: Explain the method used to solve the problem in your team's work, why it was appropriate, and one important step in obtaining the solution. |

###### Coverage
- Required evidence components: 4; covered: 4; uncovered: none
- Generic fallback used for: none
- Optional guidance included: PI12.C1.b, PI13.C1.b; not included: none

###### Preconditions on the set problem
- (PI11, PI12, PI13) The problem set by the instructor must be a complex engineering problem. List the complex-problem characteristics it involves: [[COMPLEX_CHARACTERISTICS: characteristics that apply, as used on the QAC Main sheet]].

###### Academic warnings
- **verb_pi_tension** CLO 1.1: The CLO verb "Explain" asks for understanding of component organization and operation. Identifying a complex problem, formulating a model and solving it (PI11-PI13) is not what the verb itself asks; the problem-based questions give the explanation a problem context. Review whether the approved mapping is intended to be this broad.

###### Unresolved QAC interpretation questions
- QAC-08 (open): How QAC intends the Team checklist to apply to a wholly Individual work product, and whether SO1/SO3/SO4 need Group variants, is unresolved.
- QAC-13 (partially_resolved): How several assessments for one SO are delimited in the Main sheet is undefined; this request describes one assessment.
- QAC-LEVEL (open): Required evidence rests on the Meet-level descriptor and the QAC checklist; whether QAC also requires Above-level evidence (marked optional guidance here) is not stated.


#### Alternative layout (instructor chooses separate tasks; same request with `integration='separate'`)

###### Part A — processor component organization and operation
*This part is independent of the other parts; no common system is required.*

**Scenario.** Reference processor: [[PROCESSOR_1: the processor or processor subset used as the reference]]. Components assessed: [[COMPONENTS_1: the processor components assessed, chosen from those the CLO lists (datapath, control unit, registers, ALU, buses); none is compulsory]]. Operation to explain: [[OPERATION_FOCUS_1: the operation to be explained; the CLO does not define "operation"]]. Problem: [[PROBLEM_1: a complex engineering problem concerning the interaction of the assessed components]].

####### T1 — Define the problem and requirements
(a) For the problem defined by the scenario above, identify the key requirements, the interacting variables and the technical issues that it involves.
(b) Explain why these items matter and how the important variables interact.

####### T2 — Explain the processor components
(a) Explain the functional organization of the assessed processor components: the role of each component and how the components are connected. Support your explanation with an annotated block diagram and say what the diagram shows.
(b) Explain the operation of the assessed processor components working together: describe how the components cooperate to carry out the operation named in the scenario, and justify your explanation from the control and data behaviour involved.

####### T3 — Formulate the model
Formulate a model of the problem: state the assumptions, parameters and governing relationships that you use.

####### T4 — Solve the problem
Solve the problem with your model: name the engineering, science and mathematics principles and the method that you apply, and show the working.

####### Optional extension questions
- **E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.
- **E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

###### Part B — RTL modelling of a digital component
*This part is independent of the other parts; no common system is required.*

**Scenario.** Component to model: [[COMPONENT_2: the digital component to be modelled, from the digital components of microprocessor-based systems the CLO refers to]]. Specification: [[SPEC_2: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Language and tools: [[HDL_CHOICE_2: which HDL and tools; the CLO names none]].

####### T5 — Define the problem and requirements
(a) For the problem defined by the scenario above, identify the key requirements, the interacting variables and the technical issues that it involves.
(b) Explain why these items matter and how the important variables interact.

####### T6 — Build the RTL model
Model the component in the scenario using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests, and submit the HDL source.

####### T7 — Verify and evaluate
Show that your RTL description produces the behaviour required by the specification, using [[EVIDENCE_METHOD_2: reasoned trace, test cases, simulation or another method; the CLO does not mandate one]]. Name the principles and method that you apply, show the working, and say what the outcome shows.

####### Optional extension questions
- **E3.** Optional extension: justify the key modelling choices and state what the model does and does not represent.
- **E4.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.



---

### Scenario C — multiple rubric criteria (CLOs 2.1 + 2.2, Design Project Assignment, Group, SO2 PI21 with eight QAC criteria)

#### A. Instructor-editable framework

##### Design Project Assignment: design of arithmetic, logic and timing components and FSM-based control design

*EE 322 • Design Project Assignment • Group assessment*

###### Objective
Demonstrate that you can design arithmetic, logic, and timing components such as ALUs, registers, counters, and clock/timing circuits; and design control units and sequential systems using finite state machines for system control applications.

###### Part A — design of arithmetic, logic and timing components and FSM-based control design
*Suggested shared subject (optional recommendation; the instructor may instead keep the tasks separate): the datapath-and-controller design.*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the datapath-and-controller design]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Control application: [[APPLICATION_1: the system control application; the CLO names none]].

####### T1 — Define the problem and requirements
Define the need that the datapath-and-controller design must satisfy, the requirements, and the stakeholders or other parts of the system that depend on it.

####### T2 — Design
(a) Design the arithmetic, logic and timing components of the system in the scenario to meet the specification. Present the design in [[DESIGN_FORM_1: schematic, logic diagram, HDL or another form; the CLO does not fix one]] and show how its parts achieve the required behaviour.
(b) Design the control unit of the system in the scenario using a finite state machine. Present the state diagram or state table (states, transitions and outputs) and show how it produces the required control behaviour.

####### T3 — Alternatives, principles and analysis
(a) Describe the alternatives that you considered, compare them, and justify your selection.
(b) Identify the engineering, science and mathematics principles that you applied and show where their results support a design decision.
(c) Analyse the datapath-and-controller design and show how its main elements work together.

####### T4 — Verify and evaluate
Evaluate the datapath-and-controller design against each requirement that you stated, reporting the results and any limitation or unmet requirement.

####### T5 — Risks, trade-offs and improvement
(a) Identify the relevant risks and explain the important trade-offs and how they influenced your decisions.
(b) Describe a change that you made to the datapath-and-controller design as a result of evaluation, testing or feedback, and justify it.

###### Expected deliverables
- **D1** Project report with the sections requested above (per team): problem and requirements definition; component design; finite-state-machine controller design; alternatives and justification; principles, working and links to decisions; analysis and integration; requirement-by-requirement evaluation; risks and trade-offs; design iteration record
- **D2** Contribution record (who produced which part) (per team)
- **D3** Individual explanation (one per student) (per student)

###### Group assessment instructions
- The team produces one shared deliverable. Each member is assigned an identified part and keeps a short contribution record; the instructor states how the parts are integrated.
- Team size: [[TEAM_SIZE: team size]]. Allocation of parts to members: [[PART_ALLOCATION: how identified parts are allocated]].
- **A shared group mark does not establish an individual student's PI attainment. Each student therefore also provides individual evidence for every selected rubric criterion (see the individual explanation); one activity may support several criteria.**

####### Individual explanation (each student)
*Recommended mechanism: Individual explanation (written, or oral at the instructor's choice). Each student answers the short walkthrough activities listed for the selected criteria, in their own words.*

- **I1.** Walk through one important decision in your team's work: what it was and why it was chosen. Include (i) the requirement behind it; (ii) the alternative you rejected and why; (iii) the principle or analysis that supported it.
- **I2.** Describe how your team's work was checked and improved. Include (i) how one part of the design affects another; (ii) one requirement and how the design was evaluated against it; (iii) one risk or trade-off and its effect on the design; (iv) one change made and why.

###### Instructor considerations (optional; not part of the student text)
- **T1**
  - Requirements: function, operand width, speed or timing, and resource use; inputs, outputs, sequencing and reset or safe-state behaviour
- **T3.a**
  - Alternatives: alternative circuit structures, such as different adder or counter organisations; different state encodings or Moore and Mealy formulations
- **T3.b**
  - Principles: Boolean algebra, number representation, propagation-delay and clock-period reasoning; state-machine reasoning and state-transition analysis
- **T3.c**
  - Analysis focus: delay paths and the interaction of sub-blocks; state transitions and the interaction between the controller and what it controls
- **T4**
  - Evaluation basis: functional correctness and the timing requirement; the required output sequence
- **T5.a**
  - Risks: worst-case delay, overflow, glitches or metastability; deadlock or unreachable states, incomplete transitions and behaviour on reset or fault
- **T5.b**
  - Reasons for design change: a requirement found unmet during analysis; an unspecified transition or incorrect output sequence found during checking

###### Optional standards, contexts and stakeholders (none is a requirement)
- Standard `IEEE|1076-2019`: Reference if the design is captured in VHDL.
- Standard `IEEE|754-2019`: Optional arithmetic-representation context for ALU design (library priority is advanced).
- Design context — Safety: A processor hang or incorrect output can affect a controlled device.
- Design context — Welfare: Timing or interface faults reduce service dependability.
- Stakeholder — Embedded-system users: Predictable responses and understandable errors
- Stakeholder — Firmware developers: Clear hardware interfaces and timing assumptions
- Illustrative context (CLO 2.1): An n-bit adder/ALU slice, a register with load/enable, or a modulo-N counter.
- Illustrative context (CLO 2.1): A clock divider or timing generator for a given clock frequency.
- Illustrative context (CLO 2.1): Floating-point representation as an optional advanced arithmetic context.
- Illustrative context (CLO 2.2): A processor control unit sequencing datapath operations.
- Illustrative context (CLO 2.2): A small controller such as a traffic-light, vending or handshake controller.
- Illustrative context (CLO 2.2): A controller with a defined safe state on fault or reset, as in the EE 322 safety factor of the design-context library.

###### Instructor-defined placeholders
- `APPLICATION_1` — the system control application; the CLO names none
- `DESIGN_FORM_1` — schematic, logic diagram, HDL or another form; the CLO does not fix one
- `NEEDS` — the needs or requirements the design must meet
- `PART_ALLOCATION` — how identified parts are allocated
- `SPEC_1` — the specification (function, interfaces and any timing or other requirements) that the work must meet
- `SYSTEM_1` — the single system or problem for this part, giving the datapath-and-controller design
- `TEAM_SIZE` — team size


#### B. Requirements and traceability

###### Integration (optional recommendation)
- Mode requested: recommended. The shared-system relationship is an optional recommendation; the instructor may integrate the tasks or keep them separate.
- Engine recommendation: [2.1, 2.2]
- Part A (CLOs 2.1, 2.2): integrated — Datapath components (CLO 2.1) are sequenced by a finite-state-machine controller (CLO 2.2).

###### Applicable QAC rubric criteria (official)
- `PI21.C1` 1. Problem, Needs & Requirements (qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric")
- `PI21.C2` 2. System / Component / Process Design (qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric")
- `PI21.C3` 3. Alternatives & Creativity (qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric")
- `PI21.C4` 4. Application of Engineering, Science & Mathematics (qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric")
- `PI21.C5` 5. Analysis & System Integration (qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric")
- `PI21.C6` 6. Evaluation Against Requirements (qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric")
- `PI21.C7` 7. Risks & Trade-offs (qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric")
- `PI21.C8` 8. Iteration & Improvement (qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric")

###### Required evidence components
| Evidence key | Status | Basis | Expected student evidence | Carried by | Coverage |
|---|---|---|---|---|---|
| PI21.C1.1 | required | meet_descriptor, checklist | Problem definition with needs, requirements and stakeholders. | T1 | technical_step |
| PI21.C2.2 | required | meet_descriptor, checklist | Design description or drawings mapped to the requirements. | T2.a, T2.b | technical_step |
| PI21.C3.3 | required | meet_descriptor, checklist | Alternatives, a comparison and a justified selection. | T3.a | technical_step |
| PI21.C4.4 | required | meet_descriptor, checklist | Named principles with calculations or results linked to design decisions. | T3.b | technical_step |
| PI21.C5.5 | required | meet_descriptor, checklist | Analysis results and an integration description (for example interfaces or interactions between parts). | T3.c | technical_step |
| PI21.C6.6 | required | meet_descriptor, checklist | Requirement-by-requirement evaluation with results and limitations. | T4 | technical_step |
| PI21.C7.7 | required | meet_descriptor, checklist | Risk list and explained trade-offs linked to decisions. | T5.a | technical_step |
| PI21.C8.8 | required | meet_descriptor, checklist | Documented iteration: the change, the trigger and the justification. | T5.b | technical_step |

###### Student task to CLO / PI / criterion mapping
| Question | Task | Kind | CLOs | PIs | Criteria | Evidence keys |
|---|---|---|---|---|---|---|
| T1 | T1 | skeleton | 2.1, 2.2 | PI21 | PI21.C1 | PI21.C1.1 |
| T2.a | T2 | core | 2.1 | PI21 | PI21.C2 | PI21.C2.2 |
| T2.b | T2 | core | 2.2 | PI21 | PI21.C2 | PI21.C2.2 |
| T3.a | T3 | skeleton | 2.1, 2.2 | PI21 | PI21.C3 | PI21.C3.3 |
| T3.b | T3 | skeleton | 2.1, 2.2 | PI21 | PI21.C4 | PI21.C4.4 |
| T3.c | T3 | skeleton | 2.1, 2.2 | PI21 | PI21.C5 | PI21.C5.5 |
| T4 | T4 | skeleton | 2.1, 2.2 | PI21 | PI21.C6 | PI21.C6.6 |
| T5.a | T5 | skeleton | 2.1, 2.2 | PI21 | PI21.C7 | PI21.C7.7 |
| T5.b | T5 | skeleton | 2.1, 2.2 | PI21 | PI21.C8 | PI21.C8.8 |

###### Individual evidence: activity to criteria
| Activity | Mandatory | Supports (criterion) | Underlying QAC-derived prompts |
|---|---|---|---|
| I1 Walkthrough of a key decision | yes | PI21.C2, PI21.C1, PI21.C3, PI21.C4 | PI21.C2: Explain one important design decision in your team's work and why it was selected. / PI21.C1: Explain the main problem in your team's work and identify one key requirement that influenced the design. / PI21.C3: Identify one alternative considered for your team's work and explain why it was not selected. / PI21.C4: Explain one principle used in the design for your team's work and how it supported a design decision. |
| I2 Walkthrough of checking and improvement | yes | PI21.C5, PI21.C6, PI21.C7, PI21.C8 | PI21.C5: Explain how one part of the design for your team's work interacts with or affects another part. / PI21.C6: Identify one requirement and explain how the design for your team's work was evaluated against it. / PI21.C7: Identify one risk or trade-off in your team's work and explain how it affected the design. / PI21.C8: Describe one change made to the design for your team's work and explain why it was made. |

###### Coverage
- Required evidence components: 8; covered: 8; uncovered: none
- Generic fallback used for: none
- Optional guidance included: none; not included: none

###### Preconditions on the set problem
- (PI21) The task must be a design task with stated needs. State them: [[NEEDS: the needs or requirements the design must meet]].

###### Academic warnings
- **open_profile_question** CLO 2.2: Does "using finite state machines" qualify only "sequential systems" or both "control units" and "sequential systems"?

###### Unresolved QAC interpretation questions
- QAC-08 (open): How QAC intends the Team checklist to apply to a wholly Individual work product, and whether SO1/SO3/SO4 need Group variants, is unresolved.
- QAC-13 (partially_resolved): How several assessments for one SO are delimited in the Main sheet is undefined; this request describes one assessment.
- QAC-LEVEL (open): Required evidence rests on the Meet-level descriptor and the QAC checklist; whether QAC also requires Above-level evidence (marked optional guidance here) is not stated.


---

## 4. Before / after

| | First version | Previous refinement | This round |
|---|---|---|---|
| A: required items / tasks | 6 components / — | 4 questions | 4 sub-questions in 3 tasks |
| B: required items / tasks | 6 / — | 6 questions | 6 sub-questions in 4 tasks |
| C: required items / tasks | 8 / — | 9 questions | 9 sub-questions in 5 tasks |
| Average question length (A / B / C) | — | 258 / 294 / 257 characters | 175 / 205 / 149 characters |
| Longest student question | — | 439 characters | 298 characters |
| “For example” lists inside questions | n/a | 4 / 4 / 7 | 0 / 0 / 0 (moved to `considerations`) |
| Individual items for Group (B / C) | 3 / 8 (one per criterion) | 3 / 8 | **1 / 2** activities supporting 3 / 8 criteria |
| Shared system | always imposed | justified pairs only | optional recommendation; modes `recommended`/`integrated`/`separate` |
| Course-specific text in engine code | yes | yes (fallback stem) | none (tested); new course = data only |
| Required evidence covered | all | all | all (A 4/4, B 4/4, C 8/8; no generic fallback) |

## 5. Critical evaluation

**Automated structural checks (not academic validity).** `test_assessment_design_engine.py`: **81 tests**, all passing. New in this round: no “for example” or lens text in student questions; question length cap; structured per-CLO considerations; task grouping order, ids and trace; clustered individual evidence (activity counts, criteria supported, only selected criteria, mechanisms, no scoring vocabulary); the three integration modes, their warnings and full coverage in every mode; synthetic-course extensibility; engine free of course-specific content. Phase 1 (44), Phase 2 (45) and the regression suites also pass.

**Academic judgments (author’s preliminary assessment for your review).**

| Criterion | A | B | C | Comment |
|---|---|---|---|---|
| Readability of student text | Strong | Adequate–Strong | Strong | Short, single-demand sub-questions under clear task titles; B still opens with a six-placeholder scenario. |
| Technical relevance to CLO wording | Adequate | Adequate | Adequate | Unchanged: core questions follow each CLO; relevance elsewhere depends on bank lenses (now only in instructor considerations). |
| Individual evidence for groups | n/a | Strong | Adequate–Strong | One or two walkthroughs replace per-criterion questions; each lists its criteria. The walkthroughs are long compound prompts; workload for students and markers is untested. |
| Faithfulness to QAC | Strong | Strong | Strong | Unchanged. Individual activities are CIP guidance derived from the QAC individual checklist items; no scoring rule added. |
| Flexibility of integration | n/a | Strong | Strong | The instructor can choose either layout; the engine states the recommendation but does not enforce it. |
| Ease of editing | Strong | Adequate | Adequate–Strong | Text can be edited directly; considerations and placeholders are separate lists. |

**Remaining weaknesses**
1. Skeleton questions on alternatives, principles, analysis, evaluation, risks and iteration are still one reusable text per criterion; CLO specificity there exists only in the optional considerations.
2. Lenses (technical considerations) are my suggestions and unreviewed by a subject expert; because they are now out of the question text, an instructor who ignores them gets very generic questions for these tasks.
3. Scenarios remain placeholders (five to six per part in B); the instructor must write the actual problem and specification.
4. Individual walkthrough prompts are compound (three or four points each); whether students can answer them in the time allowed, and whether they evidence each listed criterion, needs academic testing. Individually evaluated sections or demonstrations are only described, not generated.
5. Verb–PI tensions (CLO 1.1 and 1.2 with PI11–PI13; CLO 2.1/2.2 with PI41/PI42) remain flagged, not resolved; the mappings were not changed.
6. Integration recommendations and cluster definitions are the author’s curated judgments and need academic review.
7. Coverage remains SO1–SO4 PIs, project/document/exam rule groups and six EE 322 CLOs; lab practical, demonstration, oral formats and PI51–PI72 are unsupported.
8. In `separate` mode PI11–PI13 questions are generated for each part, so a request may repeat problem-definition tasks per part; the instructor may merge them.

## 6. Files

| Path | Purpose |
|---|---|
| `data/ee-technical-component-bank.json` | Bank: components, step skeletons, task groups, lens labels, per-course integration recommendations |
| `data/ee-assessment-design-rules.json` | QAC-derived evidence rules plus individual-evidence activities and mechanisms |
| `scripts/assessment_design_engine.py` | Engine v0.2 (modes, tasks, considerations, individual evidence; course-agnostic) |
| `scripts/technical_component_content.py`, `generate_technical_component_bank.py` | Authored bank content and generator |
| `scripts/run_phase3_scenarios.py` | Regenerates `docs/phase3-demonstrations/*` including the alternative separate layout |
| `scripts/test_assessment_design_engine.py` | 81 structural tests |

Stopped after this refinement; nothing committed; Phase 4 not started.
