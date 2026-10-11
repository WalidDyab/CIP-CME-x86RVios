# Simulation/Computational Assignments: mathematical models of signal transmission through channels and solution of communication-system problems from specified parameters

*EE 351 • Simulation/Computational Assignments • Individual assessment*

## Objective
Demonstrate that you can formulate mathematical models for signal transmission through various channels; and solve communication system problems from specified system parameters and requirements.

## Part A — mathematical models of signal transmission through channels and solution of communication-system problems from specified parameters
*Suggested shared subject (optional recommendation; the instructor may instead keep the tasks separate): the communication-system model and its solution.*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the communication-system model and its solution]]. Specification: [[SPEC_1: the specification (signal parameters, channel characteristics and requirements) that the work must meet]]. Problem: [[PROBLEM_1: a complex engineering problem concerning the signal transmission through the channel]]. System parameters: [[SYSTEM_PARAMETERS_1: the specified system parameters (for example bandwidths, frequencies, powers or noise levels); the CLO names none]]. Requirements: [[REQUIREMENTS_1: the specified requirements that the solution must address; the CLO names none]].

### T1 — Formulate the model
Formulate a mathematical model of the signal transmission through the channel of the system in the scenario: represent the transmitted signal, the channel and the received signal; state the assumptions, the parameters and the governing relationships on which the model rests; and explain why one assumption or relationship is appropriate.

### T2 — Solve the problem
Solve the communication-system problem in the scenario using the system parameters and requirements stated in the scenario: name the principles and the method that you apply, show the working, and state and interpret the result.

### Optional extension questions
- **E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.
- **E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

## Expected deliverables
- **D1** Report with the submitted model/source files and results (per student): mathematical model of the signal transmission; worked solution

## Individual assessment instructions
- Each student submits their own work; the evidence for every criterion is produced and explained by that student.

## Instructor considerations (optional; not part of the student text)
- **T1**
  - Model basis: a channel transfer function or impulse response, with an additive noise term where noise matters; the relationships between the specified system parameters and the quantities to be found
- **T2**
  - Solution method: time-domain or frequency-domain solution for the received signal; analytical calculation from the specified parameters

## Optional standards, contexts and stakeholders (none is a requirement)
- Standard `ITU-R|P.525-5`: Optional resource. Library teaching use: free-space attenuation in link-budget examples; relevant only if a free-space radio channel is chosen.
- Illustrative context (CLO 2.1): A linear time-invariant channel represented by a transfer function or an impulse response acting on the transmitted signal (course topic 5 covers signal transmission and distortion).
- Illustrative context (CLO 2.1): A channel that adds noise to the transmitted signal, written as received signal equal to transmitted signal plus noise.
- Illustrative context (CLO 2.1): A channel of limited bandwidth modelled as an ideal or a practical filter (course topic 5 compares ideal and practical filters).
- Illustrative context (CLO 2.2): The bandwidth and power of an amplitude-modulated signal obtained from the message bandwidth and the modulation parameters (course topics 6 and 8 cover amplitude modulation).
- Illustrative context (CLO 2.2): The bandwidth of an angle-modulated wave obtained from the frequency deviation and the message bandwidth (course topic 10).
- Illustrative context (CLO 2.2): The choice of intermediate and image frequencies for a superheterodyne receiver that must cover a stated band (course topic 9 covers the superheterodyne receiver).

## Instructor-defined placeholders
- `COMPLEX_CHARACTERISTICS` — characteristics that apply, as used on the QAC Main sheet
- `PROBLEM_1` — a complex engineering problem concerning the signal transmission through the channel
- `REQUIREMENTS_1` — the specified requirements that the solution must address; the CLO names none
- `SPEC_1` — the specification (signal parameters, channel characteristics and requirements) that the work must meet
- `SYSTEM_1` — the single system or problem for this part, giving the communication-system model and its solution
- `SYSTEM_PARAMETERS_1` — the specified system parameters (for example bandwidths, frequencies, powers or noise levels); the CLO names none
