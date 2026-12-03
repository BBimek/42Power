import json
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path

from pipelines.ingest import (
    assign_segments,
    build_document_record,
    classify_document,
    detect_language,
    load_taxonomy,
    run_pipeline,
)


class IngestionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).resolve().parents[1]
        cls.categories, cls.segments = load_taxonomy(
            cls.root / "config" / "categories.json",
            cls.root / "config" / "segments.json",
        )

    def test_czech_conflict_document_is_classified_from_content(self):
        result = classify_document(
            "Tento dokument popisuje řešení konfliktů v týmu a zpětnou vazbu zaměstnancům.",
            self.categories,
        )
        self.assertIn("leadership_team", result["categories"])
        self.assertGreater(result["category_scores"]["leadership_team"], 0)

    def test_vacation_document_is_classified_as_hr(self):
        result = classify_document(
            "Postup pro žádost o dovolenou a schvalování volna zaměstnanců.",
            self.categories,
        )
        self.assertIn("hr_processes", result["categories"])

    def test_classification_does_not_depend_on_filename(self):
        result = classify_document(
            "The quarterly forecast explains projected costs and budget ownership.",
            self.categories,
        )
        self.assertIn("finance_budget", result["categories"])

    def test_unknown_document_requires_review(self):
        result = classify_document(
            "A short weather report about clouds and temperature.",
            self.categories,
        )
        self.assertEqual(result["categories"], [])
        self.assertTrue(result["review_required"])

    def test_segment_assignment(self):
        result = assign_segments(["leadership_team", "communication"], self.segments)
        self.assertEqual(result, ["people_and_leadership"])

    def test_language_hint_for_czech(self):
        code, languages, confidence = detect_language(
            "Zaměstnanec žádá o dovolenou a vedoucí schvaluje žádost. Pracovníci řeší týmovou spolupráci."
        )
        self.assertEqual(code, "CS")
        self.assertIn("CS", languages)
        self.assertGreater(confidence, 0)

    def test_language_hint_for_english(self):
        code, languages, _ = detect_language(
            "This document explains how managers should provide feedback to employees and follow company policy."
        )
        self.assertEqual(code, "EN")
        self.assertIn("EN", languages)

    def test_pipeline_generates_filterable_records(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            raw = root / "raw"
            output = root / "processed"
            raw.mkdir()
            (raw / "team_feedback.txt").write_text(
                "This document explains how managers should provide feedback to employees and follow company policy. It covers team communication and conflict resolution.",
                encoding="utf-8",
            )
            (raw / "vacation_cs.txt").write_text(
                "Postup pro žádost o dovolenou a schvalování volna zaměstnanců. Vedoucí musí dodržet pracovní pravidla.",
                encoding="utf-8",
            )

            manifest = run_pipeline(
                raw,
                output,
                self.root / "config" / "categories.json",
                self.root / "config" / "segments.json",
            )

            self.assertEqual(manifest["documents_total"], 2)
            documents_payload = json.loads((output / "documents.json").read_text(encoding="utf-8"))
            documents = documents_payload["documents"]
            self.assertEqual(len(documents), 2)

            english = next(document for document in documents if document["source"]["filename"] == "team_feedback.txt")
            self.assertEqual(english["language"], "EN")
            self.assertIn("EN", english["tags"])
            self.assertIn("TXT", english["tags"])
            self.assertIn("people_and_leadership", english["segments"])
            self.assertIn("LEADERSHIP_TEAM", english["tags"])

            hr_index = json.loads((output / "categories" / "hr_processes.json").read_text(encoding="utf-8"))
            self.assertEqual(hr_index["document_count"], 1)

            filter_options = json.loads((output / "filters.json").read_text(encoding="utf-8"))
            english_filter = next(item for item in filter_options["languages"] if item["id"] == "EN")
            self.assertEqual(english_filter["count"], 1)
            self.assertTrue(any(item["id"] == "PPTX" for item in filter_options["file_formats"]) is False)


    def test_pipeline_reuses_unchanged_documents(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            raw = root / "raw"
            output = root / "processed"
            raw.mkdir()
            source = raw / "guide.txt"
            source.write_text(
                "This document explains how managers provide feedback to employees and improve team communication.",
                encoding="utf-8",
            )

            first = run_pipeline(
                raw, output,
                self.root / "config" / "categories.json",
                self.root / "config" / "segments.json",
            )
            self.assertEqual(first["documents_new_this_run"], 1)

            with patch("pipelines.ingest.build_document_record", wraps=build_document_record) as builder:
                second = run_pipeline(
                    raw, output,
                    self.root / "config" / "categories.json",
                    self.root / "config" / "segments.json",
                )
                builder.assert_not_called()

            self.assertEqual(second["documents_unchanged_reused"], 1)
            self.assertEqual(second["documents_new_this_run"], 0)
            self.assertEqual(second["documents_changed_this_run"], 0)

    def test_pipeline_reprocesses_only_modified_documents(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            raw = root / "raw"
            output = root / "processed"
            raw.mkdir()
            first_source = raw / "first.txt"
            second_source = raw / "second.txt"
            first_source.write_text(
                "This document explains how managers provide feedback to employees and improve team communication.",
                encoding="utf-8",
            )
            second_source.write_text(
                "Postup pro žádost o dovolenou a schvalování volna zaměstnanců.",
                encoding="utf-8",
            )

            run_pipeline(
                raw, output,
                self.root / "config" / "categories.json",
                self.root / "config" / "segments.json",
            )
            first_source.write_text(
                "This updated document explains how managers provide feedback and resolve conflict in a team.",
                encoding="utf-8",
            )

            with patch("pipelines.ingest.build_document_record", wraps=build_document_record) as builder:
                result = run_pipeline(
                    raw, output,
                    self.root / "config" / "categories.json",
                    self.root / "config" / "segments.json",
                )
                self.assertEqual(builder.call_count, 1)
                self.assertEqual(builder.call_args.args[0], first_source)

            self.assertEqual(result["documents_changed_this_run"], 1)
            self.assertEqual(result["documents_unchanged_reused"], 1)

    def test_removed_source_is_removed_from_generated_index(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            raw = root / "raw"
            output = root / "processed"
            raw.mkdir()
            source = raw / "temporary.txt"
            source.write_text("A company document about employee feedback and team communication.", encoding="utf-8")

            run_pipeline(
                raw, output,
                self.root / "config" / "categories.json",
                self.root / "config" / "segments.json",
            )
            source.unlink()
            result = run_pipeline(
                raw, output,
                self.root / "config" / "categories.json",
                self.root / "config" / "segments.json",
            )

            payload = json.loads((output / "documents.json").read_text(encoding="utf-8"))
            self.assertEqual(result["documents_removed_since_last_run"], 1)
            self.assertEqual(payload["document_count"], 0)



    def test_legacy_index_is_reused_without_reextracting(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            raw = root / "raw"
            output = root / "processed"
            raw.mkdir()
            source = raw / "guide.txt"
            source.write_text(
                "This document explains how managers provide feedback to employees and improve team communication.",
                encoding="utf-8",
            )
            run_pipeline(
                raw, output,
                self.root / "config" / "categories.json",
                self.root / "config" / "segments.json",
            )

            manifest_path = output / "manifest.json"
            legacy_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            legacy_manifest["schema_version"] = "2.0"
            legacy_manifest.pop("pipeline_version", None)
            legacy_manifest.pop("taxonomy_sha256", None)
            manifest_path.write_text(json.dumps(legacy_manifest), encoding="utf-8")

            with patch("pipelines.ingest.build_document_record", wraps=build_document_record) as builder:
                result = run_pipeline(
                    raw, output,
                    self.root / "config" / "categories.json",
                    self.root / "config" / "segments.json",
                )
                builder.assert_not_called()

            self.assertEqual(result["documents_unchanged_reused"], 1)
            self.assertEqual(result["documents_reclassified"], 1)



if __name__ == "__main__":
    unittest.main()
