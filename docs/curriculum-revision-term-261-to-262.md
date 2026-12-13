# Curriculum revision report, Term 261 to Term 262

Page: `curriculum-vision/curriculum-revision-report-term-261-to-262.html`, linked from Curriculum Vision, with Word export for all revised courses or one course.

The page reads only `data/curriculum_revision_term_261_to_262.json`. The record compares the frozen Term 261 snapshot (`data/ee_curriculum_term261_approved_baseline.json`) with the Term 262 snapshot (`data/ee_curriculum_term262_approved.json`), so later releases do not change it. Justifications (`JUSTIFICATIONS` in the builder) restate the Curriculum Committee review comments in formal wording with final CLO numbers. `FOLLOW_UP` holds the instructor follow-up items, and `NOT_AS_PROPOSED` the QAC proposals not implemented exactly as proposed.

Two corrections made after the first issue are included: PI23 and PI24 on EE 403 CLO 2.2 (instructor confirmation), and the EE 403 SO7 outcome kept in the Values domain as CLO 3.2.

    node scripts/build_curriculum_revision_term_261_to_262.js
    python scripts/test_curriculum_revision_report_browser.py output/term262-revision

The report states "Approved by the Department Curriculum Committee". Institutional approval fields are blank; no approval date is recorded. A new desktop release needs a new release ID.

## Course syllabus

Section II lists CLO, NQF domain, wording, SO and performance indicators for every course. CLO ticks in the weekly schedule are pre-filled only where a curriculum topic records its own `clos` list; no course does at present.

## Summary page

`curriculum-vision/curriculum-revision-summary-term-261-to-262.html` shows headline figures, changes per course and Student Outcome coverage, computed from the same record. Its program SO/PI heatmaps use `program_mapping` (approved `pi_levels` of both terms), the shared engine and the Program Overview colours; an SO cell shows the lowest mapped PI level.
