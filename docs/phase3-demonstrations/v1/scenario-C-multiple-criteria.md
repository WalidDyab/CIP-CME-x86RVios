# Design Project Assignment — EE 322, CLO 2.1, 2.2: designing arithmetic, logic, and timing components; designing control units, sequential systems

| Item | Value |
|---|---|
| Course | EE 322 |
| Assessment method | Design Project Assignment (family: design_project) |
| Classification | Group |
| Selected SOs | SO2 |
| Selected PIs | PI21 |
| Approved-method intersection | Design Project Assignment; Homework and Classwork Assignments; Laboratory Practical Assessment; Laboratory Reports; Major and Final Exams |

## Selected CLOs (approved wording)
- **CLO 2.1** (EE322-CLO-2.1; SOs SO2, SO4, SO5, SO6, SO7): Design arithmetic, logic, and timing components such as ALUs, registers, counters, and clock/timing circuits.
- **CLO 2.2** (EE322-CLO-2.2; SOs SO2, SO4, SO5, SO6, SO7): Design control units and sequential systems using finite state machines for system control applications.

## Applicable QAC rubric criteria (official)
- `PI21.C1` 1. Problem, Needs & Requirements — qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric"
- `PI21.C2` 2. System / Component / Process Design — qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric"
- `PI21.C3` 3. Alternatives & Creativity — qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric"
- `PI21.C4` 4. Application of Engineering, Science & Mathematics — qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric"
- `PI21.C5` 5. Analysis & System Integration — qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric"
- `PI21.C6` 6. Evaluation Against Requirements — qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric"
- `PI21.C7` 7. Risks & Trade-offs — qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric"
- `PI21.C8` 8. Iteration & Improvement — qac-so2-ver02-group-so2-pi21-rubric, sheet "SO2-PI21 Rubric"

## Tasks
### T1 (CLO 2.1): designing arithmetic, logic, and timing components
Design [[ARTEFACT_1: the specific item(s) to be assessed, within: arithmetic, logic, and timing components]]. Specification: [[SPEC_1: the specification or requirements the artefact must meet]].

Expected capability (profile interpretation, advisory): The student can produce a design of an arithmetic, logic or timing component that meets a functional (and, for timing components, timing) requirement supplied by the task.

Optional suggestions (not CLO requirements):
- An n-bit adder/ALU slice, a register with load/enable, or a modulo-N counter.
- A clock divider or timing generator for a given clock frequency.
- Floating-point representation as an optional advanced arithmetic context.

### T2 (CLO 2.2): designing control units, sequential systems
Design control units and sequential systems using finite state machines for system control applications. Scope: [[SCOPE_2: which of the topics the CLO names (control units; sequential systems) are assessed]]. Specification: [[SPEC_2: the specification or requirements the artefact must meet]]. Application: [[APPLICATION_2: the specific control application; the CLO names none]].

Expected capability (profile interpretation, advisory): The student can derive finite-state-machine behaviour (states, transitions, outputs) for a control or sequential requirement and turn it into a control unit or sequential system.

Conditions stated by the CLO (mandatory): "finite state machines"; "system control applications"

Optional suggestions (not CLO requirements):
- A processor control unit sequencing datapath operations.
- A small controller such as a traffic-light, vending or handshake controller.
- A controller with a defined safe state on fault or reset, as in the EE 322 safety factor of the design-context library.

**Integration:** All tasks concern one shared system; the instructor names it in the SYSTEM input.

## Task preconditions (mandatory)
- (PI21) The task must be a design task with stated needs. State them: [[NEEDS: the needs or requirements the design must meet]].

## Required task components and expected evidence
| Component | PI / criterion | Applies to | Required component | Expected student evidence |
|---|---|---|---|---|
| R-PI21-project.1 | PI21 / PI21.C1 | T1, T2 | Define the problem addressed in the shared system (T1, T2): state the need, the requirements (measurable where possible) and the relevant stakeholders. | Problem definition with needs, requirements and stakeholders. |
| R-PI21-project.2 | PI21 / PI21.C2 | T1, T2 | Produce the design for the shared system (T1, T2): describe the system, component or process and show how its parts address the stated requirements. | Design description or drawings mapped to the requirements. |
| R-PI21-project.3 | PI21 / PI21.C3 | T1, T2 | Develop at least [[PI21_N_ALTERNATIVES: number, e.g. two]] feasible alternatives for the shared system (T1, T2), compare them, and justify the one selected. | Alternatives, a comparison and a justified selection. |
| R-PI21-project.4 | PI21 / PI21.C4 | T1, T2 | Identify the engineering, science and mathematics principles used in the shared system (T1, T2) and show where their results support a specific design decision. | Named principles with calculations or results linked to design decisions. |
| R-PI21-project.5 | PI21 / PI21.C5 | T1, T2 | Analyse the design in the shared system (T1, T2) and show how its main elements work together as a system. | Analysis results and an integration description (for example interfaces or interactions between parts). |
| R-PI21-project.6 | PI21 / PI21.C6 | T1, T2 | Evaluate the design in the shared system (T1, T2) against each stated requirement and report the results, including any limitation or unmet requirement. | Requirement-by-requirement evaluation with results and limitations. |
| R-PI21-project.7 | PI21 / PI21.C7 | T1, T2 | Identify the relevant risks in the shared system (T1, T2) and explain at least [[PI21_N_TRADEOFFS: number, e.g. two]] trade-offs and how they influenced design decisions. | Risk list and explained trade-offs linked to decisions. |
| R-PI21-project.8 | PI21 / PI21.C8 | T1, T2 | Record at least one design change made in the shared system (T1, T2) as a result of evaluation, testing or feedback, and justify it. | Documented iteration: the change, the trigger and the justification. |

All components must respect the conditions each CLO states (listed under the tasks).

## Group assessment provisions
- The team produces one shared deliverable. Each member is assigned an identified part and keeps a short contribution record; the instructor states how the parts are integrated.
- [[TEAM_SIZE: team size]]
- [[PART_ALLOCATION: how identified parts are allocated to members]]
- **A shared group mark does not establish an individual student's PI attainment. For every criterion, each student also provides the individual verification evidence listed for that criterion (QAC "Individual Assessment" checklist items).**

Individual verification items (required, one set per student):
- `PI21.C1` Explain the main problem in the shared system (T1, T2) and identify one key requirement that influenced the design.
- `PI21.C2` Explain one important design decision in the shared system (T1, T2) and why it was selected.
- `PI21.C3` Identify one alternative considered for the shared system (T1, T2) and explain why it was not selected.
- `PI21.C4` Explain one principle used in the design for the shared system (T1, T2) and how it supported a design decision.
- `PI21.C5` Explain how one part of the design for the shared system (T1, T2) interacts with or affects another part.
- `PI21.C6` Identify one requirement and explain how the design for the shared system (T1, T2) was evaluated against it.
- `PI21.C7` Identify one risk or trade-off in the shared system (T1, T2) and explain how it affected the design.
- `PI21.C8` Describe one change made to the design for the shared system (T1, T2) and explain why it was made.

## Expected deliverables
- **D1** Project report with the required sections and design/model artefacts (per team)
- **D2** Contribution record (who produced which part) (per team)
- **D3** Individual verification responses (one set per student) (per student)

## Optional resources (not requirements)
- Standard `IEEE|1076-2019` — Reference if the design is captured in VHDL.
- Standard `IEEE|754-2019` — Optional arithmetic-representation context for ALU design (library priority is advanced).
- Design-context factor **Safety**: A processor hang or incorrect output can affect a controlled device.
- Design-context factor **Welfare**: Timing or interface faults reduce service dependability.
- Stakeholder **Embedded-system users**: Predictable responses and understandable errors
- Stakeholder **Firmware developers**: Clear hardware interfaces and timing assumptions
- Stakeholder **Maintenance engineers**: Diagnostics and update paths
- Stakeholder **Sensor-data users**: Measurements with known accuracy
- Stakeholder **System integrators**: Compatible reusable blocks

## PI-to-component traceability
| PI | Criterion | Component(s) | Task(s) | CLO(s) |
|---|---|---|---|---|
| PI21 | PI21.C1 | R-PI21-project.1 | T1, T2 | 2.1, 2.2 |
| PI21 | PI21.C2 | R-PI21-project.2 | T1, T2 | 2.1, 2.2 |
| PI21 | PI21.C3 | R-PI21-project.3 | T1, T2 | 2.1, 2.2 |
| PI21 | PI21.C4 | R-PI21-project.4 | T1, T2 | 2.1, 2.2 |
| PI21 | PI21.C5 | R-PI21-project.5 | T1, T2 | 2.1, 2.2 |
| PI21 | PI21.C6 | R-PI21-project.6 | T1, T2 | 2.1, 2.2 |
| PI21 | PI21.C7 | R-PI21-project.7 | T1, T2 | 2.1, 2.2 |
| PI21 | PI21.C8 | R-PI21-project.8 | T1, T2 | 2.1, 2.2 |

## Information the instructor must provide
- `APPLICATION_2` — the specific control application; the CLO names none (used in T2)
- `ARTEFACT_1` — the specific item(s) to be assessed, within: arithmetic, logic, and timing components (used in T1)
- `NEEDS` — the needs or requirements the design must meet (used in precondition:PI21)
- `PART_ALLOCATION` — how identified parts are allocated to members (used in group)
- `PI21_N_ALTERNATIVES` — number, e.g. two (used in R-PI21-project.3)
- `PI21_N_TRADEOFFS` — number, e.g. two (used in R-PI21-project.7)
- `SCOPE_2` — which of the topics the CLO names (control units; sequential systems) are assessed (used in T2)
- `SPEC_1` — the specification or requirements the artefact must meet (used in T1)
- `SPEC_2` — the specification or requirements the artefact must meet (used in T2)
- `SYSTEM` — the single shared system or problem that all tasks concern, so that the CLO evidence is coherent (used in integration)
- `TEAM_SIZE` — team size (used in group)
