#!/usr/bin/env python3
"""Extract the additional EE 322 / EE 351 CLO recommendations (Word) into data/additional_clo_review_term_261.json.

Usage: python scripts/extract_additional_clo_review.py <CLOs_Dr. Walid.docx> [out.json]

Wording, domain, SO/PI cells and the general recommendations come verbatim from the document ("PI11, 12, 13"
is expanded to PI11, PI12, PI13). The document does not number its CLOs, so the correspondence with approved
CLOs is the editorial table MATCHES below. A proposed row is matched only on identical wording, an explicit
recommendation, or a distinctive near-identical rephrase; everything else is left unmatched and flagged.
Requires python-docx.
"""
import json, os, re, sys
import docx

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# proposed row number (1-based) -> (approved CLO keys, basis shown to reviewers); rows not listed are unmatched.
MATCHES = {
    'EE 322': {
        1: (['1.1', '1.2'], 'The recommendation “Merge clo1.1 and 1.2”.'),
        2: (['1.3'], 'Identical wording.'),
        3: (['2.1'], 'Identical wording.'),
        4: (['2.2'], 'Identical wording.'),
        5: (['3.1'], 'The recommendation “Rephrase clo 3.1”; both are the FPGA datapath-and-control implementation outcome.'),
    },
    'EE 351': {
        1: (['1.1'], 'Inferred from the wording: the only Knowledge CLO in both versions, both “Explain … modulation and demodulation techniques”.'),
        4: (['2.3'], 'Identical wording.'),
        5: (['2.4'], 'Identical wording.'),
        6: (['3.1'], 'Near-identical wording: design of communication systems in software-defined-radio laboratory experiments.'),
    },
}
# Rows the recommendations introduce outright (not merely unmatched).
STATED_NEW = {'EE 322': {6: 'The recommendation “Add one clo for so4”.'}}
# Where the document states no correspondence, nothing is classed as omitted or new: these are collected into
# comment-only "Mapping/Disposition to Confirm" groups. Grouping implies no pairing.
TO_CONFIRM = {
    'EE 351': [
        {'title': 'Teamwork and communication outcomes', 'approved': ['3.2'], 'rows': [7, 8],
         'note': 'Rows 7 (teamwork) and 8 (communication) are separate in the submission. Each may be related to approved CLO 3.2, '
                 'which combines communication and teamwork. The document does not state any such relationship.'},
        {'title': 'Other CLOs with no stated correspondence', 'approved': ['2.1', '2.2'], 'rows': [2, 3],
         'note': 'These are listed together only because the document states no correspondence for any of them. '
                 'No pairing, replacement or removal is implied.'},
    ],
}
COURSE_NOTES = {
    'EE 351': [
        'The document recommends “Reduce SO1 CLOs into 2”, but its table maps three CLOs to SO1 (rows 1, 2 and 4, shown below as submitted).',
        'Row 3 (AM and FM systems) has no SO/PI mapping: it is shown as “Not specified” and none has been inferred.',
        'The document does not say which approved CLOs are to be omitted or replaced.',
    ],
}
SO1_FLAG = {'EE 351': 'One of three proposed CLOs mapped to SO1, although the document recommends reducing the SO1 CLOs to two.'}


def codes(cell):
    """SO and PI codes of one mapping cell; SOs and PIs may be separated by "/" or by a line break."""
    so = re.findall(r'SO\d', cell)
    pi = ['PI' + n for n in re.findall(r'\d{2}', re.sub(r'SO\d', '', cell))]
    # Every non-empty cell must yield both, and each PI must belong to a listed SO.
    assert not cell or (so and pi and all('SO' + p[2] in so for p in pi)), 'unreadable mapping cell: ' + repr(cell)
    return so, pi


def main():
    src = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'data', 'additional_clo_review_term_261.json')
    curriculum = json.load(open(os.path.join(ROOT, 'data', 'ee_curriculum_term261_approved_baseline.json'), encoding='utf8'))['curriculum']['courses']
    base = {c['course_code']: {f'{x["clo_number"]:.1f}': x for x in c['clos']} for c in curriculum}
    d = docx.Document(src)

    blocks, current = [], None
    for p in d.paragraphs:
        text = p.text.strip()
        m = re.match(r'EE\s?(\d{3})', text)
        if m:
            current = {'code': 'EE ' + m.group(1), 'lines': []}
            blocks.append(current)
        elif current and text:
            current['lines'].append(text)
    assert [b['code'] for b in blocks] == ['EE 322', 'EE 351'] and len(d.tables) == 2, 'unexpected document structure'

    courses = {}
    for block, table in zip(blocks, d.tables):
        code = block['code']
        rows = []
        for i, r in enumerate(table.rows, 1):
            domain, text, mapping = (c.text.strip() for c in r.cells)
            so, pi = codes(mapping)
            rows.append({'row': i, 'domain': domain, 'text': text, 'so': so, 'pi': pi, 'mapping_as_written': mapping})
        used, new_rows = set(), set(STATED_NEW.get(code, {}))
        so1 = [r['row'] for r in rows if r['so'] == ['SO1']]
        for row in rows:
            match = MATCHES[code].get(row['row'])
            row['matches'], row['basis'] = match if match else ([], STATED_NEW.get(code, {}).get(row['row'], ''))
            row['flag'] = SO1_FLAG[code] if code in SO1_FLAG and row['row'] in so1 else ''
            used.update(row['matches'])
            for key in row['matches']:
                assert key in base[code], (code, key)
            if row['basis'].startswith('Identical'):
                assert row['text'] == base[code][row['matches'][0]]['clo_text'].strip(), (code, row['row'], 'not identical')
        groups = TO_CONFIRM.get(code, [])
        # Every proposed row and every approved CLO must be accounted for exactly once.
        accounted = sorted([r['row'] for r in rows if r['matches'] or r['row'] in new_rows] + [n for g in groups for n in g['rows']])
        assert accounted == [r['row'] for r in rows], (code, 'rows', accounted)
        keys = sorted([k for r in rows for k in r['matches']] + [k for g in groups for k in g['approved']])
        assert keys == sorted(base[code]), (code, 'approved CLOs', keys)
        courses[code] = {
            'code': code, 'reviewer': 'Dr. Walid', 'recommendations': block['lines'],
            'notes': COURSE_NOTES.get(code, []), 'so1_rows': so1 if code in SO1_FLAG else [], 'proposed': rows, 'to_confirm': groups,
        }
        print(code, f'{len(rows)} proposed rows; matched {sorted(used)}; to confirm: rows',
              [n for g in groups for n in g['rows']], 'approved', [k for g in groups for k in g['approved']])
    json.dump({'source': os.path.basename(src), 'courses': courses}, open(out_path, 'w', encoding='utf8'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
