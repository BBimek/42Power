"""Optional AI processing of documents (when LLM_API_KEY is set). Standard library only here.

Claude reads each document once and returns a clean title and summary in Czech and English,
topics, questions the document answers, a "relevant for leaders" flag and, for speech
transcripts and scanned images, a cleaned text. Images and image-only slides are sent as
pictures, so documents without readable text get content too.

Results are cached per file content (SHA-256) in data/state/ai-ingest/, outside
data/processed, so every pipeline run (also without a key) merges them back in, and a
changed file is processed again. Each record says which method produced it:
``ingest_method`` is "ai" or "python"; AI records also carry ``ai`` = {model, prompt_version,
processed_at}. The Claude call itself lives in src/leaderhub/assistant.py (``enrich_document``).
"""

from __future__ import annotations

import base64
import io
import json
import logging
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

LOGGER = logging.getLogger("leader_hub.enrich")

# Raise this when the prompt or the fields change: older AI records then show as "outdated" and can be redone.
AI_PROMPT_VERSION = 1
MAX_TEXT_CHARS = 24000         # text sent to Claude
MAX_CLEAN_CHARS = 15000        # longer transcripts are summarised but not rewritten
MAX_IMAGES = 4
MAX_IMAGE_SIDE = 1568          # Claude scales larger images down anyway
IMAGE_TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}

# (material, categories) -> AI result dict, or None when the call failed.
Enricher = Callable[[dict[str, Any], list[dict[str, Any]]], "dict[str, Any] | None"]


# ---------------------------------------------------------------- cache

def cache_path(cache_dir: Path, sha256: str) -> Path:
    return cache_dir / f"{sha256}.json"


def load_entry(cache_dir: Path | None, sha256: str | None) -> dict[str, Any] | None:
    if not cache_dir or not sha256:
        return None
    try:
        data = json.loads(cache_path(cache_dir, sha256).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    return data if isinstance(data, dict) else None


def save_entry(cache_dir: Path, sha256: str, entry: dict[str, Any]) -> None:
    cache_dir.mkdir(parents=True, exist_ok=True)
    target = cache_path(cache_dir, sha256)
    temporary = target.with_suffix(".part")
    temporary.write_text(json.dumps(entry, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(target)


def is_current(entry: dict[str, Any] | None) -> bool:
    return bool(entry) and int(entry.get("prompt_version") or 0) >= AI_PROMPT_VERSION


def ai_state(record: dict[str, Any]) -> str:
    """"ai", "outdated" (AI with an older prompt) or "python"."""
    if record.get("ingest_method") != "ai":
        return "python"
    return "ai" if int((record.get("ai") or {}).get("prompt_version") or 0) >= AI_PROMPT_VERSION else "outdated"


# ---------------------------------------------------------------- what Claude reads

def _image_block(data: bytes, media_type: str) -> tuple[str, str] | None:
    """Base64 image for Claude, made smaller with Pillow when it is installed."""
    try:
        from PIL import Image  # optional (requirements-ocr.txt)

        with Image.open(io.BytesIO(data)) as image:
            if max(image.size) > MAX_IMAGE_SIDE or len(data) > 3_500_000:
                image.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
                out = io.BytesIO()
                image.convert("RGB").save(out, "JPEG", quality=85)
                data, media_type = out.getvalue(), "image/jpeg"
    except Exception:  # no Pillow or an unreadable image: send it as it is if it is small enough
        pass
    if len(data) > 4_500_000:
        return None
    return media_type, base64.b64encode(data).decode("ascii")


def _pptx_images(path: Path) -> list[tuple[str, str]]:
    images = []
    try:
        with zipfile.ZipFile(path) as archive:
            names = sorted(n for n in archive.namelist() if n.startswith("ppt/media/") and Path(n).suffix.lower() in IMAGE_TYPES)
            for name in names[:MAX_IMAGES]:
                block = _image_block(archive.read(name), IMAGE_TYPES[Path(name).suffix.lower()])
                if block:
                    images.append(block)
    except (OSError, zipfile.BadZipFile):
        pass
    return images


def material_for(record: dict[str, Any], path: Path | None) -> dict[str, Any]:
    """What to send to Claude: the cleaned text, plus pictures for images and image-only slides."""
    text = str(record.get("text") or "")
    file_type = record.get("file_type")
    extension = path.suffix.lower() if path else ""
    images: list[tuple[str, str]] = []
    if path and path.is_file():
        if extension in IMAGE_TYPES:
            block = _image_block(path.read_bytes(), IMAGE_TYPES[extension])
            images = [block] if block else []
        elif extension == ".pptx" and len(text) < 300:
            images = _pptx_images(path)
    # Speech transcripts and OCR are full of recognition errors: ask for a corrected text.
    clean = (file_type in {"AUDIO", "VIDEO", "IMAGE"} or bool(images) or "OCR" in str(record.get("content") or "")[:5000]) \
        and len(text) <= MAX_CLEAN_CHARS
    return {
        "title": record.get("title") or "",
        "file_name": (record.get("source") or {}).get("filename") or "",
        "file_type": file_type or "",
        "text": text[:MAX_TEXT_CHARS],
        "truncated": len(text) > MAX_TEXT_CHARS,
        "images": images,
        "clean": clean,
    }


def make_entry(result: dict[str, Any], model: str) -> dict[str, Any]:
    """The cached form of one Claude result."""
    entry = dict(result)
    entry.update(model=model, prompt_version=AI_PROMPT_VERSION,
                 processed_at=datetime.now(timezone.utc).isoformat(timespec="seconds"))
    return entry


# ---------------------------------------------------------------- merge into the record

def _pair(value: Any) -> dict[str, str]:
    value = value if isinstance(value, dict) else {}
    return {"cs": " ".join(str(value.get("cs") or "").split()), "en": " ".join(str(value.get("en") or "").split())}


def apply_entry(record: dict[str, Any], entry: dict[str, Any] | None, categories: list[dict[str, Any]],
                segments: list[dict[str, Any]], assign_segments: Callable, build_tags: Callable) -> dict[str, Any]:
    """Put a cached AI result on top of the Python record; without one, mark the record "python"."""
    record = dict(record)
    if not entry:
        record["ingest_method"] = "python"
        for key in ("ai", "title_i18n", "summary_i18n", "questions", "leader_relevant"):
            record.pop(key, None)
        return record
    titles, summaries = _pair(entry.get("title")), _pair(entry.get("summary"))
    language = str(entry.get("language") or "").upper()
    if not record.get("languages") and language in {"CS", "EN"}:
        record["languages"], record["language"] = [language], language
    main = "cs" if (record.get("language") or language) == "CS" else "en"
    other = "en" if main == "cs" else "cs"
    if titles[main] or titles[other]:
        record["title"] = titles[main] or titles[other]
        record["title_i18n"] = {k: titles[k] or record["title"] for k in ("cs", "en")}
    if summaries[main] or summaries[other]:
        record["summary"] = summaries[main] or summaries[other]
        record["summary_i18n"] = {k: summaries[k] or record["summary"] for k in ("cs", "en")}
    clean_text = str(entry.get("clean_text") or "").strip()
    if clean_text:
        record["text"] = clean_text
    known = {c["id"] for c in categories}
    chosen = [c for c in entry.get("categories") or [] if c in known][:3]
    if chosen:
        segment_ids = assign_segments(chosen, segments)
        record.update(categories=chosen, primary_category=chosen[0], segments=segment_ids,
                      classification_method="ai", classification_confidence="medium", review_required=False)
        record["tags"] = build_tags(list(record.get("languages", [])), str(record.get("file_format", "UNKNOWN")),
                                    str(record.get("file_type", "OTHER")), segment_ids, chosen, {})
    if record.get("text") and record.get("categories"):
        record["processing_status"] = "processed"
    record["questions"] = [" ".join(str(q).split()) for q in entry.get("questions") or [] if str(q).strip()][:8]
    record["leader_relevant"] = entry.get("relevant") is not False
    record["ingest_method"] = "ai"
    record["ai"] = {k: entry.get(k) for k in ("model", "prompt_version", "processed_at")}
    return record
