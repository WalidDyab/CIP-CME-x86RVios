# Design Project Assignment: design of arithmetic, logic and timing components and FSM-based control design

*EE 322 • Design Project Assignment • Group assessment*

## Objective
Demonstrate that you can design arithmetic, logic, and timing components such as ALUs, registers, counters, and clock/timing circuits; and design control units and sequential systems using finite state machines for system control applications.

## Part A — design of arithmetic, logic and timing components and FSM-based control design
*Suggested shared subject (optional recommendation; the instructor may instead keep the tasks separate): the datapath-and-controller design.*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the datapath-and-controller design]]. Specification: [[SPEC_1: the specification (function, interfaces and any timing or other requirements) that the work must meet]]. Control application: [[APPLICATION_1: the system control application; the CLO names none]].

### T1 — Define the problem and requirements
Define the need that the datapath-and-controller design must satisfy, the requirements, and the stakeholders or other parts of the system that depend on it.

### T2 — Design
(a) Design the arithmetic, logic and timing components of the system in the scenario to meet the specification. Present the design in [[DESIGN_FORM_1: schematic, logic diagram, HDL or another form; the CLO does not fix one]] and show how its parts achieve the required behaviour.
(b) Design the control unit of the system in the scenario using a finite state machine. Present the state diagram or state table (states, transitions and outputs) and show how it produces the required control behaviour.

### T3 — Alternatives, principles and analysis
(a) Describe the alternatives that you considered, compare them, and justify your selection.
(b) Identify the engineering, science and mathematics principles that you applied and show where their results support a design decision.
(c) Analyse the datapath-and-controller design and show how its main elements work together.

### T4 — Verify and evaluate
Evaluate the datapath-and-controller design against each requirement that you stated, reporting the results and any limitation or unmet requirement.

### T5 — Risks, trade-offs and improvement
(a) Identify the relevant risks and explain the important trade-offs and how they influenced your decisions.
(b) Describe a change that you made to the datapath-and-controller design as a result of evaluation, testing or feedback, and justify it.

## Expected deliverables
- **D1** Project report with the sections requested above (per team): problem and requirements definition; component design; finite-state-machine controller design; alternatives and justification; principles, working and links to decisions; analysis and integration; requirement-by-requirement evaluation; risks and trade-offs; design iteration record
- **D2** Contribution record (optional; who produced which part) (per team)
- **D3** Individual explanation (one per student) (per student)

## Group assessment instructions
- The team produces one shared deliverable. Each member is assigned an identified part; the instructor states how the parts are integrated. A contribution record is optional.
- Team size: [[TEAM_SIZE: team size]]. Allocation of parts to members: [[PART_ALLOCATION: how identified parts are allocated]].
- **A shared group mark does not establish an individual student's PI attainment. Each student therefore also provides individual evidence for every selected rubric criterion (see the individual explanation); one activity may support several criteria.**

### Individual explanation (each student)
*Recommended mechanism: Individual explanation (written, or oral at the instructor's choice). Each student answers the short walkthrough activities listed for the selected criteria, in their own words.*

- **I1.** Walk through one important decision in your team's work: what it was and why it was chosen. Include (i) the requirement behind it; (ii) the alternative you rejected and why; (iii) the principle or analysis that supported it.
- **I2.** Describe how your team's work was checked and improved. Include (i) how one part of the design affects another; (ii) one requirement and how the design was evaluated against it; (iii) one risk or trade-off and its effect on the design; (iv) one change made and why.

## Instructor considerations (optional; not part of the student text)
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

## Optional standards, contexts and stakeholders (none is a requirement)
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

## Instructor-defined placeholders
- `APPLICATION_1` — the system control application; the CLO names none
- `DESIGN_FORM_1` — schematic, logic diagram, HDL or another form; the CLO does not fix one
- `NEEDS` — the needs or requirements the design must meet
- `PART_ALLOCATION` — how identified parts are allocated
- `SPEC_1` — the specification (function, interfaces and any timing or other requirements) that the work must meet
- `SYSTEM_1` — the single system or problem for this part, giving the datapath-and-controller design
- `TEAM_SIZE` — team size
