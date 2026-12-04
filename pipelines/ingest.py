#!/usr/bin/env python3
"""Build a searchable, taggable index from local Leader Hub source files.

The pipeline reads files from data/raw, extracts text, detects language,
classifies content into configured topics/segments, and regenerates JSON
indexes in data/processed. Raw files are never modified.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import html
import json
import logging
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from collections import Counter
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Callable

try:  # works both as `python -m pipelines.ingest` and when imported by the web server
    from pipelines import enrich
    from pipelines.textclean import clean_text as clean_readable_text, clean_title, make_summary as make_clean_summary
except ImportError:  # pragma: no cover - run from inside pipelines/
    import enrich  # type: ignore
    from textclean import clean_text as clean_readable_text, clean_title, make_summary as make_clean_summary  # type: ignore

LOGGER = logging.getLogger("leader_hub.ingest")
# Files uploaded in the library live in data/uploads and get this prefix in relative paths.
UPLOAD_PREFIX = "@uploads/"
# Optional callback that picks topic ids for text the keyword rules could not classify.
Classifier = Callable[[str, list[dict[str, Any]]], list[str]]
PIPELINE_VERSION = "2.1.0"

TEXT_EXTENSIONS = {".txt", ".md", ".json", ".csv", ".html", ".htm", ".srt", ".vtt"}
DOCUMENT_EXTENSIONS = {".docx", ".doc", ".pdf", ".pptx", ".xlsx"}
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp"}
AUDIO_EXTENSIONS = {".wav", ".mp3", ".m4a", ".flac", ".ogg", ".aac", ".wma"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}
SUPPORTED_EXTENSIONS = TEXT_EXTENSIONS | DOCUMENT_EXTENSIONS | IMAGE_EXTENSIONS | AUDIO_EXTENSIONS | VIDEO_EXTENSIONS

FILE_TYPE_LABELS = {
    ".docx": "DOCUMENT", ".doc": "DOCUMENT", ".pdf": "DOCUMENT",
    ".pptx": "PRESENTATION", ".xlsx": "SPREADSHEET", ".csv": "SPREADSHEET",
    ".txt": "TEXT", ".md": "TEXT", ".json": "TEXT", ".html": "TEXT", ".htm": "TEXT",
    ".srt": "SUBTITLE", ".vtt": "SUBTITLE",
    ".png": "IMAGE", ".jpg": "IMAGE", ".jpeg": "IMAGE", ".tif": "IMAGE", ".tiff": "IMAGE", ".bmp": "IMAGE",
    ".wav": "AUDIO", ".mp3": "AUDIO", ".m4a": "AUDIO", ".flac": "AUDIO", ".ogg": "AUDIO", ".aac": "AUDIO", ".wma": "AUDIO",
    ".mp4": "VIDEO", ".mov": "VIDEO", ".mkv": "VIDEO", ".webm": "VIDEO", ".avi": "VIDEO", ".m4v": "VIDEO",
}

# Loaded once per run. faster-whisper models can be large, so import and load lazily.
_WHISPER_MODEL: Any = None


class MissingTool(RuntimeError):
    """The file needs speech-to-text or OCR, which only 'make setup-full' installs.

    The file is marked as failed, so the next run tries it again once the tools are there.
    """


class TextOnlyHTMLParser(HTMLParser):
    """Minimal HTML-to-text converter using the standard library."""

    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        if tag in {"script", "style", "noscript"}:
            self._skip_depth += 1
        elif tag in {"p", "br", "div", "li", "tr", "h1", "h2", "h3", "section"}:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() in {"script", "style", "noscript"} and self._skip_depth:
            self._skip_depth -= 1
        elif tag.lower() in {"p", "div", "li", "tr", "h1", "h2", "h3", "section"}:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self._skip_depth:
            self.parts.append(data)


def clean_text(value: str) -> str:
    value = value.replace("\x00", " ").replace("\r\n", "\n").replace("\r", "\n")
    value = re.sub(r"[\t\f\v ]+", " ", value)
    value = re.sub(r" *\n *", "\n", value)
    value = re.sub(r"\n{3,}", "\n\n", value)
    return value.strip()


def read_text_file(path: Path) -> str:
    raw = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-8", "cp1250", "latin-1"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def extract_docx(path: Path) -> str:
    from docx import Document  # type: ignore[import-not-found]

    document = Document(str(path))
    parts: list[str] = []
    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            parts.append(paragraph.text)
    for table in document.tables:
        for row in table.rows:
            cells = [clean_text(cell.text) for cell in row.cells]
            if any(cells):
                parts.append(" | ".join(cells))
    for section in document.sections:
        for paragraph in section.header.paragraphs + section.footer.paragraphs:
            if paragraph.text.strip():
                parts.append(paragraph.text)
    return "\n".join(parts)


def ocr_image(image: Any) -> str:
    from PIL import Image  # type: ignore[import-not-found]
    import pytesseract  # type: ignore[import-not-found]

    if not isinstance(image, Image.Image):
        image = Image.fromarray(image)
    return pytesseract.image_to_string(image, lang=os.getenv("LEADER_HUB_OCR_LANG", "ces+eng"))


def extract_pdf(path: Path) -> tuple[str, list[str]]:
    import fitz  # type: ignore[import-not-found]

    parts: list[str] = []
    warnings: list[str] = []
    ocr_available = False
    try:
        from PIL import Image  # noqa: F401  # type: ignore[import-not-found]
        import pytesseract  # noqa: F401  # type: ignore[import-not-found]
        ocr_available = True
    except ImportError:
        pass

    with fitz.open(path) as pdf:
        for page_number, page in enumerate(pdf, start=1):
            page_text = page.get_text("text").strip()
            if len(page_text) >= 20:
                parts.append(f"[Page {page_number}]\n{page_text}")
                continue
            if ocr_available:
                try:
                    pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
                    from PIL import Image  # type: ignore[import-not-found]
                    import io
                    image = Image.open(io.BytesIO(pixmap.tobytes("png")))
                    ocr_text = ocr_image(image).strip()
                    if ocr_text:
                        parts.append(f"[Page {page_number} - OCR]\n{ocr_text}")
                    else:
                        warnings.append(f"Page {page_number}: OCR did not detect readable text.")
                except Exception as exc:
                    warnings.append(f"Page {page_number}: OCR failed ({type(exc).__name__}: {exc}).")
            else:
                warnings.append(
                    f"Page {page_number} has no selectable text. Install the OCR extras and Tesseract to read scanned pages."
                )
    if not parts:
        warnings.append("No text could be extracted from this PDF.")
    return "\n\n".join(parts), warnings


def extract_pptx(path: Path) -> str:
    from pptx import Presentation  # type: ignore[import-not-found]

    presentation = Presentation(str(path))
    parts: list[str] = []
    for slide_number, slide in enumerate(presentation.slides, start=1):
        slide_parts: list[str] = [f"Slide {slide_number}"]
        for shape in slide.shapes:
            if getattr(shape, "has_text_frame", False):
                text = shape.text.strip()
                if text:
                    slide_parts.append(text)
            if getattr(shape, "has_table", False):
                for row in shape.table.rows:
                    cells = [cell.text.strip() for cell in row.cells]
                    if any(cells):
                        slide_parts.append(" | ".join(cells))
        # Speaker notes often contain useful explanation not visible on the slide.
        try:
            if slide.has_notes_slide:
                notes = slide.notes_slide.notes_text_frame.text.strip()
                if notes:
                    slide_parts.append(f"Speaker notes: {notes}")
        except Exception:
            pass
        parts.append("\n".join(slide_parts))
    return "\n\n".join(parts)


def extract_xlsx(path: Path) -> str:
    from openpyxl import load_workbook  # type: ignore[import-not-found]

    workbook = load_workbook(filename=path, read_only=True, data_only=True)
    parts: list[str] = []
    try:
        for sheet in workbook.worksheets:
            parts.append(f"Sheet: {sheet.title}")
            for row in sheet.iter_rows(values_only=True):
                values = [str(value).strip() for value in row if value is not None and str(value).strip()]
                if values:
                    parts.append(" | ".join(values))
    finally:
        workbook.close()
    return "\n".join(parts)


def extract_csv(path: Path) -> str:
    text = read_text_file(path)
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    rows = csv.reader(text.splitlines(), dialect)
    return "\n".join(" | ".join(cell.strip() for cell in row) for row in rows)


def extract_html(path: Path) -> str:
    parser = TextOnlyHTMLParser()
    parser.feed(read_text_file(path))
    return html.unescape("".join(parser.parts))


def extract_doc_legacy(path: Path) -> tuple[str, list[str]]:
    """Convert legacy .doc via LibreOffice, if installed."""
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        return "", ["Legacy .doc needs LibreOffice installed and available as 'soffice'."]
    with tempfile.TemporaryDirectory(prefix="leaderhub_doc_") as temporary:
        result = subprocess.run(
            [soffice, "--headless", "--convert-to", "txt:Text", "--outdir", temporary, str(path)],
            capture_output=True, text=True, timeout=120, check=False,
        )
        converted = Path(temporary) / f"{path.stem}.txt"
        if result.returncode != 0 or not converted.exists():
            detail = (result.stderr or result.stdout or "conversion failed").strip()
            return "", [f"LibreOffice could not convert this .doc file: {detail}"]
        return read_text_file(converted), []


def get_whisper_model() -> Any:
    global _WHISPER_MODEL
    if _WHISPER_MODEL is None:
        try:
            from faster_whisper import WhisperModel  # type: ignore[import-not-found]
        except ImportError as exc:
            raise MissingTool(
                "Audio and video need speech-to-text (faster-whisper): run 'make setup-full', then 'make ingest' again."
            ) from exc
        model_size = os.getenv("LEADER_HUB_WHISPER_MODEL", "base")
        device = os.getenv("LEADER_HUB_WHISPER_DEVICE", "cpu")
        compute_type = os.getenv("LEADER_HUB_WHISPER_COMPUTE_TYPE", "int8" if device == "cpu" else "float16")
        LOGGER.info("Loading faster-whisper model '%s' on %s (first run may download it).", model_size, device)
        _WHISPER_MODEL = WhisperModel(model_size, device=device, compute_type=compute_type)
    return _WHISPER_MODEL


def format_timestamp(seconds: float) -> str:
    total = max(0, int(seconds))
    hours, remainder = divmod(total, 3600)
    minutes, seconds_part = divmod(remainder, 60)
    return f"{hours:02d}:{minutes:02d}:{seconds_part:02d}"


def transcribe_media(path: Path) -> tuple[str, list[str], dict[str, Any]]:
    """Transcribe audio/video locally with faster-whisper; video audio is decoded with FFmpeg."""
    warnings: list[str] = []
    metadata: dict[str, Any] = {"media_language": None, "media_duration_seconds": None}
    model = get_whisper_model()

    if path.suffix.lower() in VIDEO_EXTENSIONS:
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            raise MissingTool("Video needs FFmpeg: run 'make setup-full', then 'make ingest' again.")
        with tempfile.TemporaryDirectory(prefix="leaderhub_video_") as temporary:
            wav_path = Path(temporary) / "audio.wav"
            command = [
                ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(path),
                "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(wav_path),
            ]
            result = subprocess.run(command, capture_output=True, text=True, timeout=1800, check=False)
            if result.returncode != 0 or not wav_path.exists():
                detail = (result.stderr or "FFmpeg could not extract an audio track.").strip()
                return "", [f"Video audio extraction failed: {detail}"], metadata
            return _transcribe_with_model(model, wav_path, warnings, metadata)

    return _transcribe_with_model(model, path, warnings, metadata)


def _transcribe_with_model(
    model: Any,
    audio_path: Path,
    warnings: list[str],
    metadata: dict[str, Any],
) -> tuple[str, list[str], dict[str, Any]]:
    try:
        segments, info = model.transcribe(str(audio_path), beam_size=3, vad_filter=True)
        parts: list[str] = []
        for segment in segments:
            text = segment.text.strip()
            if text:
                parts.append(f"[{format_timestamp(segment.start)}] {text}")
        metadata["media_language"] = getattr(info, "language", None)
        metadata["media_duration_seconds"] = getattr(info, "duration", None)
        if not parts:
            warnings.append("No speech was detected in this audio/video file.")
        return "\n".join(parts), warnings, metadata
    except Exception as exc:
        return "", [f"Transcription failed: {type(exc).__name__}: {exc}"], metadata


def extract_image(path: Path) -> tuple[str, list[str]]:
    try:
        from PIL import Image  # type: ignore[import-not-found]
        import pytesseract  # type: ignore[import-not-found]
    except ImportError as exc:
        raise MissingTool("Images need OCR (Tesseract): run 'make setup-full', then 'make ingest' again.") from exc
    try:
        with Image.open(path) as image_file:
            text = pytesseract.image_to_string(image_file, lang=os.getenv("LEADER_HUB_OCR_LANG", "ces+eng"))
        return text, [] if text.strip() else ["OCR did not detect readable text in this image."]
    except Exception as exc:
        if type(exc).__name__ == "TesseractNotFoundError":
            raise MissingTool("Images need the Tesseract application: run 'make setup-full', then 'make ingest' again.") from exc
        return "", [f"Image OCR failed: {type(exc).__name__}: {exc}"]


def extract_document(path: Path) -> tuple[str, list[str], dict[str, Any]]:
    suffix = path.suffix.lower()
    warnings: list[str] = []
    metadata: dict[str, Any] = {"media_language": None, "media_duration_seconds": None}
    if suffix in {".txt", ".md", ".json", ".srt", ".vtt"}:
        text = read_text_file(path)
        if suffix in {".srt", ".vtt"}:
            text = re.sub(r"(?m)^\s*(?:\d+|\d{2}:\d{2}:\d{2}[,.]\d{3}\s+-->.*|WEBVTT)\s*$", "", text)
    elif suffix == ".csv":
        text = extract_csv(path)
    elif suffix in {".html", ".htm"}:
        text = extract_html(path)
    elif suffix == ".docx":
        text = extract_docx(path)
    elif suffix == ".doc":
        text, warnings = extract_doc_legacy(path)
    elif suffix == ".pdf":
        text, warnings = extract_pdf(path)
    elif suffix == ".pptx":
        text = extract_pptx(path)
    elif suffix == ".xlsx":
        text = extract_xlsx(path)
    elif suffix in IMAGE_EXTENSIONS:
        text, warnings = extract_image(path)
    elif suffix in AUDIO_EXTENSIONS | VIDEO_EXTENSIONS:
        text, warnings, metadata = transcribe_media(path)
    else:
        raise ValueError(f"Unsupported file type: {suffix or '(no extension)'}")
    return clean_text(text), warnings, metadata


def normalise_for_matching(value: str) -> str:
    value = unicodedata.normalize("NFKD", value.casefold())
    value = "".join(char for char in value if not unicodedata.combining(char))
    value = value.replace("&", " and ")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def keyword_occurrences(normalised_text: str, keyword: str) -> int:
    needle = normalise_for_matching(keyword)
    if not needle:
        return 0
    pattern = r"(?<!\w)" + re.escape(needle).replace(r"\ ", r"\s+") + r"(?!\w)"
    return len(re.findall(pattern, normalised_text))


def classify_document(content: str, categories: list[dict[str, Any]]) -> dict[str, Any]:
    """Assign topics from document content only; filenames do not affect classification."""
    body = normalise_for_matching(content)
    scores: dict[str, float] = {}
    matched_keywords: dict[str, list[str]] = {}

    for category in categories:
        score = 0.0
        matches: list[str] = []
        for raw_keyword in category.get("keywords", []):
            keyword = str(raw_keyword).strip()
            if not keyword:
                continue
            hits = keyword_occurrences(body, keyword)
            if hits:
                normalised_keyword = normalise_for_matching(keyword)
                weight = 2.5 if " " in normalised_keyword else 1.5
                score += min(hits, 3) * weight
                matches.append(keyword)
        if score:
            scores[category["id"]] = round(score, 2)
            matched_keywords[category["id"]] = matches

    ranked = sorted(scores.items(), key=lambda item: (-item[1], item[0]))
    if not ranked:
        selected: list[str] = []
    else:
        # Keep the strongest matches; additional categories must be reasonably close
        # to the strongest score to avoid tagging every incidental word.
        top_score = ranked[0][1]
        selected = [
            category_id for category_id, score in ranked
            if score >= 1.5 and (score >= top_score * 0.45 or score >= 3.0)
        ][:4]

    top_score = ranked[0][1] if ranked else 0.0
    second_score = ranked[1][1] if len(ranked) > 1 else 0.0
    margin = top_score - second_score
    if not ranked or top_score < 2.0:
        confidence = "low"
    elif top_score >= 6.0 and margin >= 2.0:
        confidence = "high"
    elif top_score >= 3.0:
        confidence = "medium"
    else:
        confidence = "low"

    return {
        "categories": selected,
        "primary_category": selected[0] if selected else None,
        "category_scores": scores,
        "matched_keywords": matched_keywords,
        "classification_method": "content_keyword_rules_v2",
        "classification_confidence": confidence,
        "review_required": confidence == "low" or not selected,
    }


def detect_language(text: str, media_language: str | None = None) -> tuple[str, list[str], float]:
    """Detect EN/CS using langdetect when installed, with a conservative fallback."""
    media_map = {"en": "EN", "cs": "CS", "cz": "CS"}
    if media_language and media_language.lower() in media_map:
        code = media_map[media_language.lower()]
        return code, [code], 0.95

    sample = re.sub(r"\s+", " ", text).strip()
    if len(sample) < 30:
        return "UNKNOWN", [], 0.0

    try:
        from langdetect import DetectorFactory, detect_langs  # type: ignore[import-not-found]
        DetectorFactory.seed = 0
        predictions = detect_langs(sample[:20000])
        probabilities = {prediction.lang: float(prediction.prob) for prediction in predictions}
        relevant = [(code, probabilities.get(code.lower(), 0.0)) for code in ("EN", "CS")]
        languages = [code for code, probability in relevant if probability >= 0.20]
        top_lang = predictions[0].lang if predictions else "unknown"
        confidence = float(predictions[0].prob) if predictions else 0.0
        if len(languages) > 1:
            return "MIXED", languages, round(confidence, 3)
        if top_lang == "en" and confidence >= 0.45:
            return "EN", ["EN"], round(confidence, 3)
        if top_lang == "cs" and confidence >= 0.45:
            return "CS", ["CS"], round(confidence, 3)
        if top_lang not in {"en", "cs"} and confidence >= 0.70:
            return "OTHER", [], round(confidence, 3)
        return "UNKNOWN", [], round(confidence, 3)
    except ImportError:
        pass
    except Exception as exc:
        LOGGER.debug("langdetect could not identify language: %s", exc)

    normalised = f" {normalise_for_matching(sample)} "
    czech_markers = {
        " zamestnanec ", " zamestnanci ", " tym ", " vedouci ", " spolecnost ",
        " dovolena ", " dovolenou ", " rozpocet ", " zadost ", " pracovnik ",
        " pracovnici ", " zpetna vazba ", " rizeni ", " personalni ", " nahrada ",
    }
    english_markers = {
        " the ", " and ", " for ", " with ", " employee ", " employees ",
        " manager ", " managers ", " company ", " team ", " policy ",
        " budget ", " leadership ", " feedback ", " vacation ", " meeting ",
    }
    cs_score = sum(normalised.count(marker) for marker in czech_markers)
    en_score = sum(normalised.count(marker) for marker in english_markers)
    total = cs_score + en_score
    if total == 0:
        # Czech diacritics are a useful but imperfect hint for short Czech text.
        if re.search(r"[ěščřžýáíéůúďťň]", sample, flags=re.IGNORECASE):
            return "CS", ["CS"], 0.55
        return "UNKNOWN", [], 0.0
    if cs_score and en_score:
        if min(cs_score, en_score) / total >= 0.25:
            return "MIXED", ["CS", "EN"], 0.55
    if cs_score > en_score:
        return "CS", ["CS"], round(cs_score / total, 2)
    if en_score > cs_score:
        return "EN", ["EN"], round(en_score / total, 2)
    return "UNKNOWN", [], 0.0


def make_summary(content: str, limit: int = 320) -> str:
    text = re.sub(r"\s+", " ", content).strip()
    if not text:
        return ""
    sentences = re.split(r"(?<=[.!?])\s+", text)
    preview = " ".join(sentences[:2]).strip()
    if len(preview) > limit:
        preview = preview[: limit - 1].rsplit(" ", 1)[0] + "…"
    elif len(preview) < min(limit, 120) and len(text) > len(preview):
        preview = text[:limit].rsplit(" ", 1)[0] + ("…" if len(text) > limit else "")
    return preview


def slug_tag(value: str) -> str:
    value = normalise_for_matching(value).upper()
    return re.sub(r"\s+", "_", value).strip("_")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file_handle:
        for chunk in iter(lambda: file_handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def safe_relative_path(path: Path, root: Path) -> str:
    return path.relative_to(root).as_posix()


def load_json_list(path: Path, key: str) -> list[dict[str, Any]]:
    with path.open("r", encoding="utf-8") as file_handle:
        payload = json.load(file_handle)
    records = payload.get(key)
    if not isinstance(records, list) or not records:
        raise ValueError(f"No '{key}' list found in {path}")
    return records


def load_taxonomy(categories_path: Path, segments_path: Path) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    categories = load_json_list(categories_path, "categories")
    segments = load_json_list(segments_path, "segments")
    category_ids = [item.get("id") for item in categories]
    segment_ids = [item.get("id") for item in segments]
    if any(not item for item in category_ids) or len(category_ids) != len(set(category_ids)):
        raise ValueError("Every category must have a unique, non-empty id.")
    if any(not item for item in segment_ids) or len(segment_ids) != len(set(segment_ids)):
        raise ValueError("Every segment must have a unique, non-empty id.")
    unknown_category_ids = {
        category_id
        for segment in segments
        for category_id in segment.get("category_ids", [])
        if category_id not in set(category_ids)
    }
    if unknown_category_ids:
        raise ValueError(f"Segments reference unknown categories: {sorted(unknown_category_ids)}")
    return categories, segments


def assign_segments(category_ids: list[str], segments: list[dict[str, Any]]) -> list[str]:
    found = set(category_ids)
    return [segment["id"] for segment in segments if found.intersection(segment.get("category_ids", []))]


def build_tags(
    language_tags: list[str], file_format: str, file_type: str,
    segment_ids: list[str], category_ids: list[str], matched_keywords: dict[str, list[str]],
) -> list[str]:
    tags: set[str] = set(language_tags)
    if file_format:
        tags.add(file_format)
    if file_type:
        tags.add(file_type)
    tags.update(slug_tag(segment_id) for segment_id in segment_ids)
    tags.update(slug_tag(category_id) for category_id in category_ids)
    # Keyword tags make filtering more granular; limit the number to keep the
    # taxonomy useful instead of producing dozens of noisy one-off tags.
    keyword_tags: list[str] = []
    for category_id in category_ids:
        for keyword in matched_keywords.get(category_id, []):
            tag = slug_tag(keyword)
            if tag and tag not in keyword_tags:
                keyword_tags.append(tag)
    tags.update(keyword_tags[:8])
    return sorted(tags)


def build_document_record(
    path: Path,
    raw_dir: Path,
    categories: list[dict[str, Any]],
    segments: list[dict[str, Any]],
    file_hash: str | None = None,
) -> dict[str, Any]:
    relative_path = safe_relative_path(path, raw_dir)
    file_hash = file_hash or sha256_file(path)
    stable_id = hashlib.sha256(f"{relative_path}:{file_hash}".encode("utf-8")).hexdigest()[:16]
    warnings: list[str] = []
    media_metadata: dict[str, Any] = {"media_language": None, "media_duration_seconds": None}
    missing_tool = False
    try:
        content, warnings, media_metadata = extract_document(path)
        extraction_status = "processed" if content else "needs_attention"
        if not content and not warnings:
            warnings.append("No text was extracted from this file.")
    except MissingTool as exc:
        content = ""
        extraction_status = "failed"
        missing_tool = True
        warnings.append(str(exc))
    except ModuleNotFoundError as exc:
        # The Python that runs the pipeline lacks a reader library: say how to fix it.
        content = ""
        extraction_status = "failed"
        warnings.append(f"Cannot read this file type: the Python package '{exc.name}' is not installed. "
                        "Run 'make setup' (or pip install -r requirements.txt) and start the app with 'make run'.")
    except Exception as exc:
        content = ""
        extraction_status = "failed"
        warnings.append(f"Extraction failed: {type(exc).__name__}: {exc}")
        LOGGER.exception("Could not process %s", relative_path)

    classification = classify_document(content, categories)
    languages_primary, language_codes, language_confidence = detect_language(
        content, media_metadata.get("media_language")
    )
    language_tags = language_codes[:]
    if languages_primary in {"UNKNOWN", "OTHER", "MIXED"}:
        language_tags.append(languages_primary)

    extension = path.suffix.lower()
    file_format = extension.lstrip(".").upper() if extension else "UNKNOWN"
    file_type = FILE_TYPE_LABELS.get(extension, "OTHER")
    segment_ids = assign_segments(classification["categories"], segments)
    tags = build_tags(
        language_tags,
        file_format,
        file_type,
        segment_ids,
        classification["categories"],
        classification["matched_keywords"],
    )

    stat = path.stat()
    title = path.stem.replace("_", " ").replace("-", " ").strip()
    processing_status = (
        "processed"
        if content and classification["categories"] and not classification["review_required"]
        else "needs_review" if content else "needs_attention"
    )
    return {
        "id": f"doc_{stable_id}",
        "title": title,
        "source": {
            "filename": path.name,
            "relative_path": relative_path,
            "extension": extension,
            "size_bytes": stat.st_size,
            "sha256": file_hash,
        },
        "file_format": file_format,
        "file_type": file_type,
        "language": languages_primary,
        "languages": language_codes,
        "language_confidence": language_confidence,
        "segments": segment_ids,
        "categories": classification["categories"],
        "primary_category": classification["primary_category"],
        "category_scores": classification["category_scores"],
        "matched_keywords": classification["matched_keywords"],
        "tags": tags,
        "classification_method": classification["classification_method"],
        "classification_confidence": classification["classification_confidence"],
        "review_required": classification["review_required"],
        "summary": make_summary(content),
        "content": content,
        "media": {
            "detected_language": media_metadata.get("media_language"),
            "duration_seconds": media_metadata.get("media_duration_seconds"),
        },
        "extraction_status": extraction_status,
        "missing_tool": missing_tool,
        "processing_status": processing_status,
        "warnings": warnings,
    }


def finalise_record(record: dict[str, Any]) -> dict[str, Any]:
    """Add the clean reading text, a readable title and a summary built from that text.

    Derived from ``content`` only, so it is applied to cached records on every run
    without re-reading source files.
    """
    record = dict(record)
    content = str(record.get("content") or "")
    text = clean_readable_text(content, transcript=True if record.get("file_type") in {"AUDIO", "VIDEO"} else None)
    source = record.get("source") or {}
    stem = Path(str(source.get("filename") or record.get("title") or "")).stem
    stem = re.sub(r"\s*\(\d+\)$", "", stem)  # "file (3)" download copies
    record["text"] = text
    record["title"] = clean_title(stem, text)
    record["summary"] = make_clean_summary(text) if text else ""
    return record


def apply_manual_categories(
    record: dict[str, Any], category_ids: list[str], segments: list[dict[str, Any]]
) -> dict[str, Any]:
    """Use topics chosen by a person (for example on upload) instead of the keyword rules."""
    record = dict(record)
    record.update({
        "categories": category_ids,
        "primary_category": category_ids[0] if category_ids else None,
        "segments": assign_segments(category_ids, segments),
        "classification_method": "manual",
        "classification_confidence": "high",
        "review_required": False,
        "processing_status": "processed" if record.get("content") else "needs_attention",
    })
    record["tags"] = build_tags(
        list(record.get("languages", [])), str(record.get("file_format", "UNKNOWN")),
        str(record.get("file_type", "OTHER")), record["segments"], category_ids, record.get("matched_keywords", {}),
    )
    return record


def apply_classifier(
    record: dict[str, Any], classifier: Classifier | None,
    categories: list[dict[str, Any]], segments: list[dict[str, Any]],
) -> dict[str, Any]:
    """Ask the optional classifier (Claude) when the keyword rules were unsure."""
    if not classifier or not record.get("review_required") or not record.get("content"):
        return record
    known = {category["id"] for category in categories}
    try:
        chosen = [c for c in classifier(str(record.get("text") or record["content"]), categories) if c in known][:3]
    except Exception as exc:  # the keyword result stays when the classifier is unavailable
        LOGGER.warning("Topic classifier failed for %s: %s", record.get("title"), exc)
        return record
    if not chosen:
        return record
    record = apply_manual_categories(record, chosen, segments)
    record["classification_method"] = "claude"
    record["classification_confidence"] = "medium"
    return record


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as file_handle:
        json.dump(payload, file_handle, ensure_ascii=False, indent=2)
        file_handle.write("\n")


def create_filter_options(
    documents: list[dict[str, Any]],
    categories: list[dict[str, Any]],
    segments: list[dict[str, Any]],
) -> dict[str, Any]:
    language_counts: Counter[str] = Counter()
    format_counts: Counter[str] = Counter()
    file_type_counts: Counter[str] = Counter()
    segment_counts: Counter[str] = Counter()
    category_counts: Counter[str] = Counter()
    tag_counts: Counter[str] = Counter()

    for document in documents:
        for language in document["languages"]:
            language_counts[language] += 1
        if document["language"] in {"UNKNOWN", "OTHER", "MIXED"}:
            language_counts[document["language"]] += 1
        format_counts[document["file_format"]] += 1
        file_type_counts[document["file_type"]] += 1
        segment_counts.update(document["segments"])
        category_counts.update(document["categories"])
        tag_counts.update(document["tags"])

    return {
        "languages": [
            {"id": code, "label": {"EN": "English", "CS": "Czech", "MIXED": "Mixed", "UNKNOWN": "Unknown", "OTHER": "Other"}.get(code, code), "count": count}
            for code, count in sorted(language_counts.items())
        ],
        "segments": [
            {"id": segment["id"], "label": segment.get("name", segment["id"]), "count": segment_counts.get(segment["id"], 0)}
            for segment in segments
        ],
        "categories": [
            {"id": category["id"], "label": category.get("name", category["id"]), "label_cs": category.get("name_cs", category.get("name", category["id"])), "count": category_counts.get(category["id"], 0)}
            for category in categories
        ],
        "file_formats": [{"id": code, "label": code, "count": count} for code, count in sorted(format_counts.items())],
        "file_types": [{"id": code, "label": code.title(), "count": count} for code, count in sorted(file_type_counts.items())],
        "tags": [{"id": tag, "label": tag.replace("_", " ").title(), "count": count} for tag, count in sorted(tag_counts.items())],
    }


def replace_output_directory(build_dir: Path, output_dir: Path) -> None:
    backup_dir = output_dir.with_name(output_dir.name + ".previous")
    if backup_dir.exists():
        shutil.rmtree(backup_dir)
    if output_dir.exists():
        output_dir.replace(backup_dir)
    try:
        build_dir.replace(output_dir)
    except Exception:
        if backup_dir.exists() and not output_dir.exists():
            backup_dir.replace(output_dir)
        raise
    if backup_dir.exists():
        shutil.rmtree(backup_dir)
    (output_dir / ".gitkeep").touch(exist_ok=True)


def load_previous_index(output_dir: Path) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    """Load the previous document index and manifest for incremental processing."""
    documents_path = output_dir / "documents.json"
    manifest_path = output_dir / "manifest.json"
    if not documents_path.is_file() or not manifest_path.is_file():
        return {}, {}

    try:
        documents_payload = json.loads(documents_path.read_text(encoding="utf-8"))
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        records = documents_payload.get("documents", [])
        if not isinstance(records, list):
            raise ValueError("documents.json does not contain a documents list")

        previous: dict[str, dict[str, Any]] = {}
        for record in records:
            if not isinstance(record, dict):
                continue
            source = record.get("source", {})
            relative_path = source.get("relative_path") if isinstance(source, dict) else None
            if relative_path:
                previous[str(relative_path)] = record
        return previous, manifest if isinstance(manifest, dict) else {}
    except (OSError, json.JSONDecodeError, ValueError, TypeError) as exc:
        LOGGER.warning("Could not reuse previous index; all supported files will be processed: %s", exc)
        return {}, {}


def taxonomy_fingerprint(categories_path: Path, segments_path: Path) -> str:
    """Hash the category and segment configuration used for classification."""
    digest = hashlib.sha256()
    for path in (categories_path, segments_path):
        digest.update(path.name.encode("utf-8"))
        digest.update(b"\0")
        digest.update(path.read_bytes())
        digest.update(b"\0")
    return digest.hexdigest()


def refresh_cached_classification(
    record: dict[str, Any],
    categories: list[dict[str, Any]],
    segments: list[dict[str, Any]],
) -> dict[str, Any]:
    """Reclassify cached extracted text after taxonomy changes, without re-reading the file."""
    refreshed = dict(record)
    content = str(record.get("content", ""))
    classification = classify_document(content, categories)
    segment_ids = assign_segments(classification["categories"], segments)

    languages = list(record.get("languages", []))
    primary_language = str(record.get("language", "UNKNOWN"))
    if primary_language in {"UNKNOWN", "OTHER", "MIXED"} and primary_language not in languages:
        languages.append(primary_language)

    tags = build_tags(
        languages,
        str(record.get("file_format", "UNKNOWN")),
        str(record.get("file_type", "OTHER")),
        segment_ids,
        classification["categories"],
        classification["matched_keywords"],
    )

    refreshed.update({
        "segments": segment_ids,
        "categories": classification["categories"],
        "primary_category": classification["primary_category"],
        "category_scores": classification["category_scores"],
        "matched_keywords": classification["matched_keywords"],
        "tags": tags,
        "classification_method": classification["classification_method"],
        "classification_confidence": classification["classification_confidence"],
        "review_required": classification["review_required"],
        "processing_status": (
            "processed"
            if content and classification["categories"] and not classification["review_required"]
            else "needs_review" if content else "needs_attention"
        ),
    })
    return refreshed


def run_pipeline(
    raw_dir: Path,
    output_dir: Path,
    categories_path: Path,
    segments_path: Path,
    *,
    force: bool = False,
    retry_failed: bool = False,
    uploads_dir: Path | None = None,
    manual_categories: dict[str, list[str]] | None = None,
    classifier: Classifier | None = None,
    enricher: enrich.Enricher | None = None,
    ai_cache_dir: Path | None = None,
    ai_upgrade: bool = False,
) -> dict[str, Any]:
    """Incrementally index new/changed files and reuse unchanged document records.

    Existing extracted content is reused when the source file hash is unchanged.
    Set ``force=True`` to re-extract every supported file, or ``retry_failed=True``
    to retry unchanged files whose previous extraction did not produce usable text.

    AI results cached in ``ai_cache_dir`` are merged into every run. With an ``enricher``
    (Claude), new and changed files are processed by AI too; ``ai_upgrade=True`` also
    processes unchanged files that only have the Python result (or an older AI result).
    """
    raw_dir = raw_dir.resolve()
    output_dir = output_dir.resolve()
    categories_path = categories_path.resolve()
    segments_path = segments_path.resolve()
    categories, segments = load_taxonomy(categories_path, segments_path)

    if not raw_dir.exists():
        raise FileNotFoundError(f"Raw data directory does not exist: {raw_dir}. Create it and add source files first.")
    if not raw_dir.is_dir():
        raise NotADirectoryError(f"Raw data path is not a directory: {raw_dir}")
    if output_dir == raw_dir or raw_dir in output_dir.parents or output_dir in raw_dir.parents:
        raise ValueError("The processed output directory must not be inside data/raw.")

    manual_categories = manual_categories or {}
    # (file, root folder, relative path in the index). Uploads get the UPLOAD_PREFIX.
    sources: list[tuple[Path, Path, str]] = [
        (path, raw_dir, safe_relative_path(path, raw_dir))
        for path in sorted(raw_dir.rglob("*")) if path.is_file() and path.name != ".gitkeep"
    ]
    if uploads_dir is not None and uploads_dir.is_dir():
        uploads_dir = uploads_dir.resolve()
        sources += [
            (path, uploads_dir, UPLOAD_PREFIX + safe_relative_path(path, uploads_dir))
            for path in sorted(uploads_dir.rglob("*"))
            if path.is_file() and not path.name.startswith(".")
        ]
    all_files = [path for path, _, _ in sources]
    supported = [(path, root, rel) for path, root, rel in sources if path.suffix.lower() in SUPPORTED_EXTENSIONS]
    supported_files = [path for path, _, _ in supported]
    skipped_files = [
        {"file": rel, "reason": f"Unsupported extension: {path.suffix or '(none)'}"}
        for path, _, rel in sources if path.suffix.lower() not in SUPPORTED_EXTENSIONS
    ]
    LOGGER.info("Found %d files; %d supported formats.", len(all_files), len(supported_files))

    previous_by_path, previous_manifest = load_previous_index(output_dir)
    current_taxonomy_hash = taxonomy_fingerprint(categories_path, segments_path)
    previous_taxonomy_hash = previous_manifest.get("taxonomy_sha256")
    previous_pipeline_version = previous_manifest.get("pipeline_version")
    # The earlier 2.0 index predates pipeline_version/taxonomy_sha256. Its records
    # already contain extracted text and source hashes, so migrate it by reusing
    # that text and refreshing classification rather than transcribing everything again.
    legacy_cache = (
        previous_pipeline_version is None
        and previous_manifest.get("schema_version") == "2.0"
        and bool(previous_by_path)
    )
    cache_compatible = previous_pipeline_version == PIPELINE_VERSION or legacy_cache
    taxonomy_changed = previous_taxonomy_hash != current_taxonomy_hash

    if force:
        LOGGER.info("Force mode enabled: all supported files will be re-extracted.")
    elif not cache_compatible and previous_by_path:
        LOGGER.info("Pipeline version changed or cache is incompatible; all supported files will be reprocessed.")

    documents: list[dict[str, Any]] = []
    new_count = 0
    changed_count = 0
    unchanged_count = 0
    retried_count = 0
    reclassified_count = 0
    ai_processed_count = 0
    ai_failed_count = 0

    for path, source_root, relative_path in supported:
        current_hash = sha256_file(path)
        previous = previous_by_path.get(relative_path)
        previous_source = previous.get("source", {}) if previous else {}
        previous_hash = previous_source.get("sha256") if isinstance(previous_source, dict) else None
        previous_extraction_status = previous.get("extraction_status") if previous else None
        has_cached_content = previous is not None and isinstance(previous.get("content"), str)

        should_extract = (
            force
            or not cache_compatible
            or previous is None
            or previous_hash != current_hash
            or not has_cached_content
            # A crash (for example a missing reader package) is retried on the next run.
            or previous_extraction_status == "failed"
        )

        retrying = False
        if not should_extract and retry_failed and previous_extraction_status != "processed":
            should_extract = True
            retrying = True

        if should_extract:
            if previous is None:
                new_count += 1
                reason = "new"
            elif retrying:
                retried_count += 1
                reason = "retrying previously unsuccessful extraction"
            elif previous_hash != current_hash:
                changed_count += 1
                reason = "changed"
            else:
                # Force mode or a pipeline-version migration.
                changed_count += 1
                reason = "forced/version refresh"
            LOGGER.info("Processing %s file: %s", reason, relative_path)
            document = build_document_record(path, source_root, categories, segments, current_hash)
            if relative_path.startswith(UPLOAD_PREFIX):
                document["source"]["relative_path"] = relative_path
                document["source"]["origin"] = "upload"
            document = apply_classifier(finalise_record(document), classifier, categories, segments)
        else:
            document = previous
            unchanged_count += 1
            if taxonomy_changed:
                document = refresh_cached_classification(document, categories, segments)
                reclassified_count += 1
                LOGGER.info("Reclassified cached content (taxonomy changed): %s", relative_path)
            else:
                LOGGER.debug("Skipping unchanged file: %s", relative_path)
        document = finalise_record(document)
        entry = enrich.load_entry(ai_cache_dir, current_hash)
        if enricher and ai_cache_dir and not enrich.is_current(entry) and (should_extract or ai_upgrade):
            LOGGER.info("AI processing: %s", relative_path)
            try:
                fresh = enricher(enrich.material_for(document, path), categories)
            except Exception as exc:  # the Python result stays
                LOGGER.warning("AI processing failed for %s: %s", relative_path, exc)
                fresh = None
            if fresh:
                enrich.save_entry(ai_cache_dir, current_hash, fresh)
                entry = fresh
                ai_processed_count += 1
            else:
                ai_failed_count += 1
        document = enrich.apply_entry(document, entry, categories, segments, assign_segments, build_tags)
        if relative_path in manual_categories:
            document = apply_manual_categories(document, manual_categories[relative_path], segments)
        documents.append(document)

    documents.sort(key=lambda document: (str(document.get("title", "")).casefold(), str(document.get("id", ""))))
    current_paths = {rel for _, _, rel in supported}
    removed_paths = sorted(set(previous_by_path) - current_paths)

    build_dir = output_dir.with_name(output_dir.name + ".building")
    if build_dir.exists():
        shutil.rmtree(build_dir)
    build_dir.mkdir(parents=True, exist_ok=True)

    category_map: dict[str, list[str]] = {category["id"]: [] for category in categories}
    segment_map: dict[str, list[str]] = {segment["id"]: [] for segment in segments}
    for document in documents:
        for category_id in document.get("categories", []):
            category_map.setdefault(category_id, []).append(document["id"])
        for segment_id in document.get("segments", []):
            segment_map.setdefault(segment_id, []).append(document["id"])

    generated_at = datetime.now(timezone.utc).isoformat()
    documents_payload = {
        "schema_version": "2.1",
        "generated_at": generated_at,
        "document_count": len(documents),
        "documents": documents,
    }
    write_json(build_dir / "documents.json", documents_payload)

    category_definitions: dict[str, dict[str, Any]] = {}
    for category in categories:
        category_id = category["id"]
        definition = {
            "id": category_id,
            "name": category.get("name", category_id),
            "name_cs": category.get("name_cs", category.get("name", category_id)),
            "description": category.get("description", ""),
            "document_ids": category_map.get(category_id, []),
            "document_count": len(category_map.get(category_id, [])),
        }
        category_definitions[category_id] = definition
        write_json(build_dir / "categories" / f"{category_id}.json", definition)

    segment_definitions: dict[str, dict[str, Any]] = {}
    for segment in segments:
        segment_id = segment["id"]
        definition = {
            "id": segment_id,
            "name": segment.get("name", segment_id),
            "name_cs": segment.get("name_cs", segment.get("name", segment_id)),
            "description": segment.get("description", ""),
            "category_ids": segment.get("category_ids", []),
            "document_ids": segment_map.get(segment_id, []),
            "document_count": len(segment_map.get(segment_id, [])),
        }
        segment_definitions[segment_id] = definition
        write_json(build_dir / "segments" / f"{segment_id}.json", definition)

    filters = create_filter_options(documents, categories, segments)
    write_json(build_dir / "filters.json", filters)

    counts = Counter(document.get("processing_status", "needs_attention") for document in documents)
    extraction_errors = sum(1 for doc in documents if doc.get("extraction_status") == "failed")
    manifest = {
        "schema_version": "2.1",
        "pipeline_version": PIPELINE_VERSION,
        "generated_at": generated_at,
        "raw_directory": "data/raw",
        "uploads_directory": "data/uploads",
        "taxonomy_sha256": current_taxonomy_hash,
        "documents_total": len(documents),
        "documents_processed": counts.get("processed", 0),
        "documents_needing_review": counts.get("needs_review", 0),
        "documents_needing_attention": counts.get("needs_attention", 0),
        "documents_with_extraction_errors": extraction_errors,
        "documents_missing_tools": sum(1 for doc in documents if doc.get("missing_tool")),
        "documents_needing_classification_review": sum(1 for doc in documents if doc.get("review_required")),
        "documents_new_this_run": new_count,
        "documents_changed_this_run": changed_count,
        "documents_unchanged_reused": unchanged_count,
        "documents_retried": retried_count,
        "documents_reclassified": reclassified_count,
        "documents_removed_since_last_run": len(removed_paths),
        "documents_ai": sum(1 for doc in documents if enrich.ai_state(doc) == "ai"),
        "documents_ai_outdated": sum(1 for doc in documents if enrich.ai_state(doc) == "outdated"),
        "documents_python": sum(1 for doc in documents if enrich.ai_state(doc) == "python"),
        "ai_prompt_version": enrich.AI_PROMPT_VERSION,
        "ai_processed_this_run": ai_processed_count,
        "ai_failed_this_run": ai_failed_count,
        "removed_files": removed_paths,
        "force_reprocess": force,
        "retry_failed": retry_failed,
        "unsupported_files_skipped": skipped_files,
        "categories": category_definitions,
        "segments": segment_definitions,
        "notes": [
            "Unchanged source files reuse their previous extracted content and classification.",
            "New and modified source files are extracted again.",
            "Files removed from data/raw are removed from the generated index on the next run.",
            "Use --force to re-extract every supported file or --retry-failed to retry previous extraction failures/attention items.",
            "A taxonomy change reclassifies cached extracted text without re-reading the source files.",
            "Raw source files were read but not modified.",
            "Files uploaded in the library are read from data/uploads (paths start with @uploads/).",
            "The text field is a cleaned reading version of content (no page markers, slide numbers or timestamps).",
            "Topic assignment uses configurable content keyword rules, unless the document was processed by AI.",
            "ingest_method is ai or python. AI results are cached per file hash in data/state/ai-ingest/ and merged into every run.",
            "Language detection uses langdetect when installed and a conservative fallback otherwise.",
            "Audio/video transcription requires faster-whisper; MP4/video audio extraction also requires FFmpeg.",
            "Documents marked review_required should be checked by an administrator.",
        ],
    }
    write_json(build_dir / "manifest.json", manifest)
    replace_output_directory(build_dir, output_dir)
    LOGGER.info(
        "Incremental run: %d new, %d changed/reprocessed, %d unchanged reused, %d retried, %d reclassified, %d removed.",
        new_count, changed_count, unchanged_count, retried_count, reclassified_count, len(removed_paths),
    )
    LOGGER.info("Generated %d document records in %s", len(documents), output_dir)
    return manifest


def load_manual_categories(uploads_dir: Path | None) -> dict[str, list[str]]:
    """Topics chosen on upload, saved by the web app in data/uploads/.topics.json."""
    if uploads_dir is None:
        return {}
    try:
        payload = json.loads((uploads_dir / ".topics.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    if not isinstance(payload, dict):
        return {}
    return {
        UPLOAD_PREFIX + str(name): [str(c) for c in ids if isinstance(c, str)]
        for name, ids in payload.items() if isinstance(ids, list) and ids
    }


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    project_root = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description="Extract, tag and index local company onboarding files.")
    parser.add_argument("--raw", type=Path, default=project_root / "data" / "raw", help="Source folder (default: data/raw)")
    parser.add_argument("--uploads", type=Path, default=project_root / "data" / "uploads", help="Files uploaded in the library (default: data/uploads)")
    parser.add_argument("--output", type=Path, default=project_root / "data" / "processed", help="Generated output folder (default: data/processed)")
    parser.add_argument("--categories", type=Path, default=project_root / "config" / "categories.json", help="Topic category definitions")
    parser.add_argument("--segments", type=Path, default=project_root / "config" / "segments.json", help="Top-level segment definitions")
    parser.add_argument("--verbose", action="store_true", help="Enable detailed logs")
    parser.add_argument("--force", action="store_true", help="Re-extract every supported file, even if unchanged")
    parser.add_argument("--retry-failed", action="store_true", help="Retry unchanged files whose previous extraction was unsuccessful")
    parser.add_argument("--ai-cache", type=Path, default=project_root / "data" / "state" / "ai-ingest", help="Cached AI results (default: data/state/ai-ingest)")
    parser.add_argument("--ai-upgrade", action="store_true", help="Also process unchanged Python documents with AI (needs LLM_API_KEY)")
    parser.add_argument("--no-ai", action="store_true", help="Do not call Claude, even when LLM_API_KEY is set")
    return parser.parse_args(argv)


def claude_enricher() -> enrich.Enricher | None:
    """The Claude enricher from the web app's assistant, or None without LLM_API_KEY or the anthropic package."""
    project_root = Path(__file__).resolve().parents[1]
    if str(project_root / "src") not in sys.path:
        sys.path.insert(0, str(project_root / "src"))
    from leaderhub import assistant  # noqa: PLC0415
    from leaderhub.config import load_settings  # noqa: PLC0415

    settings = load_settings(project_root)
    if not settings.llm_enabled:
        return None
    try:
        import anthropic  # noqa: F401, PLC0415
    except ImportError:
        LOGGER.warning("LLM_API_KEY is set but the anthropic package is missing (run make setup); using Python only.")
        return None
    return lambda material, categories: assistant.enrich_document(settings, material, categories)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO, format="%(levelname)s: %(message)s")
    enricher = None if args.no_ai else claude_enricher()
    if args.ai_upgrade and not enricher:
        LOGGER.error("--ai-upgrade needs LLM_API_KEY in .env and the anthropic package (make setup).")
        return 1
    LOGGER.info("Processing: %s", "Python + AI (Claude)" if enricher else "Python only (no LLM_API_KEY)")
    try:
        manifest = run_pipeline(
            args.raw, args.output, args.categories, args.segments,
            force=args.force,
            retry_failed=args.retry_failed,
            uploads_dir=args.uploads,
            manual_categories=load_manual_categories(args.uploads),
            enricher=enricher,
            ai_cache_dir=args.ai_cache,
            ai_upgrade=args.ai_upgrade,
        )
    except Exception as exc:
        LOGGER.error("Pipeline failed: %s", exc)
        return 1

    print("\nIngestion complete")
    print(f"Files indexed:              {manifest['documents_total']}")
    print(f"Fully classified:           {manifest['documents_processed']}")
    print(f"Needs category review:      {manifest['documents_needing_review']}")
    print(f"Needs extraction attention: {manifest['documents_needing_attention']}")
    print(f"Extraction errors:          {manifest['documents_with_extraction_errors']}")
    print(f"New files:                  {manifest['documents_new_this_run']}")
    print(f"Changed/reprocessed:        {manifest['documents_changed_this_run']}")
    print(f"Unchanged reused:           {manifest['documents_unchanged_reused']}")
    print(f"Retried:                    {manifest['documents_retried']}")
    print(f"Removed from index:         {manifest['documents_removed_since_last_run']}")
    print(f"Processed by AI / Python:   {manifest['documents_ai'] + manifest['documents_ai_outdated']} / {manifest['documents_python']}")
    print(f"AI this run (failed):       {manifest['ai_processed_this_run']} ({manifest['ai_failed_this_run']})")
    print(f"Output:                     {args.output}")
    if manifest["documents_missing_tools"]:
        print(f"\nSkipped {manifest['documents_missing_tools']} image, audio or video file(s): they need speech-to-text or OCR.\n"
              "The rest of the library works. To read them too, run 'make setup-full', then 'make ingest'.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
