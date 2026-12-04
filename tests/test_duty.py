"""Leader on Duty inside Leader Hub: content files, admin edits and per-user progress."""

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

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from leaderhub import duty  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.server import make_server  # noqa: E402


class DutyRulesTest(unittest.TestCase):
    def test_clean_progress_keeps_known_fields_and_limits(self) -> None:
        cleaned = duty.clean_progress({"levels": {"l1": {"stars": 9, "xp": 10 ** 9, "done": 1}, "../x": {"stars": 1}, "l2": "bad"},
                                       "badges": ["first-day", "<b>", "first-day"], "tests": [{"percent": 150, "mode": "x"}] * 30,
                                       "voucher": {"code": "ABC"}, "hack": True})
        self.assertEqual(list(cleaned["levels"]), ["l1"])
        self.assertEqual(cleaned["levels"]["l1"]["stars"], 3)
        self.assertEqual(cleaned["levels"]["l1"]["xp"], duty.MAX_LEVEL_XP)
        self.assertEqual(cleaned["badges"], ["first-day"])
        self.assertEqual(len(cleaned["tests"]), 20)
        self.assertEqual(cleaned["tests"][0], {"mode": "full", "percent": 100, "passed": False, "date": ""})
        self.assertNotIn("voucher", cleaned)
        self.assertNotIn("hack", cleaned)
        self.assertEqual(duty.clean_progress(None)["levels"], {})

    def test_levels_name_their_major_conflicts(self) -> None:
        ids = duty.challenge_ids(ROOT / "config" / "duty")
        self.assertIn("same-mistake", ids)
        known = {json.loads(f.read_text(encoding="utf-8"))["id"] for f in (ROOT / "config" / "challenges").glob("*.json")}
        self.assertLessEqual(ids, known)

    def test_content_paths(self) -> None:
        base = Path("x")
        self.assertEqual(duty.content_file(base, "levels/l1-first-day.json"), base / "levels" / "l1-first-day.json")
        for bad in ["../.env", "levels/../../x.json", "README.md", "a/b/c.json", "/etc/passwd"]:
            with self.assertRaises(duty.DutyError):
                duty.content_file(base, bad)


class DutyApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        # Plain copies, so read-only attributes (for example from OneDrive) do not block clean-up.
        for folder, pattern in ((("src", "web", "duty"), "*"), (("config", "duty"), "*.json"), (("config", "challenges"), "*.json"),
                                (("config", "game"), "*.json")):
            for source in ROOT.joinpath(*folder).rglob(pattern):
                if source.is_file():
                    target = cls.tmp.joinpath(*folder) / source.relative_to(ROOT.joinpath(*folder))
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

    def test_content_needs_login_and_stays_in_folder(self) -> None:
        anon = urllib.request.build_opener()
        self.assertEqual(self.call(anon, "GET", "/api/duty/content/journey.json")[0], 401)
        leader = self.login()
        status, journey = self.call(leader, "GET", "/api/duty/content/journey.json")
        self.assertEqual(status, 200)
        self.assertTrue(journey["levels"])
        self.assertEqual(self.call(leader, "GET", "/api/duty/content/" + journey["levels"][0])[0], 200)
        self.assertEqual(self.call(leader, "GET", "/api/duty/content/README.md")[0], 404)

    def test_major_conflicts_open_their_challenge_in_a_shift(self) -> None:
        leader = self.login()
        self.assertEqual(self.call(leader, "GET", "/api/challenges/alcohol")[0], 403)  # locked, not used in a shift
        status, case = self.call(leader, "GET", "/api/challenges/same-mistake")  # locked on the page, but a shift opens it
        self.assertEqual(status, 200)
        status, verdict = self.call(leader, "POST", "/api/challenges/same-mistake/submit",
                                    {"actions": [case["actions"][0]["id"]], "pins": [], "plan": ""})
        self.assertEqual(status, 200)
        self.assertIn(verdict["stars"], range(4))

    def test_only_admins_edit_content(self) -> None:
        leader = self.login()
        self.assertEqual(self.call(leader, "PUT", "/api/duty/content/team.json", {"x": 1})[0], 403)
        admin = self.login("admin", "admin-pass")
        team = self.call(admin, "GET", "/api/duty/content/team.json")[1]
        team["note"] = "edited"
        self.assertEqual(self.call(admin, "PUT", "/api/duty/content/team.json", team)[0], 200)
        self.assertEqual(self.call(admin, "GET", "/api/duty/content/team.json")[1]["note"], "edited")

    def test_progress_is_per_user(self) -> None:
        leader = self.login()
        admin = self.login("admin", "admin-pass")
        status, progress = self.call(leader, "PUT", "/api/duty/progress", {"levels": {"l1": {"stars": 2, "xp": 180}}, "badges": ["first-day"]})
        self.assertEqual(status, 200)
        self.assertEqual(progress["levels"]["l1"]["stars"], 2)
        self.assertEqual(self.call(leader, "GET", "/api/duty/progress")[1]["badges"], ["first-day"])
        self.assertEqual(self.call(admin, "GET", "/api/duty/progress")[1]["levels"], {})
        summary = self.call(leader, "GET", "/api/duty/summary")[1]
        self.assertEqual((summary["xp"], summary["stars"], summary["played"]), (180, 2, 1))
        self.assertEqual(summary["max_stars"], 3 * len(self.call(leader, "GET", "/api/duty/content/journey.json")[1]["levels"]))

    def test_old_game_page_redirects_into_the_app(self) -> None:
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *args, **kwargs):
                return None
        opener = urllib.request.build_opener(NoRedirect)
        for path in ("/web/duty/", "/web/duty/index.html"):
            with self.assertRaises(urllib.error.HTTPError) as caught:
                opener.open(self.base + path)
            self.assertEqual(caught.exception.code, 301)
            self.assertEqual(caught.exception.headers["Location"], "/web/#/duty")
        with urllib.request.urlopen(self.base + "/web/") as response:  # the game runs in the hub page, which may not be framed
            self.assertEqual(response.headers["X-Frame-Options"], "DENY")


if __name__ == "__main__":
    unittest.main()
