# Simulation/Computational Assignments — EE 322, CLO 1.3: modeling digital components of microprocessor-based systems

| Item | Value |
|---|---|
| Course | EE 322 |
| Assessment method | Simulation/Computational Assignments (family: simulation_assignment) |
| Classification | Individual |
| Selected SOs | SO1 |
| Selected PIs | PI11, PI12, PI13 |
| Approved-method intersection | Design Project Assignment; Homework and Classwork Assignments; Quizzes; Simulation/Computational Assignments |

## Selected CLOs (approved wording)
- **CLO 1.3** (EE322-CLO-1.3; SOs SO1, SO2): Model digital components of microprocessor-based systems using HDL at the RTL level.

## Applicable QAC rubric criteria (official)
- `PI11.C1` PI11 Identify the key requirements, interacting variables, and technical issues of a complex engineering problem — qac-so1-ver01-rubric, sheet "Rubric"
- `PI12.C1` PI12  Formulate an engineering or mathematical model of a complex engineering problem using appropriate assumptions, parameters, and governing relationships. — qac-so1-ver01-rubric, sheet "Rubric"
- `PI13.C1` PI13  Solve the formulated complex engineering problem by applying appropriate principles of engineering, science, and mathematics using suitable analytical, computational, or experimental methods. — qac-so1-ver01-rubric, sheet "Rubric"

## Tasks
### T1 (CLO 1.3): modeling digital components of microprocessor-based systems
Model [[ARTEFACT_1: the specific item to be assessed, within: digital components of microprocessor-based systems]] using HDL at the RTL level. Specification: [[SPEC_1: the specification or requirements the artefact must meet]]. Language and tools: [[HDL_CHOICE_1: which HDL and tools; the CLO names none]].

Expected capability (profile interpretation, advisory): The student can write a hardware description of a digital component at the register-transfer level, describing registers and the transfers/operations between them.

Conditions stated by the CLO (mandatory): "HDL"; "RTL level"

Optional suggestions (not CLO requirements):
- An ALU, register file, counter or simple memory block described in VHDL or Verilog at RTL.
- If the instructor wishes to include simulation: a simulator or tool flow covered by course topic 4 (optional).
- VHDL as the language, using the standard that the CIP standards library lists for this course.

## Task preconditions (mandatory)
- (PI11, PI12, PI13) The problem set by the instructor must be a complex engineering problem. List the complex-problem characteristics it involves: [[COMPLEX_CHARACTERISTICS: characteristics that apply, as used on the QAC Main sheet]].

## Required task components and expected evidence
| Component | PI / criterion | Applies to | Required component | Expected student evidence |
|---|---|---|---|---|
| R-PI11-document.a | PI11 / PI11.C1 | T1 | For the problem defined in T1 (modeling digital components of microprocessor-based systems), list the key requirements, the interacting variables and the technical issues the solution must address. | Labelled list or table of requirements, variables and technical issues tied to the stated problem. |
| R-PI11-document.b | PI11 / PI11.C1 | T1 | Explain why at least [[PI11_N_ITEMS: number of items, e.g. two]] of the listed items are significant to T1 (modeling digital components of microprocessor-based systems), and how at least one pair of variables or issues interacts. | Short explanation naming an interaction and its effect on the solution. |
| R-PI12-document.a | PI12 / PI12.C1 | T1 | Formulate an engineering or mathematical model for T1 (modeling digital components of microprocessor-based systems): state the assumptions, the parameters and the governing relationships on which it rests. | Model description with assumptions, parameters and governing relationships stated explicitly. |
| R-PI12-document.b | PI12 / PI12.C1 | T1 | Justify at least [[PI12_N_ITEMS: number of items, e.g. two]] key modelling choices made in T1 (modeling digital components of microprocessor-based systems) and state what behaviour of the problem the model does and does not represent. | Justification of selected modelling choices and a statement of model scope. |
| R-PI13-document.a | PI13 / PI13.C1 | T1 | Solve the problem formulated for T1 (modeling digital components of microprocessor-based systems): name the engineering, science and mathematics principles applied and the analytical, computational or experimental method used, and show the working or procedure. | Worked solution or recorded procedure with the principles and method named. |
| R-PI13-document.b | PI13 / PI13.C1 | T1 | Interpret the solution obtained for T1 (modeling digital components of microprocessor-based systems): explain what it means for the problem and how its correctness and completeness were judged (for example against a limiting case, a second method or measured behaviour). | Interpretation of the result and the stated basis for judging it correct and complete. |

All components must respect the conditions each CLO states (listed under the tasks).

## Individual assessment provisions
- Each student submits their own work; the evidence for every criterion is produced and explained by that student.
- QAC checklist use: Apply the QAC checklist questions to the student's own submission; where the rubric offers individual-verification questions, use them as the student-specific questions. (How QAC intends the Team checklist to apply to a wholly individual assessment is not stated; see QAC-08.)

## Expected deliverables
- **D1** Report plus the submitted model/source files and simulation results (per student)

## Optional resources (not requirements)
- Standard `IEEE|1076-2019` — Reference language definition if VHDL is chosen for RTL modeling.
- Standard `IEEE|1800-2023` — Reference language definition if SystemVerilog is chosen.

## PI-to-component traceability
| PI | Criterion | Component(s) | Task(s) | CLO(s) |
|---|---|---|---|---|
| PI11 | PI11.C1 | R-PI11-document.a, R-PI11-document.b | T1 | 1.3 |
| PI12 | PI12.C1 | R-PI12-document.a, R-PI12-document.b | T1 | 1.3 |
| PI13 | PI13.C1 | R-PI13-document.a, R-PI13-document.b | T1 | 1.3 |

## Information the instructor must provide
- `ARTEFACT_1` — the specific item to be assessed, within: digital components of microprocessor-based systems (used in T1)
- `COMPLEX_CHARACTERISTICS` — characteristics that apply, as used on the QAC Main sheet (used in precondition:PI11, precondition:PI12, precondition:PI13)
- `HDL_CHOICE_1` — which HDL and tools; the CLO names none (used in T1)
- `PI11_N_ITEMS` — number of items, e.g. two (used in R-PI11-document.b)
- `PI12_N_ITEMS` — number of items, e.g. two (used in R-PI12-document.b)
- `SPEC_1` — the specification or requirements the artefact must meet (used in T1)
