"""File-level checks of the generated Phase 5 assessment packages (QAC workbooks and Word document).

Generates real packages with scripts/export_package_runner.js for several realistic EE 322 sessions and verifies, with
independent tools (zipfile, lxml, openpyxl, python-docx), that:
  * the stored QAC templates are byte-identical to their manifest and are not touched;
  * a generated workbook differs from its template only in the intended Main-sheet cells, the cleared row 6 and the
    calcChain entry of the cleared formula; every other package part is byte-identical;
  * every other worksheet, formula, data validation, merged range, comment and sheet state read back identically;
  * the Word document opens, is well-formed and contains the instructor-edited questions, deliverables and CLO wording;
  * Microsoft Excel and Word open the files (skipped, and reported as not performed, when Office is unavailable).
Run: python -B scripts/test_assessment_export_files.py
"""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import warnings
import zipfile

from lxml import etree
import openpyxl
import docx

ROOT = Path(__file__).resolve().parents[1]
NODE = shutil.which('node')
MANIFEST = json.loads((ROOT / 'data' / 'ee-qac-templates.json').read_text(encoding='utf-8'))
CHANGED_MAIN = {'C1', 'C2', 'H1', 'H2', 'F5', 'J5', 'A10', 'C10', 'F10'}
ROW6 = {c + '6' for c in 'ABCDEFGHIJ'}
OFFICE_NOTES = []
warnings.filterwarnings('ignore')


def run_scenario(name, out):
    proc = subprocess.run([NODE, str(ROOT / 'scripts' / 'export_package_runner.js'), str(out), name], capture_output=True, text=True, encoding='utf-8')
    if proc.returncode:
        raise RuntimeError(proc.stderr)
    return json.loads((Path(out) / 'report.json').read_text(encoding='utf-8')), json.loads((Path(out) / 'snapshot.json').read_text(encoding='utf-8'))


def template_for(so):
    entry = next(t for t in MANIFEST['templates'] if t['so'] == so)
    return entry, ROOT / entry['asset_path']


def cells_of(xml):
    return {m.group(1): m.group(0) for m in re.finditer(r'<c r="([A-Z]+\d+)"[^>]*?(?:/>|>.*?</c>)', xml, re.S)}


def norm(v):
    # array formulas are objects; compare their reference and text
    return (v.ref, v.text) if hasattr(v, 'text') and hasattr(v, 'ref') else v


def main_part(z):
    wb = z.read('xl/workbook.xml').decode('utf-8')
    rid = re.search(r'<sheet [^>]*name="Main"[^>]*r:id="(\w+)"', wb).group(1)
    rels = z.read('xl/_rels/workbook.xml.rels').decode('utf-8')
    target = re.search(r'<Relationship [^>]*Id="%s"[^>]*Target="([^"]+)"' % rid, rels) or re.search(r'<Relationship [^>]*Target="([^"]+)"[^>]*Id="%s"' % rid, rels)
    return 'xl/' + target.group(1).lstrip('/').replace('xl/', '')


class ExportFileTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.runs = {}
        for name in ('demo', 'same_so', 'five', 'draft', 'multi_so'):
            out = Path(cls.tmp.name) / name
            report, snap = run_scenario(name, out)
            cls.runs[name] = (out, report, snap)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_templates_are_byte_identical_to_the_manifest(self):
        for t in MANIFEST['templates']:
            data = (ROOT / t['asset_path']).read_bytes()
            self.assertEqual(hashlib.sha256(data).hexdigest(), t['sha256'], t['template_id'])
            self.assertEqual(len(data), t['size_bytes'])

    def test_workbooks_differ_from_templates_only_where_intended(self):
        checked = 0
        for name, (out, report, snap) in self.runs.items():
            for f in report['files']:
                if not f.get('ok') or 'file' not in f:
                    continue
                checked += 1
                entry, tpl = template_for(f['so'])
                za, zb = zipfile.ZipFile(tpl), zipfile.ZipFile(out / f['file'])
                self.assertEqual(za.namelist(), zb.namelist(), f['file'])
                self.assertIsNone(zb.testzip())
                main = main_part(za)
                for part in za.namelist():
                    if part in (main, 'xl/calcChain.xml'):
                        continue
                    self.assertEqual(za.read(part), zb.read(part), f['file'] + ' changed part ' + part)
                ax, bx = za.read(main).decode('utf-8'), zb.read(main).decode('utf-8')
                strip = lambda x: re.sub(r'<sheetData>.*</sheetData>', '', x, flags=re.S)
                self.assertEqual(strip(ax), strip(bx))
                ca, cb = cells_of(ax), cells_of(bx)
                self.assertEqual(list(ca), list(cb))
                for ref in ca:
                    if ref not in CHANGED_MAIN | ROW6:
                        self.assertEqual(ca[ref], cb[ref], '%s: %s changed' % (f['file'], ref))
                for ref in ROW6:
                    self.assertRegex(cb[ref], r'^<c r="[A-Z]+6"( s="\d+")?/>$')
                if 'xl/calcChain.xml' in za.namelist():
                    a, b = za.read('xl/calcChain.xml').decode(), zb.read('xl/calcChain.xml').decode()
                    ea, eb = re.findall(r'<c [^>]*/>', a), re.findall(r'<c [^>]*/>', b)
                    removed = [e for e in ea if e not in eb]
                    self.assertEqual(len(removed), 1)
                    self.assertIn('r="B6"', removed[0])
        self.assertGreaterEqual(checked, 5)

    def test_all_xml_parts_are_well_formed(self):
        for name, (out, report, snap) in self.runs.items():
            for p in out.iterdir():
                if p.suffix in ('.xlsx', '.docx'):
                    with zipfile.ZipFile(p) as z:
                        for part in z.namelist():
                            if part.endswith(('.xml', '.rels', '.vml')) and not part.startswith('xl/metadata'):
                                etree.fromstring(z.read(part))

    def test_workbooks_read_back_with_the_expected_values_and_unchanged_other_sheets(self):
        for name, (out, report, snap) in self.runs.items():
            for f in report['files']:
                if not f.get('ok') or 'file' not in f:
                    continue
                entry, tpl = template_for(f['so'])
                new, old = openpyxl.load_workbook(out / f['file']), openpyxl.load_workbook(tpl)
                self.assertEqual(new.sheetnames, old.sheetnames)
                for ws_new, ws_old in zip(new.worksheets, old.worksheets):
                    self.assertEqual(ws_new.sheet_state, ws_old.sheet_state)
                    self.assertEqual(sorted(map(str, ws_new.merged_cells.ranges)), sorted(map(str, ws_old.merged_cells.ranges)), ws_new.title)
                    self.assertEqual(len(ws_new.data_validations.dataValidation), len(ws_old.data_validations.dataValidation), ws_new.title)
                    if ws_new.title == 'Main':
                        continue
                    self.assertEqual(ws_new.dimensions, ws_old.dimensions)
                    for row_new, row_old in zip(ws_new.iter_rows(), ws_old.iter_rows()):
                        for cn, co in zip(row_new, row_old):
                            self.assertEqual(norm(cn.value), norm(co.value), '%s!%s' % (ws_new.title, cn.coordinate))
                m, texts = new['Main'], f['texts']
                self.assertEqual(m['C1'].value, 'Microprocessors Design')
                self.assertEqual(m['C2'].value, 'EE 322')
                self.assertEqual(m['H1'].value, 'T261')
                self.assertEqual(m['H2'].value, 'Dr. Walid Dyab')
                self.assertEqual(m['A5'].value, f['so'])
                self.assertTrue(str(m['B5'].value).startswith('=VLOOKUP(A5'), 'row-5 SO statement stays a workbook formula')
                for ref, key in (('F5', 'mapped_pis_row5'), ('J5', 'mapped_clos_row5'), ('A10', 'assessment_instruments'), ('C10', 'third_field'), ('F10', 'pi_assessment_justification')):
                    self.assertEqual(m[ref].value.replace('\r', ''), texts[key], f['file'] + ' ' + ref)
                for ref in sorted(ROW6):
                    self.assertIsNone(m[ref].value, f['file'] + ' ' + ref)
                self.assertTrue(m.row_dimensions[6].hidden, 'the template row stays hidden')
                other_sos = {'SO1', 'SO2', 'SO3', 'SO4'} - {f['so']}
                visible = ' '.join(str(m[r].value) for r in ('A5', 'F5', 'J5', 'A10', 'C10', 'F10'))
                for so in other_sos:
                    self.assertNotRegex(visible, r'\bPI%s\d\b' % so[2], '%s inherited %s content' % (f['file'], so))

    def test_selected_clos_sos_pis_methods_and_classifications_match_the_workspace(self):
        out, report, snap = self.runs['demo']
        by_so = {w['so']: w for w in snap['workbooks']}
        expected = {'SO1': ('A2', ['PI11', 'PI12', 'PI13']), 'SO2': ('A1', ['PI21'])}
        for f in report['files']:
            if not f.get('ok') or 'file' not in f:
                continue
            ref, pis = expected[f['so']]
            a = next(x for x in snap['assessments'] if x['ref'] == ref)
            self.assertEqual(by_so[f['so']]['pis'], pis)
            self.assertIn('(%s; %s)' % (a['content']['method'], a['content']['classification']), f['texts']['assessment_instruments'])
            for pi in pis:
                self.assertIn(pi + ' ', f['texts']['mapped_pis_row5'])
            self.assertNotIn('PI22', f['texts']['mapped_pis_row5'])

    def test_word_document_contains_all_instructor_content(self):
        for name in ('demo', 'five'):
            out, report, snap = self.runs[name]
            word = next(p for p in out.iterdir() if p.suffix == '.docx')
            d = docx.Document(str(word))
            text = '\n'.join(p.text for p in d.paragraphs) + '\n' + '\n'.join(c.text for t in d.tables for r in t.rows for c in r.cells)
            self.assertGreaterEqual(len(d.tables), 3)
            self.assertTrue(any(p.style.name.startswith('Heading') for p in d.paragraphs))
            for a in snap['assessments']:
                c = a['content']
                self.assertIn(c['title'], text)
                for clo in c['clos']:
                    self.assertIn(clo['text'], text)
                for dl in c['deliverables']:
                    self.assertIn(dl['title'], text)
                for p in c['parts']:
                    for t in p['tasks']:
                        for q in t['questions']:
                            self.assertIn(q['text'][:50], text)
                self.assertIn(c['justification'][:40], text)
            self.assertIn(snap['id'], text)
            self.assertNotIn('[[', text)

    def test_draft_preview_is_marked_and_final_files_are_withheld(self):
        out, report, snap = self.runs['draft']
        self.assertFalse(snap['gate']['can_final'])
        self.assertEqual(sorted(p.suffix for p in out.iterdir() if p.suffix in ('.xlsx', '.docx')), ['.docx'])
        word = next(p for p in out.iterdir() if p.suffix == '.docx')
        self.assertIn('DRAFT preview', word.name)
        with zipfile.ZipFile(word) as z:
            xml = z.read('word/document.xml').decode('utf-8')
        self.assertIn('w:highlight w:val="yellow"', xml)
        self.assertIn('DRAFT PREVIEW', xml)

    def test_microsoft_office_opens_the_generated_files(self):
        if os.environ.get('CIP_SKIP_OFFICE') or sys.platform != 'win32':
            OFFICE_NOTES.append('Office validation not performed (non-Windows or CIP_SKIP_OFFICE).')
            self.skipTest(OFFICE_NOTES[-1])
        out, report, snap = self.runs['demo']
        ps = shutil.which('powershell')
        results = {}
        for kind, script in (('excel', 'validate_exports_excel.ps1'), ('word', 'validate_exports_word.ps1')):
            try:
                proc = subprocess.run([ps, '-NoProfile', '-File', str(ROOT / 'scripts' / script), '-Dir', str(out)], capture_output=True, text=True, timeout=180)
            except subprocess.TimeoutExpired:
                OFFICE_NOTES.append('%s validation timed out.' % kind)
                self.fail(OFFICE_NOTES[-1])
            if proc.returncode == 3 or 'Office not available' in proc.stdout:
                OFFICE_NOTES.append('Microsoft %s is not installed; validation not performed.' % kind)
                self.skipTest(OFFICE_NOTES[-1])
            raw = (out / ('office-validation-%s.json' % kind)).read_text(encoding='utf-8-sig')
            data = json.loads(raw)
            results[kind] = data if isinstance(data, list) else [data]
        for rec in results['excel']:
            self.assertTrue(rec['opened'], rec)
            self.assertNotIn('error', rec)
            self.assertEqual(rec['main']['C2'], 'EE 322')
            self.assertEqual(rec['main']['H1'], 'T261')
            self.assertTrue(rec['main']['B5'].startswith(('Ability', 'An ability')), 'the workbook formula in B5 still resolves: ' + rec['main']['B5'])
            self.assertTrue(all(c == '' for c in rec['row6']), 'row 6 empty as seen by Excel')
            self.assertTrue(rec['row6_hidden'])
        for rec in results['word']:
            self.assertTrue(rec['opened'], rec)
            self.assertNotIn('error', rec)
            self.assertGreater(rec['paragraphs'], 50)
        OFFICE_NOTES.append('Microsoft Excel and Word opened %d workbook(s) and %d document(s).' % (len(results['excel']), len(results['word'])))


if __name__ == '__main__':
    unittest.main(verbosity=1, exit=False)
    for n in OFFICE_NOTES:
        print('NOTE:', n)
