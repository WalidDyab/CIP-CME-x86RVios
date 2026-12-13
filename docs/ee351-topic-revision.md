# EE 351 topic revision report (Term 261)

Status: **approved** on the course instructor's direction of 13 December 2026, and applied to `course_topics` of EE 351 in `data/ee_curriculum.json`. No committee minute or approval date is recorded.

The frozen baseline and the Term 261 candidate file keep the original topics, as does the published release `r000000000007`. CLO wording, mappings and the course description are unchanged, and the topic-CLO alignment stays a suggestion outside the curriculum.

## Parts

| File | Role |
|---|---|
| `scripts/build_ee351_topic_revision.py` | Builds the change record and the suggestion file. Holds the draft and reviewed topics, alignments, evidence notes and open decisions. |
| `data/topic_clo_suggestions.json` | Initial CLO ticks for the syllabus page, matched by exact topic title. Used only while the CLO wording is unchanged. A `clos` list on a curriculum topic takes precedence. |
| `data/ee351_topic_revision_term_261.json` | Change record. Original topics, CLOs and SO/PI definitions are read from commit `832dbcf` (release `r000000000007`). |
| `assets/topic-revision-report.js` | One section model for both the page and the Word file. |
| `curriculum-vision/ee351-topic-revision-term-261.html` | Report page, linked from Curriculum Vision. |

The Word file uses the letterhead of `templates/CLO-Revision-Report-Template.docx`. The Term 251 to 261 report and its generator are untouched.

The report reads the record only, so later curriculum updates do not change the comparison. The page also reads the active curriculum, to say whether it still holds the original topics, now holds the proposed ones, or differs from both.

## Syllabus generator

- Section II of the Word syllabus lists CLO, NQF domain, wording, SO and performance indicators for every course, one row per CLO and SO, read from the active curriculum.
- Courses without suggestions or curriculum `clos` start with nothing ticked.
- Saved syllabi load as saved. "Reset Suggested CLO Alignment" asks first and changes only rows whose title has a suggestion.

## Updating

Edit the builder, then:

    python scripts/build_ee351_topic_revision.py
    python scripts/test_ee351_topic_revision_browser.py output/ee351-revision
    python scripts/test_psu_syllabus_browser.py output/ee351-revision/syllabus

`--check` on the builder reports a record that is out of date. The builder needs git history containing commit `832dbcf`.

The test also compares the record's CLOs with the active curriculum. If EE 351 CLOs are revised later, that assertion will fail by design: the record describes the earlier CLOs.

## Before approval or release

- The open decisions are listed in section 9 of the report.
- Syllabi already saved keep their topics; the page reports the change and offers Reset to Curriculum Topics.
- The five new runtime files are in `packaging/desktop-runtime-files.json`. A new release needs a new release ID; `r000000000007` is not rebuilt.
