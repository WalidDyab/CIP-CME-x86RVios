# Simulation/Computational Assignments: RTL modelling of a digital component

*EE 322 • Simulation/Computational Assignments • Individual assessment*

## Objective
Demonstrate that you can model digital components of microprocessor-based systems using HDL at the RTL level.

## Part A — RTL modelling of a digital component

**Scenario.** Component to model: [[COMPONENT_1: the digital component to be modelled, from the digital components of microprocessor-based systems the CLO refers to]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Language and tools: [[HDL_CHOICE_1: which HDL and tools; the CLO names none]].

**Q1.** For the problem defined by the scenario above, identify the key requirements, the interacting variables (for example inputs, outputs, register contents and control conditions) and the technical issues (for example clocking and reset behaviour, bit widths or concurrent register updates) that it involves.

**Q2.** Explain why these items matter and how the important variables interact (for example how register updates and control conditions combine in each clock cycle).

**Q3.** Model the component in the scenario using HDL at the RTL level. State the assumptions, parameters and governing relationships on which your description rests (for example clocking, reset and bit-width assumptions and the register-transfer rules), and submit the HDL source.

**Q4.** Show that your RTL description produces the behaviour required by the specification, using [[EVIDENCE_METHOD_1: reasoned trace, test cases, simulation or another method; the CLO does not mandate one]]. Name the principles and method that you apply, show the working, and say what the outcome shows.

## Optional extension questions
**E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.

**E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

## Expected deliverables
- **D1** Report with the submitted model/source files and results (per student): problem identification; explanation of significance and interactions; RTL model and statement of its basis; evidence that the model meets the specification

## Individual assessment instructions
- Each student submits their own work; the evidence for every criterion is produced and explained by that student.

## Optional considerations for the instructor (none is a requirement)
- Standard `IEEE|1076-2019`: Reference language definition if VHDL is chosen for RTL modeling.
- Standard `IEEE|1800-2023`: Reference language definition if SystemVerilog is chosen.
- Illustrative context (CLO 1.3): An ALU, register file, counter or simple memory block described in VHDL or Verilog at RTL.
- Illustrative context (CLO 1.3): If the instructor wishes to include simulation: a simulator or tool flow covered by course topic 4 (optional).
- Illustrative context (CLO 1.3): VHDL as the language, using the standard that the CIP standards library lists for this course.

## Instructor-defined placeholders
- `COMPLEX_CHARACTERISTICS` — characteristics that apply, as used on the QAC Main sheet
- `COMPONENT_1` — the digital component to be modelled, from the digital components of microprocessor-based systems the CLO refers to
- `EVIDENCE_METHOD_1` — reasoned trace, test cases, simulation or another method; the CLO does not mandate one
- `HDL_CHOICE_1` — which HDL and tools; the CLO names none
- `SPEC_1` — the specification (function, interfaces and any timing or other requirements) that the work must meet
