"""Leader accounts created by the admin and the admin's Leaders overview (route_leaders)."""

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

from leaderhub.accounts import AccountError, AccountStore  # noqa: E402
from leaderhub.config import Settings  # noqa: E402
from leaderhub.server import make_server  # noqa: E402


class AccountStoreTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp())
        self.store = AccountStore(self.tmp / "accounts.json")

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp)

    def test_create_and_verify_without_storing_the_password(self) -> None:
        self.store.create("jana", "Jana Nováková", "secret-123", reserved={"admin"})
        self.assertTrue(self.store.verify("jana", "secret-123"))
        self.assertFalse(self.store.verify("jana", "wrong-pass"))
        self.assertFalse(self.store.verify("nobody", "secret-123"))
        self.assertNotIn("secret-123", (self.tmp / "accounts.json").read_text(encoding="utf-8"))
        self.assertEqual(self.store.leaders()["jana"]["name"], "Jana Nováková")

    def test_rejects_bad_names_and_short_passwords(self) -> None:
        for user, password in (("admin", "secret-123"), ("Jana!", "secret-123"), ("ok", "short")):
            with self.assertRaises(AccountError):
                self.store.create(user, "", password, reserved={"admin"})
        self.store.create("ok", "", "secret-123", reserved=set())
        with self.assertRaises(AccountError):
            self.store.create("ok", "", "secret-123", reserved=set())

    def test_password_and_journey(self) -> None:
        self.store.create("jana", "", "secret-123", reserved=set())
        self.store.set_password("jana", "another-pass")
        self.assertTrue(self.store.verify("jana", "another-pass"))
        with self.assertRaises(AccountError):
            self.store.set_password("leader", "another-pass")  # .env logins are not stored here
        self.store.update("leader", journey="new-leader")
        self.assertEqual(self.store.assigned("leader"), "new-leader")
        self.store.update("leader", journey="")
        self.assertIsNone(self.store.assigned("leader"))


class LeadersApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = Path(tempfile.mkdtemp())
        (cls.tmp / "src" / "web").mkdir(parents=True)
        for name in ("game", "journeys", "challenges", "daily"):
            if (ROOT / "config" / name).is_dir():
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

    def login(self, username, password):
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        return opener, self.request(opener, "POST", "/api/login", {"username": username, "password": password})[0]

    def test_admin_oversees_and_personalises_leaders(self) -> None:
        leader, status = self.login("leader", "leader-pass")
        self.assertEqual(status, 200)
        self.assertIn(self.request(leader, "GET", "/api/admin/leaders")[0], (401, 403))

        admin, status = self.login("admin", "admin-pass")
        self.assertEqual(status, 200)
        status, data = self.request(admin, "GET", "/api/admin/leaders")
        self.assertEqual(status, 200)
        self.assertEqual([r["user"] for r in data["leaders"]], ["leader"])  # the admin is not a leader

        # a new account
        status, report = self.request(admin, "POST", "/api/admin/leaders", {"user": "jana", "name": "Jana N.", "password": "secret-123"})
        self.assertEqual((status, report["name"]), (201, "Jana N."))
        self.assertEqual(self.request(admin, "POST", "/api/admin/leaders", {"user": "jana", "password": "secret-123"})[0], 422)
        self.assertEqual(self.request(admin, "POST", "/api/admin/leaders", {"user": "admin", "password": "secret-123"})[0], 422)
        jana, status = self.login("jana", "secret-123")
        self.assertEqual(status, 200)
        self.assertEqual(self.login("jana", "wrong-pass")[1], 401)

        # personalise the journey
        journey = data["journeys"][0]["id"]
        status, detail = self.request(admin, "PUT", "/api/admin/leaders/jana",
                                      {"journey": journey, "experience": "experienced", "priorities": ["unknown"]})
        self.assertEqual(status, 200)
        self.assertEqual((detail["assigned"], detail["profile"]["experience"], detail["profile"]["priorities"]),
                         (journey, "experienced", []))
        self.assertIn("levels", detail)
        self.assertEqual(self.request(jana, "GET", "/api/session")[1]["journey"], journey)
        self.assertEqual(self.request(admin, "PUT", "/api/admin/leaders/jana", {"journey": "no-such-journey"})[0], 404)

        # passwords
        self.assertEqual(self.request(admin, "POST", "/api/admin/leaders/jana/password", {"password": "new-pass-123"})[0], 200)
        self.assertEqual(self.login("jana", "new-pass-123")[1], 200)
        self.assertEqual(self.request(admin, "POST", "/api/admin/leaders/leader/password", {"password": "new-pass-123"})[0], 422)
        self.assertEqual(self.request(admin, "GET", "/api/admin/leaders/nobody")[0], 404)


if __name__ == "__main__":
    unittest.main()
