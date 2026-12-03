"""Library uploads: save a file to data/uploads and index it with the ingestion pipeline.

The pipeline (pipelines/ingest.py) runs in a background thread, one run at a time.
Unchanged files reuse their cached text, so a run after an upload only extracts
the new file. Topics come from the keyword rules, a topic chosen on upload, or
Claude (when LLM_API_KEY is set and the rules were unsure). With a key, a new upload is
also processed by AI (pipelines/enrich.py).
"""

from __future__ import annotations

import json
import logging
import re
import secrets
import threading
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from .config import Settings
from .paths import UPLOAD_PREFIX, enrich, ingest
from .store import write_json_atomic

LOGGER = logging.getLogger(__name__)
MAX_UPLOAD_BYTES = 50 * 1024 * 1024
MAX_JOBS_KEPT = 50
OWNERS_FILE = ".owners.json"
TOPICS_FILE = ".topics.json"
SUPPORTED_EXTENSIONS = ingest.SUPPORTED_EXTENSIONS


class UploadError(ValueError):
    pass


def safe_file_name(name: str) -> str:
    """Keep letters (any language), digits, spaces and . _ - ( ); drop folders and leading dots."""
    name = unicodedata.normalize("NFC", str(name or "")).replace("\\", "/").rsplit("/", 1)[-1]
    name = re.sub(r"[^\w .()\-]", "_", name).strip(" .")
    stem, dot, extension = name.rpartition(".")
    if not dot:
        stem, extension = name, ""
    stem = re.sub(r"\s+", " ", stem)[:100].strip() or "upload"
    return f"{stem}.{extension.lower()}" if extension else stem


class UploadManager:
    def __init__(self, settings: Settings, categories: Callable[[], list[dict[str, Any]]],
                 classifier: ingest.Classifier | None = None, enricher: enrich.Enricher | None = None) -> None:
        self.settings = settings
        self.directory = settings.uploads_dir
        self.categories = categories
        self.classifier = classifier
        self.enricher = enricher
        self.jobs: dict[str, dict[str, Any]] = {}
        self._lock = threading.Lock()
        self._pending = False
        self._worker: threading.Thread | None = None
        self.on_finished: Callable[[], None] | None = None

    # ------------------------------------------------------------ metadata files
    def _read(self, name: str) -> dict[str, Any]:
        try:
            data = json.loads((self.directory / name).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return {}
        return data if isinstance(data, dict) else {}

    def owner(self, file_name: str) -> str | None:
        entry = self._read(OWNERS_FILE).get(file_name)
        return entry.get("user") if isinstance(entry, dict) else None

    # ------------------------------------------------------------ upload / delete
    def save(self, user: str, file_name: str, data: bytes, topic: str | None) -> dict[str, Any]:
        name = safe_file_name(file_name)
        extension = Path(name).suffix.lower()
        if extension not in SUPPORTED_EXTENSIONS:
            allowed = ", ".join(sorted(e.lstrip(".") for e in SUPPORTED_EXTENSIONS))
            raise UploadError(f"This file type is not supported. Use one of: {allowed}.")
        if not data:
            raise UploadError("The file is empty.")
        if len(data) > MAX_UPLOAD_BYTES:
            raise UploadError("The file is larger than 50 MB.")
        known_topics = {c["id"] for c in self.categories()}
        if topic and topic not in known_topics:
            raise UploadError("Unknown topic.")

        with self._lock:
            self.directory.mkdir(parents=True, exist_ok=True)
            target = self.directory / name
            counter = 2
            while target.exists():  # never overwrite another upload
                target = self.directory / f"{Path(name).stem} ({counter}){extension}"
                counter += 1
            temporary = target.with_name(f".{target.name}.{secrets.token_hex(4)}.part")
            temporary.write_bytes(data)
            temporary.replace(target)

            owners = self._read(OWNERS_FILE)
            owners[target.name] = {"user": user, "uploaded_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
            write_json_atomic(self.directory / OWNERS_FILE, owners)
            if topic:
                topics = self._read(TOPICS_FILE)
                topics[target.name] = [topic]
                write_json_atomic(self.directory / TOPICS_FILE, topics)

            job = {"id": secrets.token_hex(6), "file_name": target.name, "user": user, "status": "queued",
                   "relative_path": UPLOAD_PREFIX + target.name, "document_id": None, "error": None,
                   "created": time.time()}
            self.jobs[job["id"]] = job
            self._trim_jobs()
        self.schedule()
        return dict(job)

    def delete(self, file_name: str) -> None:
        with self._lock:
            path = (self.directory / file_name).resolve()
            if self.directory.resolve() not in path.parents or not path.is_file():
                raise UploadError("File not found.")
            path.unlink()
            for meta in (OWNERS_FILE, TOPICS_FILE):
                data = self._read(meta)
                if data.pop(file_name, None) is not None:
                    write_json_atomic(self.directory / meta, data)
        self.schedule()

    def _trim_jobs(self) -> None:
        if len(self.jobs) > MAX_JOBS_KEPT:
            for job_id in sorted(self.jobs, key=lambda j: self.jobs[j]["created"])[: len(self.jobs) - MAX_JOBS_KEPT]:
                del self.jobs[job_id]

    # ------------------------------------------------------------ background indexing
    @property
    def busy(self) -> bool:
        return bool(self._worker and self._worker.is_alive())

    def schedule(self) -> None:
        with self._lock:
            self._pending = True
            if self._worker and self._worker.is_alive():
                return  # the running worker picks up the change after its current run
            self._worker = threading.Thread(target=self._work, name="upload-indexer", daemon=True)
            self._worker.start()

    def _work(self) -> None:
        while True:
            with self._lock:
                if not self._pending:
                    return
                self._pending = False
                running = [job for job in self.jobs.values() if job["status"] == "queued"]
                for job in running:
                    job["status"] = "processing"
            error = None
            try:
                self.run_pipeline()
            except Exception as exc:  # keep the server running; report the error on the job
                LOGGER.exception("Indexing uploads failed")
                error = f"Indexing failed: {exc}"
            self._finish(running, error)
            if self.on_finished:
                self.on_finished()

    def run_pipeline(self) -> dict[str, Any]:
        s = self.settings
        return ingest.run_pipeline(
            s.raw_dir, s.processed_dir, s.categories_path, s.segments_path,
            uploads_dir=self.directory,
            manual_categories=ingest.load_manual_categories(self.directory),
            classifier=self.classifier,
            enricher=self.enricher,  # new uploads are processed by AI when LLM_API_KEY is set
            ai_cache_dir=s.ai_cache_dir,
        )

    def _finish(self, jobs: list[dict[str, Any]], error: str | None) -> None:
        try:
            payload = json.loads((self.settings.processed_dir / "documents.json").read_text(encoding="utf-8"))
            by_path = {(d.get("source") or {}).get("relative_path"): d for d in payload.get("documents", [])}
        except (OSError, json.JSONDecodeError):
            by_path = {}
        with self._lock:
            for job in jobs:
                doc = by_path.get(job["relative_path"])
                if error:
                    job.update(status="failed", error=error)
                elif not doc:
                    job.update(status="failed", error="The file was not indexed.")
                else:
                    warnings = doc.get("warnings") or []
                    job.update(status="done" if doc.get("text") else "needs_attention",
                               document_id=doc["id"], title=doc.get("title"),
                               categories=doc.get("categories", []),
                               classification_method=doc.get("classification_method"),
                               error=warnings[0] if warnings and not doc.get("text") else None)

    def list_jobs(self, user: str, admin: bool) -> list[dict[str, Any]]:
        with self._lock:
            jobs = [dict(job) for job in self.jobs.values() if admin or job["user"] == user]
        return sorted(jobs, key=lambda job: job["created"], reverse=True)
