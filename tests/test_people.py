"""Tests for 'My people', the company directory and Drive through time. Synthetic data only."""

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

from leaderhub import people  # noqa: E402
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
        "directory": [],
        "history": {"eras": []},
    }


class PeopleRulesTest(unittest.TestCase):
    def setUp(self) -> None:
        self.content = sample_content()
        self.player = people.new_player("leader")

    def test_real_content_is_valid(self) -> None:
        content = people.load_content(ROOT / "config" / "game")
        self.assertEqual(people.validate_content(content), [])

    def test_history_validation(self) -> None:
        good = people.load_content(ROOT / "config" / "game")["history"]
        self.assertEqual(people.validate_history(good), [])
        broken = json.loads(json.dumps(good))
        broken["eras"][0]["question"]["correct"] = 9
        broken["eras"][1]["vehicle"]["kind"] = "tank"
        broken["eras"][2]["links"] = [{"label": "x", "url": "http://example.com"}]
        errors = people.validate_history(broken)
        self.assertEqual(len(errors), 3, errors)

    def test_working_hours_are_checked(self) -> None:
        self.content["people"][0]["hours"] = {"days": [1, 2], "from": "7:3", "to": "15:00"}
        self.assertTrue(any("hours" in e for e in people.validate_content(self.content)))
        self.content["people"][0]["hours"] = {"days": [1, 2], "from": "07:30", "to": "15:00"}
        self.assertEqual(people.validate_content(self.content), [])

    def test_people_notes_and_status(self) -> None:
        people.update_person(self.content, self.player, "eva", {"note": "  Prefers Teams  ", "status": "one_to_one"}, NOW)
        view = people.people_view(self.content, self.player)
        eva = next(p for p in view["people"] if p["id"] == "eva")
        self.assertEqual((eva["note"], eva["status"]), ("Prefers Teams", "one_to_one"))
        with self.assertRaises(people.PeopleError):
            people.update_person(self.content, self.player, "eva", {"status": "best_friend"}, NOW)
        with self.assertRaises(people.PeopleError):
            people.update_person(self.content, self.player, "nobody", {"note": "x"}, NOW)

    def test_topics_can_be_changed_and_reset(self) -> None:
        people.update_person(self.content, self.player, "jana", {"topics": [" Shift  plan ", "shift plan", "", "Night shifts"]}, NOW)
        jana = next(p for p in people.people_view(self.content, self.player)["people"] if p["id"] == "jana")
        self.assertEqual(jana["topics"], ["Shift plan", "Night shifts"])  # trimmed, no duplicates, no blanks
        with self.assertRaises(people.PeopleError):
            people.update_person(self.content, self.player, "jana", {"topics": "Shift plan"}, NOW)
        people.update_person(self.content, self.player, "jana", {"topics": None}, NOW)
        jana = next(p for p in people.people_view(self.content, self.player)["people"] if p["id"] == "jana")
        self.assertIsNone(jana["topics"])

    def test_contacts_from_the_directory(self) -> None:
        self.content["directory"] = [{"id": "d-it", "name": "Ada", "initials": "AD", "role": T("IT"), "where": T("Desk")}]
        self.assertEqual(people.validate_content(self.content), [])
        self.assertFalse(people.directory_view(self.content, self.player)[0]["added"])
        people.add_contact(self.content, self.player, "d-it", NOW)
        view = people.people_view(self.content, self.player)
        ada = next(p for p in view["people"] if p["id"] == "d-it")
        self.assertEqual((ada["group"], ada["status"], ada["added"]), ("added", "met", True))
        self.assertIn("added", [g["id"] for g in view["groups"]])
        people.update_person(self.content, self.player, "d-it", {"note": "Fixes laptops"}, NOW)
        with self.assertRaises(people.PeopleError):
            people.add_contact(self.content, self.player, "d-it", NOW)  # already added
        with self.assertRaises(people.PeopleError):
            people.add_contact(self.content, self.player, "d-unknown", NOW)
        with self.assertRaises(people.PeopleError):
            people.remove_contact(self.player, "jana")  # only added contacts can be removed
        people.remove_contact(self.player, "d-it")
        self.assertNotIn("d-it", [p["id"] for p in people.people_view(self.content, self.player)["people"]])


class PeopleApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        (cls.tmp / "src" / "web").mkdir(parents=True)
        (cls.tmp / "src" / "web" / "index.html").write_text("<h1>ok</h1>", encoding="utf-8")
        for source in (ROOT / "config" / "game").rglob("*.json"):  # plain copies (no read-only attributes)
            target = cls.tmp / "config" / "game" / source.relative_to(ROOT / "config" / "game")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(source.read_bytes())
        (cls.tmp / "config" / "journeys").mkdir(parents=True)
        journey = {"id": "test", "title": T("Test"), "levels": [{"id": "l1", "title": T("L1"), "missions": [
            {"id": "m", "title": T("M"), "steps": [{"id": "read", "type": "article", "xp": 10, "title": T("Read")}]}]}]}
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

    def test_notes_and_status(self) -> None:
        opener = self.login()
        status, people_view = self.call(opener, "PUT", "/api/people/eva", {"note": "Templates for everything.", "status": "met"})
        self.assertEqual(status, 200)
        eva = next(p for p in people_view["people"] if p["id"] == "eva")
        self.assertEqual((eva["note"], eva["status"]), ("Templates for everything.", "met"))
        self.assertEqual(self.call(opener, "PUT", "/api/people/eva", {"status": "boss"})[0], 422)

    def test_week_game_is_gone(self) -> None:
        opener = self.login()
        self.assertEqual(self.call(opener, "GET", "/api/weeks")[0], 404)
        self.assertEqual(self.call(opener, "POST", "/api/weeks/week-1/start")[0], 404)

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
