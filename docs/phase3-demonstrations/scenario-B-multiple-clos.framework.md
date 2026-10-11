# Design Project Assignment: processor component organization and operation and RTL modelling of a digital component

*EE 322 • Design Project Assignment • Group assessment*

## Objective
Demonstrate that you can explain the functional organization and operation of microprocessor components including datapath, control unit, registers, ALU, and buses; and model digital components of microprocessor-based systems using HDL at the RTL level.

## Part A — processor component organization and operation and RTL modelling of a digital component
*Suggested shared subject (optional recommendation; the instructor may instead keep the tasks separate): the processor component that is explained and modelled.*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the processor component that is explained and modelled]]. Reference processor: [[PROCESSOR_1: the processor or processor subset used as the reference]]. Operation to explain: [[OPERATION_FOCUS_1: the operation to be explained; the CLO does not define "operation"]]. Problem: [[PROBLEM_1: a complex engineering problem concerning the interaction of the assessed components]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Language and tools: [[HDL_CHOICE_1: which HDL and tools; the CLO names none]].

### T1 — Define the problem and requirements
(a) For the problem defined by the scenario above, identify the key requirements, the interacting variables and the technical issues that it involves.
(b) Explain why these items matter and how the important variables interact.

### T2 — Explain the processor components
(a) Explain the functional organization of the processor components of the system in the scenario: the role of each component and how the components are connected. Support your explanation with an annotated block diagram and say what the diagram shows.
(b) Explain the operation of the processor components of the system in the scenario working together: describe how the components cooperate to carry out the operation named in the scenario, and justify your explanation from the control and data behaviour involved.

### T3 — Build the RTL model
Model the digital components of the system in the scenario using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests, and submit the HDL source.

### T4 — Verify and evaluate
Show that your RTL description produces the behaviour required by the specification, using [[EVIDENCE_METHOD_1: reasoned trace, test cases, simulation or another method; the CLO does not mandate one]]. Name the principles and method that you apply, show the working, and say what the outcome shows.

### Optional extension questions
- **E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.
- **E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

## Expected deliverables
- **D1** Project report with the sections requested above (per team): problem identification; explanation of significance and interactions; annotated block diagram and explanation of organization; explanation of operation; RTL model and statement of its basis; evidence that the model meets the specification
- **D2** Contribution record (optional; who produced which part) (per team)
- **D3** Individual explanation (one per student) (per student)

## Group assessment instructions
- The team produces one shared deliverable. Each member is assigned an identified part; the instructor states how the parts are integrated. A contribution record is optional.
- Team size: [[TEAM_SIZE: team size]]. Allocation of parts to members: [[PART_ALLOCATION: how identified parts are allocated]].
- **A shared group mark does not establish an individual student's PI attainment. Each student therefore also provides individual evidence for every selected rubric criterion (see the individual explanation); one activity may support several criteria.**

### Individual explanation (each student)
*Recommended mechanism: Individual explanation (written, or oral at the instructor's choice). Each student answers the short walkthrough activities listed for the selected criteria, in their own words.*

- **I1.** Walk through how you analysed the problem in your team's work. Include (i) an important interaction between variables and one key technical issue, and why they matter; (ii) one assumption or governing relationship in your model and why it is appropriate; (iii) the method used to solve the problem and one important step in it.

## Instructor considerations (optional; not part of the student text)
- **T1.a**
  - Interacting variables: data paths, register contents, control signals and bus transfers; inputs, outputs, register contents and control conditions
  - Technical issues: conflicts for shared resources or the sequencing of control signals; clocking and reset behaviour, bit widths or concurrent register updates
- **T1.b**
  - Interactions: how control signals determine data movement through the datapath; how register updates and control conditions combine in each clock cycle
- **T3**
  - Model basis: a block-level model of data flow and control sequencing; clocking, reset and bit-width assumptions and the register-transfer rules

## Optional standards, contexts and stakeholders (none is a requirement)
- Standard `IEEE|1076-2019`: Reference language definition if VHDL is chosen for RTL modeling.
- Standard `IEEE|1800-2023`: Reference language definition if SystemVerilog is chosen.
- Illustrative context (CLO 1.1): A simple single-cycle or multicycle processor block diagram used as the reference architecture (the CLO does not fix an architecture).
- Illustrative context (CLO 1.1): Following one instruction through the datapath while identifying the role of the control unit and register file.
- Illustrative context (CLO 1.1): The selected microcontroller of the course as the reference processor.
- Illustrative context (CLO 1.3): An ALU, register file, counter or simple memory block described in VHDL or Verilog at RTL.
- Illustrative context (CLO 1.3): If the instructor wishes to include simulation: a simulator or tool flow covered by course topic 4 (optional).
- Illustrative context (CLO 1.3): VHDL as the language, using the standard that the CIP standards library lists for this course.

## Instructor-defined placeholders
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
