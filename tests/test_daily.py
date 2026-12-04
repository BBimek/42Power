"""Tests for the Daily Four puzzle: content, rotation, guessing, streaks, leaderboard and the API. Synthetic data only."""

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

from leaderhub import daily  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.server import App, make_server  # noqa: E402

PUZZLES = daily.load_puzzles(ROOT / "config" / "daily")
DAY = date(2026, 3, 10)
NOW = "2026-03-10T08:00:00+00:00"
LATER = "2026-03-10T08:02:05+00:00"


def tiles_by_group(puzzle):
    groups = {}
    for tile in daily._tiles(puzzle):
        groups.setdefault(tile["group"], []).append(tile["id"])
    return groups


class ContentTest(unittest.TestCase):
    def test_puzzles_are_valid(self) -> None:
        self.assertGreaterEqual(len(PUZZLES), 7, "at least a week of puzzles")
        self.assertEqual(daily.validate(PUZZLES), [])

    def test_broken_puzzle_is_reported(self) -> None:
        broken = json.loads(json.dumps(PUZZLES[0]))
        broken["groups"][0]["items"][0] = broken["groups"][1]["items"][0]
        broken["groups"][1]["level"] = 1
        self.assertEqual(len(daily.validate([broken])), 3)  # the duplicate in both languages, and the levels

    def test_everyone_gets_the_same_puzzle_and_it_changes_daily(self) -> None:
        self.assertEqual(daily.number_for(date(2026, 1, 1)), 1)
        self.assertIs(daily.puzzle_for(PUZZLES, DAY), daily.puzzle_for(PUZZLES, DAY))
        self.assertIsNot(daily.puzzle_for(PUZZLES, DAY), daily.puzzle_for(PUZZLES, date(2026, 3, 11)))


class PlayTest(unittest.TestCase):
    def setUp(self) -> None:
        self.puzzle = PUZZLES[0]
        self.groups = tiles_by_group(self.puzzle)
        self.player = {"user": "leader"}
        self.entry = daily.entry_for(self.player, self.puzzle, DAY, NOW)

    def test_the_view_does_not_give_the_groups_away(self) -> None:
        state = daily.view(self.puzzle, DAY, self.entry, 0)
        self.assertEqual(len(state["tiles"]), 16)
        self.assertEqual(state["found"], [])
        self.assertTrue(all(set(t) == {"id", "text"} for t in state["tiles"]))
        mixed = [self.groups[0][0], self.groups[1][0], self.groups[2][0], self.groups[3][0]]
        daily.guess(self.puzzle, self.entry, mixed, NOW)
        self.assertEqual(daily.view(self.puzzle, DAY, self.entry, 0)["rows"], [])  # colours only at the end

    def test_correct_one_away_wrong_and_repeat(self) -> None:
        self.assertEqual(daily.guess(self.puzzle, self.entry, self.groups[2], NOW), "correct")
        one_away = self.groups[0][:3] + [self.groups[1][0]]
        self.assertEqual(daily.guess(self.puzzle, self.entry, one_away, NOW), "one_away")
        self.assertEqual(daily.guess(self.puzzle, self.entry, list(reversed(one_away)), NOW), "repeat")
        wrong = self.groups[0][:2] + self.groups[1][:2]
        self.assertEqual(daily.guess(self.puzzle, self.entry, wrong, NOW), "wrong")
        self.assertEqual(self.entry["mistakes"], 2)
        state = daily.view(self.puzzle, DAY, self.entry, 0)
        self.assertEqual((len(state["tiles"]), len(state["found"])), (12, 1))
        self.assertEqual(state["found"][0]["why"], self.puzzle["groups"][2]["why"])
        with self.assertRaises(daily.DailyError):
            daily.guess(self.puzzle, self.entry, self.groups[2], NOW)  # already found
        with self.assertRaises(daily.DailyError):
            daily.guess(self.puzzle, self.entry, self.groups[0][:3], NOW)

    def test_four_mistakes_end_the_day_and_show_every_group(self) -> None:
        a, b, c, d = (self.groups[g] for g in range(4))
        for guess in ([a[0], a[1], b[0], b[1]], [a[0], a[2], b[0], b[2]], [a[0], a[3], b[0], b[3]], [c[0], c[1], d[0], d[1]]):
            daily.guess(self.puzzle, self.entry, guess, LATER)
        state = daily.view(self.puzzle, DAY, self.entry, 0)
        self.assertEqual((state["done"], state["won"], len(state["found"]), state["tiles"]), (True, False, 4, []))
        self.assertTrue(all(not g["solved"] for g in state["found"]))
        with self.assertRaises(daily.DailyError):
            daily.guess(self.puzzle, self.entry, a, LATER)

    def test_solving_records_time_streak_and_leaderboard(self) -> None:
        for g in range(4):
            daily.guess(self.puzzle, self.entry, self.groups[g], LATER)
        state = daily.view(self.puzzle, DAY, self.entry, daily.streak(self.player, DAY))
        self.assertEqual((state["won"], state["seconds"], state["streak"], len(state["rows"])), (True, 125, 1, 4))
        # yesterday solved too: a streak of two
        self.player["daily"]["2026-03-09"] = {"puzzle": "x", "found": [0, 1, 2, 3], "mistakes": 0, "finished": NOW, "started": NOW}
        self.assertEqual(daily.streak(self.player, DAY), 2)

        slow = {"user": "anna", "daily": {DAY.isoformat(): {**self.entry, "mistakes": 3}}}
        lost = {"user": "ben", "daily": {DAY.isoformat(): {**self.entry, "found": [0], "mistakes": 4}}}
        busy = {"user": "cyril", "daily": {DAY.isoformat(): {**self.entry, "finished": None}}}
        board = daily.leaderboard([lost, slow, self.player, busy], DAY, "leader")
        self.assertEqual([r["user"] for r in board["rows"]], ["leader", "anna", "ben"])
        self.assertTrue(board["rows"][0]["me"])


class DailyApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        (cls.tmp / "src" / "web").mkdir(parents=True)
        (cls.tmp / "config" / "journeys").mkdir(parents=True)
        for name in ("game", "daily"):
            shutil.copytree(ROOT / "config" / name, cls.tmp / "config" / name)
        cls.settings = Settings(root=cls.tmp, admin_user="admin", admin_password="admin-pass", demo_user="leader",
                                demo_password="leader-pass", llm_api_key="changeme", llm_model="claude-test",
                                using_example_env=False)
        cls.original_today = App.today
        App.today = staticmethod(lambda: DAY)
        cls.server = make_server(cls.settings, "127.0.0.1", 0)
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls) -> None:
        App.today = cls.original_today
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

    def test_play_todays_puzzle(self) -> None:
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.request(opener, "GET", "/api/daily")[0], 401)
        self.assertEqual(self.request(opener, "POST", "/api/login", {"username": "leader", "password": "leader-pass"})[0], 200)

        status, summary = self.request(opener, "GET", "/api/daily/summary")
        self.assertEqual((status, summary["started"], summary["number"]), (200, False, daily.number_for(DAY)))
        self.assertEqual(self.request(opener, "GET", "/api/daily/summary")[1]["started"], False)  # looking doesn't start the clock

        status, state = self.request(opener, "GET", "/api/daily")
        self.assertEqual((status, len(state["tiles"]), state["mistakes"]), (200, 16, 0))
        puzzle = daily.puzzle_for(PUZZLES, DAY)
        groups = tiles_by_group(puzzle)
        status, state = self.request(opener, "POST", "/api/daily/guess", {"tiles": groups[1]})
        self.assertEqual((status, state["result"], len(state["found"])), (200, "correct", 1))
        self.assertIsNone(state["found"][0]["search"])  # the test library is empty: no dead "read more" links
        self.assertEqual(self.request(opener, "POST", "/api/daily/guess", {"tiles": ["nope"] * 4})[0], 422)
        for g in (0, 2, 3):
            status, state = self.request(opener, "POST", "/api/daily/guess", {"tiles": groups[g]})
        self.assertEqual((state["done"], state["won"], state["streak"]), (True, True, 1))

        status, board = self.request(opener, "GET", "/api/daily/leaderboard")
        self.assertEqual((status, [r["user"] for r in board["rows"]], board["rows"][0]["me"]), (200, ["leader"], True))
        self.assertEqual(self.request(opener, "GET", "/api/daily/summary")[1]["finished_today"], 1)
        self.assertEqual(self.request(opener, "GET", "/api/daily/nope")[0], 404)


if __name__ == "__main__":
    unittest.main()
