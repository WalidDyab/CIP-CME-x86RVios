# EE 351 Communication Systems: extension of the SO Assessment Preparation Tool

Branch `claude/so-assessment-ee351`. **Nothing is committed or merged; no release changed; no AI.** Approved curriculum data, CLO–SO–PI mappings, QAC rubrics, assessment-design rules and the original QAC workbooks are unchanged (`git status` shows none of them modified). The deterministic engine (Python and JavaScript), the QAC and Word exporters and the workspace logic are reused; the only shared-code changes are the generalisations listed in section 4.

## 1. What EE 351 is in CIP

| CLO | Approved wording | SO / PIs | Approved methods |
|---|---|---|---|
| 1.1 | Explain modulation and demodulation techniques using time- and frequency-domain representations. | SO1 / PI11 | Quizzes, Homework, Major and Final Exams, Simulation |
| 2.1 | Formulate mathematical models for signal transmission through various channels. | SO1 / PI12 | Simulation, Quizzes, Homework, Major and Final Exams |
| 2.2 | Solve communication system problems from specified system parameters and requirements. | SO1 / PI13 | Simulation, Homework, Oral Technical Presentation, Quizzes |
| 2.3 | Evaluate various channel effects on communication system performance using analytical and simulation methods. | SO1 / PI11–PI13 | Homework, Oral Technical Presentation, Quizzes, Major and Final Exams |
| 2.4 | Apply various modulation techniques and evaluate their characteristics using analytical, simulation, or laboratory methods. | SO6 / PI62–PI64 | Laboratory Practical, Laboratory Reports, Simulation, Homework |
| 3.1 | Design communication systems through team-based laboratory experiments using software-defined radio. | SO2, SO5, SO6 / PI21, PI51, PI61, PI62 | Laboratory Practical, Laboratory Reports, Simulation, Design Project, Oral Technical Presentation |
| 3.2 | Communicate the experimental results of communication systems as part of a team using appropriate techniques adapted to a range of audiences. | SO3, SO5 / PI31–PI33, PI51 | Oral Technical Presentation, Design Project, Prototype/System Demonstration, Laboratory Reports |

Assessment cycle: the course is planned for SO1, SO2, SO3, SO5 and SO6 in `ee-assessment.json` (active term T261). Course topics (10, 90 contact hours: signals and spectra, analysis and transmission of signals, AM variants, FDM and superheterodyne receiver, angle modulation), the EE 351 design-context entry (8 stakeholders, factors) and the EE 351 entries of the standards library already exist and are used only as optional resources.

**What applies.** QAC rubrics exist for SO1–SO4, so EE 351 can be prepared for **SO1** (CLOs 1.1, 2.1, 2.2, 2.3), **SO2** (PI21 via CLO 3.1) and **SO3** (PI31–PI33 via CLO 3.2). Design rules exist for the project, document and exam families (exams only for PI11–PI13 and PI41–PI42, Individual only).

**Unsupported combinations (reported, never invented).**
* CLO 2.4 maps to SO6 only, and SO5/SO6 PIs of CLOs 3.1 and 3.2 have no QAC rubric: they cannot be selected. CLO 2.4 can accompany CLO 3.1 for SO2 but carries no QAC evidence of its own.
* Oral Technical Presentation (CLOs 2.2, 2.3, 3.1, 3.2), Laboratory Practical Assessment (2.4, 3.1) and Prototype/System Demonstration (3.2) have no design rules; the workspace disables the PIs and explains why.
* Quizzes and exams are Individual only; a written exam can evidence the analytical but not the simulation part of CLO 2.3 (the quiz variant omits the simulation step and says so).
* CLOs without a common approved method (for example 1.1 with 3.2) cannot be combined.
* CLOs 3.1 and 3.2 state team-based work, yet the engine permits an Individual classification; this is kept as an open question in the profiles, not enforced.

## 2. Semantic profiles (`data/ee-clo-semantic-profiles.json`)

Seven profiles in the established Phase 2 schema, `EE351-CLO-1.1 … 3.2`, appended to the existing file (the six EE 322 profiles are byte-identical to the committed ones; checked against git). Explicit phrases are verbatim with verified offsets; interpretation items are tied to explicit ids; optional examples are flagged "not a CLO requirement" and carry a topic, standard or common-practice basis; text and mapping fingerprints and staleness detection work as before. EE 351 profiles are marked **`proposed_for_academic_review`** (the EE 322 ones keep "provisionally approved"); there are no reviewer-supplied principles for EE 351, so **every uncertainty is open** (13 questions, for example which techniques are in scope, whether both representations are needed, what "various" covers, whether team-based CLOs allow Individual assessment). Four course-level observations are recorded (SO5/SO6 have no rubric; the course description and topics do not mention laboratory work or software-defined radio; topic correspondence is title-based; the topic-10 title is used verbatim). Library header fields became multi-course (`course_codes`, `review_status.by_course`, per-course observations).

## 3. Technical component bank (`data/ee-technical-component-bank.json`)

Seven components `TC-EE351-*` (EE 322's six unchanged), authored from the CLO verbs and objects; everything the CLO does not state is an instructor placeholder:
* 1.1: explain modulation/demodulation with time- and frequency-domain representations (no technique fixed).
* 2.1: formulate a model of the transmitted signal, channel and received signal (assumptions, parameters, governing relationships); claims PI12.C1.a.
* 2.2: solve a problem from specified parameters and requirements (principles, method, working, interpretation); claims PI13.C1.a.
* 2.3: evaluate channel effects analytically (claims PI13.C1.a) and by simulation with comparison; the simulation step is omitted for exam families, with an academic note.
* 2.4: apply and evaluate modulation techniques by an instructor-chosen analytical, simulation or laboratory method; claims no QAC evidence (SO6).
* 3.1: design through team laboratory experiments with software-defined radio, describe the experiments, evaluate against requirements; claims PI21.C2.2 and PI21.C6.6.
* 3.2: communicate the experimental results adapted to each named audience; PI31–PI33 evidence comes from the existing skeleton steps.

Illustrative technical content (modulation index, bandwidth, noise, spectra, link-budget) lives only in the optional "considerations" lenses. Integration pairs (2.1-2.2, 2.1-2.3, 2.2-2.3, 1.1-2.4, 2.4-3.1, 3.1-3.2) are optional recommendations with stated justifications. New task groups carry EE 351-specific titles; EE 322 titles are not shown for EE 351. The shared skeleton steps and PI/method rules are unchanged.

## 4. Workspace, dashboard and exports

* **Prepare Assessment** is added to the EE 351 dashboard (EE 322 keeps its own). The page, workspace model, drafts and exporters are course-parametrised: `SUPPORTED_COURSES = [EE 322, EE 351]`; per-course session storage; page, heading, back link and draft file name follow the course; other courses are refused.
* **Drafts validate course identity**: an EE 351 draft is rejected on the EE 322 page and the reverse, with the session unchanged; the draft stores the course title.
* **Exports** name the course (`PI-SO1 Assessment-EE351-T261 ver01.xlsx`, `Assessment Descriptions-EE351-T261.docx`), fill C1/C2/H2 with EE 351 data and clear row 6; EE 322 behaviour is unchanged.
* Shared code touched only for generalisation: workspace model (course parameter, title in drafts, import by course), the page script, the dashboard condition. No engine change was needed; the JavaScript engine matches the Python reference for EE 351.

## 5. Academic review of the three demonstrations (`docs/ee351-demonstrations/`)

| Demonstration | CLO relevance | PI alignment and rubric evidence | Technical check | Notes for reviewers |
|---|---|---|---|---|
| A: analysis (CLO 2.2 + 2.3, homework, SO1) | solving from parameters, then channel-effect evaluation | PI11–PI13 covered: identification, model, solution, analytical evaluation; all required evidence covered | consistent: model → solve → evaluate analytically → by simulation → compare | integrated part is a recommendation; the simulation tool placeholder asks the instructor for one |
| B: computational (CLO 2.1 + 2.2, simulation, SO1) | model of signal transmission, then problem solution | PI12, PI13 covered by the two core steps | consistent | PI11 not selected (not required) |
| C: SDR design and communication (CLO 3.1 + 3.2, design project, Group, SO2 + SO3) | team lab design, experiments, evaluation, communication to named audiences | PI21 (8 criteria), PI31–PI33; individual-evidence activities I1–I3 trace to the criteria | consistent; no SDR hardware or tool is imposed | CLO 3.1's team basis and 3.2's "range of audiences" stay open questions |

All required evidence items are covered, nothing is a generic fallback, PIs and CLOs referenced by each question are within the selection, and student text names no technique that the selected CLO wording does not state (automated). **Items needing the academic reviewer:** the EE 351 interpretations and examples; the core-step wording of CLOs 2.1, 2.2, 2.3 and 3.1; the lens phrases; the integration pairs; the exam limitation of CLO 2.3; whether CLO 1.1 and the other "Explain" or "Apply"-level CLOs should map as broadly as PI11–PI13; the standards and the design-context factors/stakeholders chosen for CLOs 3.1 and 2.4.

## 6. Test results (all passing)

| Suite | Result |
|---|---|
| Phase 1 QAC rubrics / Phase 2 profiles (EE 322 scope) / Phase 3 engine | 44 / 45 / 81 OK (EE 322 assertions kept; tests scoped to their course where the data became multi-course) |
| **EE 351 extension (Python)** | **24 OK**: seven profiles, verbatim spans, fingerprints, staleness and mapping change, layer separation, review status, resource and topic references, EE 322 profiles identical to git, generated files current; seven components, no unclaimed evidence, integration, task titles; method filtering over all CLO pairs, unsupported-combination errors, every supported combination covers all required evidence, no unstated techniques in student text, three demonstrations traceable to official rubric evidence, quiz variant, stale profile/component blocks generation, EE 322 scenarios unchanged |
| Python ↔ JS engine equivalence | 5 OK (EE 322 grid + EE 351 grid of 400+ requests and special cases identical) |
| Academic accuracy audit | 8 OK, now over EE 322 and EE 351 (≈1,000 results: no thresholds or scoring rules, required evidence on Meet-level only, no approval claims) |
| Workspace model / export (Node) | 34 / 21 OK |
| **EE 351 workspace (Node)** | **9 OK**: course support, method filtering with reasons, SOs without rubric disabled, unsupported families, three demonstrations ready, **draft course identity**, byte-identical regeneration after reopening, workbooks and Word identify EE 351 (PIs inside their SO, Individual and Group), EE 322 unchanged |
| Generated files (zipfile, lxml, openpyxl, python-docx, Excel, Word) | 8 OK; Microsoft Excel and Word opened all EE 351 sample files |
| Browser (Edge) | OK, incl. EE 351: dashboard entry (and none for other courses), CLO wording, method filtering, SO5/SO6 disabled, generation, editor, rubric panel with 11 criteria, unsupported combination explained, draft saved/refused by EE 322/reopened by EE 351, per-course storage, package downloads and Excel/Word content |
| Regression | packaging 7, runtime compatibility 6, NCAAA 8, textbook/alternative DOCX, four Node suites, CSP hash check, standards / design-context / reference-modification browser suites |

Visual inspection: `docs/phase4-visual-qa/ee351-*.png` (dashboard entry, setup, editor, rubric panel, download package) and `docs/ee351-demonstrations/export-*/preview/` (workbooks and Word pages exported by Excel and Word).

## 7. Limitations

1. EE 351 profiles and components are **proposals for academic review**; no reviewer principles exist for them, so they carry more open questions than EE 322.
2. Only SO1, SO2 and SO3 can be prepared; SO5 and SO6 mappings (CLO 2.4 entirely) have no QAC rubric. Oral, laboratory-practical and demonstration methods have no design rules.
3. Five assessments with long names can exceed the narrow QAC cell A10:B10: the export is then blocked with an explanation (observed with long realistic names in the five-assessment sample; the sample uses short names). Earlier Phase 5 limitations (CLO numbers only in J5, instructor-entered SO-specific entries, no SO4 workbook) apply unchanged.
4. Team-based wording of CLOs 3.1 and 3.2 versus an Individual classification is flagged, not enforced.
5. The generated text is a scaffold: the instructor supplies the system, parameters and requirements (placeholders); the portal does not check technical correctness of what instructors write.

Stopped after the EE 351 extension for academic review.
