"""File-based storage for journeys, user progress and the processed document index."""

from __future__ import annotations

import copy
import json
import os
import re
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

from .game import new_progress, normalise, validate_journey
from .paths import UPLOAD_PREFIX, textclean
from .rag import ChunkIndex

SAFE_ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")


def write_json_atomic(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, ensure_ascii=False, indent=2)
        for attempt in range(5):
            try:
                os.replace(tmp, path)
                break
            except PermissionError:  # Windows: another reader may hold the file briefly
                if attempt == 4:
                    raise
                time.sleep(0.05 * (attempt + 1))
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def safe_id(value: str) -> str:
    value = str(value or "").strip().lower()
    if not SAFE_ID.match(value):
        raise ValueError("IDs may only contain lowercase letters, digits, '-' and '_'.")
    return value


class JourneyStore:
    """Seed journeys live in config/journeys; admin edits live in data/state/journeys."""

    def __init__(self, seed_dir: Path, override_dir: Path) -> None:
        self.seed_dir = seed_dir
        self.override_dir = override_dir
        self._lock = threading.Lock()

    def _path(self, journey_id: str) -> tuple[Path, Path]:
        journey_id = safe_id(journey_id)
        return self.seed_dir / f"{journey_id}.json", self.override_dir / f"{journey_id}.json"

    def ids(self) -> list[str]:
        found = {p.stem for d in (self.seed_dir, self.override_dir) if d.is_dir() for p in d.glob("*.json")}
        return sorted(i for i in found if SAFE_ID.match(i))

    def get(self, journey_id: str) -> dict[str, Any]:
        seed, override = self._path(journey_id)
        for path in (override, seed):
            if path.is_file():
                journey = json.loads(path.read_text(encoding="utf-8"))
                journey["id"] = journey_id
                journey["_customised"] = path == override
                return journey
        raise KeyError(journey_id)

    def list(self) -> list[dict[str, Any]]:
        result = []
        for journey_id in self.ids():
            try:
                journey = self.get(journey_id)
            except (KeyError, json.JSONDecodeError):
                continue
            result.append({"id": journey_id, "title": journey.get("title"),
                           "description": journey.get("description"),
                           "levels": len(journey.get("levels", [])),
                           "customised": journey.get("_customised", False)})
        return result

    def save(self, journey_id: str, journey: dict[str, Any]) -> dict[str, Any]:
        _, override = self._path(journey_id)
        journey = {k: v for k, v in copy.deepcopy(journey).items() if not k.startswith("_")}
        journey["id"] = journey_id
        errors = validate_journey(journey)
        if errors:
            raise ValueError("; ".join(errors[:10]))
        with self._lock:
            try:
                current = int(self.get(journey_id).get("version") or 0)
            except (KeyError, ValueError, TypeError, json.JSONDecodeError):
                current = 0
            journey["version"] = current + 1  # the server owns the version, not the client
            write_json_atomic(override, journey)
        return self.get(journey_id)

    def create(self, journey_id: str, title: dict[str, str], copy_from: str | None = None) -> dict[str, Any]:
        journey_id = safe_id(journey_id)
        if journey_id in self.ids():
            raise ValueError("A journey with this ID already exists.")
        if copy_from:
            try:
                journey = self.get(copy_from)
            except KeyError:
                raise ValueError("The journey to copy was not found.") from None
            journey["title"] = title
        else:
            journey = {"title": title, "description": {"cs": "", "en": ""}, "badges": [], "levels": [{
                "id": "level-1", "icon": "🚀", "title": {"cs": "Úroveň 1", "en": "Level 1"},
                "description": {"cs": "", "en": ""},
                "missions": [{"id": f"{journey_id}-m1", "title": {"cs": "První mise", "en": "First mission"},
                              "summary": {"cs": "", "en": ""}, "category": "transition_leadership",
                              "audience": "all", "required": True, "estimated_minutes": 5,
                              "steps": [{"id": "s1", "type": "article", "xp": 10,
                                         "title": {"cs": "Vítejte", "en": "Welcome"},
                                         "body": {"cs": "Upravte tento obsah v administraci.",
                                                  "en": "Edit this content in the admin view."}}]}],
            }]}
        return self.save(journey_id, journey)

    def reset(self, journey_id: str) -> None:
        seed, override = self._path(journey_id)
        if not seed.is_file():
            raise ValueError("This journey has no seed file; it cannot be reset.")
        override.unlink(missing_ok=True)


class ProgressStore:
    def __init__(self, directory: Path) -> None:
        self.directory = directory
        self._lock = threading.Lock()

    def _path(self, user: str, journey_id: str) -> Path:
        return self.directory / safe_id(journey_id) / f"{safe_id(user)}.json"

    def get(self, user: str, journey_id: str) -> dict[str, Any]:
        path = self._path(user, journey_id)
        if path.is_file():
            return json.loads(path.read_text(encoding="utf-8"))
        return new_progress(user, journey_id)

    def save(self, progress: dict[str, Any]) -> None:
        with self._lock:
            write_json_atomic(self._path(progress["user"], progress["journey_id"]), progress)

    def reset(self, user: str, journey_id: str) -> None:
        self._path(user, journey_id).unlink(missing_ok=True)

    def all_for(self, journey_id: str) -> list[dict[str, Any]]:
        folder = self.directory / safe_id(journey_id)
        if not folder.is_dir():
            return []
        return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(folder.glob("*.json"))]


class PlayerStore:
    """Per-user state of 'My people' and Drive through time (people, notes, contacts, milestones)."""

    def __init__(self, directory: Path) -> None:
        self.directory = directory
        self._lock = threading.Lock()

    def _path(self, user: str) -> Path:
        return self.directory / f"{safe_id(user)}.json"

    def get(self, user: str) -> dict[str, Any]:
        path = self._path(user)
        if path.is_file():
            return json.loads(path.read_text(encoding="utf-8"))
        return {"user": user, "people": {}, "contacts": []}

    def all(self) -> list[dict[str, Any]]:
        """Every saved player (for the daily leaderboard)."""
        players = []
        for path in sorted(self.directory.glob("*.json")) if self.directory.is_dir() else []:
            try:
                players.append(json.loads(path.read_text(encoding="utf-8")))
            except (OSError, ValueError):
                continue
        return players

    def save(self, player: dict[str, Any]) -> None:
        with self._lock:
            write_json_atomic(self._path(player["user"]), player)


class DocumentIndex:
    """Read-only view of data/processed/documents.json, reloaded when the file changes."""

    PUBLIC_FIELDS = ("id", "title", "file_format", "file_type", "language", "languages",
                     "categories", "segments", "summary", "tags", "processing_status")

    def __init__(self, processed_dir: Path, raw_dir: Path, uploads_dir: Path | None = None) -> None:
        self.path = processed_dir / "documents.json"
        self.raw_dir = raw_dir.resolve()
        self.uploads_dir = uploads_dir.resolve() if uploads_dir else None
        self._mtime = -1.0
        self._docs: list[dict[str, Any]] = []
        self._chunks: ChunkIndex | None = None
        self._lock = threading.Lock()

    def _load(self) -> list[dict[str, Any]]:
        try:
            mtime = self.path.stat().st_mtime
        except FileNotFoundError:
            return []
        with self._lock:
            if mtime != self._mtime:
                try:
                    payload = json.loads(self.path.read_text(encoding="utf-8"))
                except (OSError, json.JSONDecodeError):  # being replaced by the pipeline right now
                    return self._docs
                docs = payload.get("documents", []) if isinstance(payload, dict) else payload
                for doc in docs:  # indexes built before the text field existed
                    if "text" not in doc:
                        doc["text"] = textclean.clean_text(str(doc.get("content") or ""))
                self._docs = docs
                self._chunks = None
                self._mtime = mtime
            return self._docs

    def all(self) -> list[dict[str, Any]]:
        return list(self._load())

    @property
    def available(self) -> bool:
        return bool(self._load())

    def chunk_index(self) -> ChunkIndex:
        """The retrieval index for the assistant, rebuilt after the documents change."""
        docs = self._load()
        with self._lock:
            if self._chunks is None:
                self._chunks = ChunkIndex(docs)
            return self._chunks

    def public(self, doc: dict[str, Any]) -> dict[str, Any]:
        data = {k: doc.get(k) for k in self.PUBLIC_FIELDS}
        source = doc.get("source") or {}
        data["file_name"] = source.get("relative_path")
        data["uploaded"] = source.get("origin") == "upload"
        data["media_url"] = f"/media/{doc['id']}"
        return data

    def by_id(self, doc_id: str) -> dict[str, Any] | None:
        return next((d for d in self._load() if d.get("id") == doc_id), None)

    def by_file_name(self, file_name: str) -> dict[str, Any] | None:
        target = normalise(file_name)
        return next((d for d in self._load()
                     if normalise((d.get("source") or {}).get("relative_path", "")) == target), None)

    def raw_path(self, doc: dict[str, Any]) -> Path | None:
        """Resolve a document's source file, refusing anything outside data/raw or data/uploads."""
        relative = str((doc.get("source") or {}).get("relative_path") or "")
        if not relative:
            return None
        base = self.raw_dir
        if relative.startswith(UPLOAD_PREFIX):
            if not self.uploads_dir:
                return None
            base, relative = self.uploads_dir, relative[len(UPLOAD_PREFIX):]
        candidate = (base / relative).resolve()
        if base not in candidate.parents or not candidate.is_file():
            return None
        return candidate

    def search(self, query: str, limit: int = 5, language: str | None = None) -> list[dict[str, Any]]:
        """Simple keyword scoring over title, tags and content."""
        terms = [t for t in normalise(query).split() if len(t) > 2]
        if not terms:
            return []
        scored = []
        for doc in self._load():
            title = normalise(doc.get("title", ""))
            content = normalise(doc.get("content", ""))
            tags = normalise(" ".join(doc.get("tags", [])))
            score = sum(5 * title.count(t) + 3 * tags.count(t) + min(content.count(t), 10) for t in terms)
            if language and language.upper() in (doc.get("languages") or []):
                score *= 1.3
            if score > 0:
                scored.append((score, doc))
        scored.sort(key=lambda item: item[0], reverse=True)
        return [doc for _, doc in scored[:limit]]

    @staticmethod
    def snippet(doc: dict[str, Any], query: str, width: int = 600) -> str:
        content = doc.get("content") or doc.get("summary") or ""
        lowered = normalise(content)
        positions = [lowered.find(t) for t in normalise(query).split() if len(t) > 2 and lowered.find(t) >= 0]
        start = max(min(positions) - width // 4, 0) if positions else 0
        # normalise() can shorten text slightly; this is only an approximate window.
        return " ".join(content[start:start + width].split())
