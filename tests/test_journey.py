"""Tests for the journey game rules, storage and HTTP API. Synthetic data only."""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from datetime import date
from http.cookiejar import CookieJar
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from leaderhub import game  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.server import make_server  # noqa: E402
from leaderhub.store import JourneyStore  # noqa: E402

T = lambda text: {"cs": text + " cs", "en": text}  # noqa: E731


def sample_journey() -> dict:
    return {
        "id": "test", "title": T("Test journey"),
        "levels": [
            {"id": "l1", "title": T("Level 1"), "missions": [
                {"id": "m1", "title": T("Mission 1"), "category": "leadership_team", "audience": "all", "required": True,
                 "steps": [
                     {"id": "a", "type": "article", "xp": 10, "title": T("Read"), "body": T("Body")},
                     {"id": "q", "type": "quiz", "xp": 20, "title": T("Quiz"), "questions": [
                         {"question": T("Q1"), "options": [T("A"), T("B")], "correct": 1, "explanation": T("E")},
                         {"question": T("Q2"), "options": [T("A"), T("B")], "correct": 0, "explanation": T("E")}]},
                 ]},
                {"id": "m-opt", "title": T("Optional"), "category": "communication", "audience": "all", "required": False,
                 "steps": [{"id": "r", "type": "reflect", "xp": 15, "min_chars": 10, "title": T("Reflect"), "prompt": T("Why?")}]},
                {"id": "m-exp", "title": T("Experienced only"), "category": "communication", "audience": "experienced",
                 "required": True, "steps": [{"id": "x", "type": "article", "xp": 10, "title": T("X")}]},
            ]},
            {"id": "l2", "title": T("Level 2"), "missions": [
                {"id": "m2", "title": T("Mission 2"), "category": "hr_processes", "audience": "all", "required": True,
                 "steps": [
                     {"id": "s", "type": "scenario", "xp": 20, "title": T("Scenario"), "situation": T("Sit"),
                      "choices": [{"text": T("Bad"), "feedback": T("No"), "score": 0},
                                  {"text": T("Good"), "feedback": T("Yes"), "score": 2}]},
                     {"id": "d", "type": "discovery", "xp": 15, "title": T("Find"), "accepted_answers": ["eabsence"]},
                     {"id": "rl", "type": "real_life", "xp": 25, "title": T("Do"), "checklist": [T("Step")]},
                 ]}]},
        ],
        "badges": [
            {"id": "first", "title": T("First"), "rule": {"type": "missions_completed", "count": 1}},
            {"id": "ace", "title": T("Ace"), "rule": {"type": "perfect_quiz", "count": 1}},
            {"id": "l1done", "title": T("L1"), "rule": {"type": "level_completed", "level": "l1"}},
        ],
    }


class GameRulesTest(unittest.TestCase):
    def setUp(self) -> None:
        self.journey = sample_journey()
        self.progress = game.new_progress("tester", "test")
        self.progress["profile"] = {"experience": "first_time", "priorities": ["hr_processes"]}
        self.today = date(2026, 12, 3)

    def complete(self, mission: str, step: str, submission: dict | None = None) -> dict:
        return game.complete_step(self.journey, self.progress, mission, step, submission or {},
                                  "2026-12-03T10:00:00+00:00", self.today)

    def test_seed_journey_is_valid(self) -> None:
        seed = json.loads((ROOT / "config" / "journeys" / "new-leader.json").read_text(encoding="utf-8"))
        self.assertEqual(game.validate_journey(seed), [])

    def test_validation_reports_problems(self) -> None:
        broken = sample_journey()
        broken["levels"][0]["missions"][0]["steps"][1]["questions"][0]["correct"] = 5
        broken["levels"][1]["missions"][0]["id"] = "m1"
        errors = game.validate_journey(broken)
        self.assertTrue(any("correct" in e for e in errors))
        self.assertTrue(any("duplicate" in e for e in errors))

    def test_audience_filter_hides_experienced_missions(self) -> None:
        states = game.level_states(self.journey, self.progress)
        self.assertNotIn("m-exp", [m["id"] for m in states[0]["missions"]])
        self.progress["profile"]["experience"] = "experienced"
        states = game.level_states(self.journey, self.progress)
        self.assertIn("m-exp", [m["id"] for m in states[0]["missions"]])

    def test_progress_counts_the_core_path_only(self) -> None:
        self.journey["levels"].append({"id": "any", "anytime": True, "title": T("Any time"), "missions": [
            {"id": "m-any", "title": T("Any"), "category": "communication", "audience": "all", "required": False,
             "steps": [{"id": "z", "type": "article", "xp": 5, "title": T("Z")}]}]})
        info = game.summary(self.journey, self.progress, self.today)
        self.assertEqual((info["missions_done"], info["missions_total"]), (0, 2))  # m1 and m2: no optional, anytime or hidden ones
        self.complete("m-opt", "r", {"text": "Because it helps."})
        self.assertEqual(game.summary(self.journey, self.progress, self.today)["missions_done"], 0)

    def test_next_level_unlocks_after_required_missions_only(self) -> None:
        with self.assertRaises(game.StepError):
            self.complete("m2", "s", {"choice": 1})
        self.complete("m1", "a")
        outcome = self.complete("m1", "q", {"answers": [1, 0]})
        self.assertTrue(outcome["mission_completed"])
        self.assertEqual(outcome["levels_unlocked"], ["l2"])  # optional mission not needed
        self.assertCountEqual(outcome["new_badges"], ["first", "ace", "l1done"])

    def test_anytime_level_is_open_and_does_not_block(self) -> None:
        anytime = {"id": "any", "anytime": True, "title": T("Any time"), "missions": [
            {"id": "m-any", "title": T("Any"), "category": "communication", "audience": "all", "required": True,
             "steps": [{"id": "z", "type": "article", "xp": 5, "title": T("Z")}]}]}
        self.journey["levels"].insert(1, anytime)
        self.assertEqual(game.validate_journey(self.journey), [])
        states = {s["id"]: s for s in game.level_states(self.journey, self.progress)}
        self.assertTrue(states["any"]["unlocked"])
        self.assertFalse(states["any"]["completed"])
        self.assertFalse(states["l2"]["unlocked"])
        self.complete("m1", "a")
        self.complete("m1", "q", {"answers": [1, 0]})
        states = {s["id"]: s for s in game.level_states(self.journey, self.progress)}
        self.assertTrue(states["l2"]["unlocked"])  # the unfinished anytime level does not hold it back

    def test_quiz_scoring_and_retry_awards_only_the_difference(self) -> None:
        first = self.complete("m1", "q", {"answers": [0, 0]})
        self.assertEqual(first["xp_gained"], 10)
        self.assertFalse(first["result"]["perfect"])
        second = self.complete("m1", "q", {"answers": [1, 0]})
        self.assertEqual(second["xp_gained"], 20 + game.PERFECT_QUIZ_BONUS - 10)
        third = self.complete("m1", "q", {"answers": [1, 0]})
        self.assertEqual(third["xp_gained"], 0)
        self.assertEqual(self.progress["xp"], 30)

    def test_step_submissions_are_checked(self) -> None:
        with self.assertRaises(game.StepError):
            self.complete("m1", "q", {"answers": [1]})
        with self.assertRaises(game.StepError):
            self.complete("m-opt", "r", {"text": "short"})
        self.complete("m-opt", "r", {"text": "Long enough reflection"})
        self.complete("m1", "a")
        self.complete("m1", "q", {"answers": [1, 0]})
        with self.assertRaises(game.StepError):
            self.complete("m2", "d", {"answer": "wrong place"})
        self.complete("m2", "d", {"answer": "In eAbsence"})
        with self.assertRaises(game.StepError):
            self.complete("m2", "rl", {})
        self.complete("m2", "rl", {"confirmed": True})
        scenario = self.complete("m2", "s", {"choice": 0})
        self.assertEqual(scenario["xp_gained"], 5)  # minimum XP for taking part
        self.assertEqual(scenario["result"]["feedback"][0]["best_index"], 1)

    def test_bool_and_malformed_submissions_are_rejected(self) -> None:
        outcome = self.complete("m1", "q", {"answers": [True, False]})  # bools are not option indexes
        self.assertEqual(outcome["result"]["score"], 0)
        with self.assertRaises(game.StepError):
            game.complete_step(self.journey, self.progress, "m1", "a", ["not", "a", "dict"],
                               "2026-12-03T10:00:00+00:00", self.today)
        with self.assertRaises(game.UnknownStepError):
            self.complete("m1", "missing")

    def test_worse_retry_keeps_the_best_result(self) -> None:
        self.complete("m1", "q", {"answers": [1, 0]})
        self.complete("m1", "q", {"answers": [0, 1]})
        record = self.progress["steps"]["m1/q"]
        self.assertEqual(record["score"], 2)
        self.assertEqual(record["data"]["answers"], [1, 0])

    def test_validation_checks_steps_and_types(self) -> None:
        broken = sample_journey()
        broken["levels"][0]["missions"][1]["steps"] = []
        broken["levels"][0]["missions"][0]["steps"][0]["xp"] = "10"
        broken["levels"][0]["missions"][0]["steps"][1]["questions"][0]["correct"] = True
        errors = game.validate_journey(broken)
        self.assertTrue(any("at least one step" in e for e in errors))
        self.assertTrue(any("'xp'" in e for e in errors))
        self.assertTrue(any("'correct'" in e for e in errors))

    def test_level_badge_needs_visible_missions(self) -> None:
        journey = sample_journey()
        journey["levels"].insert(0, {"id": "l0", "title": T("Seniors"), "missions": [
            {"id": "m0", "title": T("Seniors only"), "audience": "experienced",
             "steps": [{"id": "x", "type": "article", "title": T("X")}]}]})
        levels = game.level_states(journey, self.progress)
        self.assertTrue(levels[1]["unlocked"])  # an empty level does not block the journey
        rule = {"type": "level_completed", "level": "l0"}
        self.assertFalse(game.badge_earned(rule, journey, self.progress, levels, self.today))

    def test_streak_counts_consecutive_days(self) -> None:
        days = ["2026-11-30", "2026-12-01", "2026-12-02"]
        self.assertEqual(game.streak_days(days, date(2026, 12, 3)), 3)
        self.assertEqual(game.streak_days(days, date(2026, 12, 5)), 0)
        self.assertEqual(game.streak_days(days + ["2026-12-03"], date(2026, 12, 3)), 4)

    def test_rank_progression(self) -> None:
        self.assertEqual(game.rank_for(0)["index"], 0)
        self.assertEqual(game.rank_for(400)["index"], 2)
        self.assertIsNone(game.rank_for(5000)["next_xp"])


class JourneyStoreTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp())
        (self.tmp / "seed").mkdir()
        (self.tmp / "seed" / "test.json").write_text(json.dumps(sample_journey()), encoding="utf-8")
        self.store = JourneyStore(self.tmp / "seed", self.tmp / "override")

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp)

    def test_admin_edit_overrides_seed_and_reset_restores_it(self) -> None:
        journey = self.store.get("test")
        journey["levels"][0]["missions"].reverse()
        saved = self.store.save("test", journey)
        self.assertTrue(saved["_customised"])
        self.assertEqual(saved["levels"][0]["missions"][0]["id"], "m-exp")
        self.store.reset("test")
        self.assertEqual(self.store.get("test")["levels"][0]["missions"][0]["id"], "m1")

    def test_invalid_edits_and_ids_are_rejected(self) -> None:
        journey = self.store.get("test")
        journey["levels"][0]["missions"][0]["steps"][0]["type"] = "dance"
        with self.assertRaises(ValueError):
            self.store.save("test", journey)
        with self.assertRaises(ValueError):
            self.store.get("../secrets")

    def test_create_new_journey(self) -> None:
        created = self.store.create("team-two", T("Team two"), copy_from="test")
        self.assertEqual(created["id"], "team-two")
        self.assertIn("team-two", self.store.ids())
        with self.assertRaises(ValueError):
            self.store.create("team-two", T("Again"))


class ApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        (cls.tmp / "web").mkdir()
        (cls.tmp / "web" / "index.html").write_text("<h1>ok</h1>", encoding="utf-8")
        (cls.tmp / "config" / "journeys").mkdir(parents=True)
        (cls.tmp / "config" / "journeys" / "test.json").write_text(json.dumps(sample_journey()), encoding="utf-8")
        shutil.copy(ROOT / "config" / "categories.json", cls.tmp / "config" / "categories.json")
        (cls.tmp / ".env").write_text("SECRET=1", encoding="utf-8")
        raw = cls.tmp / "data" / "raw"
        raw.mkdir(parents=True)
        (raw / "clip.mp4").write_bytes(bytes(range(256)) * 4)
        processed = cls.tmp / "data" / "processed"
        processed.mkdir(parents=True)
        (processed / "documents.json").write_text(json.dumps({"documents": [{
            "id": "doc_0123456789abcdef", "title": "Vacation guide", "file_format": "MP4", "file_type": "VIDEO",
            "languages": ["EN"], "tags": ["HR_PROCESSES"], "content": "Plan vacation in eAbsence in January.",
            "source": {"relative_path": "clip.mp4"}}, {
            "id": "doc_fedcba9876543210", "title": "Page", "file_format": "HTML", "file_type": "WEB",
            "languages": ["EN"], "content": "page", "source": {"relative_path": "page.html"}}]}), encoding="utf-8")
        (raw / "page.html").write_text("<script>alert(1)</script>", encoding="utf-8")
        protos = cls.tmp / "prototypes"
        (protos / "demo").mkdir(parents=True)
        (protos / "demo" / "index.html").write_text("<p>demo</p>", encoding="utf-8")
        (protos / "demo" / "prototype.json").write_text(json.dumps({"title": T("Demo"), "author": "A", "entry": "index.html"}), encoding="utf-8")
        (protos / "game").mkdir()
        (protos / "game" / "prototype.json").write_text(json.dumps({"title": T("Game"), "url": "http://localhost:8080/", "run": "make run-duty"}), encoding="utf-8")
        (protos / "game" / "server.js").write_text("// not served", encoding="utf-8")
        (protos / "broken").mkdir()
        (protos / "broken" / "prototype.json").write_text("{oops", encoding="utf-8")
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

    def client(self):
        return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))

    def call(self, opener, method: str, path: str, body=None, headers=None):
        data = json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(self.base + path, data=data, method=method,
                                         headers={"Content-Type": "application/json", **(headers or {})})
        try:
            with opener.open(request) as response:
                raw = response.read()
                return response.status, raw, response.headers
        except urllib.error.HTTPError as error:
            return error.code, error.read(), error.headers

    def login(self, user="leader", password="leader-pass"):
        opener = self.client()
        status, _, _ = self.call(opener, "POST", "/api/login", {"username": user, "password": password})
        self.assertEqual(status, 200)
        return opener

    def test_static_files_are_limited_to_web(self) -> None:
        opener = self.client()
        self.assertEqual(self.call(opener, "GET", "/web/")[0], 200)
        for path in ("/.env", "/web/../.env", "/web/%2e%2e/.env", "/config/journeys/test.json", "/data/raw/clip.mp4"):
            self.assertEqual(self.call(opener, "GET", path)[0], 404, path)

    def test_login_is_required(self) -> None:
        opener = self.client()
        self.assertEqual(self.call(opener, "GET", "/api/journeys")[0], 401)
        self.assertEqual(self.call(opener, "GET", "/media/doc_0123456789abcdef")[0], 401)
        self.assertEqual(self.call(opener, "POST", "/api/login", {"username": "leader", "password": "nope"})[0], 401)

    def test_leader_flow_and_admin_guard(self) -> None:
        opener = self.login()
        status, body, _ = self.call(opener, "POST", "/api/journeys/test/steps",
                                    {"mission_id": "m1", "step_id": "a", "submission": {}})
        self.assertEqual(status, 409)  # profile first
        status, _, _ = self.call(opener, "PUT", "/api/journeys/test/profile", {"experience": "first_time", "priorities": ["hr_processes", "bogus"]})
        self.assertEqual(status, 200)
        status, body, _ = self.call(opener, "POST", "/api/journeys/test/steps",
                                    {"mission_id": "m1", "step_id": "a", "submission": {}})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)["summary"]["xp"], 10)
        status, body, _ = self.call(opener, "POST", "/api/journeys/test/steps",
                                    {"mission_id": "m1", "step_id": "q", "submission": {"answers": [1]}})
        self.assertEqual(status, 422)
        self.assertEqual(self.call(opener, "POST", "/api/journeys/test/feedback", {"mission_id": "m1", "rating": 5})[0], 200)
        self.assertEqual(self.call(opener, "PUT", "/api/admin/journeys/test", sample_journey())[0], 403)

    def test_admin_can_edit_and_see_stats(self) -> None:
        opener = self.login("admin", "admin-pass")
        journey = sample_journey()
        journey["title"] = T("Renamed")
        status, body, _ = self.call(opener, "PUT", "/api/admin/journeys/test", journey)
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)["title"]["en"], "Renamed")
        self.assertEqual(self.call(opener, "GET", "/api/admin/journeys/test/stats")[0], 200)
        self.assertEqual(self.call(opener, "DELETE", "/api/admin/journeys/test/customisation")[0], 200)

    def test_media_supports_range_requests(self) -> None:
        opener = self.login()
        status, body, headers = self.call(opener, "GET", "/media/doc_0123456789abcdef", headers={"Range": "bytes=10-19"})
        self.assertEqual(status, 206)
        self.assertEqual(body, bytes(range(10, 20)))
        self.assertEqual(headers["Content-Range"], "bytes 10-19/1024")
        self.assertTrue(headers["Content-Disposition"].startswith("inline; filename="))  # shown in the browser
        status, _, headers = self.call(opener, "GET", "/media/doc_0123456789abcdef?download=1")
        self.assertEqual(status, 200)
        self.assertTrue(headers["Content-Disposition"].startswith("attachment; filename="))

    def test_answers_are_hidden_from_leaders(self) -> None:
        leader = self.login()
        quiz = json.loads(self.call(leader, "GET", "/api/journeys/test")[1])["levels"][0]["missions"][0]["steps"][1]
        self.assertNotIn("correct", quiz["questions"][0])
        admin = self.login("admin", "admin-pass")
        quiz = json.loads(self.call(admin, "GET", "/api/journeys/test")[1])["levels"][0]["missions"][0]["steps"][1]
        self.assertEqual(quiz["questions"][0]["correct"], 1)

    def test_bad_requests_are_rejected(self) -> None:
        import http.client
        host, port = "127.0.0.1", self.server.server_address[1]
        conn = http.client.HTTPConnection(host, port, timeout=5)
        conn.request("GET", "/web/", headers={"Host": f"evil.example:{port}"})
        self.assertEqual(conn.getresponse().status, 421)  # DNS rebinding guard
        conn.close()
        conn = http.client.HTTPConnection(host, port, timeout=5)
        conn.putrequest("POST", "/api/login")
        conn.putheader("Content-Type", "application/json")
        conn.putheader("Content-Length", "-1")
        conn.endheaders()
        self.assertEqual(conn.getresponse().status, 400)
        conn.close()

    def test_html_media_is_downloaded_in_a_sandbox(self) -> None:
        opener = self.login()
        status, _, headers = self.call(opener, "GET", "/media/doc_fedcba9876543210")
        self.assertEqual(status, 200)
        self.assertTrue(headers["Content-Disposition"].startswith("attachment;"))
        self.assertEqual(headers["Content-Security-Policy"], "sandbox")

    def test_prototypes_are_listed_and_sandboxed(self) -> None:
        opener = self.client()
        self.assertEqual(self.call(opener, "GET", "/prototypes/demo/index.html")[0], 401)
        opener = self.login()
        listed = {p["id"]: p for p in json.loads(self.call(opener, "GET", "/api/prototypes")[1])}
        self.assertEqual(set(listed), {"demo", "game"})  # the broken manifest is skipped
        self.assertEqual(listed["demo"]["href"], "/prototypes/demo/index.html")
        self.assertTrue(listed["game"]["external"])
        status, body, headers = self.call(opener, "GET", "/prototypes/demo/index.html")
        self.assertEqual((status, body), (200, b"<p>demo</p>"))
        self.assertTrue(headers["Content-Security-Policy"].startswith("sandbox allow-scripts"))
        for path in ("/prototypes/game/server.js", "/prototypes/demo/prototype.json", "/prototypes/demo/../game/server.js"):
            self.assertEqual(self.call(opener, "GET", path)[0], 404, path)

    def test_assistant_has_a_cooldown(self) -> None:
        opener = self.login("admin", "admin-pass")
        question = {"question": "vacation", "language": "en"}
        self.assertEqual(self.call(opener, "POST", "/api/assistant", question)[0], 200)
        self.assertEqual(self.call(opener, "POST", "/api/assistant", question)[0], 429)

    def test_assistant_search_answer_has_sources(self) -> None:
        opener = self.login()
        status, body, _ = self.call(opener, "POST", "/api/assistant", {"question": "How do I plan vacation?", "language": "en"})
        self.assertEqual(status, 200)
        reply = json.loads(body)
        self.assertEqual(reply["mode"], "search")
        self.assertEqual(reply["sources"][0]["title"], "Vacation guide")


if __name__ == "__main__":
    unittest.main()
