"""Leader accounts created by the admin, and the journey each leader is assigned.

Stored in data/state/accounts.json (not in git). Passwords are never stored: only a PBKDF2 hash with a
random salt. The admin and demo logins from .env stay as they are; the demo leader can also get an assigned
journey here.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .store import safe_id, write_json_atomic

ITERATIONS = 200_000
MIN_PASSWORD = 8


class AccountError(ValueError):
    pass


def _hash(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), ITERATIONS).hex()


class AccountStore:
    def __init__(self, path: Path) -> None:
        self.path = path
        self._lock = threading.Lock()

    def _load(self) -> dict[str, Any]:
        data = json.loads(self.path.read_text(encoding="utf-8")) if self.path.is_file() else {}
        data.setdefault("leaders", {})
        data.setdefault("assigned", {})  # user id -> journey id (also for the .env demo leader)
        return data

    def leaders(self) -> dict[str, dict[str, Any]]:
        """Leader accounts without password data: {id: {name, created}}."""
        return {uid: {"name": r.get("name") or uid, "created": r.get("created")} for uid, r in self._load()["leaders"].items()}

    def assigned(self, user: str) -> str | None:
        return self._load()["assigned"].get(user)

    def verify(self, username: str, password: str) -> bool:
        record = self._load()["leaders"].get(username)
        if not record:
            _hash(str(password), "00" * 16)  # same work for unknown names
            return False
        return hmac.compare_digest(record["hash"], _hash(str(password), record["salt"]))

    def create(self, user_id: str, name: str, password: str, reserved: set[str]) -> None:
        try:
            uid = safe_id(user_id)
        except ValueError:
            raise AccountError("Use lowercase letters, digits, '-' or '_' for the username.") from None
        if uid != user_id or uid in reserved:
            raise AccountError("This username is not available.")
        self._check_password(password)
        with self._lock:
            data = self._load()
            if uid in data["leaders"]:
                raise AccountError("This username is already taken.")
            salt = secrets.token_hex(16)
            data["leaders"][uid] = {"name": str(name).strip()[:80] or uid, "salt": salt, "hash": _hash(password, salt),
                                    "created": datetime.now(timezone.utc).isoformat(timespec="seconds")}
            write_json_atomic(self.path, data)

    def set_password(self, user_id: str, password: str) -> None:
        self._check_password(password)
        with self._lock:
            data = self._load()
            if user_id not in data["leaders"]:
                raise AccountError("Only accounts created here can get a new password. The .env logins are set in .env.")
            salt = secrets.token_hex(16)
            data["leaders"][user_id].update(salt=salt, hash=_hash(password, salt))
            write_json_atomic(self.path, data)

    def update(self, user_id: str, name: str | None = None, journey: str | None = None) -> None:
        with self._lock:
            data = self._load()
            if name is not None and user_id in data["leaders"]:
                data["leaders"][user_id]["name"] = str(name).strip()[:80] or user_id
            if journey is not None:
                if journey:
                    data["assigned"][user_id] = journey
                else:
                    data["assigned"].pop(user_id, None)
            write_json_atomic(self.path, data)

    @staticmethod
    def _check_password(password: Any) -> None:
        if not isinstance(password, str) or len(password) < MIN_PASSWORD:
            raise AccountError(f"The password needs at least {MIN_PASSWORD} characters.")
