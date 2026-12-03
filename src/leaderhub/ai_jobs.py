"""Redo library documents with AI from the app (admins, when LLM_API_KEY is set).

One background thread works through the chosen documents one at a time: it sends the
document to Claude (assistant.enrich_document), saves the result in the AI cache
(data/state/ai-ingest/) and asks the upload indexer to rebuild the index, so each card
updates as soon as its document is done. It can be stopped between documents.
"""

from __future__ import annotations

import logging
import threading
from typing import Any, Callable

from . import assistant
from .config import Settings
from .paths import enrich
from .store import DocumentIndex

LOGGER = logging.getLogger(__name__)


class AiUpgrader:
    def __init__(self, settings: Settings, documents: DocumentIndex,
                 categories: Callable[[], list[dict[str, Any]]], reindex: Callable[[], None],
                 indexing: Callable[[], bool] = lambda: False) -> None:
        self.settings = settings
        self.documents = documents
        self.categories = categories
        self.reindex = reindex
        self.indexing = indexing
        self._lock = threading.Lock()
        self._worker: threading.Thread | None = None
        self._stop = False
        self.job: dict[str, Any] = {"queue": [], "done": 0, "failed": [], "total": 0, "current": None}

    @property
    def running(self) -> bool:
        return bool(self._worker and self._worker.is_alive())

    def status(self) -> dict[str, Any]:
        counts = {"ai": 0, "outdated": 0, "python": 0}
        for doc in self.documents.all():
            counts[enrich.ai_state(doc)] += 1
        with self._lock:
            job = {k: (list(v) if isinstance(v, list) else v) for k, v in self.job.items()}
        return {"enabled": self.settings.llm_enabled, "running": self.running, "indexing": self.indexing(), "stopping": self._stop and self.running,
                "counts": counts, "prompt_version": enrich.AI_PROMPT_VERSION, "model": self.settings.llm_model,
                "done": job["done"], "total": job["total"], "failed": job["failed"], "current": job["current"],
                "queued": len(job["queue"])}

    def start(self, doc_ids: list[str] | None) -> dict[str, Any]:
        """Queue the given documents, or every document not yet processed by the current AI prompt."""
        if not self.settings.llm_enabled:
            raise ValueError("Set LLM_API_KEY in .env to process documents with AI.")
        docs = self.documents.all()
        if doc_ids is None:
            chosen = [d["id"] for d in docs if enrich.ai_state(d) != "ai"]
        else:
            known = {d["id"] for d in docs}
            chosen = [i for i in doc_ids if i in known]
            if not chosen:
                raise ValueError("Unknown document.")
        with self._lock:
            if self.running:
                self.job["queue"] += [i for i in chosen if i not in self.job["queue"] and i != self.job["current"]]
                self.job["total"] = self.job["done"] + len(self.job["failed"]) + len(self.job["queue"]) + (1 if self.job["current"] else 0)
            else:
                self.job = {"queue": chosen, "done": 0, "failed": [], "total": len(chosen), "current": None}
                self._stop = False
                self._worker = threading.Thread(target=self._work, name="ai-upgrade", daemon=True)
                self._worker.start()
        return self.status()

    def stop(self) -> dict[str, Any]:
        with self._lock:
            self._stop = True
            self.job["queue"] = []
            self.job["total"] = self.job["done"] + len(self.job["failed"]) + (1 if self.job["current"] else 0)
        return self.status()

    def _work(self) -> None:
        while True:
            with self._lock:
                if self._stop or not self.job["queue"]:
                    self.job["current"] = None
                    return
                doc_id = self.job["queue"].pop(0)
                self.job["current"] = doc_id
            ok = self.process(doc_id)
            with self._lock:
                if ok:
                    self.job["done"] += 1
                else:
                    self.job["failed"].append(doc_id)
            if ok:
                self.reindex()

    def process(self, doc_id: str) -> bool:
        """Send one document to Claude and cache the result. False when it could not be processed."""
        doc = self.documents.by_id(doc_id)
        sha = ((doc or {}).get("source") or {}).get("sha256")
        if not doc or not sha:
            return False
        try:
            material = enrich.material_for(doc, self.documents.raw_path(doc))
            entry = assistant.enrich_document(self.settings, material, self.categories())
        except Exception:  # keep the job going with the next document
            LOGGER.exception("AI processing failed for %s", doc_id)
            return False
        if not entry:
            return False
        enrich.save_entry(self.settings.ai_cache_dir, sha, entry)
        return True
