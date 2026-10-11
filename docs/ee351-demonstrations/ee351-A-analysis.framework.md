# Homework and Classwork Assignments: solution of communication-system problems from specified parameters and evaluation of channel effects on system performance

*EE 351 • Homework and Classwork Assignments • Individual assessment*

## Objective
Demonstrate that you can solve communication system problems from specified system parameters and requirements; and evaluate various channel effects on communication system performance using analytical and simulation methods.

## Part A — solution of communication-system problems from specified parameters and evaluation of channel effects on system performance
*Suggested shared subject (optional recommendation; the instructor may instead keep the tasks separate): the solved communication-system problem and the evaluation of the channel effects on performance.*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the solved communication-system problem and the evaluation of the channel effects on performance]]. System parameters: [[SYSTEM_PARAMETERS_1: the specified system parameters (for example bandwidths, frequencies, powers or noise levels); the CLO names none]]. Requirements: [[REQUIREMENTS_1: the specified requirements that the solution must address; the CLO names none]]. Performance measure: [[PERFORMANCE_MEASURE_1: the performance measure of the communication system; the CLO names none]]. Simulation tool: [[SIMULATION_TOOL_1: the simulation tool or language; the CLO names none]].

### T1 — Define the problem and requirements
(a) For the problem defined by the scenario above, identify the key requirements, the interacting variables and the technical issues that it involves.
(b) Explain why these items matter and how the important variables interact.

### T2 — Formulate the model
Formulate a model of the problem: state the assumptions, parameters and governing relationships that you use.

### T3 — Solve the problem
Solve the communication-system problem in the scenario using the system parameters and requirements stated in the scenario: name the principles and the method that you apply, show the working, and state and interpret the result.

### T4 — Evaluate the channel effects
(a) Evaluate the channel effects in the scenario on the performance of the communication system by an analytical method: name the principles and the method that you apply, show the working, and state and interpret the result.
(b) Evaluate the same channel effects by simulation: describe the simulation model and its settings, present the simulation results, and compare them with your analytical result, stating any difference and its likely cause.

### Optional extension questions
- **E1.** Optional extension: justify the key modelling choices and state what the model does and does not represent.
- **E2.** Optional extension: interpret your solution and explain how you judged it to be correct and complete.

## Expected deliverables
- **D1** Completed assignment (per student): problem identification; explanation of significance and interactions; model formulation; worked solution; analytical evaluation of the channel effects; simulation results and comparison with the analytical result

## Individual assessment instructions
- Each student submits their own work; the evidence for every criterion is produced and explained by that student.

## Instructor considerations (optional; not part of the student text)
- **T1.a**
  - Interacting variables: bandwidths, carrier and message frequencies, powers and noise levels; noise level, channel bandwidth, attenuation, signal bandwidth and the chosen performance measure
  - Technical issues: bandwidth limits, interference between channels or signal-quality requirements; noise, distortion, attenuation or limited bandwidth degrading the received signal
- **T1.b**
  - Interactions: how the given parameters determine the signal bandwidth and the received signal quality; how each channel effect changes the chosen performance measure
- **T2**
  - Model basis: the relationships between the specified system parameters and the quantities to be found; a model of the channel effect and of the performance measure it changes
- **T3**
  - Solution method: analytical calculation from the specified parameters; an analytical calculation of the performance measure, checked by simulation
- **T4.a**
  - Solution method: analytical calculation from the specified parameters; an analytical calculation of the performance measure, checked by simulation

## Optional standards, contexts and stakeholders (none is a requirement)
- Standard `ITU-R|P.525-5`: Optional resource. Library teaching use: free-space attenuation in link-budget examples; relevant only if a free-space radio channel is chosen.
- Illustrative context (CLO 2.2): The bandwidth and power of an amplitude-modulated signal obtained from the message bandwidth and the modulation parameters (course topics 6 and 8 cover amplitude modulation).
- Illustrative context (CLO 2.2): The bandwidth of an angle-modulated wave obtained from the frequency deviation and the message bandwidth (course topic 10).
- Illustrative context (CLO 2.2): The choice of intermediate and image frequencies for a superheterodyne receiver that must cover a stated band (course topic 9 covers the superheterodyne receiver).
- Illustrative context (CLO 2.3): The effect of additive noise on the output signal quality of a demodulated signal, obtained analytically and compared with a simulated result.
- Illustrative context (CLO 2.3): The effect of channel distortion or limited bandwidth on a modulated signal (course topic 5 covers signal distortion and practical filters).
- Illustrative context (CLO 2.3): A free-space link in which attenuation is calculated and the effect on received power is judged.

## Instructor-defined placeholders
- `COMPLEX_CHARACTERISTICS` — characteristics that apply, as used on the QAC Main sheet
- `PERFORMANCE_MEASURE_1` — the performance measure of the communication system; the CLO names none
- `REQUIREMENTS_1` — the specified requirements that the solution must address; the CLO names none
- `SIMULATION_TOOL_1` — the simulation tool or language; the CLO names none
- `SYSTEM_1` — the single system or problem for this part, giving the solved communication-system problem and the evaluation of the channel effects on performance
- `SYSTEM_PARAMETERS_1` — the specified system parameters (for example bandwidths, frequencies, powers or noise levels); the CLO names none
