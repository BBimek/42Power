"""Tests for 'My people' and the week card game. Synthetic data only."""

from __future__ import annotations

import json
import random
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

from leaderhub import game, week  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.server import make_server  # noqa: E402

T = lambda text: {"cs": text + " cs", "en": text}  # noqa: E731
NOW = "2026-01-05T06:00:00+00:00"


def person(pid, group="team", known=True):
    return {"id": pid, "group": group, "known": known, "name": pid.title(), "initials": pid[:2].upper(),
            "role": T("Role"), "helps": T("Helps"), "not_my_area": T("Not mine"), "about": T("About"), "where": T("Here")}


def sample_content() -> dict:
    return {
        "groups": [{"id": "team", "title": T("Team")}, {"id": "contacts", "title": T("Contacts")}],
        "people": [person("boss"), person("jana"), person("eva", "contacts", known=False)],
        "company": {"pillars": [{"id": "colleagues", "icon": "🤝", "title": T("Me & Colleagues")}]},
        "weeks": {"w": {
            "id": "w", "title": T("Week"), "cards_per_day": 1,
            "cards": [
                {"id": "c1", "day": 1, "from": "boss", "pillar": "colleagues", "text": T("Meet HR?"),
                 "helpers": {}, "lesson": T("Meet HR early"), "sources": ["guide.pdf"],
                 "actions": [{"id": "a", "text": T("Yes"), "score": 2, "trust": 2, "meet": ["eva"], "result": T("Met Eva")},
                             {"id": "b", "text": T("No"), "score": 0, "trust": -1, "followup": "f1", "result": T("Skipped")}]},
                {"id": "c2", "day": 2, "from": "jana", "pillar": "colleagues", "text": T("Vacation clash"),
                 "helpers": {"eva": {"reply": T("Plan in January"), "fact": T("Knows vacation rules")}},
                 "lesson": T("Plan in January"),
                 "actions": [{"id": "a", "text": T("Plan"), "score": 2, "result": T("Good")},
                             {"id": "b", "text": T("Ignore"), "score": 0, "result": T("Bad")}]},
                {"id": "c3", "day": 3, "from": None, "pillar": "colleagues", "text": T("Thanks"),
                 "helpers": {}, "lesson": T("Recognise"),
                 "actions": [{"id": "a", "text": T("Thank"), "score": 2, "result": T("Nice")},
                             {"id": "b", "text": T("Nothing"), "score": 0, "result": T("Meh")}]},
                {"id": "f1", "followup_only": True, "day": 3, "from": "boss", "pillar": "colleagues", "text": T("HR calls"),
                 "helpers": {}, "lesson": T("Own it"),
                 "actions": [{"id": "a", "text": T("Own it"), "score": 2, "meet": ["eva"], "result": T("Ok")},
                             {"id": "b", "text": T("Hide"), "score": 0, "result": T("No")}]},
            ]}},
    }


class WeekRulesTest(unittest.TestCase):
    def setUp(self) -> None:
        self.content = sample_content()
        self.week = self.content["weeks"]["w"]
        self.player = week.new_player("leader")
        self.run = week.start_run(self.week, NOW, random.Random(1))

    def play(self, person_id, action_id):
        return week.play_card(self.content, self.week, self.run, self.player, person_id, action_id, NOW)

    def test_real_content_is_valid(self) -> None:
        content = week.load_content(ROOT / "config" / "game")
        self.assertEqual(week.validate_content(content), [])
        self.assertIn("week-1", content["weeks"])
        journey = json.loads((ROOT / "config" / "journeys" / "new-leader.json").read_text(encoding="utf-8"))
        linked = {s["week"] for l in journey["levels"] for m in l["missions"] for s in m["steps"] if s["type"] == "week"}
        self.assertTrue(linked <= set(content["weeks"]), linked)

    def test_history_validation(self) -> None:
        good = week.load_content(ROOT / "config" / "game")["history"]
        self.assertEqual(week.validate_history(good), [])
        broken = json.loads(json.dumps(good))
        broken["eras"][0]["question"]["correct"] = 9
        broken["eras"][1]["vehicle"]["kind"] = "tank"
        broken["eras"][2]["links"] = [{"label": "x", "url": "http://example.com"}]
        errors = week.validate_history(broken)
        self.assertEqual(len(errors), 3, errors)

    def test_good_week_meets_people_and_learns_facts(self) -> None:
        self.assertEqual(week.deck_ids(self.content, self.player), ["boss", "jana"])
        first = self.play(None, "a")  # nobody is right when the card has no helpers
        self.assertEqual(first["points"], 3)
        self.assertEqual([p["id"] for p in first["met"]], ["eva"])
        self.assertIn("eva", week.deck_ids(self.content, self.player))
        second = self.play("eva", "a")
        self.assertTrue(second["right_person"])
        self.assertEqual(second["fact_learned"], T("Knows vacation rules"))
        self.assertEqual(self.player["people"]["eva"]["facts"][0]["text"], T("Knows vacation rules"))
        third = self.play(None, "a")
        self.assertTrue(third["finished"])
        summary = week.recap(self.content, self.week, self.run)
        self.assertEqual((summary["score"], summary["max"], summary["stars"]), (9, 9, 3))
        self.assertEqual(summary["trust_change"], 2)
        self.assertEqual(summary["review"], [])
        self.assertEqual((first["streak"], second["streak"], third["streak"]), (1, 2, 3))
        self.assertEqual((summary["best_streak"], summary["perfect"]), (3, 3))

    def test_a_miss_resets_the_streak(self) -> None:
        self.assertEqual(self.play(None, "a")["streak"], 1)
        self.assertEqual(self.play("jana", "a")["streak"], 0)  # good action, wrong person: not perfect
        self.assertEqual(week.recap(self.content, self.week, self.run)["best_streak"], 1)

    def test_working_hours_are_checked(self) -> None:
        self.content["people"][0]["hours"] = {"days": [1, 2], "from": "7:3", "to": "15:00"}
        self.assertTrue(any("hours" in e for e in week.validate_content(self.content)))
        self.content["people"][0]["hours"] = {"days": [1, 2], "from": "07:30", "to": "15:00"}
        self.assertEqual(week.validate_content(self.content), [])

    def test_bad_choice_brings_a_followup_and_hints(self) -> None:
        outcome = self.play("jana", "b")
        self.assertTrue(outcome["followup_coming"])
        self.assertEqual(outcome["points"], 0)
        self.assertEqual(outcome["reply"], T("Not mine"))
        self.assertIn("f1", self.run["days"][2])
        hinted = self.play("jana", "a")  # Eva would have helped, but she is not met yet
        self.assertEqual(hinted["hint"]["person"]["id"], "eva")
        self.assertFalse(hinted["hint"]["in_deck"])
        with self.assertRaises(week.WeekError):
            self.play("eva", "a")  # cannot involve someone you have not met
        self.play(None, "a")
        self.play(None, "a")  # the follow-up
        self.assertTrue(self.run["finished"])
        summary = week.recap(self.content, self.week, self.run)
        self.assertEqual(summary["cards"], 4)
        self.assertEqual([r["card"] for r in summary["review"]], ["c1"])
        self.assertTrue(week.finish(self.player, "w", summary, NOW))
        self.assertEqual(self.player["weeks"]["w"]["best"]["stars"], summary["stars"])

    def test_invalid_moves(self) -> None:
        with self.assertRaises(week.WeekError):
            self.play(None, "zzz")
        with self.assertRaises(week.WeekError):
            self.play("stranger", "a")

    def test_stars(self) -> None:
        self.assertEqual([week.stars_for(s, 10) for s in (4, 5, 7, 9, 10)], [0, 1, 2, 3, 3])

    def test_people_notes_and_status(self) -> None:
        week.update_person(self.content, self.player, "eva", {"note": "  Prefers Teams  ", "status": "one_to_one"}, NOW)
        view = week.people_view(self.content, self.player)
        eva = next(p for p in view["people"] if p["id"] == "eva")
        self.assertEqual((eva["note"], eva["status"]), ("Prefers Teams", "one_to_one"))
        with self.assertRaises(week.WeekError):
            week.update_person(self.content, self.player, "eva", {"status": "best_friend"}, NOW)
        with self.assertRaises(week.WeekError):
            week.update_person(self.content, self.player, "nobody", {"note": "x"}, NOW)

    def test_topics_can_be_changed_and_reset(self) -> None:
        week.update_person(self.content, self.player, "jana", {"topics": [" Shift  plan ", "shift plan", "", "Night shifts"]}, NOW)
        jana = next(p for p in week.people_view(self.content, self.player)["people"] if p["id"] == "jana")
        self.assertEqual(jana["topics"], ["Shift plan", "Night shifts"])  # trimmed, no duplicates, no blanks
        with self.assertRaises(week.WeekError):
            week.update_person(self.content, self.player, "jana", {"topics": "Shift plan"}, NOW)
        week.update_person(self.content, self.player, "jana", {"topics": None}, NOW)
        jana = next(p for p in week.people_view(self.content, self.player)["people"] if p["id"] == "jana")
        self.assertIsNone(jana["topics"])

    def test_contacts_from_the_directory(self) -> None:
        self.content["directory"] = [{"id": "d-it", "name": "Ada", "initials": "AD", "role": T("IT"), "where": T("Desk")}]
        self.assertEqual(week.validate_content(self.content), [])
        self.assertFalse(week.directory_view(self.content, self.player)[0]["added"])
        week.add_contact(self.content, self.player, "d-it", NOW)
        view = week.people_view(self.content, self.player)
        ada = next(p for p in view["people"] if p["id"] == "d-it")
        self.assertEqual((ada["group"], ada["status"], ada["added"]), ("added", "met", True))
        self.assertIn("added", [g["id"] for g in view["groups"]])
        self.assertNotIn("d-it", week.deck_ids(self.content, self.player))  # not part of the week game
        week.update_person(self.content, self.player, "d-it", {"note": "Fixes laptops"}, NOW)
        with self.assertRaises(week.WeekError):
            week.add_contact(self.content, self.player, "d-it", NOW)  # already added
        with self.assertRaises(week.WeekError):
            week.add_contact(self.content, self.player, "d-unknown", NOW)
        with self.assertRaises(week.WeekError):
            week.remove_contact(self.player, "jana")  # only added contacts can be removed
        week.remove_contact(self.player, "d-it")
        self.assertNotIn("d-it", [p["id"] for p in week.people_view(self.content, self.player)["people"]])

    def test_week_step_in_journey(self) -> None:
        journey = {"id": "j", "title": T("J"), "levels": [{"id": "l1", "title": T("L"), "missions": [
            {"id": "m", "title": T("M"), "steps": [{"id": "play", "type": "week", "week": "w", "xp": 60, "title": T("Play")}]}]}]}
        self.assertEqual(game.validate_journey(journey), [])
        progress = game.new_progress("leader", "j")
        progress["profile"] = {"experience": "first_time", "priorities": []}
        with self.assertRaises(game.StepError):  # the client cannot complete a week step
            game.complete_step(journey, progress, "m", "play", {"score": 9, "max_score": 9, "stars": 3}, NOW, date(2026, 1, 5))
        with self.assertRaises(game.StepError):  # zero stars does not pass
            game.complete_step(journey, progress, "m", "play", {"score": 1, "max_score": 9, "stars": 0}, NOW, date(2026, 1, 5), from_game=True)
        outcome = game.complete_step(journey, progress, "m", "play", {"score": 6, "max_score": 9, "stars": 2}, NOW, date(2026, 1, 5), from_game=True)
        self.assertEqual(outcome["xp_gained"], 40)
        self.assertTrue(outcome["mission_completed"])
        broken = json.loads(json.dumps(journey))
        del broken["levels"][0]["missions"][0]["steps"][0]["week"]
        self.assertTrue(game.validate_journey(broken))


class WeekApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        (cls.tmp / "web").mkdir()
        (cls.tmp / "web" / "index.html").write_text("<h1>ok</h1>", encoding="utf-8")
        for source in (ROOT / "config" / "game").rglob("*.json"):  # plain copies (no read-only attributes)
            target = cls.tmp / "config" / "game" / source.relative_to(ROOT / "config" / "game")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(source.read_bytes())
        (cls.tmp / "config" / "journeys").mkdir(parents=True)
        journey = {"id": "test", "title": T("Test"), "levels": [{"id": "l1", "title": T("L1"), "missions": [
            {"id": "m-week", "title": T("Play"), "steps": [{"id": "play", "type": "week", "week": "week-1", "xp": 60, "title": T("Play")}]}]}]}
        (cls.tmp / "config" / "journeys" / "test.json").write_text(json.dumps(journey), encoding="utf-8")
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

    def test_login_required(self) -> None:
        opener = urllib.request.build_opener()
        self.assertEqual(self.call(opener, "GET", "/api/people")[0], 401)
        self.assertEqual(self.call(opener, "GET", "/api/weeks/week-1")[0], 401)

    def test_full_week_completes_the_journey_step(self) -> None:
        opener = self.login()
        self.assertEqual(self.call(opener, "PUT", "/api/journeys/test/profile", {"experience": "first_time", "priorities": []})[0], 200)
        status, _ = self.call(opener, "POST", "/api/journeys/test/steps", {"mission_id": "m-week", "step_id": "play", "submission": {"score": 1, "max_score": 1, "stars": 3}})
        self.assertEqual(status, 422)  # cannot fake a week result
        self.assertEqual(self.call(opener, "POST", "/api/weeks/week-1/play", {"person": None, "action": "a"})[0], 409)

        status, view = self.call(opener, "POST", "/api/weeks/week-1/start")
        self.assertEqual(status, 200)
        self.assertNotIn("score", json.dumps(view["card"]["actions"]))  # answers are not sent
        content = week.load_content(ROOT / "config" / "game")
        cards = {c["id"]: c for c in content["weeks"]["week-1"]["cards"]}
        result = None
        for _ in range(40):
            card = cards[view["card"]["id"]]
            best = next(a["id"] for a in card["actions"] if a["score"] == 2)
            deck = {p["id"] for p in view["deck"]}
            helper = next((h for h in card.get("helpers", {}) if h in deck), None)
            status, result = self.call(opener, "POST", "/api/weeks/week-1/play", {"person": helper, "action": best})
            self.assertEqual(status, 200, result)
            view = result["view"]
            if result["outcome"]["finished"]:
                break
        self.assertTrue(result["outcome"]["finished"])
        self.assertGreaterEqual(view["recap"]["stars"], 2)
        self.assertTrue(result["journeys"]["test"]["mission_completed"])
        status, progress = self.call(opener, "GET", "/api/journeys/test/progress")
        self.assertIn("m-week/play", progress["completed_steps"])

        status, people = self.call(opener, "GET", "/api/people")
        met = {p["id"] for p in people["people"] if p["status"] != "not_met"}
        self.assertTrue({"eva", "klara", "radek", "pavel"} <= met, met)
        self.assertTrue(any(p["facts"] for p in people["people"]))
        status, people = self.call(opener, "PUT", "/api/people/eva", {"note": "Templates for everything."})
        self.assertEqual(next(p for p in people["people"] if p["id"] == "eva")["note"], "Templates for everything.")
        self.assertEqual(self.call(opener, "PUT", "/api/people/eva", {"status": "boss"})[0], 422)
        self.assertEqual(self.call(opener, "GET", "/api/weeks/nope")[0], 404)

        status, weeks = self.call(opener, "GET", "/api/weeks")
        self.assertEqual(next(w for w in weeks if w["id"] == "week-1")["plays"], 1)

    def test_people_are_private_per_user(self) -> None:
        leader = self.login()
        self.call(leader, "PUT", "/api/people/jana", {"note": "Leader's private note"})
        admin = self.login("admin", "admin-pass")
        _, people = self.call(admin, "GET", "/api/people")
        self.assertEqual(next(p for p in people["people"] if p["id"] == "jana")["note"], "")

    def test_history_api(self) -> None:
        leader = self.login()
        status, history = self.call(leader, "GET", "/api/history")
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(history["eras"]), 5)
        self.assertEqual(history["eras"][0]["vehicle"]["kind"], "bicycle")
        self.assertEqual(self.call(urllib.request.build_opener(), "GET", "/api/history")[0], 401)
        first = history["eras"][0]
        self.assertNotIn("correct", first["question"])
        self.assertNotIn("explanation", first["question"])
        self.assertTrue(all(f.get("detail") for f in first["facts"]))
        self.assertEqual(history["progress"]["earned"], 0)

    def test_history_milestones(self) -> None:
        leader = self.login()
        history = self.call(leader, "GET", "/api/history")[1]
        era = history["eras"][0]["id"]
        correct = json.loads((ROOT / "config" / "game" / "history.json").read_text(encoding="utf-8"))["eras"][0]["question"]["correct"]
        wrong = (correct + 1) % len(history["eras"][0]["question"]["options"])
        status, result = self.call(leader, "POST", "/api/history/answer", {"era": era, "choice": wrong})
        self.assertEqual(status, 200)
        self.assertFalse(result["right"])
        self.assertEqual(result["correct"], correct)
        self.assertEqual(result["progress"]["earned"], 0)
        status, result = self.call(leader, "POST", "/api/history/answer", {"era": era, "choice": correct})
        self.assertTrue(result["right"] and result["new_milestone"])
        self.assertEqual(result["progress"]["milestones"][era]["tries"], 2)
        self.assertFalse(self.call(leader, "POST", "/api/history/answer", {"era": era, "choice": correct})[1]["new_milestone"])
        self.assertEqual(self.call(leader, "POST", "/api/history/answer", {"era": "nope", "choice": 0})[0], 422)
        self.assertEqual(self.call(leader, "POST", "/api/history/answer", {"era": era, "choice": 99})[0], 422)
        # Only full runs count, and the score is clamped.
        self.assertFalse(self.call(leader, "POST", "/api/history/finish", {"score": 50, "full": False})[1]["new_best"])
        status, result = self.call(leader, "POST", "/api/history/finish", {"score": 10 ** 9, "right": 3, "time": 200, "full": True})
        self.assertTrue(result["new_best"])
        self.assertEqual(result["progress"]["best"]["score"], len(history["eras"]) * 120)
        self.assertEqual(result["progress"]["plays"], 2)
        self.assertEqual(self.call(leader, "GET", "/api/history")[1]["progress"]["earned"], 1)

    def test_contacts_api(self) -> None:
        leader = self.login()
        status, directory = self.call(leader, "GET", "/api/directory")
        self.assertEqual(status, 200)
        first = directory[0]["id"]
        status, people = self.call(leader, "POST", "/api/people", {"id": first})
        self.assertEqual(status, 200)
        self.assertIn(first, [p["id"] for p in people["people"]])
        self.assertEqual(self.call(leader, "POST", "/api/people", {"id": first})[0], 422)
        status, people = self.call(leader, "DELETE", f"/api/people/{first}")
        self.assertEqual(status, 200)
        self.assertNotIn(first, [p["id"] for p in people["people"]])
        self.assertEqual(self.call(urllib.request.build_opener(), "GET", "/api/directory")[0], 401)


if __name__ == "__main__":
    unittest.main()
