import importlib.util
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

from lxml import etree


ROOT = Path(__file__).resolve().parents[1]
MODULE_PATH = ROOT / "scripts" / "generate-ncaaa-cs.py"
SPEC = importlib.util.spec_from_file_location("generate_ncaaa_cs", MODULE_PATH)
generator = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
sys.modules[SPEC.name] = generator
SPEC.loader.exec_module(generator)


class NCAAA_CS_GeneratorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.courses = generator.load_courses()

    def course(self, code):
        wanted = generator.normalized_course_code(code)
        return next(c for c in self.courses if generator.normalized_course_code(c["course_code"]) == wanted)

    def test_clo_21_maps_to_fixed_slot_4(self):
        values, _, _ = generator.validate_and_build_values(self.course("EE351"))
        source = next(c for c in self.course("EE351")["clos"] if generator.clo_code(c["clo_number"]) == "2.1")
        self.assertEqual(values["CLO_4"], source["clo_text"])
        self.assertNotEqual(values["CLO_2"], source["clo_text"])

    def test_clo_33_maps_to_fixed_slot_11(self):
        values, _, _ = generator.validate_and_build_values(self.course("EE490"))
        source = next(c for c in self.course("EE490")["clos"] if generator.clo_code(c["clo_number"]) == "3.3")
        self.assertEqual(values["CLO_11"], source["clo_text"])
        self.assertEqual(values["MPLO11"], ", ".join(source["mapped_sos"]))

    def test_ee490_and_coop_generate_with_their_own_templates(self):
        with tempfile.TemporaryDirectory() as directory:
            result = generator.generate_course(self.course("EE490"), Path(directory))
            self.assertEqual(result.status, "generated")
            coop = generator.generate_course(self.course("EE492"), Path(directory))
            self.assertEqual(coop.status, "generated")
            self.assertEqual(coop.file, "EE492_NCAAA_Field_Experience_Specification.docx")

    def test_contact_hour_rules(self):
        self.assertEqual(generator.contact_hours(self.course("EE351"))[0]["TotalCH"], "90")
        self.assertEqual(generator.contact_hours(self.course("EE231"))[0]["TotalCH"], "60")
        self.assertEqual(generator.contact_hours(self.course("EE414"))[0]["TotalCH"], "45")

    def test_fes_values_use_current_admin_and_clo_data(self):
        course = self.course("EE492")
        values, warnings, rule = generator.validate_and_build_values(course)
        self.assertEqual(generator.document_kind_for_course(course), "fes")
        self.assertEqual(rule, "field-experience schedule")
        self.assertEqual(warnings, [])
        self.assertEqual(values["Version"], "2")
        self.assertEqual(values["Revision_Date"], "Aug-26")
        self.assertEqual(values["COUNCIL_COMMITTEE"], "Department Council")
        self.assertEqual(values["REFERENCE_NO"], "2")
        self.assertEqual(values["Date_of_Approval"], "August 2026")
        # CLO 2.1 is the first Skills row (slot 4); the check follows the curriculum data rather than one CLO's wording
        source = next(c for c in course["clos"] if generator.clo_code(c["clo_number"]) == "2.1")
        self.assertEqual(values["CLO_4"], source["clo_text"])
        self.assertEqual(values["MPLO4"], ", ".join(source["mapped_sos"]))
        self.assertEqual(values["CLO_4_TS"], "; ".join(source["teaching_strategy"]))
        self.assertEqual(values["CLO_4_AM"], "; ".join(source["assessment_methods"]))

    def test_generated_fes_resolves_fields_and_preserves_fixed_sections(self):
        with tempfile.TemporaryDirectory() as directory:
            output_dir = Path(directory)
            result = generator.generate_course(self.course("EE492"), output_dir)
            self.assertEqual(result.status, "generated")
            output_path = output_dir / result.file
            generator.verify_preserved_parts(output_path)
            with zipfile.ZipFile(output_path) as package:
                xml = package.read("word/document.xml")
                settings = package.read("word/settings.xml")
                settings_rels = package.read("word/_rels/settings.xml.rels")
            self.assertNotIn(b"MERGEFIELD", xml)
            self.assertNotIn(b"mailMerge", settings)
            self.assertNotIn(b"mailMergeSource", settings_rels)
            for marker in (
                "Number of weeks: (28)", "Number of days: (196)", "1568 hours",
                "Academic COOP Advisor", "Company Supervisor", "Two Examiners",
                "COOP Student satisfaction survey", "Department Council", "August 2026",
            ):
                self.assertIn(marker.encode("utf-8"), xml)

    def test_generated_docx_resolves_fields_and_preserves_package(self):
        with tempfile.TemporaryDirectory() as directory:
            output_dir = Path(directory)
            result = generator.generate_course(self.course("EE351"), output_dir)
            self.assertEqual(result.status, "generated")
            output_path = output_dir / result.file
            generator.verify_preserved_parts(output_path)
            with zipfile.ZipFile(output_path) as package:
                xml = package.read("word/document.xml")
            self.assertNotIn(b"MERGEFIELD", xml)
            self.assertIn("Communication Systems".encode("utf-8"), xml)

    @staticmethod
    def clo_table(xml):
        root = etree.fromstring(xml)
        rows = []
        for table in root.iter(generator.W + "tbl"):
            table_rows = table.findall(generator.W + "tr")
            if "Course Learning" not in "".join(table_rows[0].itertext()):
                continue
            for row in table_rows[1:]:
                cells = ["".join(cell.itertext()).strip() for cell in row.findall(generator.W + "tc")]
                if len(cells) == 5:
                    rows.append(cells)
        return rows

    def synthetic_course(self, numbers):
        """A course whose CLO list is exactly `numbers`, independent of the curriculum's own CLOs (general fields come from EE 351)."""
        course = json.loads(json.dumps(self.course("EE351")))
        course["clos"] = [{"clo_number": number, "nqf_domain": "Skills", "clo_text": f"Synthetic CLO {number}", "mapped_sos": ["SO1"],
                           "pi_codes": ["PI11"], "teaching_strategy": ["Interactive Lectures"], "assessment_methods": ["Quizzes"]}
                          for number in numbers]
        return course

    def test_clo_rows_beyond_the_template_block_are_added(self):
        # 2.7 (Skills) and 3.4 (Values) are past the template's 2.5 / 3.3 rows; 2.6 is skipped to prove gap handling
        course = self.synthetic_course([1.1, 2.1, 2.5, 2.7, 3.1, 3.4])
        with tempfile.TemporaryDirectory() as directory:
            result = generator.generate_course(course, Path(directory))
            self.assertEqual(result.status, "generated", result.errors)
            output_path = Path(directory) / result.file
            generator.verify_preserved_parts(output_path)
            with zipfile.ZipFile(output_path) as package:
                xml = package.read("word/document.xml")
        self.assertNotIn(b"MERGEFIELD", xml)
        rows = self.clo_table(xml)
        codes = [row[0] for row in rows]
        self.assertEqual(codes, ["1.1", "1.2", "1.3", "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "3.1", "3.2", "3.3", "3.4"])
        by_code = {row[0]: row[1:] for row in rows}
        self.assertEqual(by_code["2.7"], ["Synthetic CLO 2.7", "SO1", "Interactive Lectures", "Quizzes"])
        self.assertEqual(by_code["3.4"][0], "Synthetic CLO 3.4")
        self.assertEqual(by_code["2.6"], ["", "", "", ""])

        def repeated(document_xml):
            found = etree.fromstring(document_xml).xpath("//@w14:paraId", namespaces=generator.NS)
            return len(found) - len(set(found))

        with zipfile.ZipFile(generator.TEMPLATE_PATH) as template:
            template_repeats = repeated(template.read("word/document.xml"))  # the master template already repeats a few ids
        self.assertEqual(repeated(xml), template_repeats)

    def test_sixth_skills_clo_is_supported(self):
        values, _, _ = generator.validate_and_build_values(self.synthetic_course([1.1, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6]))
        self.assertEqual(values["CLO_12"], "Synthetic CLO 2.6")
        self.assertEqual(values[generator.EXTRA_ROW_PREFIX + "12"], "2.6")

    def test_unsupported_or_duplicate_codes_are_rejected(self):
        for numbers, message in (([2.1, 4.1], "unsupported CLO code 4.1"), ([0.9], "unsupported CLO code 0.9"), ([2.1, 2.1], "duplicate CLO code 2.1")):
            with self.assertRaisesRegex(generator.ValidationError, message):
                generator.validate_and_build_values(self.synthetic_course(numbers))

    def test_elective_checkbox_is_selected(self):
        values, _, _ = generator.validate_and_build_values(self.course("EE414"))
        with zipfile.ZipFile(generator.TEMPLATE_PATH) as package:
            xml = generator.patch_document_xml(
                package.read("word/document.xml"), values, "Elective"
            )
        root = etree.fromstring(xml)
        controls = root.xpath(".//w:sdt[w:sdtPr/w14:checkbox]", namespaces=generator.NS)
        states = {}
        for control in controls:
            paragraph = control.getparent()
            label_text = "".join(paragraph.xpath(".//w:t/text()", namespaces=generator.NS))
            for label in ("Required", "Elective"):
                if label in label_text:
                    states[label] = control.xpath(
                        "string(w:sdtPr/w14:checkbox/w14:checked/@w14:val)",
                        namespaces=generator.NS,
                    )
        self.assertEqual(states, {"Required": "0", "Elective": "1"})


if __name__ == "__main__":
    unittest.main()
