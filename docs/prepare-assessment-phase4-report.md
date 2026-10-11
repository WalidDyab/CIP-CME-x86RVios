# SO Assessment Preparation Tool — Phase 4 Completion Report

Instructor Assessment Workspace, EE 322 pilot, with the Phase 4 final adjustments. Branch `claude/so-assessment-clo-profiles-ee322`, on top of the committed Phase 3. **Nothing is committed or merged; no release was created.** No AI, no Excel/Word export, no backend. Approved curriculum data, CLO wording/mappings, CLO semantic profiles, QAC rubrics and original Excel templates are unchanged.

*Automate what is repetitive. Guide what is complex. Preserve what is intellectual.*

## 1. What the workspace does

Dashboard (EE 322 only) → **Prepare Assessment**. Up to five assessments per session; guided setup (CLOs → method → Individual/Group → SOs → PIs → organisation) with every disabled choice explaining why; **Generate suggestions**; editable framework; Rubric & Evidence panel; Group individual-evidence support; session readiness overview; autosave to the browser session plus Save/Open draft file. Files: `undergraduate-ee/prepare-assessment.html`, `assets/pages/undergraduate-ee-prepare-assessment.{js,css}`, `assets/assessment-engine.js` (JS port of the Python reference), `assets/assessment-workspace-model.js` (all logic, no DOM).

## 2. Final adjustments

1. **Edit setup.** After generation the setup collapses to a summary (CLOs, method, participation, SOs, PIs, organisation) with an **Edit setup** button. Changing the setup never deletes edits; a banner says the suggestions are stale until **Regenerate suggestions**. Selection logic and the five-assessment limit are unchanged.
2. **Readiness.** Three statuses only: **Not Ready**, **Needs Instructor Information**, **Structurally Ready**. Always accompanied by “A structural check only. It is not academic review or QAC approval.” For Group assessments the individual-performance mechanism is required; the contribution record is **optional** (attribution only) and a contribution-only mechanism is rejected.
3. **Add Question/Task.** Per part: free text, linked to selected CLOs and to PIs that are validly mapped through those CLOs and the selected SOs (ineligible PIs are shown disabled with the reason). Linking records intent only and **never** counts as rubric coverage; the instructor may confirm, per evidence item, that a question addresses it — shown as “Your confirmation (not verified)”, never as covered. Added questions survive regeneration, session restore and draft save/open; deleting one clears confirmations that referenced it.
4. **Versioned draft file** (`cip-assessment-workspace-draft`, version 1, SHA-256 integrity). Open validates everything before touching the session: JSON syntax, format and version, integrity, course identity (EE 322), required fields and types, ≤5 assessments, unique ids, CLO/method/SO/PI/mapping fingerprints, rubric versions, rule/bank hashes, engine version, size (3 MB).
   * **Compatible** → confirmation dialog (states it replaces current work), then restore.
   * **Outdated** (CLO wording/mapping, rubric, rules, bank, or selection no longer valid) → warning dialog; wording is **preserved**; the assessment is marked *Revalidation needed* with reasons; Structurally Ready is blocked until reviewed (“I have reviewed these changes”) or, if suggestions cannot be rebuilt, until the setup is corrected and suggestions regenerated (preserved wording is shown read-only meanwhile).
   * **Invalid / corrupt / truncated / tampered / unrelated / wrong course / newer or older version / oversized / >5 assessments** → rejected with a reason, no dialog, session untouched. A cancelled import leaves the session untouched.
   * Imported content is **untrusted**: only typed, pattern-checked strings are copied; stored engine results are never trusted (suggestions are regenerated from current approved data and the saved wording is merged on top); text is escaped, never executed.

## 3. Academic-accuracy and evidence-coverage verification

`scripts/test_assessment_accuracy_audit.py` (8 tests) audits ~870 accepted engine results from the same grid used for equivalence:
* Required evidence rests only on the official **Meet-level descriptor and checklist**; Above-level items are never required.
* No generated text contains thresholds, percentages, marks, weights, pass levels or QAC scoring rules (≈10,000 strings checked); none claims QAC/NCAAA/ABET approval or compliance.
* Every reported coverage names an existing question/task/activity; every trace entry points at a known rubric evidence item.
* Group assessments always carry an individual-evidence trace; any contribution record is optional.
* QAC-08, QAC-13 and QAC-LEVEL remain open questions, shown not resolved.

In the UI: readiness text never equates structural completeness with approval; question-linking never auto-claims evidence; instructor confirmations are labelled not verified.

## 4. Test results (all pass)

| Suite | Result |
|---|---|
| Phase 1 QAC rubrics / Phase 2 CLO profiles / Phase 3 engine | 44 / 45 / 81 tests OK |
| Python ↔ JS engine equivalence | 4 tests OK (1,752 grid + 22 special requests, identical) |
| Accuracy & evidence audit | 8 tests OK |
| Workspace model (Node) | 34 tests OK — incl. draft round trip, rejection matrix, outdated scenarios, import does not mutate session, untrusted content, added questions, evidence confirmations, group rules |
| Browser (Edge, Playwright) | OK — Edit setup; add/regenerate/reload added questions; evidence confirmation; valid import; **cancelled**, **8 invalid/corrupt/wrong-course/version/tampered/truncated/too-many files, oversized, markup injection**, and **outdated (changed approved CLO wording)** imports; five-assessment limit; no console/network errors; no horizontal overflow at 1920/1440/1366/1280/1024 |
| Regression | packaging 7, runtime compatibility 6, NCAAA 8, textbook/alternative-textbook DOCX, four Node suites, `update-csp-hashes --check`, standards / design-context / reference-modification browser suites |

Visual QA screenshots: `docs/phase4-visual-qa/` (16 images including add-question and revalidation warning).

## 5. Limitations

1. Two implementations (Python reference, JS port); any engine/data change must re-run the equivalence and audit tests.
2. Structural checks cannot judge the academic quality of edited wording; they flag edited text for re-checking.
3. Autosave is `sessionStorage` only; the draft file is the durable copy. `window.confirm` dialogs must be permitted in the desktop shell.
4. Pilot scope: EE 322; SO1–SO4 PIs (no QAC rubric for SO5–SO7); engine format limits from Phase 3.
5. Runtime allowlist updated but the desktop release id was not bumped. Only Edge/Chromium exercised; no screen-reader testing.
6. Draft format version 1; future changes need a migration step (older versions are currently rejected).

## 6. Readiness for Phase 5

The workspace holds, per assessment, everything Phase 5 needs as structured, validated data: selection (CLOs, method, SOs, PIs, participation, organisation), the editable assessment content with edit provenance, instructor-added questions with CLO/PI links, evidence confirmations, individual-evidence mechanism, placeholders, open QAC questions and source references (rubric versions/hashes) for traceability. Phase 5 (QAC Excel workbooks from byte-preserved templates with Main-sheet links, and one consolidated editable Word document) can read this state without further workspace changes. Phase 5 should (a) refuse to export assessments that are Not Ready or need revalidation, (b) carry instructor confirmations as unverified statements, and (c) keep QAC-08/QAC-13 decisions explicit.

Stopped after Phase 4; nothing committed; document generation not started.
