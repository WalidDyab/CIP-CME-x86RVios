# Phase 5 demonstration packages (EE 322, term T261)

All files here were produced by the same code the portal runs (`assets/assessment-export-model.js`, `assets/qac-workbook-exporter.js`, `assets/assessment-docx-exporter.js`) from realistic EE 322 sessions built through the real workspace model (`scripts/export_package_runner.js`). Instructor wording, placeholder values and justifications in these sessions are illustrative text written for the demonstration, not approved course content. Readiness is structural only; nothing here is academic review or QAC approval.

| Folder | Session | Files |
|---|---|---|
| `single-assessment-individual/` | One Individual simulation assignment (CLO 1.3; SO1/PI11–PI13). | SO1 workbook + Word |
| `final/` | A1 Group design project (CLO 2.1, 2.2; SO2/PI21) + A2 Individual simulation assignment (SO1). Structurally Ready. | SO1 and SO2 workbooks + Word |
| `multi-so/` | One Individual design assignment covering SO1 and SO3 (CLO 1.1) + the two sessions above: three SOs. | SO1, SO2, SO3 workbooks + Word |
| `five-assessments/` | Five assessments (the maximum): Individual and Group, three SOs. Shows the disclosed shortening of the narrow Main-sheet cells. | SO1, SO2, SO3 workbooks + Word |
| `draft-preview/` | Placeholders left unfilled (Needs Instructor Information): only a marked DRAFT Word preview is possible; no final files. | `… DRAFT preview.docx` |

Each folder also holds `report.json` (gate, the exact cell texts written, the cells cleared), `snapshot.json` (the validated snapshot both outputs were built from), `workspace-draft.json` (the session, with the term, instructor and workbook entries, as a draft file that can be opened in Prepare Assessment; `report.json` records that reopening it regenerates every file byte-for-byte), `office-validation-*.json` (what Microsoft Excel and Word reported when opening the files) and `preview/` (page images exported by Excel and Word).
