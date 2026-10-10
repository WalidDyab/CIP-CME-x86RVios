# Design Project Assignment — EE 322, CLO 1.1, 1.3: explaining microprocessor components; modeling digital components of microprocessor-based systems

| Item | Value |
|---|---|
| Course | EE 322 |
| Assessment method | Design Project Assignment (family: design_project) |
| Classification | Group |
| Selected SOs | SO1 |
| Selected PIs | PI11, PI12, PI13 |
| Approved-method intersection | Design Project Assignment; Homework and Classwork Assignments |

## Selected CLOs (approved wording)
- **CLO 1.1** (EE322-CLO-1.1; SOs SO1, SO3): Explain the functional organization and operation of microprocessor components including datapath, control unit, registers, ALU, and buses.
- **CLO 1.3** (EE322-CLO-1.3; SOs SO1, SO2): Model digital components of microprocessor-based systems using HDL at the RTL level.

## Applicable QAC rubric criteria (official)
- `PI11.C1` PI11 Identify the key requirements, interacting variables, and technical issues of a complex engineering problem — qac-so1-ver01-rubric, sheet "Rubric"
- `PI12.C1` PI12  Formulate an engineering or mathematical model of a complex engineering problem using appropriate assumptions, parameters, and governing relationships. — qac-so1-ver01-rubric, sheet "Rubric"
- `PI13.C1` PI13  Solve the formulated complex engineering problem by applying appropriate principles of engineering, science, and mathematics using suitable analytical, computational, or experimental methods. — qac-so1-ver01-rubric, sheet "Rubric"

## Tasks
### T1 (CLO 1.1): explaining microprocessor components
Explain the functional organization and operation of [[ARTEFACT_1: the specific item(s) to be assessed, within: microprocessor components]]. Scope: [[SCOPE_1: which of the items the CLO lists (datapath; control unit; registers; ALU; buses) are assessed; the CLO does not make any one compulsory]].

Expected capability (profile interpretation, advisory): The student can explain the functional organization and the operation of the microprocessor components the CLO lists (datapath, control unit, registers, ALU, buses), in the sense in which the assessment context uses "operation".

Optional suggestions (not CLO requirements):
- A simple single-cycle or multicycle processor block diagram used as the reference architecture (the CLO does not fix an architecture).
- Following one instruction through the datapath while identifying the role of the control unit and register file.
- The selected microcontroller of the course as the reference processor.

### T2 (CLO 1.3): modeling digital components of microprocessor-based systems
Model [[ARTEFACT_2: the specific item to be assessed, within: digital components of microprocessor-based systems]] using HDL at the RTL level. Specification: [[SPEC_2: the specification or requirements the artefact must meet]]. Language and tools: [[HDL_CHOICE_2: which HDL and tools; the CLO names none]].

Expected capability (profile interpretation, advisory): The student can write a hardware description of a digital component at the register-transfer level, describing registers and the transfers/operations between them.

Conditions stated by the CLO (mandatory): "HDL"; "RTL level"

Optional suggestions (not CLO requirements):
- An ALU, register file, counter or simple memory block described in VHDL or Verilog at RTL.
- If the instructor wishes to include simulation: a simulator or tool flow covered by course topic 4 (optional).
- VHDL as the language, using the standard that the CIP standards library lists for this course.

**Integration:** All tasks concern one shared system; the instructor names it in the SYSTEM input.

## Task preconditions (mandatory)
- (PI11, PI12, PI13) The problem set by the instructor must be a complex engineering problem. List the complex-problem characteristics it involves: [[COMPLEX_CHARACTERISTICS: characteristics that apply, as used on the QAC Main sheet]].

## Required task components and expected evidence
| Component | PI / criterion | Applies to | Required component | Expected student evidence |
|---|---|---|---|---|
| R-PI11-project.a | PI11 / PI11.C1 | T1, T2 | For the problem defined in the shared system (T1, T2), list the key requirements, the interacting variables and the technical issues the solution must address. | Labelled list or table of requirements, variables and technical issues tied to the stated problem. |
| R-PI11-project.b | PI11 / PI11.C1 | T1, T2 | Explain why at least [[PI11_N_ITEMS: number of items, e.g. two]] of the listed items are significant to the shared system (T1, T2), and how at least one pair of variables or issues interacts. | Short explanation naming an interaction and its effect on the solution. |
| R-PI12-project.a | PI12 / PI12.C1 | T1, T2 | Formulate an engineering or mathematical model for the shared system (T1, T2): state the assumptions, the parameters and the governing relationships on which it rests. | Model description with assumptions, parameters and governing relationships stated explicitly. |
| R-PI12-project.b | PI12 / PI12.C1 | T1, T2 | Justify at least [[PI12_N_ITEMS: number of items, e.g. two]] key modelling choices made in the shared system (T1, T2) and state what behaviour of the problem the model does and does not represent. | Justification of selected modelling choices and a statement of model scope. |
| R-PI13-project.a | PI13 / PI13.C1 | T1, T2 | Solve the problem formulated for the shared system (T1, T2): name the engineering, science and mathematics principles applied and the analytical, computational or experimental method used, and show the working or procedure. | Worked solution or recorded procedure with the principles and method named. |
| R-PI13-project.b | PI13 / PI13.C1 | T1, T2 | Interpret the solution obtained for the shared system (T1, T2): explain what it means for the problem and how its correctness and completeness were judged (for example against a limiting case, a second method or measured behaviour). | Interpretation of the result and the stated basis for judging it correct and complete. |

All components must respect the conditions each CLO states (listed under the tasks).

## Group assessment provisions
- The team produces one shared deliverable. Each member is assigned an identified part and keeps a short contribution record; the instructor states how the parts are integrated.
- [[TEAM_SIZE: team size]]
- [[PART_ALLOCATION: how identified parts are allocated to members]]
- **A shared group mark does not establish an individual student's PI attainment. For every criterion, each student also provides the individual verification evidence listed for that criterion (QAC "Individual Assessment" checklist items).**

Individual verification items (required, one set per student):
- `PI11.C1` Identify one important interaction between variables and one key technical issue in the shared system (T1, T2) and explain their significance.
- `PI12.C1` Explain one important assumption, parameter or governing relationship in the model for the shared system (T1, T2) and why it is appropriate.
- `PI13.C1` Explain the method used to solve the problem in the shared system (T1, T2), why it was appropriate, and one important step in obtaining the solution.

## Expected deliverables
- **D1** Project report with the required sections and design/model artefacts (per team)
- **D2** Contribution record (who produced which part) (per team)
- **D3** Individual verification responses (one set per student) (per student)

## Optional resources (not requirements)
- Standard `IEEE|1076-2019` — Reference language definition if VHDL is chosen for RTL modeling.
- Standard `IEEE|1800-2023` — Reference language definition if SystemVerilog is chosen.

## PI-to-component traceability
| PI | Criterion | Component(s) | Task(s) | CLO(s) |
|---|---|---|---|---|
| PI11 | PI11.C1 | R-PI11-project.a, R-PI11-project.b | T1, T2 | 1.1, 1.3 |
| PI12 | PI12.C1 | R-PI12-project.a, R-PI12-project.b | T1, T2 | 1.1, 1.3 |
| PI13 | PI13.C1 | R-PI13-project.a, R-PI13-project.b | T1, T2 | 1.1, 1.3 |

## Information the instructor must provide
- `ARTEFACT_1` — the specific item(s) to be assessed, within: microprocessor components (used in T1)
- `ARTEFACT_2` — the specific item to be assessed, within: digital components of microprocessor-based systems (used in T2)
- `COMPLEX_CHARACTERISTICS` — characteristics that apply, as used on the QAC Main sheet (used in precondition:PI11, precondition:PI12, precondition:PI13)
- `HDL_CHOICE_2` — which HDL and tools; the CLO names none (used in T2)
- `PART_ALLOCATION` — how identified parts are allocated to members (used in group)
- `PI11_N_ITEMS` — number of items, e.g. two (used in R-PI11-project.b)
- `PI12_N_ITEMS` — number of items, e.g. two (used in R-PI12-project.b)
- `SCOPE_1` — which of the items the CLO lists (datapath; control unit; registers; ALU; buses) are assessed; the CLO does not make any one compulsory (used in T1)
- `SPEC_2` — the specification or requirements the artefact must meet (used in T2)
- `SYSTEM` — the single shared system or problem that all tasks concern, so that the CLO evidence is coherent (used in integration)
- `TEAM_SIZE` — team size (used in group)
