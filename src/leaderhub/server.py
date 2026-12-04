"""HTTP server: static frontend, JSON API and media streaming. Standard library only."""

from __future__ import annotations

import hmac
import json
import logging
import mimetypes
import re
import secrets
import threading
import time
import unicodedata
from datetime import date, datetime, timezone
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, quote, unquote, urlsplit

from . import academy, assistant, challenges, daily, duty, game, people, prototypes
from .accounts import AccountError, AccountStore
from .ai_jobs import AiUpgrader
from .uploads import MAX_UPLOAD_BYTES, SUPPORTED_EXTENSIONS, UploadError, UploadManager
from .config import Settings, load_settings
from .store import DocumentIndex, JourneyStore, PlayerStore, ProgressStore, safe_id

LOGGER = logging.getLogger("leaderhub")
SESSION_COOKIE = "leaderhub_session"
SESSION_TTL = 12 * 3600
MAX_BODY = 1_000_000
MAX_FEEDBACK = 200
ASSISTANT_COOLDOWN = 2.0
LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}
# Teammates' static prototypes run in a sandbox: scripts work, but no access to our cookies or API.
PROTOTYPE_CSP = ("sandbox allow-scripts allow-popups allow-forms; default-src 'self'; img-src 'self' data:; "
                 "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; "
                 "script-src 'self' 'unsafe-inline'")
# Raw files of these types could run script in our origin, so they are downloaded, not shown.
UNSAFE_MEDIA_TYPES = {"text/html", "application/xhtml+xml", "image/svg+xml", "text/xml", "application/xml"}
PROCESSED_FILES = {"documents.json", "filters.json", "manifest.json"}
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": ("default-src 'self'; img-src 'self' data:; media-src 'self'; "
                                "style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'"),
}
# The game in web/academy/ is shown in a frame (#/academy), so only Leader Hub itself may frame it.
GAME_FRAME_HEADERS = {
    "X-Frame-Options": "SAMEORIGIN",
    "Content-Security-Policy": ("default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
                                "script-src 'self'; frame-ancestors 'self'"),
}


class ApiError(Exception):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


class App:
    """Shared state for all requests."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.journeys = JourneyStore(settings.journeys_dir, settings.state_dir / "journeys")
        self.progress = ProgressStore(settings.state_dir / "progress")
        self.players = PlayerStore(settings.state_dir / "players")
        self.accounts = AccountStore(settings.state_dir / "accounts.json")
        self._content: tuple[tuple, dict[str, Any]] | None = None
        self._challenges: tuple[tuple, list[dict[str, Any]]] | None = None
        self._daily: tuple[Any, list[dict[str, Any]]] | None = None
        self.documents = DocumentIndex(settings.processed_dir, settings.raw_dir, settings.uploads_dir)
        self.sessions: dict[str, dict[str, Any]] = {}
        self._session_lock = threading.Lock()
        self._progress_lock = threading.Lock()
        self._assistant_calls: dict[str, float] = {}
        categories_path = settings.categories_path
        self.categories = json.loads(categories_path.read_text(encoding="utf-8")).get("categories", []) \
            if categories_path.is_file() else []
        classifier = (lambda text, cats: assistant.classify_topics(settings, text, cats)) \
            if settings.llm_enabled else None
        enricher = (lambda material, cats: assistant.enrich_document(settings, material, cats))             if settings.llm_enabled else None
        self.uploads = UploadManager(settings, lambda: self.categories, classifier, enricher)
        # Admins can redo documents with AI one by one; each finished document triggers a re-index.
        self.ai = AiUpgrader(settings, self.documents, lambda: self.categories, self.uploads.schedule,
                             lambda: self.uploads.busy)

    # ---------------------------------------------------------------- auth
    def users(self) -> dict[str, tuple[str, str]]:
        s = self.settings
        return {s.admin_user: (s.admin_password, "admin"), s.demo_user: (s.demo_password, "leader")}

    def login(self, username: str, password: str) -> tuple[str, dict[str, Any]]:
        record = self.users().get(username)
        try:
            user_id = safe_id(username)
        except ValueError:
            user_id = ""
        if not record and user_id == username and self.accounts.verify(user_id, str(password)):
            record = (str(password), "leader")  # an account created by the admin
        if not record or not user_id or not hmac.compare_digest(record[0].encode(), str(password).encode()):
            time.sleep(0.5)  # slow down guessing
            raise ApiError(HTTPStatus.UNAUTHORIZED, "Wrong username or password.")
        token = secrets.token_urlsafe(32)
        session = {"user": user_id, "role": record[1], "expires": time.time() + SESSION_TTL}
        with self._session_lock:
            self.sessions[token] = session
        return token, session

    def session(self, token: str | None) -> dict[str, Any] | None:
        if not token:
            return None
        with self._session_lock:
            session = self.sessions.get(token)
            if session and session["expires"] < time.time():
                del self.sessions[token]
                return None
            return session

    def logout(self, token: str | None) -> None:
        with self._session_lock:
            self.sessions.pop(token or "", None)

    def assistant_allowed(self, user: str) -> bool:
        """Allow one assistant question per user every ASSISTANT_COOLDOWN seconds."""
        now = time.monotonic()
        with self._session_lock:
            if now - self._assistant_calls.get(user, -ASSISTANT_COOLDOWN) < ASSISTANT_COOLDOWN:
                return False
            self._assistant_calls[user] = now
            return True

    # ---------------------------------------------------------------- open challenges
    def daily_content(self) -> list[dict[str, Any]]:
        """config/daily, reloaded when a file changes."""
        folder = self.settings.daily_dir
        stamp = tuple((str(p), p.stat().st_mtime) for p in sorted(folder.glob("*.json"))) if folder.is_dir() else ()
        if not self._daily or self._daily[0] != stamp:
            self._daily = (stamp, daily.load_puzzles(folder))
        return self._daily[1]

    @staticmethod
    def today() -> date:
        """The puzzle day (server local date)."""
        return date.today()

    def challenge_content(self) -> list[dict[str, Any]]:
        """config/challenges, reloaded when a file changes."""
        folder = self.settings.challenges_dir
        stamp = tuple((str(p), p.stat().st_mtime) for p in sorted(folder.glob("*.json"))) if folder.is_dir() else ()
        if not self._challenges or self._challenges[0] != stamp:
            self._challenges = (stamp, challenges.load_content(folder))
        return self._challenges[1]

    def shift_challenges(self) -> set[str]:
        """Challenges that Leader on Duty levels open as major conflicts. They can be played in a shift
        before they are unlocked on the Challenges page."""
        return duty.challenge_ids(self.settings.duty_dir)

    def people_by_id(self) -> dict[str, dict[str, Any]]:
        """Everyone a challenge can mention or the player can pin: My people and the company directory."""
        content = self.game_content()
        return {p["id"]: p for p in content.get("directory", []) + content["people"]}

    def library_has(self, query: str) -> bool:
        """True when a library search for this text finds something (the same fields web/js/library.js searches)."""
        needle = query.casefold()
        for doc in self.documents.all():
            source = doc.get("source") or {}
            parts = [doc.get("title"), doc.get("summary"), *(doc.get("title_i18n") or {}).values(),
                     *(doc.get("summary_i18n") or {}).values(), *(doc.get("questions") or []), doc.get("text"),
                     source.get("filename"), source.get("relative_path"), *(doc.get("tags") or []),
                     *(doc.get("categories") or []), *[w for ws in (doc.get("matched_keywords") or {}).values() for w in ws]]
            if needle in " ".join(str(p) for p in parts if p).casefold():
                return True
        return False

    def describe(self, token: str) -> dict[str, Any] | None:
        """A document or person from a challenge item ("doc:..." or "person:..."), for links in the verdict."""
        kind, _, item_id = token.partition(":")
        if kind == "doc":
            doc = self.documents.by_id(item_id)
            if not doc:
                return None
            title = doc.get("title_i18n") or {"cs": doc.get("title", item_id), "en": doc.get("title", item_id)}
            return {"kind": "doc", "id": item_id, "title": title, "href": f"#/library/{quote(item_id)}"}
        if kind == "person":
            person = self.people_by_id().get(item_id)
            if not person:
                return None
            return {"kind": "person", "id": item_id, "name": person.get("name"), "role": person.get("role"), "href": "#/people"}
        return None

    # ---------------------------------------------------------------- My people and Drive through time
    def game_content(self) -> dict[str, Any]:
        """config/game, reloaded when a file changes (admins may edit the JSON)."""
        folder = self.settings.game_dir
        stamp = tuple((str(p), p.stat().st_mtime) for p in sorted(folder.rglob("*.json"))) if folder.is_dir() else ()
        if not self._content or self._content[0] != stamp:
            self._content = (stamp, people.load_content(folder))
        return self._content[1]

    # ---------------------------------------------------------------- journeys
    def journey_payload(self, journey_id: str, include_answers: bool = False) -> dict[str, Any]:
        journey = self.get_journey(journey_id)
        documents = {}
        for _, _, mission in game.iter_missions(journey):
            for step in mission.get("steps", []):
                if not include_answers:
                    strip_answers(step)
                for name in step.get("sources", []):
                    doc = self.documents.by_file_name(name)
                    if doc:
                        documents[name] = self.documents.public(doc)
        journey["documents"] = documents
        journey["ranks"] = game.RANKS
        return journey

    def get_journey(self, journey_id: str) -> dict[str, Any]:
        try:
            return self.journeys.get(journey_id)
        except (KeyError, ValueError):
            raise ApiError(HTTPStatus.NOT_FOUND, "Journey not found.") from None

    # ---------------------------------------------------------------- leaders (admin oversight)
    def leader_ids(self) -> dict[str, str]:
        """Every leader login: the .env demo leader and the accounts created by the admin. {id: name}"""
        ids = {self.settings.demo_user: self.settings.demo_user}
        ids.update({uid: r["name"] for uid, r in self.accounts.leaders().items()})
        ids.pop(self.settings.admin_user, None)
        return ids

    def leader_journey(self, user: str) -> str:
        """The assigned journey, else the default one (as the app picks it)."""
        assigned = self.accounts.assigned(user)
        ids = [j["id"] for j in self.journeys.list()]
        if assigned in ids:
            return assigned
        return "new-leader" if "new-leader" in ids else (ids[0] if ids else "")

    def leader_report(self, user: str, name: str, detail: bool = False) -> dict[str, Any]:
        today = date.today()
        journey_id = self.leader_journey(user)
        report: dict[str, Any] = {"user": user, "name": name, "journey": journey_id,
                                  "assigned": self.accounts.assigned(user), "account": user != self.settings.demo_user}
        if journey_id:
            journey = self.get_journey(journey_id)
            progress = self.progress.get(user, journey_id)
            info = game.summary(journey, progress, today)
            days = progress.get("activity_days", [])
            report.update(xp=info["xp"], missions_done=info["missions_done"], missions_total=info["missions_total"],
                          badges=len(info["badges"]), streak=info["streak"], profile=info["profile"],
                          last_active=days[-1] if days else None, journey_title=journey.get("title"))
            if detail:
                titles = {m["id"]: (m.get("title"), lv.get("title")) for _, lv, m in game.iter_missions(journey)}
                report["levels"] = [{"id": lv["id"], "unlocked": lv["unlocked"], "completed": lv["completed"],
                                     "missions": [{**m, "title": titles.get(m["id"], (None, None))[0]} for m in lv["missions"]]}
                                    for lv in info["levels"]]
                report["level_titles"] = {lv["id"]: lv.get("title") for lv in journey.get("levels", [])}
        player = self.players.get(user)
        ch = challenges.list_view(self.challenge_content(), player, self.settings.llm_enabled)
        report["challenges"] = {"done": ch["done"], "stars": ch["stars"], "max_stars": ch["max_stars"]}
        entry = player.get("daily", {}).get(today.isoformat()) or {}
        report["daily"] = {"streak": daily.streak(player, today), "today": "won" if entry.get("finished") and len(entry.get("found", [])) == 4
                           else "lost" if entry.get("finished") else "playing" if entry else None}
        report["people"] = len(player.get("people", {}))
        if detail:
            report["challenge_list"] = [{"title": c["title"], "icon": c["icon"], "stars": c["stars"], "attempts": c["attempts"]}
                                        for c in ch["challenges"]]
            report["daily_days"] = [{"date": d, "won": len(e.get("found", [])) == 4, "mistakes": e.get("mistakes", 0)}
                                    for d, e in sorted(player.get("daily", {}).items())[-14:] if e.get("finished")]
        return report

    def clean_profile(self, body: dict[str, Any]) -> dict[str, Any]:
        experience = body.get("experience")
        if not isinstance(experience, str) or experience not in game.EXPERIENCE_LEVELS:
            raise ApiError(HTTPStatus.BAD_REQUEST, "Choose your leadership experience.")
        known = {c["id"] for c in self.categories}
        raw_priorities = body.get("priorities", [])
        if not isinstance(raw_priorities, list):
            raise ApiError(HTTPStatus.BAD_REQUEST, "Priorities must be a list.")
        return {"experience": experience, "priorities": [p for p in raw_priorities if isinstance(p, str) and p in known][:5]}

    def stats(self, journey_id: str) -> dict[str, Any]:
        journey = self.get_journey(journey_id)
        today = date.today()
        users = []
        ratings: dict[str, list[int]] = {}
        all_progress = self.progress.all_for(journey_id)
        for progress in all_progress:
            info = game.summary(journey, progress, today)
            completed = sorted(progress["missions_completed"].values())
            users.append({"user": progress["user"], "xp": info["xp"], "missions_done": info["missions_done"],
                          "missions_total": info["missions_total"], "badges": len(info["badges"]),
                          "streak": info["streak"], "started_at": progress.get("started_at"),
                          "last_completed_at": completed[-1] if completed else None,
                          "experience": progress.get("profile", {}).get("experience")})
            for item in progress.get("feedback", []):
                ratings.setdefault(item["mission_id"], []).append(item["rating"])
        missions = []
        for _, _, mission in game.iter_missions(journey):
            done = sum(1 for p in all_progress if mission["id"] in p["missions_completed"])
            scores = ratings.get(mission["id"], [])
            missions.append({"id": mission["id"], "title": mission.get("title"), "completed_by": done,
                             "rating": round(sum(scores) / len(scores), 2) if scores else None,
                             "ratings": len(scores)})
        return {"users": users, "missions": missions}


def strip_answers(step: dict[str, Any]) -> None:
    """Remove answer keys so leaders cannot read them from the API. Feedback comes back after submitting."""
    step.pop("accepted_answers", None)
    questions = step.get("questions") if isinstance(step.get("questions"), list) else []
    for question in questions:
        if isinstance(question, dict):
            question.pop("correct", None)
            question.pop("explanation", None)
    choices = step.get("choices") if isinstance(step.get("choices"), list) else []
    for choice in choices:
        if isinstance(choice, dict):
            choice.pop("score", None)
            choice.pop("feedback", None)


class Handler(BaseHTTPRequestHandler):
    server_version = "LeaderHub/1.0"
    timeout = 30  # seconds; stops slow or stuck clients from holding a thread
    app: App  # set by make_server

    # ---------------------------------------------------------------- plumbing
    def log_message(self, fmt: str, *args: Any) -> None:
        LOGGER.info("%s %s", self.address_string(), fmt % args)

    def _send_headers(self, status: int, content_type: str, length: int, extra: dict[str, str] | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(length))
        for key, value in {**SECURITY_HEADERS, **(extra or {})}.items():
            self.send_header(key, value)
        self.end_headers()

    def send_json(self, payload: Any, status: int = HTTPStatus.OK, extra: dict[str, str] | None = None) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self._send_headers(status, "application/json; charset=utf-8", len(body),
                           {"Cache-Control": "no-store", **(extra or {})})
        if self.command != "HEAD":
            self.wfile.write(body)

    def content_length(self) -> int:
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if length < 0:
            self._body_consumed = True  # cannot be read safely; close the connection instead
            self.close_connection = True
            raise ApiError(HTTPStatus.BAD_REQUEST, "Invalid Content-Length.")
        return length

    def read_json(self) -> dict[str, Any]:
        if "application/json" not in self.headers.get("Content-Type", ""):
            raise ApiError(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, "Send JSON.")
        length = self.content_length()
        if length > MAX_BODY:
            raise ApiError(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "Request is too large.")
        self._body_consumed = True
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            raise ApiError(HTTPStatus.BAD_REQUEST, "Invalid JSON.") from None
        if not isinstance(payload, dict):
            raise ApiError(HTTPStatus.BAD_REQUEST, "Expected a JSON object.")
        return payload

    def read_upload(self) -> bytes:
        """Read a raw file body (Content-Type: application/octet-stream)."""
        if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/octet-stream":
            raise ApiError(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, "Send the file as application/octet-stream.")
        length = self.content_length()
        if length > MAX_UPLOAD_BYTES:
            self.close_connection = True
            raise ApiError(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "The file is larger than 50 MB.")
        self._body_consumed = True
        return self.rfile.read(length)

    def token(self) -> str | None:
        cookie = SimpleCookie(self.headers.get("Cookie", ""))
        return cookie[SESSION_COOKIE].value if SESSION_COOKIE in cookie else None

    def require_user(self, admin: bool = False) -> dict[str, Any]:
        session = self.app.session(self.token())
        if not session:
            raise ApiError(HTTPStatus.UNAUTHORIZED, "Please log in.")
        if admin and session["role"] != "admin":
            raise ApiError(HTTPStatus.FORBIDDEN, "Admin access required.")
        return session

    def do_HEAD(self) -> None:
        self.do_GET()

    def do_GET(self) -> None:
        self._dispatch("GET")

    def do_POST(self) -> None:
        self._dispatch("POST")

    def do_PUT(self) -> None:
        self._dispatch("PUT")

    def do_DELETE(self) -> None:
        self._dispatch("DELETE")

    def _drain_body(self) -> None:
        """Read an unread request body so the client is not reset when we reply early."""
        if getattr(self, "_body_consumed", False):
            return
        self._body_consumed = True
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if 0 < length <= MAX_BODY:
            self.rfile.read(length)
        elif length != 0:
            self.close_connection = True

    def _dispatch(self, method: str) -> None:
        self._body_consumed = False
        path = unquote(urlsplit(self.path).path)
        try:
            self.check_host()
            if path.startswith("/api/"):
                self.route_api(method, path)
            elif method in {"GET", "HEAD"}:
                self.route_static(path)
            else:
                raise ApiError(HTTPStatus.METHOD_NOT_ALLOWED, "Method not allowed.")
        except ApiError as error:
            self._drain_body()
            self.send_json({"error": error.message}, error.status)
        except ConnectionError:  # client went away (reset, aborted, broken pipe)
            pass
        except Exception:  # keep the server alive and do not leak details
            LOGGER.exception("Unhandled error for %s %s", method, path)
            self.send_json({"error": "Something went wrong."}, HTTPStatus.INTERNAL_SERVER_ERROR)

    def check_host(self) -> None:
        """Block DNS rebinding: when bound to loopback, accept only loopback Host headers."""
        allowed = getattr(self.server, "allowed_hosts", None)
        if not allowed:
            return
        host = self.headers.get("Host", "").strip().lower()
        if host not in allowed:
            raise ApiError(HTTPStatus.MISDIRECTED_REQUEST, "Unknown host.")

    # ---------------------------------------------------------------- static files
    def route_static(self, path: str) -> None:
        if path in {"/", "/web"}:
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", "/web/")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if path == "/web/library.html":  # the library moved into the app; keep old links working
            doc = parse_qs(urlsplit(self.path).query).get("doc", [""])[0]
            target = "/web/#/library" + (f"/{quote(doc, safe='')}" if re.fullmatch(r"[A-Za-z0-9_-]{1,64}", doc) else "")
            self.send_response(HTTPStatus.MOVED_PERMANENTLY)
            self.send_header("Location", target)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if path in {"/web/duty", "/web/duty/", "/web/duty/index.html"}:  # Leader on Duty is part of the app (#/duty)
            self.send_response(HTTPStatus.MOVED_PERMANENTLY)
            self.send_header("Location", "/web/#/duty")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if path.startswith("/web/"):
            relative = path[len("/web/"):] or "index.html"
            extra = GAME_FRAME_HEADERS if relative.startswith("academy/") else None
            return self.send_file(self.app.settings.web_dir, relative, cache="no-cache", extra=extra)
        if path.startswith("/data/processed/"):
            self.require_user()
            name = path.rsplit("/", 1)[-1]
            if name not in PROCESSED_FILES:
                raise ApiError(HTTPStatus.NOT_FOUND, "Not found.")
            return self.send_file(self.app.settings.processed_dir, name, cache="no-store")
        match = re.fullmatch(r"/prototypes/([a-z0-9][a-z0-9_-]{0,63})/(.+)", path)
        if match:
            self.require_user()
            if match.group(1) not in prototypes.static_prototype_ids(self.app.settings.prototypes_dir):
                raise ApiError(HTTPStatus.NOT_FOUND, "Not found.")
            if match.group(2).rsplit("/", 1)[-1] == "prototype.json":
                raise ApiError(HTTPStatus.NOT_FOUND, "Not found.")
            return self.send_file(self.app.settings.prototypes_dir / match.group(1), match.group(2),
                                  cache="no-cache", extra={"Content-Security-Policy": PROTOTYPE_CSP})
        match = re.fullmatch(r"/media/(doc_[0-9a-f]{16})", path)
        if match:
            self.require_user()
            doc = self.app.documents.by_id(match.group(1))
            raw = self.app.documents.raw_path(doc) if doc else None
            if not raw:
                raise ApiError(HTTPStatus.NOT_FOUND, "File not found.")
            download = parse_qs(urlsplit(self.path).query).get("download") == ["1"]
            return self.send_media(raw, download=download)
        raise ApiError(HTTPStatus.NOT_FOUND, "Not found.")

    def send_file(self, base: Path, relative: str, cache: str, extra: dict[str, str] | None = None) -> None:
        base = base.resolve()
        target = (base / relative).resolve()
        if target.is_dir():
            target = target / "index.html"
        if base not in target.parents or not target.is_file():
            raise ApiError(HTTPStatus.NOT_FOUND, "Not found.")
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if content_type.startswith("text/") or content_type in {"application/javascript", "application/json"}:
            content_type += "; charset=utf-8"
        data = target.read_bytes()
        self._send_headers(HTTPStatus.OK, content_type, len(data), {"Cache-Control": cache, **(extra or {})})
        if self.command != "HEAD":
            self.wfile.write(data)

    def send_media(self, path: Path, download: bool = False) -> None:
        """Stream a raw file with HTTP Range support so video seeking works.

        Files open in the browser when it can show them (PDF, video, audio, images, text).
        ?download=1 asks for a download. Both keep the original file name.
        """
        size = path.stat().st_size
        content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        start, end, status = 0, size - 1, HTTPStatus.OK
        match = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", "").strip())
        if match and size:
            first, last = match.groups()
            if first:
                start, end = int(first), min(int(last), size - 1) if last else size - 1
            elif last:
                start = max(size - int(last), 0)
            if start > end or start >= size:
                self._send_headers(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE, "text/plain", 0,
                                   {"Content-Range": f"bytes */{size}"})
                return
            status = HTTPStatus.PARTIAL_CONTENT
        length = end - start + 1 if size else 0
        name = quote(path.name, safe="")
        ascii_name = unicodedata.normalize("NFKD", path.name).encode("ascii", "ignore").decode().replace('"', "'")
        disposition = "attachment" if download or content_type in UNSAFE_MEDIA_TYPES else "inline"
        extra = {"Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600",
                 "Content-Disposition": f"{disposition}; filename=\"{ascii_name}\"; filename*=UTF-8''{name}"}
        if content_type in UNSAFE_MEDIA_TYPES:
            extra["Content-Security-Policy"] = "sandbox"
        if status == HTTPStatus.PARTIAL_CONTENT:
            extra["Content-Range"] = f"bytes {start}-{end}/{size}"
        self._send_headers(status, content_type, length, extra)
        if self.command == "HEAD":
            return
        with path.open("rb") as handle:
            handle.seek(start)
            remaining = length
            while remaining > 0:
                chunk = handle.read(min(256 * 1024, remaining))
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)

    # ---------------------------------------------------------------- API
    def route_api(self, method: str, path: str) -> None:
        app = self.app
        parts = [p for p in path.split("/")[2:] if p]

        if parts == ["login"] and method == "POST":
            body = self.read_json()
            token, session = app.login(str(body.get("username", "")).strip(), body.get("password", ""))
            cookie = f"{SESSION_COOKIE}={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age={SESSION_TTL}"
            return self.send_json({"user": session["user"], "role": session["role"]}, extra={"Set-Cookie": cookie})
        if parts == ["logout"] and method == "POST":
            app.logout(self.token())
            return self.send_json({"ok": True}, extra={"Set-Cookie": f"{SESSION_COOKIE}=; Max-Age=0; Path=/"})
        if parts == ["session"] and method == "GET":
            session = self.require_user()
            return self.send_json({"user": session["user"], "role": session["role"],
                                   "journey": app.accounts.assigned(session["user"]),
                                   "assistant_mode": "ai" if app.settings.llm_enabled else "search",
                                   "documents_available": app.documents.available})

        session = self.require_user()
        user = session["user"]

        if parts == ["categories"] and method == "GET":
            return self.send_json([{"id": c["id"], "name": {"en": c.get("name"), "cs": c.get("name_cs") or c.get("name")}}
                                   for c in app.categories])
        if parts == ["journeys"] and method == "GET":
            return self.send_json(app.journeys.list())
        if parts == ["assistant"] and method == "POST":
            body = self.read_json()
            if not app.assistant_allowed(user):
                raise ApiError(HTTPStatus.TOO_MANY_REQUESTS, "Please wait a moment before asking again.")
            try:
                return self.send_json(assistant.answer(app.settings, app.documents, body.get("question", ""),
                                                       body.get("language", "en"), body.get("history")))
            except ValueError as error:
                raise ApiError(HTTPStatus.BAD_REQUEST, str(error)) from None
        if parts == ["prototypes"] and method == "GET":
            return self.send_json(prototypes.list_prototypes(app.settings.prototypes_dir))
        if parts == ["documents"] and method == "GET":
            return self.send_json([app.documents.public(d) for d in app.documents.all()])
        if parts[:2] == ["library", "uploads"]:
            return self.route_uploads(method, parts[2:], session)
        if parts[:2] == ["library", "ai"]:
            return self.route_library_ai(method, parts[2:])
        if parts and parts[0] == "duty":
            return self.route_duty(method, parts[1:], session)
        if parts and parts[0] == "academy":
            return self.route_academy(method, parts[1:], session)
        if parts and parts[0] in {"people", "directory", "history"}:
            return self.route_game(method, parts, user)
        if parts and parts[0] == "challenges":
            return self.route_challenges(method, parts[1:], user)
        if parts and parts[0] == "daily":
            return self.route_daily(method, parts[1:], user)

        if len(parts) >= 2 and parts[0] == "journeys":
            journey_id = parts[1]
            rest = parts[2:]
            if not rest and method == "GET":
                return self.send_json(app.journey_payload(journey_id, include_answers=session["role"] == "admin"))
            journey = app.get_journey(journey_id)
            today = date.today()
            now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
            body = self.read_json() if method in {"POST", "PUT"} else {}  # read before taking the lock
            with app._progress_lock:
                progress = app.progress.get(user, journey_id)
                if rest == ["progress"] and method == "GET":
                    return self.send_json(game.summary(journey, progress, today))
                if rest == ["profile"] and method == "PUT":
                    progress["profile"] = app.clean_profile(body)
                    app.progress.save(progress)
                    return self.send_json(game.summary(journey, progress, today))
                if rest == ["steps"] and method == "POST":
                    if not progress.get("profile"):
                        raise ApiError(HTTPStatus.CONFLICT, "Set up your profile first.")
                    try:
                        outcome = game.complete_step(journey, progress, str(body.get("mission_id")),
                                                     str(body.get("step_id")), body.get("submission") or {},
                                                     now_iso, today)
                    except game.UnknownStepError as error:
                        raise ApiError(HTTPStatus.NOT_FOUND, str(error)) from None
                    except game.StepError as error:
                        raise ApiError(HTTPStatus.UNPROCESSABLE_ENTITY, str(error)) from None
                    app.progress.save(progress)
                    return self.send_json({**outcome, "summary": game.summary(journey, progress, today)})
                if rest == ["feedback"] and method == "POST":
                    rating = body.get("rating")
                    if not game.is_int(rating) or not 1 <= rating <= 5:
                        raise ApiError(HTTPStatus.BAD_REQUEST, "Rating must be 1-5.")
                    mission_id = str(body.get("mission_id"))[:64]
                    # one rating per mission; a new rating replaces the old one
                    feedback = [f for f in progress.get("feedback", []) if f.get("mission_id") != mission_id]
                    feedback.append({"mission_id": mission_id, "rating": rating,
                                     "comment": str(body.get("comment", ""))[:1000], "at": now_iso})
                    progress["feedback"] = feedback[-MAX_FEEDBACK:]
                    app.progress.save(progress)
                    return self.send_json({"ok": True})
                if rest == ["progress"] and method == "DELETE":
                    app.progress.reset(user, journey_id)
                    return self.send_json(game.summary(journey, game.new_progress(user, journey_id), today))

        if parts and parts[0] == "admin":
            self.require_user(admin=True)
            return self.route_admin(method, parts[1:])

        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown API endpoint.")

    def route_duty(self, method: str, parts: list[str], session: dict[str, Any]) -> None:
        """Leader on Duty: content files (admins can edit them) and the player's progress."""
        app = self.app
        duty_dir = app.settings.duty_dir
        try:
            if parts and parts[0] == "content" and len(parts) >= 2:
                relative = "/".join(parts[1:])
                if method == "GET":
                    duty.content_file(duty_dir, relative)
                    return self.send_file(duty_dir, relative, cache="no-cache")
                if method == "PUT":
                    if session["role"] != "admin":
                        raise ApiError(HTTPStatus.FORBIDDEN, "Admin access required.")
                    path, text = duty.save_content(duty_dir, relative, self.read_json())
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_text(text, encoding="utf-8")
                    return self.send_json({"ok": True})
            if parts in (["progress"], ["summary"]):
                body = self.read_json() if method == "PUT" and parts == ["progress"] else None
                with app._progress_lock:
                    player = app.players.get(session["user"])
                    if body is not None:
                        player["duty"] = duty.clean_progress(body)
                        app.players.save(player)
                    progress = duty.clean_progress(player.get("duty"))
                if parts == ["summary"] and method == "GET":
                    return self.send_json(duty.summary(duty_dir, progress))
                if method in {"GET", "PUT"} and parts == ["progress"]:
                    return self.send_json(progress)
        except duty.DutyError as error:
            raise ApiError(HTTPStatus.NOT_FOUND, str(error)) from None
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown game endpoint.")

    def route_academy(self, method: str, parts: list[str], session: dict[str, Any]) -> None:
        """Škoda Training Academy: the player's progress and the AI coach (Claude, key kept on the server)."""
        app = self.app
        user = session["user"]
        try:
            if parts == ["coach"] and method == "POST":
                body = self.read_json()
                if not app.settings.llm_enabled:
                    raise ApiError(HTTPStatus.SERVICE_UNAVAILABLE, "The AI coach is off: LLM_API_KEY is not set.")
                if not app.assistant_allowed(user):
                    raise ApiError(HTTPStatus.TOO_MANY_REQUESTS, "Please wait a moment before asking again.")
                content = academy.coach(app.settings, body.get("prompt"), body.get("kind", "text"))
                if content is None:
                    raise ApiError(HTTPStatus.BAD_GATEWAY, "The AI coach is not available right now.")
                return self.send_json({"content": content})
            if parts in (["progress"], ["summary"]) and method in {"GET", "PUT"}:
                body = self.read_json() if method == "PUT" and parts == ["progress"] else None
                with app._progress_lock:
                    player = app.players.get(user)
                    if body is not None:
                        player["academy"] = academy.clean_progress(body)
                        app.players.save(player)
                    progress = academy.clean_progress(player.get("academy"))
                if parts == ["summary"] and method == "GET":
                    return self.send_json(academy.summary(progress))
                if parts == ["progress"]:
                    return self.send_json(progress)
        except academy.AcademyError as error:
            raise ApiError(HTTPStatus.BAD_REQUEST, str(error)) from None
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown game endpoint.")

    def route_challenges(self, method: str, parts: list[str], user: str) -> None:
        """Open challenges: the list, one challenge and judging a plan."""
        app = self.app
        items = app.challenge_content()
        ai = app.settings.llm_enabled
        try:
            if not parts and method == "GET":
                return self.send_json(challenges.list_view(items, app.players.get(user), ai))
            if not parts:
                raise ApiError(HTTPStatus.NOT_FOUND, "Unknown challenge endpoint.")
            challenge = challenges.find(items, parts[0])
            if parts[0] not in challenges.unlocked(items, challenges.progress_of(app.players.get(user)))                     and parts[0] not in app.shift_challenges():
                raise ApiError(HTTPStatus.FORBIDDEN, "Finish the previous challenge first.")
            if len(parts) == 1 and method == "GET":
                return self.send_json(challenges.public(challenge, app.people_by_id(), ai, app.library_has))
            if parts[1:] == ["submit"] and method == "POST":
                body = self.read_json()
                submission = challenges.clean_submission(challenge, body, set(app.people_by_id()),
                                                         lambda doc_id: app.documents.by_id(doc_id) is not None)
                verdict = None
                if ai and submission["plan"]:  # Claude reads the free-text plan; rules judge the rest
                    if not app.assistant_allowed(user):
                        raise ApiError(HTTPStatus.TOO_MANY_REQUESTS, "Please wait a moment before trying again.")
                    request = challenges.judge_request(challenge, submission, app.describe, str(body.get("language", "en")))
                    verdict = assistant.judge_challenge(app.settings, request)
                outcome = challenges.result(challenge, submission, verdict, app.describe)
                now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
                with app._progress_lock:
                    player = app.players.get(user)
                    saved = challenges.record(player, challenge["id"], outcome, now_iso)
                    app.players.save(player)
                    after = challenges.list_view(items, player, ai)
                return self.send_json({**outcome, **saved, "progress": after})
        except challenges.ChallengeError as error:
            raise ApiError(HTTPStatus.UNPROCESSABLE_ENTITY, str(error)) from None
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown challenge endpoint.")

    def route_daily(self, method: str, parts: list[str], user: str) -> None:
        """Daily Four: today's puzzle, a guess and today's leaderboard."""
        app = self.app
        day = app.today()
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
        try:
            puzzle = daily.puzzle_for(app.daily_content(), day)
            if parts == ["leaderboard"] and method == "GET":
                return self.send_json(daily.leaderboard(app.players.all(), day, user))
            if parts == ["summary"] and method == "GET":  # for the Games page; does not start the clock
                return self.send_json(daily.summary(app.players.get(user), app.players.all(), day))
            if parts in ([], ["guess"]) and method in ("GET", "POST"):
                body = self.read_json() if method == "POST" else {}
                if (method == "POST") != (parts == ["guess"]):
                    raise ApiError(HTTPStatus.NOT_FOUND, "Unknown daily endpoint.")
                with app._progress_lock:
                    player = app.players.get(user)
                    entry = daily.entry_for(player, puzzle, day, now_iso)
                    result = daily.guess(puzzle, entry, body.get("tiles"), now_iso) if method == "POST" else None
                    app.players.save(player)
                    state = daily.view(puzzle, day, entry, daily.streak(player, day))
                for group in state["found"]:  # "read more" only when the library has something
                    if group["search"] and not app.library_has(group["search"]):
                        group["search"] = None
                return self.send_json({**state, "result": result} if result else state)
        except daily.DailyError as error:
            raise ApiError(HTTPStatus.UNPROCESSABLE_ENTITY, str(error)) from None
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown daily endpoint.")

    def route_game(self, method: str, parts: list[str], user: str) -> None:
        """'My people', the company directory and Drive through time."""
        app = self.app
        content = app.game_content()
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
        needs_body = method == "PUT" or (method == "POST" and parts[-1] in {"people", "answer", "finish"})
        body = self.read_json() if needs_body else {}
        with app._progress_lock:
            player = app.players.get(user)
            try:
                if parts == ["people"] and method == "GET":
                    return self.send_json(people.people_view(content, player))
                if parts == ["history"] and method == "GET":
                    return self.send_json(people.history_view(content, player))
                if parts == ["history", "answer"] and method == "POST":
                    result = people.history_answer(content, player, str(body.get("era", "")), body.get("choice"), now_iso)
                    app.players.save(player)
                    return self.send_json(result)
                if parts == ["history", "finish"] and method == "POST":
                    result = people.history_finish(content, player, body, now_iso)
                    app.players.save(player)
                    return self.send_json(result)
                if parts == ["directory"] and method == "GET":
                    return self.send_json(people.directory_view(content, player))
                if parts == ["people"] and method == "POST":
                    people.add_contact(content, player, str(body.get("id", "")), now_iso)
                    app.players.save(player)
                    return self.send_json(people.people_view(content, player))
                if len(parts) == 2 and parts[0] == "people" and method == "DELETE":
                    people.remove_contact(player, parts[1])
                    app.players.save(player)
                    return self.send_json(people.people_view(content, player))
                if len(parts) == 2 and parts[0] == "people" and method == "PUT":
                    people.update_person(content, player, parts[1], body, now_iso)
                    app.players.save(player)
                    return self.send_json(people.people_view(content, player))
            except people.PeopleError as error:
                raise ApiError(HTTPStatus.UNPROCESSABLE_ENTITY, str(error)) from None
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown game endpoint.")

    def route_uploads(self, method: str, rest: list[str], session: dict[str, Any]) -> None:
        """Upload files to the library, follow their indexing and delete your own uploads."""
        app = self.app
        admin = session["role"] == "admin"
        if not rest and method == "GET":
            return self.send_json({"jobs": app.uploads.list_jobs(session["user"], admin), "busy": app.uploads.busy,
                                   "max_bytes": MAX_UPLOAD_BYTES, "extensions": sorted(SUPPORTED_EXTENSIONS)})
        if not rest and method == "POST":
            query = parse_qs(urlsplit(self.path).query)
            name = (query.get("name") or [""])[0]
            topic = (query.get("topic") or [""])[0] or None
            data = self.read_upload()
            try:
                job = app.uploads.save(session["user"], name, data, topic)
            except UploadError as error:
                raise ApiError(HTTPStatus.BAD_REQUEST, str(error)) from None
            return self.send_json(job, HTTPStatus.ACCEPTED)
        if len(rest) == 1 and method == "DELETE":
            doc = app.documents.by_id(rest[0])
            source = (doc or {}).get("source") or {}
            if not doc or source.get("origin") != "upload":
                raise ApiError(HTTPStatus.NOT_FOUND, "Only uploaded files can be deleted here.")
            file_name = str(source.get("relative_path", ""))[len("@uploads/"):]
            if not admin and app.uploads.owner(file_name) != session["user"]:
                raise ApiError(HTTPStatus.FORBIDDEN, "You can delete only your own uploads.")
            try:
                app.uploads.delete(file_name)
            except UploadError as error:
                raise ApiError(HTTPStatus.NOT_FOUND, str(error)) from None
            return self.send_json({"ok": True})
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown upload endpoint.")

    def route_library_ai(self, method: str, rest: list[str]) -> None:
        """Admins: see how documents were processed (AI or Python) and redo them with AI one by one."""
        self.require_user(admin=True)
        ai = self.app.ai
        if not rest and method == "GET":
            return self.send_json(ai.status())
        if not rest and method == "POST":
            body = self.read_json()
            ids = body.get("ids")
            if ids is not None and (not isinstance(ids, list) or not all(isinstance(i, str) for i in ids)):
                raise ApiError(HTTPStatus.BAD_REQUEST, "ids must be a list of document ids.")
            try:
                return self.send_json(ai.start(ids), HTTPStatus.ACCEPTED)
            except ValueError as error:
                raise ApiError(HTTPStatus.BAD_REQUEST, str(error)) from None
        if rest == ["stop"] and method == "POST":
            self.read_json()
            return self.send_json(ai.stop())
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown AI endpoint.")

    def route_admin(self, method: str, parts: list[str]) -> None:
        app = self.app
        try:
            if parts == ["journeys"] and method == "POST":
                body = self.read_json()
                title = body.get("title") or {}
                if not isinstance(title, dict) or not title.get("en") or not title.get("cs"):
                    raise ValueError("Give the journey a Czech and an English title.")
                created = app.journeys.create(body.get("id", ""), title, body.get("copy_from") or None)
                return self.send_json(created, HTTPStatus.CREATED)
            if len(parts) == 2 and parts[0] == "journeys" and method == "PUT":
                return self.send_json(app.journeys.save(safe_id(parts[1]), self.read_json()))
            if len(parts) == 3 and parts[0] == "journeys" and parts[2] == "customisation" and method == "DELETE":
                app.journeys.reset(parts[1])
                return self.send_json(app.journey_payload(parts[1]))
            if len(parts) == 3 and parts[0] == "journeys" and parts[2] == "stats" and method == "GET":
                return self.send_json(app.stats(parts[1]))
            if parts and parts[0] == "leaders":
                return self.route_leaders(method, parts[1:])
        except ValueError as error:
            raise ApiError(HTTPStatus.BAD_REQUEST, str(error)) from None
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown admin endpoint.")


    def route_leaders(self, method: str, parts: list[str]) -> None:
        """Admin oversight: every leader's progress, new accounts, passwords and a personalised journey."""
        app = self.app
        leaders = app.leader_ids()
        try:
            if not parts and method == "GET":
                return self.send_json({"leaders": [app.leader_report(uid, name) for uid, name in sorted(leaders.items())],
                                       "journeys": [{"id": j["id"], "title": j["title"]} for j in app.journeys.list()]})
            if not parts and method == "POST":
                body = self.read_json()
                reserved = {app.settings.admin_user, app.settings.demo_user}
                app.accounts.create(str(body.get("user", "")), str(body.get("name", "")), body.get("password"), reserved)
                return self.send_json(app.leader_report(str(body["user"]), app.leader_ids()[str(body["user"])]), HTTPStatus.CREATED)
            if not parts or parts[0] not in leaders:
                raise ApiError(HTTPStatus.NOT_FOUND, "Unknown leader.")
            user = parts[0]
            if len(parts) == 1 and method == "GET":
                return self.send_json(app.leader_report(user, leaders[user], detail=True))
            if len(parts) == 1 and method == "PUT":
                body = self.read_json()
                journey = body.get("journey")
                if journey:
                    app.get_journey(str(journey))  # 404 when unknown
                app.accounts.update(user, name=body.get("name"), journey=None if journey is None else str(journey))
                if body.get("experience") is not None:  # personalise: the same profile the leader sets
                    profile = app.clean_profile(body)
                    with app._progress_lock:
                        progress = app.progress.get(user, app.leader_journey(user))
                        progress["profile"] = profile
                        app.progress.save(progress)
                return self.send_json(app.leader_report(user, app.leader_ids()[user], detail=True))
            if parts[1:] == ["password"] and method == "POST":
                app.accounts.set_password(user, self.read_json().get("password"))
                return self.send_json({"ok": True})
        except AccountError as error:
            raise ApiError(HTTPStatus.UNPROCESSABLE_ENTITY, str(error)) from None
        raise ApiError(HTTPStatus.NOT_FOUND, "Unknown admin endpoint.")


def make_server(settings: Settings, host: str, port: int) -> ThreadingHTTPServer:
    handler = type("BoundHandler", (Handler,), {"app": App(settings)})
    server = ThreadingHTTPServer((host, port), handler)
    server.allowed_hosts = None
    if host in LOOPBACK_HOSTS:
        bound_port = server.server_address[1]
        names = ("127.0.0.1", "localhost", "[::1]")
        server.allowed_hosts = {f"{n}:{bound_port}" for n in names} | (set(names) if bound_port == 80 else set())
    return server


def open_browser(url: str) -> bool:
    """Opens the app in the default browser, also from WSL (Windows browser). Best effort, never fails."""
    import os
    import platform
    import shutil
    import subprocess
    import webbrowser

    if "microsoft" in platform.uname().release.lower():  # WSL: use the Windows browser
        for command in ("wslview", "explorer.exe"):
            if shutil.which(command):
                subprocess.Popen([command, url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return True
        return False
    if platform.system() == "Linux" and not (os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")):
        return False  # no desktop: do not start a text browser in this terminal
    try:
        return webbrowser.open(url)
    except Exception:  # noqa: BLE001 - opening a browser is only a convenience
        return False


def main(argv: list[str] | None = None) -> int:
    import argparse

    parser = argparse.ArgumentParser(description="Run the Leader Hub web app.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--open", action="store_true", help="open the app in the browser once the server is ready")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    settings = load_settings()
    if args.host not in LOOPBACK_HOSTS and settings.using_example_env:
        print("ERROR: create .env with your own passwords before listening on a non-local address.")
        return 2
    server = make_server(settings, args.host, args.port)
    # 0.0.0.0 (all addresses, for example in Docker) is not an address a browser can open.
    shown = "localhost" if args.host in ("0.0.0.0", "::") else args.host
    print("Leader Hub is running.")
    print(f"App:     http://{shown}:{args.port}/web/")
    print(f"Library: http://{shown}:{args.port}/web/#/library")
    if settings.using_example_env:
        print("WARNING: .env not found, using the dummy values from .env.example.")
    print(f"Assistant mode: {'Claude (LLM_API_KEY set)' if settings.llm_enabled else 'search only'}")
    if not (settings.processed_dir / "documents.json").exists():
        print("NOTE: data/processed is empty, so the library and the assistant have no documents; everything else works.\n"
              "      For the library: put the Slack files in data/raw/ (they are not in Git), then run 'make ingest'.")
    if args.open:  # the server is already listening, so the page loads straight away
        local = "localhost" if args.host in LOOPBACK_HOSTS else args.host
        opened = open_browser(f"http://{local}:{server.server_address[1]}/web/")
        print("Opened the app in your browser." if opened else "Open the App link above in your browser.")
    print("Press Ctrl+C to stop.", flush=True)  # show the lines above at once, also when output goes to a log
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Leader Hub...")
    finally:
        server.server_close()
    return 0
