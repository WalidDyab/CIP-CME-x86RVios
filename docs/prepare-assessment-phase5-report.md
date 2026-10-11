# SO Assessment Preparation Tool — Phase 5 Report (with final improvements)

Assessment document generation (EE 322 pilot): one QAC Excel workbook per assessed SO and one consolidated editable Word document, produced in the browser from one validated snapshot of the Prepare Assessment session. Branch `claude/so-assessment-clo-profiles-ee322`; **nothing is committed or merged; no release id changed; Phase 6 not started.** No AI, backend, Python runtime or network dependency. Approved curriculum data, CLO profiles, QAC rubrics, assessment rules and the original QAC workbooks are unchanged (SHA-256 and `git diff`).

*Automate what is repetitive. Guide what is complex. Preserve what is intellectual.*

## 1. Files generated and their contents

| File | Role |
|---|---|
| `assets/assessment-export-model.js` | Snapshot, export gate, file names, Main-sheet texts and shortening rules |
| `assets/qac-workbook-exporter.js` | Targeted XML editing of a copy of an original workbook; fit estimation; template verification |
| `assets/assessment-docx-exporter.js` | Word package (styles, numbering, header/footer, tables) |
| `assets/pages/undergraduate-ee-prepare-assessment.{js,css}`, `undergraduate-ee/prepare-assessment.html` | The **Download Assessment Package** section |

Generated per session: `PI-SO<n> Assessment-EE322-T261 ver<nn>[ - Group].xlsx` for each SO actually selected and `Assessment Descriptions-EE322-T261.docx` (draft: `… DRAFT preview.docx`). Demonstration packages: `docs/phase5-demonstration/` (single Individual assessment; Group + Individual; three SOs with an assessment covering two SOs; five assessments; draft preview), each with the exact cell texts, the snapshot, the draft file, Excel/Word validation results and page previews.

## 2. Final improvement 1: complete draft persistence

**Save draft / Open draft now carry everything needed to regenerate the packages.** The draft file (format `cip-assessment-workspace-draft`, still version 1) gained an optional `export` section holding the term, instructor, the SO-specific workbook entries (with whether the instructor typed or accepted them) and the package reference of the saved state, protected by its own SHA-256 (`integrity.export_sha256`). Everything else already travelled with the assessments: edited descriptions, questions, added questions, deliverable inclusion, placeholder values, specifications, resources and notes, justifications, Individual/Group classification, the individual-evidence mechanism and its confirmation, and instructor evidence confirmations. The browser-session autosave uses the same structure, so a reload restores the same fields.

* Opening a draft restores term, instructor and workbook entries without retyping, and reports whether the regenerated package matches the saved reference.
* Safety unchanged: the whole file is validated before anything changes (syntax, size, schema, version, integrity, course, ≤5 assessments, data/rubric/CLO compatibility); a damaged, tampered or invalid `export` section rejects the file; older version-1 drafts without the section still open; cancelled or failed imports leave the session untouched; imported text is escaped, never executed.
* Generation is now deterministic (fixed ZIP entry dates, no creation timestamp in the Word properties, original dates kept in edited workbook parts): the same session always yields **byte-identical** files.

## 3. Final improvement 2: academic content protected in Excel

Excel carries concise identification and PI-specific justification; Word keeps the complete descriptions.

| Main-sheet cell | Content (full form) | Shortening, only if the cell is too small |
|---|---|---|
| F5 (mapped PIs) | `PIxx – statement`, selected and validly mapped PIs only | none needed (a subset of the template's own PI list always fits) |
| J5 (mapped CLOs) | `CLO n – approved wording` | CLO **numbers** only (disclosed notice); the number identifies the approved CLO, the wording is in Word |
| A10:B10 (assessment type) | per assessment: `A1 - title (method; Individual/Group)` + `Team-based:` and `Individual:` deliverable titles | (2) deliverable counts and, for Group, "individual evidence by <arrangement>"; (3) the same without counts. Title, method, Individual/Group and the Group individual-evidence arrangement are never removed |
| C10:E10 | instructor's SO-specific entry (design factors etc.) | none; blocked if it does not fit |
| F10:J10 (justification) | per PI: assessments with the same expected evidence are grouped, with *what students show* (the official criterion evidence the questions carry, marked "[instructor-confirmed]" where only confirmed by the instructor) and the task numbers, then every instructor justification **in full** | (2) criterion names instead of evidence sentences; PI ids stay (statements are in F5); instructor justifications are never shortened |

If the least-lossy form that still preserves this essential information does not fit, the final export is **blocked** with a message naming the cell, the lines needed versus available, and stating that nothing was truncated or shortened further. Every shortening that was applied is shown in a "Please note" panel before download. The fit estimate is calibrated against Microsoft Excel row autofit with one line in reserve. Templates, formatting, formulas and other worksheets are unchanged (section 5).

## 4. Word document structure (unchanged)

Cover and overview → one section per assessment (method, participation, exact CLO wording, SO/PI statements, objective, description, context, justification, tasks and questions by part including instructor-added questions, deliverables, instructions, individual-evidence arrangement, instructor specifications, standards/codes/design contexts/stakeholders with notes, question → CLO → SO → PI traceability) → Appendix A (QAC alignment summary; confirmations labelled "Instructor-confirmed (not independently verified)") → open QAC questions. Drafts add a DRAFT banner and highlight unresolved placeholders.

## 5. Export readiness rules and workbook preservation

Not Ready: no downloads. Needs Instructor Information: summary and DRAFT Word preview only. Revalidation Needed: blocked until reviewed. Structurally Ready: final files, unless a blocking export issue remains (missing/invalid term or instructor, missing workbook entry, unverifiable template, row-6 structure, SO with no validly mapped PI, essential text that cannot fit). Readiness is never academic or QAC approval.

Workbook preservation (automated, all four templates and every generated workbook): templates byte-identical to the manifest; same package parts in the same order; every part except the Main sheet and `calcChain.xml` byte-identical; Main sheet identical outside the nine intended cells and row 6 (merges, validations incl. x14, columns, page setup, row attributes); row 6 empty and still hidden; calcChain differs by the single Main!B6 entry; other sheets' values, formulas, states and validations read back identical; no other SO's PIs appear in any workbook.

## 6. Test results (all passing)

| Suite | Result |
|---|---|
| Phase 1 QAC rubrics / Phase 2 CLO profiles / Phase 3 engine | 44 / 45 / 81 OK |
| Python ↔ JS engine equivalence; accuracy audit | 4 / 8 OK |
| Workspace model (Node) | 34 OK |
| **Export (Node)** | **21 OK** (was 16). New: save → reopen → **byte-identical** Excel and Word for five session types (one Group; one Individual; Individual + Group for one SO; three SOs including an assessment covering two SOs; five assessments); export-section validation (tampered/invalid/forged details rejected, older drafts open, a rejected import carries no state); essential Excel content for every workbook of those sessions (every CLO number, PI, method, Individual/Group, Group evidence arrangement, full instructor justifications, meaningful PI-specific text, no extra PI); blocking with explanation when essential text cannot fit while Word keeps the full title; determinism |
| Generated files (Python: zipfile, lxml, openpyxl, python-docx, Excel, Word) | 8 OK |
| Browser workflow (Edge) | OK, now including: Save draft → open in a new page → term, instructor and workbook entries restored, notice reports the matching package, and the downloaded workbooks and Word file are **byte-identical** to the first downloads |
| Demonstration packages | each `report.json` records the save → reopen → regenerate check (same package reference, all files identical); Microsoft Excel opened all workbooks and Word all documents (4, 9, 11 and 20 pages) without error |
| Regression | packaging 7, runtime compatibility 6, NCAAA 8, textbook/alternative DOCX, four Node suites, CSP hash check, standards / design-context / reference-modification browser suites |

Notes: the Phase 1/2 gate tests' allowed-modified-file and allowlist assertions were updated in Phase 5 for the packager and the shipped workbooks. A transient `ERR_NO_BUFFER_SPACE` socket error occurred once in the long browser script; the script now closes its pages and passed on all later runs. Not performed: Excel/Word for Mac, LibreOffice, Google Sheets, screen readers; workbooks were opened but not interactively edited in Excel.

## 7. Remaining limitations and unresolved QAC questions

1. **Narrow Main-sheet cells.** A10:B10 is about 15 characters wide and F5/J5 have a fixed row height. Sessions with several assessments for one SO use the shortened forms in section 3, or are blocked with an explanation. Widening cells would change the template and was not done. **Decision for review:** J5 may show CLO numbers only when the wording does not fit.
2. **Instructor-entered workbook entries**: complex-problem characteristics (SO1), audience (SO3), SO4 considerations; SO2 design factors are suggested from included design contexts, which default to "included" and should be confirmed.
3. **No SO4 workbook in the EE 322 pilot** (no design rules for PI41/PI42); the SO4 template is populated correctly at file level.
4. The term is prefilled from CIP's `active_term` and must be in `T###` form. The SO4 original is named `… ver02 (1) (1).xlsx`; generated names drop the browser-duplicate suffixes.
5. Instructor evidence confirmations appear in the Word appendix and as "[instructor-confirmed]" in the Excel justification; the portal does not verify them.
6. Drafts are integrity-checked plain JSON, not encrypted; older portal versions ignore the optional `export` section.
7. Open at QAC: QAC-06, QAC-08, QAC-12, QAC-13, QAC-14, QAC-18.

Stopped after the Phase 5 final improvements; Phase 6 has not been started.
