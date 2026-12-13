#!/usr/bin/env python3
"""Extract QAC CLO Review PDFs into data/qac_clo_review_term_261.json.

Usage: python scripts/extract_qac_clo_reviews.py <folder-with-EE_xxx_CLO_Review_*.pdf> [out.json]

Only what the reviewers wrote is stored (proposed action, proposed wording / SO / PI /
teaching / assessment, justification, new CLOs). Approved ("current") values are NOT copied
into the output; the dashboard reads them from data/ee_curriculum.json. Instead the script
cross-checks the "Current ..." text printed in each PDF against ee_curriculum.json and records
any mismatch under `source_check` so discrepancies are reported, not hidden.
Requires PyMuPDF (pip install pymupdf).
"""
import glob, json, os, re, sys
import fitz

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CURR = os.path.join(ROOT, 'data', 'ee_curriculum_term261_approved_baseline.json')  # frozen approved baseline the QAC reviewed


def join(s):
    s = s.replace('�', '-')                  # PDF font lacks the hyphen glyph (e.g. AC-DC)
    s = re.sub(r'-\n(?!and |or )', '-', s)          # hard-wrapped hyphen: "Fourier-\ntransform"
    return re.sub(r'\s*\n\s*', ' ', s).strip()


def merge_rows(table):
    """A row that breaks across a page arrives as a following row with an empty CLO cell."""
    out = []
    for r in table:
        r = [c or '' for c in r]
        if out and not r[0].strip() and any(c.strip() for c in r):
            out[-1] = [a + ('\n' + b if b.strip() else '') for a, b in zip(out[-1], r)]
        elif any(c.strip() for c in r):
            out.append(r)
    return out


def labelled(text, prefix):
    keys = [f'{prefix} CLO:', f'{prefix} SO:', f'{prefix} PI:', f'{prefix} Teaching Strategies:',
            f'{prefix} Assessment Methods:', 'Comment / Justification:', 'Proposed Action:']
    parts = re.split('(' + '|'.join(re.escape(k) for k in keys) + ')', join(text))
    return {parts[i].rstrip(':'): parts[i + 1].strip() for i in range(1, len(parts), 2)}


def items(s):
    if not s or s.strip() in ('None', ''):
        return None
    return [x.strip() for x in re.split(r'[;,]', s) if x.strip()]


def main():
    src = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'data', 'qac_clo_review_term_261.json')
    base = {c['course_code'].replace(' ', '_'): c for c in
            json.load(open(CURR, encoding='utf8'))['curriculum']['courses']}
    result = {'source': 'QAC CLO Review PDFs (Term 261 CLO adjustment)', 'courses': {}}
    for pdf in sorted(glob.glob(os.path.join(src, 'EE_*_CLO_Review_*.pdf'))):
        name = os.path.basename(pdf)
        code = name[:6]
        meta = re.match(r'EE_(\d+)_CLO_Review_(.+?)_(\d{4}-\d{2}-\d{2})', name)
        doc = fitz.open(pdf)
        # Tables continue across pages with a repeated header row: stitch them before merging rows.
        grouped = {'CLO': [], 'New': []}
        for p in doc:
            for t in p.find_tables():
                rows = t.extract()
                grouped[rows[0][0].split()[0]].extend(rows[1:])
        tables = [(kind, merge_rows(rows)) for kind, rows in grouped.items() if rows]
        course = {'code': 'EE ' + meta.group(1), 'file': name, 'reviewer': meta.group(2).replace('_', ' '),
                  'review_date': meta.group(3), 'existing': [], 'new': [], 'source_check': []}
        bclos = {f'{c["clo_number"]:.1f}': c for c in base[code]['clos']}
        for kind, rows in tables:
            if kind == 'CLO':
                for r in rows:
                    cid = join(r[0])
                    cur = labelled(r[1], 'Current')
                    pr = labelled(r[3], 'Proposed')
                    b = bclos.get(cid)
                    if not b:
                        course['source_check'].append(f'CLO {cid} not in approved data')
                    else:
                        if cur.get('Current CLO') and cur['Current CLO'].strip() != b['clo_text'].strip():
                            course['source_check'].append(f'CLO {cid}: PDF "current" wording differs from approved data')
                        if (items(cur.get('Current SO')) or []) != b['mapped_sos']:
                            course['source_check'].append(f'CLO {cid}: PDF current SO {items(cur.get("Current SO"))} != approved {b["mapped_sos"]}')
                        if (items(cur.get('Current PI')) or []) != b['pi_codes']:
                            course['source_check'].append(f'CLO {cid}: PDF current PI {items(cur.get("Current PI"))} != approved {b["pi_codes"]}')
                        for k, f in (('Current Teaching Strategies', 'teaching_strategy'), ('Current Assessment Methods', 'assessment_methods')):
                            if k in cur and sorted(items(cur[k]) or []) != sorted(b[f]):
                                course['source_check'].append(f'CLO {cid}: PDF {k.lower()} differ from approved data')
                    course['existing'].append({
                        'id': cid, 'action': join(r[2]).upper().replace(' ', '_'),
                        'text': pr.get('Proposed CLO'), 'so': items(pr.get('Proposed SO')),
                        'pi': items(pr.get('Proposed PI')), 'teaching': items(pr.get('Proposed Teaching Strategies')),
                        'assessment': items(pr.get('Proposed Assessment Methods')),
                        'justification': pr.get('Comment / Justification', '')})
            else:
                for r in rows:
                    body = join(r[1])
                    m = re.search(r'Teaching Strategies:(.*?)(?:Assessment Methods:(.*))?$', body)
                    course['new'].append({
                        'id': 'N' + re.sub(r'\D', '', join(r[0])),
                        'text': body[:m.start()].strip() if m else body, 'so': items(join(r[2])),
                        'pi': items(join(r[3])),
                        'teaching': items(m.group(1)) if m else None,
                        'assessment': items(m.group(2)) if m and m.group(2) else None,
                        'justification': join(r[4])})
        result['courses'][course['code']] = course
    json.dump(result, open(out_path, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
    for c in result['courses'].values():
        print(c['code'], len(c['existing']), 'existing', len(c['new']), 'new', 'CHECK:', c['source_check'] or 'ok')


if __name__ == '__main__':
    main()
