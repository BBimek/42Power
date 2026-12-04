"""Tests for AI processing of library documents (pipelines/enrich.py). Claude is always mocked. Synthetic data only."""

from __future__ import annotations

import io
import json
import shutil
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
import zipfile
from http.cookiejar import CookieJar
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT))

from leaderhub import assistant  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.rag import ChunkIndex  # noqa: E402
from leaderhub.server import make_server  # noqa: E402
from pipelines import enrich, ingest  # noqa: E402

VACATION = ("Vacation planning\n\nThe line manager collects vacation requests in January. "
            "The vacation plan is approved by the end of January.")
CONFLICT = "Řešení konfliktů v týmu\n\nKonflikt řešte včas a v klidu. Nejprve si vyslechněte obě strany."
PNG_1PX = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                        "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")


def ai_result(material: dict, categories: list) -> dict:
    """What a mocked Claude returns: titles and summaries derived from the file name."""
    name = Path(material["file_name"]).stem
    return enrich.make_entry({
        "title": {"cs": f"{name} (cs)", "en": f"{name} (en)"},
        "summary": {"cs": f"Shrnutí {name}.", "en": f"Summary of {name}."},
        "language": "en", "categories": [categories[0]["id"], "not-a-topic"],
        "questions": ["Kdo schvaluje dovolenou?", "Who approves vacation?"],
        "relevant": True, "clean_text": "Clean text." if material["clean"] else "",
    }, "claude-test")


class CountingEnricher:
    def __init__(self, fail: bool = False) -> None:
        self.calls: list[str] = []
        self.fail = fail

    def __call__(self, material: dict, categories: list) -> dict | None:
        self.calls.append(material["file_name"])
        return None if self.fail else ai_result(material, categories)


class PipelineTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp())
        self.raw = self.tmp / "raw"
        self.raw.mkdir()
        (self.raw / "vacation.txt").write_text(VACATION, encoding="utf-8")
        (self.raw / "konflikty.txt").write_text(CONFLICT, encoding="utf-8")
        self.cache = self.tmp / "ai"

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp)

    def run_pipeline(self, **kwargs) -> tuple[dict, dict]:
        manifest = ingest.run_pipeline(self.raw, self.tmp / "processed", ROOT / "config" / "categories.json",
                                       ROOT / "config" / "segments.json", ai_cache_dir=self.cache, **kwargs)
        docs = json.loads((self.tmp / "processed" / "documents.json").read_text(encoding="utf-8"))["documents"]
        return manifest, {d["source"]["filename"]: d for d in docs}

    def test_new_files_are_processed_by_ai_and_tracked(self) -> None:
        enricher = CountingEnricher()
        manifest, docs = self.run_pipeline(enricher=enricher)
        self.assertEqual(sorted(enricher.calls), ["konflikty.txt", "vacation.txt"])
        vacation = docs["vacation.txt"]
        self.assertEqual(vacation["ingest_method"], "ai")
        self.assertEqual(vacation["ai"]["model"], "claude-test")
        self.assertEqual(vacation["ai"]["prompt_version"], enrich.AI_PROMPT_VERSION)
        self.assertEqual(vacation["title"], "vacation (en)")  # the document's own language
        self.assertEqual(vacation["title_i18n"]["cs"], "vacation (cs)")
        self.assertEqual(docs["konflikty.txt"]["title"], "konflikty (cs)")
        self.assertEqual(vacation["summary_i18n"]["en"], "Summary of vacation.")
        self.assertEqual(vacation["questions"], ["Kdo schvaluje dovolenou?", "Who approves vacation?"])
        self.assertEqual(vacation["classification_method"], "ai")
        self.assertNotIn("not-a-topic", vacation["categories"])
        self.assertEqual(manifest["documents_ai"], 2)
        self.assertEqual(manifest["ai_processed_this_run"], 2)
        self.assertEqual(len(list(self.cache.glob("*.json"))), 2)

    def test_ai_results_survive_a_run_without_a_key(self) -> None:
        self.run_pipeline(enricher=CountingEnricher())
        manifest, docs = self.run_pipeline()  # no enricher: Python only, cache merged
        self.assertEqual(docs["vacation.txt"]["ingest_method"], "ai")
        self.assertEqual(docs["vacation.txt"]["title"], "vacation (en)")
        self.assertEqual(manifest["documents_python"], 0)

    def test_unchanged_files_are_not_sent_again_but_changed_ones_are(self) -> None:
        self.run_pipeline(enricher=CountingEnricher())
        again = CountingEnricher()
        self.run_pipeline(enricher=again)
        self.assertEqual(again.calls, [])
        (self.raw / "vacation.txt").write_text(VACATION + "\n\nNew rule: plan early.", encoding="utf-8")
        changed = CountingEnricher()
        _, docs = self.run_pipeline(enricher=changed)
        self.assertEqual(changed.calls, ["vacation.txt"])
        self.assertEqual(docs["vacation.txt"]["ingest_method"], "ai")

    def test_python_documents_wait_for_an_upgrade(self) -> None:
        _, docs = self.run_pipeline()
        self.assertEqual(docs["vacation.txt"]["ingest_method"], "python")
        self.assertNotIn("ai", docs["vacation.txt"])
        normal = CountingEnricher()
        manifest, _ = self.run_pipeline(enricher=normal)  # make ingest with a key: unchanged files stay Python
        self.assertEqual(normal.calls, [])
        self.assertEqual(manifest["documents_python"], 2)
        upgrade = CountingEnricher()
        manifest, docs = self.run_pipeline(enricher=upgrade, ai_upgrade=True)  # make ingest-ai
        self.assertEqual(len(upgrade.calls), 2)
        self.assertEqual(manifest["documents_ai"], 2)

    def test_a_failed_call_keeps_the_python_result(self) -> None:
        manifest, docs = self.run_pipeline(enricher=CountingEnricher(fail=True))
        self.assertEqual(docs["vacation.txt"]["ingest_method"], "python")
        self.assertEqual(manifest["ai_failed_this_run"], 2)

        def broken(material, categories):
            raise RuntimeError("network down")
        (self.raw / "new.txt").write_text(VACATION, encoding="utf-8")
        _, docs = self.run_pipeline(enricher=broken)
        self.assertEqual(docs["new.txt"]["ingest_method"], "python")

    def test_a_newer_prompt_marks_ai_documents_outdated(self) -> None:
        self.run_pipeline(enricher=CountingEnricher())
        with patch.object(enrich, "AI_PROMPT_VERSION", enrich.AI_PROMPT_VERSION + 1):
            manifest, docs = self.run_pipeline()
            self.assertEqual(enrich.ai_state(docs["vacation.txt"]), "outdated")
            self.assertEqual(manifest["documents_ai_outdated"], 2)
            redo = CountingEnricher()
            manifest, _ = self.run_pipeline(enricher=redo, ai_upgrade=True)
            self.assertEqual(len(redo.calls), 2)
            self.assertEqual(manifest["documents_ai"], 2)


class MaterialTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp())

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp)

    def test_images_are_sent_as_pictures_with_a_clean_request(self) -> None:
        image = self.tmp / "summary.png"
        image.write_bytes(PNG_1PX)
        material = enrich.material_for({"text": "ONBOREDING Dovolena", "file_type": "IMAGE",
                                         "source": {"filename": "summary.png"}}, image)
        self.assertEqual(len(material["images"]), 1)
        self.assertTrue(material["clean"])

    def test_image_only_slides_send_their_pictures(self) -> None:
        deck = self.tmp / "deck.pptx"
        with zipfile.ZipFile(deck, "w") as archive:
            archive.writestr("ppt/media/image1.png", PNG_1PX)
            archive.writestr("ppt/slides/slide1.xml", "<p/>")
        material = enrich.material_for({"text": "", "file_type": "PRESENTATION", "source": {"filename": "deck.pptx"}}, deck)
        self.assertEqual(len(material["images"]), 1)

    def test_normal_documents_send_text_only(self) -> None:
        material = enrich.material_for({"text": VACATION, "file_type": "DOCUMENT", "content": VACATION,
                                         "source": {"filename": "a.docx"}}, None)
        self.assertEqual(material["images"], [])
        self.assertFalse(material["clean"])
        self.assertIn("vacation plan", material["text"])

    def test_clean_text_and_language_fill_an_empty_document(self) -> None:
        record = {"text": "", "languages": [], "language": "UNKNOWN", "file_format": "PPTX", "file_type": "PRESENTATION"}
        categories, segments = ingest.load_taxonomy(ROOT / "config" / "categories.json", ROOT / "config" / "segments.json")
        entry = ai_result({"file_name": "deck.pptx", "clean": True}, categories)
        entry["language"] = "cs"
        result = enrich.apply_entry(record, entry, categories, segments, ingest.assign_segments, ingest.build_tags)
        self.assertEqual(result["text"], "Clean text.")
        self.assertEqual(result["languages"], ["CS"])
        self.assertEqual(result["title"], "deck (cs)")
        self.assertEqual(result["processing_status"], "processed")


class ClaudeCallTest(unittest.TestCase):
    settings = Settings(root=ROOT, admin_user="a", admin_password="b", demo_user="c", demo_password="d",
                        llm_api_key="real-key", llm_model="claude-test", using_example_env=False)
    categories = [{"id": "vacation", "name": "Vacation", "description": "Holidays"}]

    def test_the_result_becomes_a_tracked_cache_entry(self) -> None:
        sent = {}
        answer = {"title": {"cs": "Dovolená", "en": "Vacation"}, "summary": {"cs": "S.", "en": "S."}, "language": "cs",
                  "categories": ["vacation"], "questions": ["Q?"], "relevant": True, "clean_text": "should be dropped"}

        def fake_create(client, request):
            sent.update(request)
            return SimpleNamespace(content=[SimpleNamespace(type="text", text=json.dumps(answer))], stop_reason="end_turn")

        material = {"file_name": "a.png", "file_type": "IMAGE", "text": "x", "images": [("image/png", "AAAA")], "clean": False}
        with patch.object(assistant, "_client", return_value=object()), patch.object(assistant, "_create", fake_create):
            entry = assistant.enrich_document(self.settings, material, self.categories)
        self.assertEqual(entry["title"]["en"], "Vacation")
        self.assertEqual(entry["model"], "claude-test")
        self.assertEqual(entry["prompt_version"], enrich.AI_PROMPT_VERSION)
        self.assertEqual(entry["clean_text"], "")  # only kept when a clean text was asked for
        blocks = sent["messages"][0]["content"]
        self.assertEqual(blocks[0]["type"], "image")
        self.assertIn("<clean>no</clean>", blocks[-1]["text"])

    def test_a_failed_call_returns_none(self) -> None:
        material = {"file_name": "a.txt", "file_type": "TEXT", "text": "x", "images": [], "clean": False}
        with patch.object(assistant, "_client", return_value=object()), patch.object(assistant, "_create", return_value=None):
            self.assertIsNone(assistant.enrich_document(self.settings, material, self.categories))
        self.assertIsNone(assistant.enrich_document(self.settings, dict(material, text=""), self.categories))


class SearchTest(unittest.TestCase):
    def test_a_czech_question_finds_an_english_document_through_its_ai_summary(self) -> None:
        docs = [{"id": "doc_a", "title": "Vacation guide", "languages": ["EN"], "text": VACATION,
                 "summary_i18n": {"cs": "Jak vedoucí schvaluje dovolenou zaměstnanců.", "en": "How leaders approve vacation."},
                 "questions": ["Kdo schvaluje dovolenou?"]},
                {"id": "doc_b", "title": "Konflikty", "languages": ["CS"], "text": CONFLICT}]
        index = ChunkIndex(docs)
        self.assertEqual(len([c for c in index.chunks if c.doc_id == "doc_a"]), 2)
        best = index.retrieve(["kdo schvaluje dovolenou"], limit=1)
        self.assertEqual(best[0].doc_id, "doc_a")


class AiApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        (cls.tmp / "src" / "web").mkdir(parents=True)
        (cls.tmp / "config" / "journeys").mkdir(parents=True)
        for name in ("categories.json", "segments.json"):
            shutil.copy(ROOT / "config" / name, cls.tmp / "config" / name)
        raw = cls.tmp / "data" / "raw"
        raw.mkdir(parents=True)
        (raw / "vacation.txt").write_text(VACATION, encoding="utf-8")
        (raw / "konflikty.txt").write_text(CONFLICT, encoding="utf-8")
        cls.settings = Settings(root=cls.tmp, admin_user="admin", admin_password="admin-pass", demo_user="leader",
                                demo_password="leader-pass", llm_api_key="real-key", llm_model="claude-test",
                                using_example_env=False)
        ingest.run_pipeline(raw, cls.settings.processed_dir, cls.settings.categories_path, cls.settings.segments_path,
                            ai_cache_dir=cls.settings.ai_cache_dir)
        cls.server = make_server(cls.settings, "127.0.0.1", 0)
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        shutil.rmtree(cls.tmp)

    def request(self, opener, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(self.base + path, data=data, method=method, headers={"Content-Type": "application/json"})
        try:
            with opener.open(request) as response:
                return response.status, json.loads(response.read() or b"null")
        except urllib.error.HTTPError as error:
            return error.code, json.loads(error.read() or b"null")

    def login(self, user, password):
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        status, _ = self.request(opener, "POST", "/api/login", {"username": user, "password": password})
        self.assertEqual(status, 200)
        return opener

    def wait_idle(self, opener) -> dict:
        for _ in range(200):
            status, body = self.request(opener, "GET", "/api/library/ai")
            if not body["running"] and not body["indexing"]:
                return body
            time.sleep(0.05)
        self.fail("AI job did not finish")

    def test_admins_redo_documents_one_by_one(self) -> None:
        leader = self.login("leader", "leader-pass")
        self.assertEqual(self.request(leader, "GET", "/api/library/ai")[0], 403)
        self.assertEqual(self.request(leader, "POST", "/api/library/ai", {})[0], 403)

        admin = self.login("admin", "admin-pass")
        status, body = self.request(admin, "GET", "/api/library/ai")
        self.assertEqual(status, 200)
        self.assertEqual(body["counts"], {"ai": 0, "outdated": 0, "python": 2})
        self.assertEqual(self.request(admin, "POST", "/api/library/ai", {"ids": ["doc_unknown"]})[0], 400)
        self.assertEqual(self.request(admin, "POST", "/api/library/ai", {"ids": "doc_x"})[0], 400)

        _, docs = self.request(admin, "GET", "/api/documents")
        first = next(d["id"] for d in docs if d["file_name"] == "vacation.txt")
        with patch.object(assistant, "enrich_document", side_effect=lambda s, m, c: ai_result(m, c)):
            status, body = self.request(admin, "POST", "/api/library/ai", {"ids": [first]})
            self.assertEqual(status, 202)
            body = self.wait_idle(admin)
            self.assertEqual(body["counts"], {"ai": 1, "outdated": 0, "python": 1})
            self.assertEqual(body["done"], 1)
            status, body = self.request(admin, "POST", "/api/library/ai", {})  # all that are left
            body = self.wait_idle(admin)
        self.assertEqual(body["counts"], {"ai": 2, "outdated": 0, "python": 0})
        index = json.loads((self.settings.processed_dir / "documents.json").read_text(encoding="utf-8"))
        self.assertTrue(all(d["ingest_method"] == "ai" for d in index["documents"]))
        self.assertEqual(len(list(self.settings.ai_cache_dir.glob("*.json"))), 2)

    def test_failures_are_reported_and_stop_works(self) -> None:
        admin = self.login("admin", "admin-pass")
        with patch.object(assistant, "enrich_document", return_value=None):
            _, docs = self.request(admin, "GET", "/api/documents")
            self.request(admin, "POST", "/api/library/ai", {"ids": [d["id"] for d in docs]})
            body = self.wait_idle(admin)
        self.assertEqual(body["done"], 0)
        self.assertEqual(self.request(admin, "POST", "/api/library/ai/stop", {})[0], 200)


if __name__ == "__main__":
    unittest.main()
