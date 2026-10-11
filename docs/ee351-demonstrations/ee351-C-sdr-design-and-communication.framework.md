# Design Project Assignment: design of communication systems with software-defined radio and communication of experimental results to different audiences

*EE 351 • Design Project Assignment • Group assessment*

## Objective
Demonstrate that you can design communication systems through team-based laboratory experiments using software-defined radio; and communicate the experimental results of communication systems as part of a team using appropriate techniques adapted to a range of audiences.

## Part A — design of communication systems with software-defined radio and communication of experimental results to different audiences
*Suggested shared subject (optional recommendation; the instructor may instead keep the tasks separate): the communication system designed and tested in the laboratory.*

**Scenario.** System: [[SYSTEM_1: the single system or problem for this part, giving the communication system designed and tested in the laboratory]]. Radio platform: [[SDR_PLATFORM_1: the software-defined radio hardware and software; the CLO names none]]. Specification: [[SPEC_1: the specification (signal parameters, channel characteristics and requirements) that the work must meet]]. Audiences: [[AUDIENCES_1: the audiences for which the results are communicated; the CLO says "a range of audiences" without naming or counting them]]. Communication form: [[COMM_FORM_1: the form or forms of communication; the CLO says "appropriate techniques" and fixes none]].

### T1 — Define the problem and requirements
Define the need that the communication system designed and tested in the laboratory must satisfy, the requirements, and the stakeholders or other parts of the system that depend on it.

### T2 — Design
Design the communication system in the scenario through team laboratory experiments using software-defined radio. Present the design of the communication system and show how its parts address the stated requirements.

### T3 — Laboratory experiments using software-defined radio
Describe the laboratory experiments with software-defined radio on which the design rests: what was configured, what was measured or observed, and how the results informed the design.

### T4 — Alternatives, principles and analysis
(a) Describe the alternatives that you considered, compare them, and justify your selection.
(b) Identify the engineering, science and mathematics principles that you applied and show where their results support a design decision.
(c) Analyse the communication system designed and tested in the laboratory and show how its main elements work together.

### T5 — Verify and evaluate
Evaluate the communication system in the scenario against each requirement that you stated, using the results of your laboratory experiments with software-defined radio, and report the results, including any limitation or unmet requirement.

### T6 — Risks, trade-offs and improvement
(a) Identify the relevant risks and explain the important trade-offs and how they influenced your decisions.
(b) Describe a change that you made to the communication system designed and tested in the laboratory as a result of evaluation, testing or feedback, and justify it.

### T7 — Communicate the work
(a) Communicate the experimental results of the communication-system experiments in the scenario as a team, adapting the content and form to each audience named in the scenario, and explain why the techniques that you chose suit each audience.
(b) In your [[COMMUNICATION_PRODUCT: report, presentation, poster or other]], include the essential engineering information with appropriate technical content, explain the key concepts and results, and support your conclusions with evidence.
(c) Use suitable engineering representations; make each readable (labels, units and captions where needed) and explain what it shows.
(d) State your intended audience, adapt the terminology and technical depth to it, and explain the concepts that are unfamiliar to that audience.

## Expected deliverables
- **D1** Project report with the sections requested above (per team): problem and requirements definition; communication-system design; description of the laboratory experiments; alternatives and justification; principles, working and links to decisions; analysis and integration; evaluation against the requirements; risks and trade-offs; design iteration record; communication of experimental results; communication product; engineering representations; audience-adapted explanation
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
- **I3.** Explain your assigned part of your team's work. Include (i) the technical content you were responsible for, and answer related technical questions; (ii) one representation you used and why it suits the information; (iii) at a level suited to the stated audience, explaining any unfamiliar terms.

## Instructor considerations (optional; not part of the student text)
- **T1**
  - Requirements: message bandwidth, carrier frequency, occupied bandwidth and required signal quality
- **T4.a**
  - Alternatives: different modulation techniques or receiver structures
- **T4.b**
  - Principles: modulation, spectrum and filtering relationships
- **T4.c**
  - Analysis focus: how the transmitter, channel and receiver stages work together
- **T6.a**
  - Risks: interference, limited bandwidth or degraded signal quality in the radio link
- **T6.b**
  - Reasons for design change: a mismatch between the expected and the observed spectrum or signal quality
- **T7.c**
  - Representations: block diagrams, spectra and measured plots; plots of measured signals, spectra, block diagrams and tables of results

## Optional standards, contexts and stakeholders (none is a requirement)
- Standard `IEEE|1765-2022`: Optional resource. Library teaching use: error vector magnitude as a bridge between modulation theory and transmitter/receiver measurements.
- Standard `ITU-R|SM.329-13`: Optional resource. Library teaching use: unwanted emissions of transmitters; relevant if laboratory radios transmit.
- Design context — Global: Spectrum allocation and radio interfaces have international context.
- Design context — Safety: Unreliable emergency communication or harmful interference can affect safety.
- Stakeholder — Nearby spectrum users: Avoidance of harmful interference
- Stakeholder — Spectrum regulators: Responsible use of assigned bands
- Illustrative context (CLO 3.1): An analog modulator and demodulator pair implemented on a software-defined radio platform and checked over a short link between two radios.
- Illustrative context (CLO 3.1): A team dividing a laboratory communication-system design into transmitter, channel and receiver parts and integrating them.
- Illustrative context (CLO 3.1): Reception of an FM broadcast signal with a software-defined radio, with the design choices related to the broadcast transmission parameters.
- Illustrative context (CLO 3.2): A short team presentation of measured modulation results to fellow students.
- Illustrative context (CLO 3.2): A written laboratory summary for a non-specialist reader on the effect of a channel on a received signal.
- Illustrative context (CLO 3.2): A brief for a technical reviewer with plots and measurement tables from one experiment.

## Instructor-defined placeholders
- `AUDIENCE` — who the communication is for
- `AUDIENCES_1` — the audiences for which the results are communicated; the CLO says "a range of audiences" without naming or counting them
- `COMMUNICATION_PRODUCT` — report, presentation, poster or other
- `COMM_FORM_1` — the form or forms of communication; the CLO says "appropriate techniques" and fixes none
- `NEEDS` — the needs or requirements the design must meet
- `PART_ALLOCATION` — how identified parts are allocated
- `SDR_PLATFORM_1` — the software-defined radio hardware and software; the CLO names none
- `SPEC_1` — the specification (signal parameters, channel characteristics and requirements) that the work must meet
- `SYSTEM_1` — the single system or problem for this part, giving the communication system designed and tested in the laboratory
- `TEAM_SIZE` — team size
