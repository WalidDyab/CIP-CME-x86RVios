# SO Assessment Preparation Tool — Phase 2 Report

CLO semantic profiles, EE 322 Microprocessors Design (pilot). Branch `claude/so-assessment-clo-profiles-ee322`, from Phase 1 commit `d3abefa`. Provisionally approved by the academic reviewer; final consistency pass applied; uncommitted. No AI integration, UI change, suggestion engine, Excel/Word export or change to approved CLOs, mappings, CIP libraries or QAC data.

## 1. Deliverables

| Item | Path |
|---|---|
| Semantic-profile library (6 profiles) | `data/ee-clo-semantic-profiles.json` |
| Deterministic retrieval module (stdlib only) | `scripts/clo_semantic_profiles.py` |
| Authored content (reviewable source of the three layers) and generator | `scripts/clo_profile_content.py`, `scripts/generate_clo_semantic_profiles.py` (`--check` detects a stale file) |
| Tests (45) | `scripts/test_clo_semantic_profiles.py` |
| This report | `docs/clo-semantic-profiles-phase2-report.md` |

## 2. Design

Each profile holds only identifiers (`EE322-CLO-<n>`, course code and `course_id`, CLO number and curriculum path), a verbatim snapshot of the approved wording, a **text fingerprint** and a separate **mapping fingerprint**, and three strictly separated layers:

1. **`explicit`** — phrases that literally occur in the CLO (verbs, technical objects, aspects, enumerations and their markers such as "including"/"such as", stated contexts, stated conditions), each with character offsets verified against the wording, plus a `not_stated` list that records what the CLO does *not* say.
2. **`interpretation`** — cognitive demand (revised Bloom), expected capability and scope notes. Every item cites explicit ids and a confidence; cue-matched demonstration families are derived from the existing `ee_alignment_evidence.json` cues; title-based course-topic correspondences are proposals only. Status: proposed for academic review.
3. **`optional_examples`** — contexts an instructor may choose. Each is flagged `not_a_clo_requirement`, has a stated basis (course topic, standard, design-context factor, course description, or common practice), and is not a question.

Resources are **references** into existing libraries (never copies): standards as `organization|identifier` from `ee-standards.json`; design context as EE 322 factor dimension and stakeholder name from `ee-design-context.json`. Nothing requires a CLO to have any; CLOs 1.1 and 1.2 have none. The IEEE Code of Ethics is associated with EE 490/492 only in the library, so no EE 322 profile references an ethical code.

**Fingerprint.** SHA-256 of the CLO text after Unicode NFC normalisation and whitespace collapsing, so formatting-only edits do not make a profile stale and any wording change does. The mapping fingerprint (sorted SOs, PIs, assessment methods) reports mapping drift separately (`mapping_changed`) without marking the wording stale.

**Retrieval** (`ProfileLibrary`): `get_profile(course, clo)` (accepts `EE322`/`EE 322`, `1.3`/`1.3`/`CLO 1.3`); `get_profiles(course, [clos])` (requested order, no duplicates, unknown CLO raises `ProfileNotFound`); `staleness(profile)` returning `current`, `stale_clo_text` or `clo_missing`; `bundle(...)`/`bundles(...)` returning, for Phase 3, the live approved CLO text, SOs, PIs and assessment methods read from CIP at call time, the three layers kept apart, open uncertainties, usage rules and optionally the resolved library entries.

## 3. CLO semantic interpretation (for review)

"Explicit" = text taken from the CLO. The interpretation and examples columns are proposals, not requirements.

| CLO | Approved wording | Explicit verb | Explicit object(s) | Explicit context / conditions | Interpretation (cognitive demand — expected capability) | Optional examples (not requirements) |
|---|---|---|---|---|---|---|
| 1.1 | Explain the functional organization and operation of microprocessor components including datapath, control unit, registers, ALU, and buses. | Explain | microprocessor components (listed: datapath; control unit; registers; ALU; buses) | — | Understand (revised Bloom) — The student can explain the functional organization and the operation of the microprocessor components the CLO lists (datapath, control unit, registers, ALU, buses), in the sense in which the assessment context uses "operation". | A simple single-cycle or multicycle processor block diagram used as the reference architecture (the CLO does not fix an architecture).; Following one instruction through the datapath while identifying the role of the control unit and register file.; The selected microcontroller of the course as the reference processor. |
| 1.2 | Recognize various memory technologies, cache memories, addressing modes, memory mapping, and composing memories. | Recognize | memory technologies; cache memories; addressing modes; memory mapping; composing memories | various | Remember/Understand (revised Bloom) — The student can identify and tell apart the different memory technologies, cache memories, addressing modes and memory-mapping schemes, and composing memories, as the CLO states. | Common memory technologies such as SRAM, DRAM and flash as the set of technologies compared.; A memory map of a small system showing address ranges for ROM, RAM and peripherals.; Addressing modes of a reference processor chosen by the instructor (course topic 9 names the 8051); optional, not part of the CLO wording. |
| 1.3 | Model digital components of microprocessor-based systems using HDL at the RTL level. | Model | digital components of microprocessor-based systems | HDL; RTL level | Apply (revised Bloom) — The student can write a hardware description of a digital component at the register-transfer level, describing registers and the transfers/operations between them. | An ALU, register file, counter or simple memory block described in VHDL or Verilog at RTL.; If the instructor wishes to include simulation: a simulator or tool flow covered by course topic 4 (optional).; VHDL as the language, using the standard that the CIP standards library lists for this course. |
| 2.1 | Design arithmetic, logic, and timing components such as ALUs, registers, counters, and clock/timing circuits. | Design | arithmetic, logic, and timing components (listed: ALUs; registers; counters; clock/timing circuits) | — | Create (revised Bloom) — The student can produce a design of an arithmetic, logic or timing component that meets a functional (and, for timing components, timing) requirement supplied by the task. | An n-bit adder/ALU slice, a register with load/enable, or a modulo-N counter.; A clock divider or timing generator for a given clock frequency.; Floating-point representation as an optional advanced arithmetic context. |
| 2.2 | Design control units and sequential systems using finite state machines for system control applications. | Design | control units; sequential systems | finite state machines; system control applications | Create (revised Bloom) — The student can derive finite-state-machine behaviour (states, transitions, outputs) for a control or sequential requirement and turn it into a control unit or sequential system. | A processor control unit sequencing datapath operations.; A small controller such as a traffic-light, vending or handshake controller.; A controller with a defined safe state on fault or reset, as in the EE 322 safety factor of the design-context library. |
| 3.1 | Implement and verify an integrated digital system combining datapath and control components on FPGA hardware. | Implement; verify | integrated digital system (listed: datapath; control components) | FPGA hardware; combining datapath and control components | Create/Apply (implement) and Evaluate (verify) (revised Bloom) — The student can implement an integrated digital system that combines datapath and control components on FPGA hardware, and can provide evidence that it meets stated requirements. | A small processor subset or a datapath-plus-controller algorithm (e.g. iterative arithmetic) implemented on a course FPGA board.; One possible verification procedure: simulation followed by on-board observation of outputs against the stated requirements (others are equally valid).; Testability and debug access (boundary scan / core test) as an optional verification context. |

Full `not_stated` lists, confidences and bases are in the JSON.

### Resource references (optional)

| CLO | Standards (`organization|identifier`) | Design context (EE 322 entry) |
|---|---|---|
| 1.1 | — | — |
| 1.2 | — | — |
| 1.3 | IEEE|1076-2019, IEEE|1800-2023 | — |
| 2.1 | IEEE|754-2019, IEEE|1076-2019 | factors: Welfare; stakeholders: Firmware developers |
| 2.2 | IEEE|1076-2019 | factors: Safety; stakeholders: Embedded-system users |
| 3.1 | IEEE|1500-2022, IEEE|1149.7-2022, IEEE|1076-2019 | factors: Safety, Economic; stakeholders: System integrators, Maintenance engineers |

## 4. Semantic ambiguities and their status

| Id | Topic | Question / observation | Status |
|---|---|---|---|
| 1.1-u1 | List scope | Is the list "datapath, control unit, registers, ALU, and buses" exhaustive for assessment? | resolved by P1: The stated list is the scope of the CLO. No additional component is compulsory; whether other processor components may also be used is for the assessment context, not a CLO requirement. |
| 1.1-u2 | Meaning of "operation" | Does "operation" mean the behaviour of each component, or of the whole processor? | resolved by P1: The CLO does not define "operation", so no narrower meaning is assumed; the profile keeps the wording open. |
| 1.2-u1 | Level of "composing memories" | Is "composing memories" a recognition item or a constructive task? | resolved by P2: No sizing or implementation is assumed; the CLO verb is "Recognize" and the demand follows it unless the assessment context states more. |
| 1.2-u2 | Meaning of "addressing modes" | Are these processor instruction addressing modes or memory-system addressing in general? (No specific processor and no 8051 assembly requirement is assumed.) | open |
| 1.3-u1 | Language and tools | Is a specific HDL or tool chain expected? | resolved by P3: None is mandated; language and tools are determined by the assessment context. |
| 1.3-u2 | Evidence of the model | Does "model" require demonstrated simulation? | resolved by P3: Simulation evidence is not required by the CLO wording; it is required only if the assessment context says so. |
| 2.1-u1 | Design depth | Is a design on paper sufficient, or must it be implemented and tested? | resolved by P4: Implementation is not assumed to be mandatory; the assessment context decides. |
| 2.1-u2 | Medium | Is HDL/FPGA implied? | resolved by P4: No HDL or physical implementation is assumed for this CLO. |
| 2.2-u1 | Grammar | Does "using finite state machines" qualify only "sequential systems" or both "control units" and "sequential systems"? | open |
| 2.2-u2 | Implementation | Is the FSM design expected to be implemented (HDL/FPGA)? | resolved by P5: FSMs are the stated design approach; FPGA implementation is not assumed and is determined by the assessment context. |
| 3.1-u1 | Verification | What counts as "verify"? | resolved by P6: Evidence of meeting stated requirements; the exact procedure is determined by the assessment context. |
| 3.1-u2 | System scope | Is any integrated datapath-plus-control system acceptable, or a microprocessor-type system specifically? | open |
| course-1 | Course level | The approved course description, objectives and topic 9 refer to embedded systems, microcontrollers, firmware, interfacing and 8051 assembly programming, but none of the six CLOs mentions programming, assembly, microcontrollers, interfacing or peripherals. No profile adds such requirements. | open_for_academic_review |
| course-2 | Course level | CIP has no CLO-to-topic mapping. The course_topic_correspondence entries are title-based proposals and are not approved mappings. | open_for_academic_review |
| course-3 | Course level | The CIP ethical-code resource (IEEE Code of Ethics) is associated in the standards library with EE 490 and EE 492 only. No EE 322 profile is associated with an ethical code. | informational |

Also noted: cue matching in the existing alignment library also tags CLO 1.1 as "technical communication" because of the cue "explain"; the profile records the cue match but does not rely on it.

## 4a. Final academic consistency pass

Nine reviewer principles (P1–P9) are recorded in the library header (`interpretation_principles`) and applied with minimal edits; the explicit layer and the approved curriculum were not touched.

| Principle | Change made |
|---|---|
| P1 CLO 1.1 | Capability and scope now keep the five stated components with none added and no narrowed meaning of "operation" (the earlier "circuit-level not asked for" and "processor operation" readings were removed); the two questions are resolved by principle. |
| P2 CLO 1.2 | "Composing memories" is no longer read as combining smaller memories; scope states that sizing, implementation and any processor architecture are not required unless the assessment context says so; the 8051 example is labelled optional and not CLO wording. |
| P3 CLO 1.3 | Scope states that no HDL, simulation tool or simulation evidence is mandated; the simulator example is conditional ("if the instructor wishes"); both questions are resolved by principle. |
| P4 CLO 2.1 | Scope states that physical or HDL implementation is not assumed mandatory; both questions are resolved by principle. |
| P5 CLO 2.2 | FSMs are stated as the design approach; FPGA implementation is not assumed; the implementation question is resolved by principle. The grammar question stays open. |
| P6 CLO 3.1 | Capability and scope now treat verification as evidence of meeting stated requirements, procedure set by the assessment context; the simulation-then-board example is labelled one possibility among others. |
| P7 NQF | The two review notes about the NQF labels of CLOs 1.3 and 3.1 were removed; profiles hold no NQF data. Curriculum classifications are unchanged. |
| P8 8051 / embedded programming | None appears in the explicit or interpretation layers (tested); 8051 appears only as one optional example for 1.2 and as a course-level observation. |
| P9 Resources | Every standard and design-context reference carries `optional: true`; usage rules say never to present them as CLO requirements; tests confirm they do not appear in the requirement layers. |

Open after the pass: CLO 1.2 meaning of "addressing modes"; CLO 2.2 whether "using finite state machines" applies to both objects; CLO 3.1 whether any integrated datapath-plus-control system is acceptable; plus course-level observations course-1 and course-2.

## 5. Academic verification performed

- **Fidelity:** all explicit phrases are exact, unique substrings with verified offsets; snapshots equal the approved text; nothing was reworded.
- **Unsupported assumptions:** interpretations avoid unstated requirements (no HDL language, tool, FPGA board, verification method, specification, architecture or numeric parameter is added); such gaps are listed as `not_stated` and open uncertainties instead of being resolved silently.
- **Consistency with course content:** topic correspondences use topic titles in the approved course record; the 8051/assembly/microcontroller content of the description and topic 9 has no CLO and is flagged (course-1) rather than injected.
- **Requirement vs illustration:** examples sit in their own layer with an explicit non-requirement flag; tests assert they never appear in the explicit layer.
- **Status:** all six profiles are `provisionally_approved` (reviewer instruction); the three remaining open questions and the course-level observations stay for the reviewer.

## 6. Validation

`python -B -m unittest discover -s scripts -p test_clo_semantic_profiles.py` → **45 tests, all pass** (ten of them guard principles P1–P9); the Phase 1 suite (`test_qac_rubrics.py`, 44 tests) and the existing regression suites also pass.

| Requirement | Checks |
|---|---|
| Complete coverage of EE 322 CLOs | exactly the 6 approved CLOs, one profile each, unique ids |
| Valid curriculum links | course code/id and CLO numbers resolve in `ee_curriculum.json`; profiles contain no copy of SOs, PIs, methods or CLO text outside the snapshot |
| Fingerprints | text and mapping fingerprints equal recomputed values; whitespace/Unicode-form invariance; wording change detected |
| Retrieval | identifier forms, ordered de-duplicated multi-retrieval, unknown ids, staleness (wording changed, whitespace only, mapping only, CLO removed), bundle structure, determinism |
| Explicit vs optional separation | offsets and uniqueness; example text never in explicit layer; examples flagged, based and non-interrogative; interpretation tied to explicit ids |
| Resources | all references resolve and belong to EE 322; no titles, needs or prompts copied; at least one CLO has no resource; no ethical code forced |
| Approved data untouched | no tracked file differs from `d3abefa` (README edit allowed); curriculum, assessment plan, QAC rubrics, mapping, issues, templates, alignment evidence, standards and design-context identical |
| Portal unaffected | profile files are not in the desktop runtime allowlist; no page, asset or packaging file changed |

## 7. Readiness for Phase 3

The profile structure and retrieval API are ready for the rule-based engine, subject to the reviewer's decision on the three open questions above. Phase 3 should read only the `explicit` and reviewed `interpretation` layers as requirements, treat examples as optional, and refuse profiles whose staleness is not `current`, and honour principles P1–P9. Stopping here as instructed.
