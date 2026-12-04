"""Tests for the open challenges: content, judging, unlocking and the API. Synthetic data only."""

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

from leaderhub import challenges, people  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.server import make_server  # noqa: E402

CONTENT = challenges.load_content(ROOT / "config" / "challenges")
GAME = people.load_content(ROOT / "config" / "game")
PEOPLE = {p["id"] for p in GAME["people"]} | {p["id"] for p in GAME["directory"]}
FIRST = challenges.find(CONTENT, "first-monday")


def describe(token: str):
    kind, _, item = token.partition(":")
    return {"kind": kind, "id": item, "name": item, "title": {"en": item, "cs": item}, "href": "#"}


def submit(challenge, body, docs=()):
    return challenges.clean_submission(challenge, body, PEOPLE, lambda doc_id: doc_id in docs)


class ContentTest(unittest.TestCase):
    def test_real_content_is_valid(self) -> None:
        self.assertGreaterEqual(len(CONTENT), 3)
        self.assertEqual(challenges.validate(CONTENT, PEOPLE), [])

    def test_every_challenge_can_get_three_stars_within_its_limits(self) -> None:
        self.check_three_stars(with_documents=True)

    def test_every_challenge_can_get_three_stars_with_an_empty_library(self) -> None:
        # Another company may load its own files: documents help, but no challenge may need them.
        self.check_three_stars(with_documents=False)

    def test_hints_the_library_cannot_answer_are_left_out(self) -> None:
        shown = challenges.public(FIRST, {}, False, search_finds=lambda _query: False)["clues"]
        self.assertTrue(shown)
        self.assertTrue(all(not clue["search"] for clue in shown))

    def check_three_stars(self, with_documents: bool) -> None:
        for challenge in CONTENT:
            actions, pins = [], []
            for crit in challenge["criteria"]:
                need = crit.get("min", 1) if crit.get("any") else 0
                tokens = [t for t in crit.get("any", []) if with_documents or not t.startswith("doc:")]
                for token in sorted(tokens, key=lambda t: t.startswith("action:")):  # pins first, moves are scarce
                    if need <= 0:
                        break
                    kind, _, item = token.partition(":")
                    if kind == "action":
                        if item not in actions:
                            actions.append(item)
                        need -= 1
                    elif kind != "action" and len(pins) < challenge["limits"]["pins"]:
                        if token not in [f"{p['kind']}:{p['id']}" for p in pins]:
                            pins.append({"kind": kind, "id": item})
                        need -= 1
            docs = {p["id"] for p in pins if p["kind"] == "doc"}
            plan = submit(challenge, {"pins": pins, "actions": actions}, docs)
            outcome = challenges.result(challenge, plan, None, describe)
            self.assertEqual(outcome["stars"], 3, (challenge["id"], [k["id"] for k in outcome["criteria"] if not k["met"]]))

    def test_broken_content_is_reported(self) -> None:
        broken = json.loads(json.dumps(FIRST))
        broken["actions"][1]["breaks"] = ["nope"]
        broken["criteria"][0]["any"] = ["person:ghost"]
        broken["scenario"][0]["from"] = "nobody"
        self.assertEqual(len(challenges.validate([broken], PEOPLE)), 3)


class JudgingTest(unittest.TestCase):
    def perfect(self):
        return submit(FIRST, {
            "pins": [{"kind": "person", "id": p} for p in ("radek", "d-maintenance", "d-it-support", "d-trainer", "eva", "d-logistics")],
            "actions": ["secure-report", "call-logistics", "starter-plan", "overtime-check"], "seconds": 200})

    def test_a_complete_plan_gets_three_stars(self) -> None:
        outcome = challenges.result(FIRST, self.perfect(), None, describe)
        self.assertEqual((outcome["stars"], outcome["accepted"], outcome["met"]), (3, True, 5))
        self.assertTrue(all(p["useful"] for p in outcome["pins"]))
        self.assertEqual(outcome["mode"], "rules")

    def test_a_move_that_breaks_a_must_fails_the_plan(self) -> None:
        plan = submit(FIRST, {"pins": [{"kind": "person", "id": "radek"}], "actions": ["secure-report", "skip-report"]})
        outcome = challenges.result(FIRST, plan, None, describe)
        near_miss = next(k for k in outcome["criteria"] if k["id"] == "near-miss")
        self.assertFalse(near_miss["met"])
        self.assertEqual(near_miss["broken_by"][0]["en"], "Nobody was hurt – put a cone on it and skip the paperwork.")
        self.assertEqual((outcome["stars"], outcome["accepted"]), (0, False))

    def test_a_missing_must_fails_and_a_default_must_passes(self) -> None:
        outcome = challenges.result(FIRST, submit(FIRST, {"actions": ["call-logistics"]}), None, describe)
        self.assertFalse(outcome["accepted"])
        second = challenges.find(CONTENT, "unhappy-employee")
        outcome = challenges.result(second, submit(second, {"actions": ["listen"]}), None, describe)
        self.assertTrue(outcome["accepted"])
        self.assertEqual(outcome["stars"], 1)

    def test_claude_can_credit_the_plan_but_a_bad_move_still_wins(self) -> None:
        plan = submit(FIRST, {"actions": ["secure-report", "overtime-yes"], "plan": "I would call Petra in logistics at once."})
        verdict = {"criteria": [{"id": "parts", "met": True, "comment": "Calling logistics early is right."},
                                {"id": "overtime", "met": True, "comment": "x"}], "overall": "Good start."}
        outcome = challenges.result(FIRST, plan, verdict, describe)
        by_id = {k["id"]: k for k in outcome["criteria"]}
        self.assertTrue(by_id["parts"]["met"])
        self.assertTrue(by_id["parts"]["by_plan"])
        self.assertFalse(by_id["overtime"]["met"])  # "say yes straight away" broke it
        self.assertEqual(outcome["mode"], "ai")
        self.assertEqual(outcome["overall"], "Good start.")

    def test_submissions_are_cleaned_and_limited(self) -> None:
        plan = submit(FIRST, {"pins": [{"kind": "person", "id": "ghost"}, {"kind": "doc", "id": "doc_x"}, {"kind": "action", "id": "x"},
                                       {"kind": "doc", "id": "doc_ok"}], "actions": ["secure-report", "made-up"], "plan": " x " * 5000},
                      docs={"doc_ok"})
        self.assertEqual(plan["pins"], ["doc:doc_ok"])
        self.assertEqual(plan["actions"], ["secure-report"])
        self.assertLessEqual(len(plan["plan"]), challenges.MAX_PLAN)
        with self.assertRaises(challenges.ChallengeError):
            submit(FIRST, {"actions": [a["id"] for a in FIRST["actions"]]})
        with self.assertRaises(challenges.ChallengeError):
            submit(FIRST, {})

    def test_challenges_unlock_in_order_and_rewards_are_recorded(self) -> None:
        player = {"user": "leader"}
        first, second, third = (c["id"] for c in CONTENT[:3])
        self.assertEqual(challenges.unlocked(CONTENT, {}), {first})
        saved = challenges.record(player, first, {"stars": 2}, "now")
        self.assertTrue(saved["new_part"])
        self.assertFalse(challenges.record(player, first, {"stars": 3}, "now")["new_part"])
        view = challenges.list_view(CONTENT, player, ai=False)
        self.assertEqual(view["parts"], [CONTENT[0]["reward"]["id"]])
        self.assertEqual(view["stars"], 3)
        self.assertTrue(next(c for c in view["challenges"] if c["id"] == second)["unlocked"])
        self.assertFalse(next(c for c in view["challenges"] if c["id"] == third)["unlocked"])

    def test_the_public_view_hides_the_answers(self) -> None:
        shown = json.dumps(challenges.public(FIRST, {p["id"]: p for p in GAME["people"] + GAME["directory"]}, ai=False))
        for secret in ("breaks", "model_answer", "feedback", "\"any\"", "sources"):
            self.assertNotIn(secret, shown)
        self.assertIn("Veronika", shown)


class ChallengeApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        (cls.tmp / "src" / "web").mkdir(parents=True)
        (cls.tmp / "config" / "journeys").mkdir(parents=True)
        for name in ("game", "challenges"):
            shutil.copytree(ROOT / "config" / name, cls.tmp / "config" / name)
        cls.settings = Settings(root=cls.tmp, admin_user="admin", admin_password="admin-pass", demo_user="leader",
                                demo_password="leader-pass", llm_api_key="changeme", llm_model="claude-test",
                                using_example_env=False)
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

    def test_play_a_challenge(self) -> None:
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.request(opener, "GET", "/api/challenges")[0], 401)
        self.assertEqual(self.request(opener, "POST", "/api/login", {"username": "leader", "password": "leader-pass"})[0], 200)

        status, listing = self.request(opener, "GET", "/api/challenges")
        self.assertEqual((status, listing["mode"], listing["done"]), (200, "rules", 0))
        self.assertEqual(self.request(opener, "GET", "/api/challenges/shutdown")[0], 403)
        self.assertEqual(self.request(opener, "GET", "/api/challenges/first-monday")[0], 403)
        self.assertEqual(self.request(opener, "GET", "/api/challenges/nope")[0], 422)

        status, challenge = self.request(opener, "GET", "/api/challenges/colleague-to-boss")
        self.assertEqual(status, 200)
        self.assertNotIn("model_answer", challenge)
        self.assertTrue(challenge["why"]["link"].startswith("https://"))
        # The test library has none of the real files, so only the "My people" hint is left.
        self.assertEqual([c["people"] for c in challenge["clues"]], [True])
        self.assertEqual(self.request(opener, "POST", "/api/challenges/colleague-to-boss/submit", {})[0], 422)

        status, verdict = self.request(opener, "POST", "/api/challenges/colleague-to-boss/submit", {
            "pins": [{"kind": "person", "id": "pavel"}], "actions": ["one-to-ones", "talk-martin"],
            "plan": "Talk to everyone first.", "seconds": 95})
        self.assertEqual(status, 200)
        self.assertTrue(verdict["accepted"])
        self.assertEqual(verdict["met"], 4)
        self.assertTrue(verdict["new_part"])
        self.assertIn("rims", verdict["progress"]["parts"])
        self.assertEqual(verdict["criteria"][0]["sources"][0]["name"], "Pavel Černý")
        self.assertEqual(self.request(opener, "GET", "/api/challenges/sick-calls")[0], 200)


if __name__ == "__main__":
    unittest.main()
