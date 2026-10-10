# SO Assessment Preparation Tool — Phase 3 Refinement Report

Technical assessment contextualization, EE 322 pilot. Branch `claude/so-assessment-clo-profiles-ee322`; all Phase 2 and Phase 3 work preserved and uncommitted; nothing merged; no interface, exporter or AI. Approved curriculum, QAC rubrics, QAC templates and CLO semantic profiles are unchanged.

## 1. What changed

| Area | Before (first Phase 3) | After (this refinement) |
|---|---|---|
| Source of technical content | none beyond the CLO label | `data/ee-technical-component-bank.json`: one curated core component per approved EE 322 CLO (6), reusable skeleton steps, integration judgments |
| Task construction | PI evidence statements with the CLO label substituted | scenario + CLO-specific core questions + PI-evidence questions that are merged when they overlap |
| Multi-CLO | always one shared system | shared subject only for CLO pairs the bank justifies; otherwise separate parts |
| Output | one long document mixing students’ tasks, rubric text and traceability | **A** instructor-editable framework (student-facing) and **B** requirements and traceability record |
| Rubric fidelity | some compulsory thresholds and Above-level items required | no thresholds; Above-level items (PI12 justification, PI13 interpretation) are optional guidance; required evidence rests on Meet-level descriptor + QAC checklist |
| Presentation | rubric requirement repeated per component, task labels repeated | no PI codes or rubric text in student text; overlapping requirements merged into one question |

## 2. Technical component bank (Task 1)

Each component is derived from the approved CLO wording and its semantic profile (fingerprint-checked; a changed CLO makes the component stale and blocks generation). **Core steps** follow the CLO’s verb, object and stated conditions; everything the CLO does not state is an instructor placeholder. **Lenses** (short technical phrases such as clocking and reset assumptions, delay paths, state encodings) appear only inside “(for example …)” clauses and are never compulsory; **illustrative examples** are the existing profile examples and stay optional.

| CLO | Technical component | Action | Expected student artifacts | Compatible method families | Core steps |
|---|---|---|---|---|---|
| 1.1 | processor component organization and operation | explain | annotated block diagram of the assessed processor components; written explanation of their organization and operation | design_project, written_report, homework, exam_item | c1, c2 |
| 1.2 | memory technologies and organization | recognize | identification of the assessed memory topics (table or short answers) | homework, exam_item, simulation_assignment, written_report | c1 |
| 1.3 | RTL modelling of a digital component | model | HDL source of the RTL description; statement of the modelling assumptions, parameters and governing relationships | design_project, written_report, homework, lab_report, simulation_assignment, exam_item | c1, c2 |
| 2.1 | design of arithmetic, logic and timing components | design | design of the arithmetic, logic or timing component in the chosen form; statement of the requirements it was designed against | design_project, written_report, homework, lab_report, exam_item | c1 |
| 2.2 | FSM-based control design | design | state diagram or state table (states, transitions, outputs); description of how the controller produces the required control behaviour | design_project, written_report, homework, lab_report, exam_item | c1 |
| 3.1 | implementation and verification of an integrated digital system | implement and verify | design sources of the integrated datapath-and-control system; verification evidence and outcome | design_project, simulation_assignment, lab_report, written_report | c1, c2 |

The bank also records, per component, verb–PI tensions (for example “Explain” or “Recognize” mapped to PI12/PI13) and the integration judgments: CLOs are integrated into one part only if every pair is listed — 1.1–1.3, 1.3–2.1, 1.3–2.2, 2.1–2.2, 1.3–3.1, 2.1–3.1, 2.2–3.1. All other combinations (anything with 1.2, and 1.1 with 2.x/3.1) become separate parts. These judgments are the author’s proposals for academic review.

## 3. Contextualization adapters (Task 2)

Deterministic composition of: CLO profile (stated conditions, scope notes, uncertainties), approved method (family → rule group, compatibility), selected PIs, QAC-derived evidence components, bank components, and Individual/Group classification.
1. **Parts:** CLOs are grouped by the bank’s integration rule.
2. **Scenario:** built from the components’ scenario slots (component, specification, language/tools, platform, application, reference processor…), each an instructor placeholder; an integrated part uses one `SYSTEM` slot with a justified shared subject.
3. **Questions:** core steps of each CLO + only those skeleton steps needed to carry still-uncovered evidence. A skeleton step can **absorb** an overlapping one (for example defining requirements for PI21 also carries PI11’s problem identification), so the same demand is not asked twice.
4. **Method adaptation:** exam items use only exam-suitable steps and exam evidence components; Group adds contribution record and per-student responses; Individual does not.
5. **Coverage check:** every required evidence component of every selected PI must be carried by a question; any gap falls back to the generic rule statement, is marked `generic_fallback`, and raises a warning.

## 4. Presentation (Task 3)

* **A — Instructor-editable framework:** title, objective (built from the CLO wording), scenario, numbered questions, optional extension questions, deliverables, Individual/Group instructions, optional standards/contexts/stakeholders/illustrative examples, and the placeholder list.
* **B — Requirements and traceability record:** selected CLOs/SOs/PIs, integration decisions, official QAC criteria, required evidence components (status, basis, carried-by, coverage), question → CLO/PI/criterion mapping, coverage, missing evidence, academic warnings and unresolved QAC questions.

## 5. Rubric fidelity (Task 5)

| Item | Resolution |
|---|---|
| PI12 “justify modelling choices / what the model does and does not represent” | Rests only on the Above-level descriptor → `optional_guidance`; appears as an optional extension question |
| PI13 “interpret the solution / how correctness was judged” | Above-level descriptor only → `optional_guidance` |
| Numeric thresholds (“at least N”, `[[..._N_...]]`) | Removed everywhere (tests forbid them in rules and required questions) |
| PI21 C7/C8, PI22–PI24, PI41 wording | Reworded without counts or “at least one” |
| Compulsory technical conditions | Only conditions stated in the CLO (for example HDL, RTL level, FSM, FPGA hardware) are carried as requirements; lenses and examples are optional |
| Individual/Group | Treatment retained; QAC-08 (how the Team checklist applies to a wholly Individual work product; Group variants for SO1/SO3/SO4), QAC-13 and a new item “QAC-LEVEL” (is Above-level evidence ever required?) are listed as unresolved in every record |

## 6. Demonstrations (Task 6)

Same three scenarios as before, regenerated. Full JSON and Markdown: `docs/phase3-demonstrations/` (first-version outputs are kept in `docs/phase3-demonstrations/v1/`).

### Scenario A — single CLO (CLO 1.3, Simulation/Computational Assignments, Individual, SO1 PI11–PI13)

#### A. Instructor-editable framework

##### Simulation/Computational Assignments: RTL modelling of a digital component

*EE 322 • Simulation/Computational Assignments • Individual assessment*

###### Objective
Demonstrate that you can model digital components of microprocessor-based systems using HDL at the RTL level.

###### Part A — RTL modelling of a digital component

**Scenario.** Component to model: [[COMPONENT_1: the digital component to be modelled, from the digital components of microprocessor-based systems the CLO refers to]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Language and tools: [[HDL_CHOICE_1: which HDL and tools; the CLO names none]].

**Q1.** For the problem defined by the scenario above, identify the key requirements, the interacting variables (for example inputs, outputs, register contents and control conditions) and the technical issues (for example clocking and reset behaviour, bit widths or concurrent register updates) that it involves.

**Q2.** Explain why these items matter and how the important variables interact (for example how register updates and control conditions combine in each clock cycle).

**Q3.** Model the component in the scenario using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests (for example clocking, reset and bit-width assumptions and the register-transfer rules), and submit the HDL source.

**Q4.** Show that your RTL description produces the behaviour required by the specification, using [[EVIDENCE_METHOD_1: reasoned trace, test cases, simulation or another method; the CLO does not mandate one]]. Name the principles and method that you apply, show the working, and say what the outcome shows.

###### Optional extension questions
**E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.

**E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

###### Expected deliverables
- **D1** Report with the submitted model/source files and results (per student): problem identification; explanation of significance and interactions; RTL model and statement of its basis; evidence that the model meets the specification

###### Individual assessment instructions
- Each student submits their own work; the evidence for every criterion is produced and explained by that student.

###### Optional considerations for the instructor (none is a requirement)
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

###### Required evidence components
| Evidence key | Status | Basis | Expected student evidence | Carried by | Coverage |
|---|---|---|---|---|---|
| PI11.C1.a | required | meet_descriptor, checklist | Labelled list or table of requirements, variables and technical issues tied to the stated problem. | Q1 | technical_step |
| PI11.C1.b | required | meet_descriptor, checklist | Explanation naming the important interactions and their effect on the solution. | Q2 | technical_step |
| PI12.C1.a | required | meet_descriptor, checklist | Model description with assumptions, parameters and governing relationships stated explicitly. | Q3 | technical_step |
| PI12.C1.b | optional_guidance | above_descriptor | Justification of key modelling choices and a statement of model scope. | E1 | technical_step |
| PI13.C1.a | required | meet_descriptor, checklist | Worked solution or recorded procedure with the principles and method named. | Q4 | technical_step |
| PI13.C1.b | optional_guidance | above_descriptor | Interpretation of the result and the stated basis for judging it correct and complete. | E2 | technical_step |

###### Student task to CLO / PI / criterion mapping
| Question | Part | Kind | CLOs | PIs | Criteria | Evidence keys |
|---|---|---|---|---|---|---|
| Q1 | A | skeleton | 1.3 | PI11 | PI11.C1 | PI11.C1.a |
| Q2 | A | skeleton | 1.3 | PI11 | PI11.C1 | PI11.C1.b |
| E1 (optional) | A | skeleton | 1.3 | PI12 | PI12.C1 | PI12.C1.b |
| Q3 | A | core | 1.3 | PI12 | PI12.C1 | PI12.C1.a |
| E2 (optional) | A | skeleton | 1.3 | PI13 | PI13.C1 | PI13.C1.b |
| Q4 | A | core | 1.3 | PI13 | PI13.C1 | PI13.C1.a |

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

Approved-method intersection: Design Project Assignment and Homework and Classwork Assignments (Simulation/Computational Assignments is correctly rejected for this pair).

#### A. Instructor-editable framework

##### Design Project Assignment: processor component organization and operation and RTL modelling of a digital component

*EE 322 • Design Project Assignment • Group assessment*

###### Objective
Demonstrate that you can explain the functional organization and operation of microprocessor components including datapath, control unit, registers, ALU, and buses; and model digital components of microprocessor-based systems using HDL at the RTL level.

###### Part A — processor component organization and operation and RTL modelling of a digital component
*These tasks concern one problem (shared subject: the processor component that is explained and modelled).*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the processor component that is explained and modelled]]. Reference processor: [[PROCESSOR_1: the processor or processor subset used as the reference]]. Operation to explain: [[OPERATION_FOCUS_1: the operation to be explained; the CLO does not define "operation"]]. Problem: [[PROBLEM_1: a complex engineering problem concerning the interaction of the assessed components]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Language and tools: [[HDL_CHOICE_1: which HDL and tools; the CLO names none]].

**Q1.** For the problem defined by the scenario above, identify the key requirements, the interacting variables (for example data paths, register contents, control signals and bus transfers; inputs, outputs, register contents and control conditions) and the technical issues (for example conflicts for shared resources or the sequencing of control signals; clocking and reset behaviour, bit widths or concurrent register updates) that it involves.

**Q2.** Explain why these items matter and how the important variables interact (for example how control signals determine data movement through the datapath; how register updates and control conditions combine in each clock cycle).

**Q3.** Explain the functional organization of the processor components of the system in the scenario: the role of each component and how the components are connected. Support your explanation with an annotated block diagram and say what the diagram shows.

**Q4.** Explain the operation of the processor components of the system in the scenario working together: describe how the components cooperate to carry out the operation named in the scenario, and justify your explanation from the control and data behaviour involved.

**Q5.** Model the digital components of the system in the scenario using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests (for example clocking, reset and bit-width assumptions and the register-transfer rules), and submit the HDL source.

**Q6.** Show that your RTL description produces the behaviour required by the specification, using [[EVIDENCE_METHOD_1: reasoned trace, test cases, simulation or another method; the CLO does not mandate one]]. Name the principles and method that you apply, show the working, and say what the outcome shows.

###### Optional extension questions
**E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.

**E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

###### Expected deliverables
- **D1** Project report with the sections requested above (per team): problem identification; explanation of significance and interactions; annotated block diagram and explanation of organization; explanation of operation; RTL model and statement of its basis; evidence that the model meets the specification
- **D2** Contribution record (who produced which part) (per team)
- **D3** Individual responses (one set per student) (per student)

###### Group assessment instructions
- The team produces one shared deliverable. Each member is assigned an identified part and keeps a short contribution record; the instructor states how the parts are integrated.
- Team size: [[TEAM_SIZE: team size]]. Allocation of parts to members: [[PART_ALLOCATION: how identified parts are allocated]].
- **A shared group mark does not establish an individual student's PI attainment. For every criterion, each student also provides the individual verification evidence listed for that criterion (QAC "Individual Assessment" checklist items).**

Individual responses (each student answers separately):
- Identify one important interaction between variables and one key technical issue in your team's work and explain their significance.
- Explain one important assumption, parameter or governing relationship in the model for your team's work and why it is appropriate.
- Explain the method used to solve the problem in your team's work, why it was appropriate, and one important step in obtaining the solution.

###### Optional considerations for the instructor (none is a requirement)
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

###### Required evidence components
| Evidence key | Status | Basis | Expected student evidence | Carried by | Coverage |
|---|---|---|---|---|---|
| PI11.C1.a | required | meet_descriptor, checklist | Labelled list or table of requirements, variables and technical issues tied to the stated problem. | Q1 | technical_step |
| PI11.C1.b | required | meet_descriptor, checklist | Explanation naming the important interactions and their effect on the solution. | Q2 | technical_step |
| PI12.C1.a | required | meet_descriptor, checklist | Model description with assumptions, parameters and governing relationships stated explicitly. | Q5 | technical_step |
| PI12.C1.b | optional_guidance | above_descriptor | Justification of key modelling choices and a statement of model scope. | E1 | technical_step |
| PI13.C1.a | required | meet_descriptor, checklist | Worked solution or recorded procedure with the principles and method named. | Q6 | technical_step |
| PI13.C1.b | optional_guidance | above_descriptor | Interpretation of the result and the stated basis for judging it correct and complete. | E2 | technical_step |

###### Student task to CLO / PI / criterion mapping
| Question | Part | Kind | CLOs | PIs | Criteria | Evidence keys |
|---|---|---|---|---|---|---|
| Q1 | A | skeleton | 1.1, 1.3 | PI11 | PI11.C1 | PI11.C1.a |
| Q2 | A | skeleton | 1.1, 1.3 | PI11 | PI11.C1 | PI11.C1.b |
| E1 (optional) | A | skeleton | 1.1, 1.3 | PI12 | PI12.C1 | PI12.C1.b |
| Q3 | A | core | 1.1 |  |  |  |
| Q4 | A | core | 1.1 |  |  |  |
| Q5 | A | core | 1.3 | PI12 | PI12.C1 | PI12.C1.a |
| E2 (optional) | A | skeleton | 1.1, 1.3 | PI13 | PI13.C1 | PI13.C1.b |
| Q6 | A | core | 1.3 | PI13 | PI13.C1 | PI13.C1.a |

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


---

### Scenario C — multiple rubric criteria (CLOs 2.1 + 2.2, Design Project Assignment, Group, SO2 PI21 with eight QAC criteria)

#### A. Instructor-editable framework

##### Design Project Assignment: design of arithmetic, logic and timing components and FSM-based control design

*EE 322 • Design Project Assignment • Group assessment*

###### Objective
Demonstrate that you can design arithmetic, logic, and timing components such as ALUs, registers, counters, and clock/timing circuits; and design control units and sequential systems using finite state machines for system control applications.

###### Part A — design of arithmetic, logic and timing components and FSM-based control design
*These tasks concern one problem (shared subject: the datapath-and-controller design).*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the datapath-and-controller design]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Control application: [[APPLICATION_1: the system control application; the CLO names none]].

**Q1.** Define the need that the datapath-and-controller design must satisfy, the requirements (for example function, operand width, speed or timing, and resource use; inputs, outputs, sequencing and reset or safe-state behaviour), and the stakeholders or other parts of the system that depend on it.

**Q2.** Design the arithmetic, logic and timing components of the system in the scenario to meet the specification. Present the design in [[DESIGN_FORM_1: schematic, logic diagram, HDL or another form; the CLO does not fix one]] and show how its parts achieve the required behaviour.

**Q3.** Design the control unit of the system in the scenario using a finite state machine. Present the state diagram or state table (states, transitions and outputs) and show how it produces the required control behaviour.

**Q4.** Describe the alternatives that you considered (for example alternative circuit structures, such as different adder or counter organisations; different state encodings or Moore and Mealy formulations), compare them, and justify your selection.

**Q5.** Identify the engineering, science and mathematics principles that you applied (for example Boolean algebra, number representation, propagation-delay and clock-period reasoning; state-machine reasoning and state-transition analysis) and show where their results support a design decision.

**Q6.** Analyse the datapath-and-controller design and show how its main elements work together (for example delay paths and the interaction of sub-blocks; state transitions and the interaction between the controller and what it controls).

**Q7.** Evaluate the datapath-and-controller design against each requirement that you stated (for example functional correctness and the timing requirement; the required output sequence), reporting the results and any limitation or unmet requirement.

**Q8.** Identify the relevant risks (for example worst-case delay, overflow, glitches or metastability; deadlock or unreachable states, incomplete transitions and behaviour on reset or fault) and explain the important trade-offs and how they influenced your decisions.

**Q9.** Describe a change that you made to the datapath-and-controller design as a result of evaluation, testing or feedback (for example a requirement found unmet during analysis; an unspecified transition or incorrect output sequence found during checking), and justify it.

###### Expected deliverables
- **D1** Project report with the sections requested above (per team): problem and requirements definition; component design; finite-state-machine controller design; alternatives and justification; principles, working and links to decisions; analysis and integration; requirement-by-requirement evaluation; risks and trade-offs; design iteration record
- **D2** Contribution record (who produced which part) (per team)
- **D3** Individual responses (one set per student) (per student)

###### Group assessment instructions
- The team produces one shared deliverable. Each member is assigned an identified part and keeps a short contribution record; the instructor states how the parts are integrated.
- Team size: [[TEAM_SIZE: team size]]. Allocation of parts to members: [[PART_ALLOCATION: how identified parts are allocated]].
- **A shared group mark does not establish an individual student's PI attainment. For every criterion, each student also provides the individual verification evidence listed for that criterion (QAC "Individual Assessment" checklist items).**

Individual responses (each student answers separately):
- Explain the main problem in your team's work and identify one key requirement that influenced the design.
- Explain one important design decision in your team's work and why it was selected.
- Identify one alternative considered for your team's work and explain why it was not selected.
- Explain one principle used in the design for your team's work and how it supported a design decision.
- Explain how one part of the design for your team's work interacts with or affects another part.
- Identify one requirement and explain how the design for your team's work was evaluated against it.
- Identify one risk or trade-off in your team's work and explain how it affected the design.
- Describe one change made to the design for your team's work and explain why it was made.

###### Optional considerations for the instructor (none is a requirement)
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

###### Required evidence components
| Evidence key | Status | Basis | Expected student evidence | Carried by | Coverage |
|---|---|---|---|---|---|
| PI21.C1.1 | required | meet_descriptor, checklist | Problem definition with needs, requirements and stakeholders. | Q1 | technical_step |
| PI21.C2.2 | required | meet_descriptor, checklist | Design description or drawings mapped to the requirements. | Q2, Q3 | technical_step |
| PI21.C3.3 | required | meet_descriptor, checklist | Alternatives, a comparison and a justified selection. | Q4 | technical_step |
| PI21.C4.4 | required | meet_descriptor, checklist | Named principles with calculations or results linked to design decisions. | Q5 | technical_step |
| PI21.C5.5 | required | meet_descriptor, checklist | Analysis results and an integration description (for example interfaces or interactions between parts). | Q6 | technical_step |
| PI21.C6.6 | required | meet_descriptor, checklist | Requirement-by-requirement evaluation with results and limitations. | Q7 | technical_step |
| PI21.C7.7 | required | meet_descriptor, checklist | Risk list and explained trade-offs linked to decisions. | Q8 | technical_step |
| PI21.C8.8 | required | meet_descriptor, checklist | Documented iteration: the change, the trigger and the justification. | Q9 | technical_step |

###### Student task to CLO / PI / criterion mapping
| Question | Part | Kind | CLOs | PIs | Criteria | Evidence keys |
|---|---|---|---|---|---|---|
| Q1 | A | skeleton | 2.1, 2.2 | PI21 | PI21.C1 | PI21.C1.1 |
| Q2 | A | core | 2.1 | PI21 | PI21.C2 | PI21.C2.2 |
| Q3 | A | core | 2.2 | PI21 | PI21.C2 | PI21.C2.2 |
| Q4 | A | skeleton | 2.1, 2.2 | PI21 | PI21.C3 | PI21.C3.3 |
| Q5 | A | skeleton | 2.1, 2.2 | PI21 | PI21.C4 | PI21.C4.4 |
| Q6 | A | skeleton | 2.1, 2.2 | PI21 | PI21.C5 | PI21.C5.5 |
| Q7 | A | skeleton | 2.1, 2.2 | PI21 | PI21.C6 | PI21.C6.6 |
| Q8 | A | skeleton | 2.1, 2.2 | PI21 | PI21.C7 | PI21.C7.7 |
| Q9 | A | skeleton | 2.1, 2.2 | PI21 | PI21.C8 | PI21.C8.8 |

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

## 7. Before / after comparison

| | A before | A after | B before | B after | C before | C after |
|---|---|---|---|---|---|---|
| Required items shown to students | 6 components | 4 questions + 2 optional | 6 components | 6 questions + 2 optional | 8 components | 9 questions |
| Instructor placeholders | 6 | 5 | 11 | 10 | 11 | 7 |
| Length of the generated document | 6.8 kB (one document) | 3.6 kB framework + separate record | 9.2 kB | 6.9 kB framework + record | 10.5 kB | 7.1 kB framework + record |
| Rubric text / PI codes in student text | codes in tables | none | codes in tables | none | codes in tables | none |
| Compulsory thresholds | 2 (“N items”) | none | 2 | none | 2 | none |
| Shared system imposed | n/a | n/a | yes (always) | yes, justified for 1.1+1.3 | yes (always) | yes, justified for 2.1+2.2 |
| Required evidence covered | all | all (4 of 4) | all | all (4 of 4) | all | all (8 of 8) |
| Generic fallback needed | n/a | none | n/a | none | n/a | none |

Illustration (PI12, Scenario A). Before: “Formulate an engineering or mathematical model for T1 (modeling digital components of microprocessor-based systems): state the assumptions, the parameters and the governing relationships …”. After: “Model the component in the scenario using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests (for example clocking, reset and bit-width assumptions and the register-transfer rules), and submit the HDL source.” — the PI12 evidence is now carried by the CLO’s own technical action.

## 8. Critical evaluation

**Automated structural checks (not academic validity).** `test_assessment_design_engine.py` (65 tests) covers: bank currency and fingerprints against the profiles; one component per EE 322 CLO; stated CLO conditions kept; illustrative lenses only inside “for example” clauses; skeleton steps free of course vocabulary; every evidence key has a step; bank/method compatibility and stale-bank rejection; fallback and missing-component behaviour; integration (natural pairs integrated, unrelated CLOs separate, no shared system forced); absorption/no repetition; no rubric codes in student text; no thresholds; optional guidance never counted as required; Individual/Group differences; exam compactness; academic warnings surfaced; plus all previous validation, intersection, stale-profile, determinism and preservation checks. Phase 1 (44), Phase 2 (45) and regression suites pass.

**Academic judgments (author’s preliminary assessment for your review).**

| Criterion | A | B | C | Comment |
|---|---|---|---|---|
| 1. Technical relevance to CLO wording | Adequate | Adequate | Adequate | Core questions follow each CLO verb, object and stated conditions (HDL/RTL, FSM, shared datapath-controller). Relevance still depends on the placeholders the instructor fills. |
| 2. Coherence of student tasks | Adequate–Strong | Adequate | Strong | A and C read as a logical sequence (scenario → define → build → evidence). B joins explanation and RTL modelling around one component; the sequence is acceptable but the scenario carries six placeholders. |
| 3. Adequacy of expected evidence | Adequate | Adequate | Strong | Evidence is stated per question in record B; quantity and quality criteria are left to the instructor. |
| 4. Faithfulness to QAC rubrics | Strong | Strong | Strong | Required evidence = Meet-level descriptor + checklist; Above-level items optional; no thresholds; official labels and checklists only in record B. The “basis” tags are authored, not machine-verified against rubric wording. |
| 5. Ease of editing into a real assignment | Adequate | Adequate–Weak | Adequate | The instructor must supply the actual problem, specification and tool choices; Q-text then needs light editing. B/C questions repeat “the system in the scenario”. |
| 6. Treatment of multiple CLOs | n/a | Adequate | Adequate | Integration is justified and recorded; separate parts are used otherwise. The pair judgments are proposals, not approved academic positions. |
| 7. Absence of repetition / unsupported requirements | Strong | Adequate | Adequate | Overlaps are merged and rubric text is not repeated, but lens lists from two components concatenate into long “for example” clauses (B, C Q1, Q4–Q8). Group individual responses repeat the shape of the team questions by design. |

**Remaining weaknesses (explicit)**
1. **Skeleton questions are still generic.** PI21 questions on alternatives, principles, analysis, evaluation, risks and iteration are one reusable skeleton; technical specificity comes only from lens phrases. Only the 1–2 core steps per CLO are genuinely CLO-specific.
2. **Lenses are my technical suggestions** (for example worst-case delay, metastability, clocking and reset assumptions, Moore/Mealy). They are optional and unreviewed by a subject expert.
3. **Scenarios are placeholders, not problems.** The engine does not write the technical problem or specification; it cannot without inventing content.
4. **Verb/PI tensions remain** for CLO 1.1 and 1.2 with PI11–PI13 (and CLO 2.1/2.2 with PI41/PI42). The engine builds questions and warns, but whether the approved mappings are intended is an academic question (not changed).
5. **Integration judgments** (which CLO pairs share one problem) are curated opinions needing review; combinations of three or four CLOs rely on the all-pairs rule.
6. **Coverage is limited** to SO1–SO4 PIs, project/document/exam rule groups, and the six EE 322 CLOs. Laboratory practical, demonstration and oral formats, PI51–PI72 and other courses have no bank content; other courses degrade to skeleton questions with a warning.
7. **Group individual-responses** are QAC-derived prompts phrased generically (“your team’s work”) and ask for one response per criterion; their workload is untested. Group/Individual interpretation (QAC-08) is still open.
8. **Unverified workload:** PI21 produces nine required questions; the engine does not judge whether that fits one assessment.

## 9. Files

| Path | Purpose |
|---|---|
| `data/ee-technical-component-bank.json` | Curated technical component bank (generated by `scripts/generate_technical_component_bank.py` from `scripts/technical_component_content.py`) |
| `data/ee-assessment-design-rules.json` | QAC-derived evidence rules, now with required/optional status and no thresholds |
| `scripts/assessment_design_engine.py` | Updated deterministic engine (v0.2) and renderers for outputs A and B |
| `scripts/run_phase3_scenarios.py` | Regenerates `docs/phase3-demonstrations/*` (`--check` detects stale files) |
| `scripts/test_assessment_design_engine.py` | 65 structural tests |
| `docs/phase3-demonstrations/` | Regenerated scenarios (`.json`, `.framework.md`, `.requirements.md`); `v1/` holds the first version |

Stopped after the refinement; nothing committed; Phase 4 not started.
