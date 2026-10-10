# Design Project Assignment: design of arithmetic, logic and timing components and FSM-based control design

*EE 322 • Design Project Assignment • Group assessment*

## Objective
Demonstrate that you can design arithmetic, logic, and timing components such as ALUs, registers, counters, and clock/timing circuits; and design control units and sequential systems using finite state machines for system control applications.

## Part A — design of arithmetic, logic and timing components and FSM-based control design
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

## Expected deliverables
- **D1** Project report with the sections requested above (per team): problem and requirements definition; component design; finite-state-machine controller design; alternatives and justification; principles, working and links to decisions; analysis and integration; requirement-by-requirement evaluation; risks and trade-offs; design iteration record
- **D2** Contribution record (who produced which part) (per team)
- **D3** Individual responses (one set per student) (per student)

## Group assessment instructions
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

## Optional considerations for the instructor (none is a requirement)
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
