"""Škoda Training Academy inside Leader Hub: per-user progress, summary and the AI coach endpoint."""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.cookiejar import CookieJar
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from leaderhub import academy  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.server import make_server  # noqa: E402


def campus(completed: int, steps: int) -> dict:
    runtimes = [{"completed": i < completed, "stepsTaken": [{}] * (10 if i < completed else 0)} for i in range(10)]
    runtimes[completed]["stepsTaken"] = [{}] * steps
    return {"state": {"currentLevelIdx": completed, "runtimes": runtimes, "totalSaved": 120, "warnings": 1}, "car": {"x": 1}}


class AcademyRulesTest(unittest.TestCase):
    def test_clean_progress_keeps_the_two_saves(self) -> None:
        self.assertEqual(academy.clean_progress({"campus": {"a": 1}, "field": {"b": 2}, "hack": True, "x": []}),
                         {"campus": {"a": 1}, "field": {"b": 2}})
        self.assertEqual(academy.clean_progress({"campus": "text"}), {})
        self.assertEqual(academy.clean_progress(None), {})
        with self.assertRaises(academy.AcademyError):
            academy.clean_progress({"campus": {"big": "x" * (academy.MAX_PROGRESS_BYTES + 1)}})

    def test_summary_counts_chapters_and_tasks(self) -> None:
        summary = academy.summary({"campus": campus(2, 3)})
        self.assertEqual((summary["chapters"], summary["tasks"], summary["saved"], summary["warnings"]), (2, 23, 120, 1))
        self.assertEqual((summary["chapters_total"], summary["tasks_total"]), (10, 100))
        self.assertEqual(academy.summary({})["tasks"], 0)
        self.assertEqual(academy.summary({"campus": {"state": {"runtimes": "bad", "warnings": "x"}}})["warnings"], 0)

    def test_coach_checks_the_prompt_and_needs_a_key(self) -> None:
        settings = Settings(root=ROOT, admin_user="a", admin_password="b", demo_user="c", demo_password="d",
                            llm_api_key="", llm_model="x", using_example_env=False)
        for bad in [None, "", "x" * (academy.MAX_PROMPT_CHARS + 1)]:
            with self.assertRaises(academy.AcademyError):
                academy.coach(settings, bad)
        self.assertIsNone(academy.coach(settings, "Help me"))

    def test_coach_uses_a_fixed_system_prompt_and_exam_schema(self) -> None:
        settings = Settings(root=ROOT, admin_user="a", admin_password="b", demo_user="c", demo_password="d",
                            llm_api_key="real-key", llm_model="claude-test", using_example_env=False)
        sent = {}

        def fake_create(_client, request):
            sent.update(request)
            return object()

        with mock.patch.object(academy.assistant, "_client", return_value=object()), \
                mock.patch.object(academy.assistant, "_create", side_effect=fake_create), \
                mock.patch.object(academy.assistant, "_text_of", return_value='{"trainingSummary": "x", "questions": []}'):
            self.assertIn("trainingSummary", academy.coach(settings, "exam please", "exam"))
        self.assertEqual(sent["system"], academy.COACH_PROMPT)
        self.assertEqual(sent["model"], "claude-test")
        self.assertEqual(sent["output_config"]["format"]["schema"], academy.EXAM_SCHEMA)
        self.assertEqual(sent["messages"], [{"role": "user", "content": "exam please"}])


class AcademyApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        # Plain copies, so read-only attributes (for example from OneDrive) do not block clean-up.
        for source in (ROOT / "src" / "web" / "academy").rglob("*"):
            if source.is_file():
                target = cls.tmp / "src" / "web" / "academy" / source.relative_to(ROOT / "src" / "web" / "academy")
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(source.read_bytes())
        (cls.tmp / "src" / "web" / "index.html").write_text("<h1>ok</h1>", encoding="utf-8")
        (cls.tmp / "config" / "journeys").mkdir(parents=True)
        shutil.copy(ROOT / "config" / "categories.json", cls.tmp / "config" / "categories.json")
        settings = Settings(root=cls.tmp, admin_user="admin", admin_password="admin-pass", demo_user="leader",
                            demo_password="leader-pass", llm_api_key="", llm_model="x", using_example_env=False)
        cls.server = make_server(settings, "127.0.0.1", 0)
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        shutil.rmtree(cls.tmp)

    def call(self, opener, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(self.base + path, data=data, method=method, headers={"Content-Type": "application/json"})
        try:
            with opener.open(request) as response:
                return response.status, json.loads(response.read() or b"null")
        except urllib.error.HTTPError as error:
            return error.code, json.loads(error.read() or b"null")

    def login(self, user="leader", password="leader-pass"):
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.call(opener, "POST", "/api/login", {"username": user, "password": password})[0], 200)
        return opener

    def test_needs_login(self) -> None:
        anon = urllib.request.build_opener()
        self.assertEqual(self.call(anon, "GET", "/api/academy/progress")[0], 401)
        self.assertEqual(self.call(anon, "POST", "/api/academy/coach", {"prompt": "x"})[0], 401)

    def test_progress_is_per_user(self) -> None:
        leader = self.login()
        admin = self.login("admin", "admin-pass")
        status, saved = self.call(leader, "PUT", "/api/academy/progress", {"campus": campus(1, 4), "hack": 1})
        self.assertEqual(status, 200)
        self.assertNotIn("hack", saved)
        self.assertEqual(self.call(leader, "GET", "/api/academy/progress")[1]["campus"]["state"]["warnings"], 1)
        self.assertEqual(self.call(admin, "GET", "/api/academy/progress")[1], {})
        summary = self.call(leader, "GET", "/api/academy/summary")[1]
        self.assertEqual((summary["chapters"], summary["tasks"]), (1, 14))
        too_big = {"campus": {"big": "x" * (academy.MAX_PROGRESS_BYTES + 1)}}
        self.assertEqual(self.call(leader, "PUT", "/api/academy/progress", too_big)[0], 400)

    def test_coach_is_off_without_a_key(self) -> None:
        leader = self.login()
        status, body = self.call(leader, "POST", "/api/academy/coach", {"prompt": "Help me"})
        self.assertEqual(status, 503)
        self.assertIn("LLM_API_KEY", body["error"])

    def test_game_page_may_be_framed_by_the_hub_only(self) -> None:
        with urllib.request.urlopen(self.base + "/web/academy/") as response:
            self.assertEqual(response.headers["X-Frame-Options"], "SAMEORIGIN")
            self.assertIn("script-src 'self'", response.headers["Content-Security-Policy"])
            self.assertNotIn("onclick=", response.read().decode("utf-8"))


if __name__ == "__main__":
    unittest.main()
