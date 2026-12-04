"""Tests for text cleaning, retrieval (RAG), the assistant and library uploads. Synthetic data only."""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from http.cookiejar import CookieJar
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT))

from leaderhub import assistant  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.rag import ChunkIndex, best_sentences, split_chunks, tokens  # noqa: E402
from leaderhub.server import make_server  # noqa: E402
from leaderhub.store import DocumentIndex  # noqa: E402
from pipelines import ingest  # noqa: E402
from pipelines.textclean import clean_text, clean_title, make_summary  # noqa: E402

VACATION = ("Vacation planning\n\nThe line manager collects vacation requests in January. "
            "The vacation plan is approved by the end of January and sent to the trade union.\n\n"
            "Every employee takes at least 14 consecutive days of vacation.")
CONFLICT = ("Řešení konfliktů v týmu\n\nKonflikt řešte včas a v klidu. Nejprve si vyslechněte obě strany "
            "a hledejte společné řešení. Pokud konflikt ovlivňuje bezpečnost, informujte mistra.")
SAFETY = "Safety training\n\nBefore a new employee starts work, the direct supervisor explains the safety rules and protective equipment."


def make_docs() -> list[dict]:
    return [
        {"id": "doc_aaaaaaaaaaaaaaaa", "title": "Vacation guide", "languages": ["EN"], "text": VACATION,
         "file_format": "DOCX", "file_type": "DOCUMENT", "source": {"relative_path": "vacation.docx"}},
        {"id": "doc_bbbbbbbbbbbbbbbb", "title": "Konflikty v týmu", "languages": ["CS"], "text": CONFLICT,
         "file_format": "PDF", "file_type": "DOCUMENT", "source": {"relative_path": "konflikty.pdf"}},
        {"id": "doc_cccccccccccccccc", "title": "Safety", "languages": ["EN"], "text": SAFETY,
         "file_format": "TXT", "file_type": "TEXT", "source": {"relative_path": "safety.txt"}},
    ]


class TextCleanTest(unittest.TestCase):
    def test_transcript_timestamps_become_paragraphs(self) -> None:
        raw = "[00:00:00] Welcome to the plant.\n[00:00:04] Safety comes first,\n[00:00:07] always."
        self.assertEqual(clean_text(raw), "Welcome to the plant. Safety comes first, always.")

    def test_slides_pages_and_bullets_are_cleaned(self) -> None:
        raw = ("Slide 1\nVacation\n\n[Page 2]\nSlide 2: Why rest matters | 0:12�0:34\n"
               "• Rest supports health and\nconcentration\n• Plan early\n12\nSpeaker notes: Keep it short.")
        text = clean_text(raw)
        self.assertNotIn("Slide", text)
        self.assertNotIn("[Page", text)
        self.assertNotIn("0:12", text)
        self.assertIn("Why rest matters", text)
        self.assertIn("- Rest supports health and concentration", text)
        self.assertIn("- Plan early", text)
        self.assertIn("Keep it short.", text)
        self.assertEqual(clean_text(text), text)  # idempotent

    def test_titles_are_readable(self) -> None:
        self.assertEqual(clean_title("Onboarding - new hire"), "Onboarding – new hire")
        self.assertEqual(clean_title("karmel_wip_4"), "Karmel 4")
        self.assertEqual(clean_title("32_ON_1_059_en", "Safety in the plant starts on day one."),
                         "Safety in the plant starts on day one")

    def test_summary_skips_headings(self) -> None:
        summary = make_summary(VACATION)
        self.assertTrue(summary.startswith("The line manager collects"))


class RetrievalTest(unittest.TestCase):
    def setUp(self) -> None:
        self.index = ChunkIndex(make_docs())

    def test_tokens_fold_accents_and_stem(self) -> None:
        self.assertEqual(tokens("Dovolená"), tokens("dovolenou"))
        self.assertEqual(tokens("conflicts"), tokens("conflict"))
        self.assertNotIn("the", tokens("the plan"))
        self.assertEqual(tokens("starts started starting"), tokens("start start start"))

    def test_character_ngrams_match_other_word_forms(self) -> None:
        hits = self.index.similar("konfliktech a řešeních")
        self.assertEqual(hits[0][1].doc_id, "doc_bbbbbbbbbbbbbbbb")
        self.assertEqual(self.index.similar("pizza recipe"), [])

    def test_chunks_respect_the_size(self) -> None:
        long_text = "\n\n".join(f"Paragraph {n}. " + "word " * 60 for n in range(10))
        chunks = split_chunks(long_text, size=500)
        self.assertGreater(len(chunks), 3)
        self.assertTrue(all(len(c) < 900 for c in chunks))

    def test_retrieve_finds_the_right_document(self) -> None:
        hits = self.index.retrieve(["When is the vacation plan approved?"])
        self.assertEqual(hits[0].doc_id, "doc_aaaaaaaaaaaaaaaa")
        hits = self.index.retrieve(["jak řešit konflikty"])
        self.assertEqual(hits[0].doc_id, "doc_bbbbbbbbbbbbbbbb")

    def test_unrelated_questions_find_nothing(self) -> None:
        self.assertEqual(self.index.retrieve(["pizza recipe"]), [])

    def test_best_sentences_pick_the_matching_sentence(self) -> None:
        self.assertIn("end of January", best_sentences(VACATION, "when is the plan approved", 1))


class FakeIndex(DocumentIndex):
    def __init__(self, docs: list[dict]) -> None:  # no file on disk
        super().__init__(Path("."), Path("."))
        self._docs = docs
        self._mtime = 0

    def _load(self) -> list[dict]:
        return self._docs


def settings_with_key(root: Path, key: str = "") -> Settings:
    return Settings(root=root, admin_user="admin", admin_password="admin-pass", demo_user="leader",
                    demo_password="leader-pass", llm_api_key=key, llm_model="claude-opus-5-5", using_example_env=False)


class AssistantTest(unittest.TestCase):
    def setUp(self) -> None:
        self.index = FakeIndex(make_docs())

    def test_search_answer_cites_clean_sentences(self) -> None:
        reply = assistant.answer(settings_with_key(ROOT), self.index, "When is the vacation plan approved?", "en")
        self.assertEqual(reply["mode"], "search")
        self.assertIn("[1]", reply["answer"])
        self.assertEqual(reply["citations"][0]["title"], "Vacation guide")
        self.assertIn("end of January", reply["citations"][0]["excerpt"])

    def test_no_match_says_so(self) -> None:
        reply = assistant.answer(settings_with_key(ROOT), self.index, "pizza recipe", "cs")
        self.assertIn("nenašel", reply["answer"])
        self.assertEqual(reply["citations"], [])

    def test_ai_answer_uses_numbered_sources_and_history(self) -> None:
        requests: list[dict] = []

        def fake_create(_client, request):
            requests.append(request)
            if "format" in request.get("output_config", {}):
                text = json.dumps({"queries": ["schválení plánu dovolené", "vacation plan approval"]})
            else:
                text = "## Answer\nApprove the plan **by the end of January** [1, 3].\n* Send it to the union [1] [9]"
            return SimpleNamespace(stop_reason="end_turn", content=[SimpleNamespace(type="text", text=text)])

        history = [{"role": "user", "text": "Hi"}, {"role": "assistant", "text": "Hello!"}, {"role": "user", "text": "dangling"}]
        with patch.object(assistant, "_client", return_value=object()), patch.object(assistant, "_create", fake_create):
            reply = assistant.answer(settings_with_key(ROOT, "sk-test"), self.index, "When do I approve the vacation plan?", "en", history)
        self.assertEqual(reply["mode"], "ai")
        self.assertIn("vacation plan approval", reply["queries"])
        answer_request = requests[-1]
        self.assertEqual([m["role"] for m in answer_request["messages"]], ["user", "assistant", "user"])
        self.assertIn('<source id="1"', answer_request["messages"][-1]["content"])
        self.assertNotIn("##", reply["answer"])
        self.assertNotIn("[9]", reply["answer"])
        self.assertIn("[1][3]" if len(reply["citations"]) > 1 else "[1]", reply["answer"])
        self.assertTrue(reply["answer"].splitlines()[-1].startswith("- "))
        self.assertEqual(reply["citations"][0]["id"], "doc_aaaaaaaaaaaaaaaa")

    def test_ai_failure_falls_back_to_search(self) -> None:
        with patch.object(assistant, "_client", return_value=object()), patch.object(assistant, "_create", return_value=None):
            reply = assistant.answer(settings_with_key(ROOT, "sk-test"), self.index, "vacation plan", "en")
        self.assertEqual(reply["mode"], "search")
        self.assertTrue(reply["citations"])

    def test_history_is_validated(self) -> None:
        turns = assistant.clean_history([{"role": "assistant", "text": "x"}, {"role": "system", "text": "evil"},
                                         {"role": "user", "text": "q1"}, {"role": "assistant", "text": " a1 "}, "bad"])
        self.assertEqual(turns, [{"role": "user", "text": "q1"}, {"role": "assistant", "text": "a1"}])


class PipelineUploadsTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp())
        (self.tmp / "raw").mkdir()
        (self.tmp / "uploads").mkdir()
        (self.tmp / "raw" / "vacation.txt").write_text(VACATION, encoding="utf-8")
        (self.tmp / "uploads" / "notes.txt").write_text("Random notes about lunch and the weather.", encoding="utf-8")

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp)

    def run_pipeline(self, **kwargs) -> dict:
        ingest.run_pipeline(self.tmp / "raw", self.tmp / "processed", ROOT / "config" / "categories.json",
                            ROOT / "config" / "segments.json", uploads_dir=self.tmp / "uploads", **kwargs)
        payload = json.loads((self.tmp / "processed" / "documents.json").read_text(encoding="utf-8"))
        return {d["source"]["relative_path"]: d for d in payload["documents"]}

    def test_uploads_are_indexed_with_clean_text(self) -> None:
        docs = self.run_pipeline()
        self.assertIn("@uploads/notes.txt", docs)
        self.assertEqual(docs["@uploads/notes.txt"]["source"]["origin"], "upload")
        self.assertEqual(docs["vacation.txt"]["text"], clean_text(VACATION))
        self.assertTrue(docs["vacation.txt"]["summary"])

    def test_manual_topics_and_classifier(self) -> None:
        calls = []

        def classifier(text, categories):
            calls.append(text)
            return ["communication", "not_a_topic"]

        docs = self.run_pipeline(classifier=classifier,
                                 manual_categories={"vacation.txt": ["hr_processes"]})
        self.assertEqual(docs["vacation.txt"]["categories"], ["hr_processes"])
        self.assertEqual(docs["vacation.txt"]["classification_method"], "manual")
        notes = docs["@uploads/notes.txt"]
        self.assertEqual(notes["categories"], ["communication"])
        self.assertEqual(notes["classification_method"], "claude")
        self.assertTrue(calls)


class UploadApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        (cls.tmp / "src" / "web").mkdir(parents=True)
        (cls.tmp / "config" / "journeys").mkdir(parents=True)
        for name in ("categories.json", "segments.json"):
            shutil.copy(ROOT / "config" / name, cls.tmp / "config" / name)
        (cls.tmp / "data" / "raw").mkdir(parents=True)
        (cls.tmp / "data" / "raw" / "vacation.txt").write_text(VACATION, encoding="utf-8")
        cls.server = make_server(settings_with_key(cls.tmp), "127.0.0.1", 0)
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        shutil.rmtree(cls.tmp)

    def request(self, opener, method, path, data=None, content_type="application/json"):
        request = urllib.request.Request(self.base + path, data=data, method=method, headers={"Content-Type": content_type})
        try:
            with opener.open(request) as response:
                return response.status, json.loads(response.read() or b"null")
        except urllib.error.HTTPError as error:
            return error.code, json.loads(error.read() or b"null")

    def login(self, user="leader", password="leader-pass"):
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        status, _ = self.request(opener, "POST", "/api/login", json.dumps({"username": user, "password": password}).encode())
        self.assertEqual(status, 200)
        return opener

    def upload(self, opener, name, data: bytes, topic=""):
        query = urllib.parse.urlencode({"name": name, "topic": topic})
        return self.request(opener, "POST", f"/api/library/uploads?{query}", data, "application/octet-stream")

    def wait(self, opener) -> list[dict]:
        for _ in range(100):
            _, info = self.request(opener, "GET", "/api/library/uploads")
            if not info["busy"] and all(j["status"] not in {"queued", "processing"} for j in info["jobs"]):
                return info["jobs"]
            time.sleep(0.1)
        self.fail("indexing did not finish")

    def test_upload_index_ask_and_delete(self) -> None:
        leader = self.login()
        status, job = self.upload(leader, "../Team rules.txt", b"Remote work: team members may work from home two days per week.",
                                  topic="hr_processes")
        self.assertEqual(status, 202)
        self.assertEqual(job["file_name"], "Team rules.txt")
        jobs = self.wait(leader)
        done = next(j for j in jobs if j["id"] == job["id"])
        self.assertEqual(done["status"], "done")
        self.assertEqual(done["categories"], ["hr_processes"])

        status, reply = self.request(leader, "POST", "/api/assistant",
                                     json.dumps({"question": "How many days can people work from home?", "language": "en"}).encode())
        self.assertEqual(status, 200)
        self.assertEqual(reply["citations"][0]["id"], done["document_id"])
        self.assertTrue(reply["citations"][0]["uploaded"])

        status, _ = self.request(leader, "DELETE", f"/api/library/uploads/{done['document_id']}")
        self.assertEqual(status, 200)  # the uploader may delete
        self.wait(leader)
        status, _ = self.request(leader, "DELETE", "/api/library/uploads/doc_0000000000000000")
        self.assertEqual(status, 404)
        self.assertFalse((self.tmp / "data" / "uploads" / "Team rules.txt").exists())

    def test_upload_is_validated(self) -> None:
        leader = self.login()
        self.assertEqual(self.upload(leader, "tool.exe", b"MZ")[0], 400)
        self.assertEqual(self.upload(leader, "empty.txt", b"")[0], 400)
        self.assertEqual(self.upload(leader, "a.txt", b"x", topic="nope")[0], 400)
        status, _ = self.request(leader, "POST", "/api/library/uploads?name=a.txt", b"x", "text/plain")
        self.assertEqual(status, 415)
        anonymous = urllib.request.build_opener()
        self.assertEqual(self.upload(anonymous, "a.txt", b"x")[0], 401)

    def test_only_the_owner_or_admin_deletes(self) -> None:
        admin = self.login("admin", "admin-pass")
        _, job = self.upload(admin, "Admin notes.txt", b"Admin notes about the vacation plan approval.")
        done = next(j for j in self.wait(admin) if j["id"] == job["id"])
        status, body = self.request(self.login(), "DELETE", f"/api/library/uploads/{done['document_id']}")
        self.assertEqual(status, 403, body)
        status, _ = self.request(admin, "DELETE", f"/api/library/uploads/{done['document_id']}")
        self.assertEqual(status, 200)
        self.wait(admin)

    def test_old_library_page_redirects_into_the_app(self) -> None:
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *args, **kwargs):
                return None
        opener = urllib.request.build_opener(NoRedirect)
        for path, target in [("/web/library.html", "/web/#/library"),
                             ("/web/library.html?doc=doc_0123456789abcdef", "/web/#/library/doc_0123456789abcdef"),
                             ("/web/library.html?doc=../x%22", "/web/#/library")]:
            with self.assertRaises(urllib.error.HTTPError) as caught:
                opener.open(self.base + path)
            self.assertEqual(caught.exception.code, 301)
            self.assertEqual(caught.exception.headers["Location"], target)


if __name__ == "__main__":
    unittest.main()
