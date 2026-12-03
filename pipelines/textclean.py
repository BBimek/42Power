"""Turn extracted text into clean, readable text and titles. Standard library only.

The raw extraction (``content``) keeps page markers, slide numbers and transcript
timestamps. ``clean_text`` removes that scaffolding so the library and the
assistant show plain paragraphs. Both functions are idempotent.
"""

from __future__ import annotations

import re
import unicodedata

TIMESTAMP_LINE = re.compile(r"^\s*\[\d{1,2}:\d{2}(?::\d{2})?\]\s*")
PAGE_MARKER = re.compile(r"^\s*\[Page \d+(?: - OCR)?\]\s*$", re.IGNORECASE)
SLIDE_ONLY = re.compile(r"^\s*(?:Slide|Snímek)\s+\d+\s*$", re.IGNORECASE)
SLIDE_PREFIX = re.compile(r"^\s*(?:Slide|Snímek)\s+\d+\s*[:.\-–]\s*", re.IGNORECASE)
# "| 0:12–0:34" style timings after a slide heading (any dash, or a broken character)
TIMING_SUFFIX = re.compile(r"\s*\|?\s*\d{1,2}:\d{2}\s*\S{1,3}\s*\d{1,2}:\d{2}\s*$")
SHEET_LINE = re.compile(r"^\s*Sheet:\s*", re.IGNORECASE)
NOTES_PREFIX = re.compile(r"^\s*Speaker notes:\s*", re.IGNORECASE)
BULLET = re.compile(r"^\s*(?:[•▪◦●■□➢►‣⁃©«@»]|o(?=\s+[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]))\s*")
PAGE_NUMBER_ONLY = re.compile(r"^\s*(?:\d{1,3}|\d{1,3}\s*/\s*\d{1,3}|page \d+|strana \d+)\s*$", re.IGNORECASE)
SENTENCE_END = re.compile(r"[.!?:;…\"”)]$")
TITLE_NOISE = re.compile(r"\b(?:wip|final|draft|copy|kopie|v\d+(?:\.\d+)*)\b", re.IGNORECASE)


def _normalise_chars(value: str) -> str:
    value = unicodedata.normalize("NFC", value)
    value = value.replace("�", "–").replace(" ", " ").replace("​", "")
    value = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", value)
    return value


def clean_line(line: str) -> str:
    line = TIMESTAMP_LINE.sub("", line)
    line = NOTES_PREFIX.sub("", line)
    line = SHEET_LINE.sub("", line)
    if SLIDE_PREFIX.match(line):
        line = TIMING_SUFFIX.sub("", SLIDE_PREFIX.sub("", line))
    line = BULLET.sub("- ", line)
    line = re.sub(r"[ \t]+", " ", line).strip()
    # Table rows from DOCX/PPTX/XLSX: drop empty cells and repeated cells.
    if " | " in line:
        cells: list[str] = []
        for cell in (c.strip() for c in line.split("|")):
            if cell and cell not in cells:
                cells.append(cell)
        line = " | ".join(cells)
    return line


def clean_text(content: str, *, transcript: bool | None = None) -> str:
    """Return readable paragraphs separated by blank lines."""
    if not content:
        return ""
    lines = _normalise_chars(content).splitlines()
    if transcript is None:
        stamped = sum(1 for line in lines if TIMESTAMP_LINE.match(line))
        transcript = stamped >= max(3, len([l for l in lines if l.strip()]) // 2)

    paragraphs: list[str] = []
    current: list[str] = []
    previous = ""

    def flush() -> None:
        if current:
            paragraphs.append(" ".join(current))
            current.clear()

    for raw in lines:
        if PAGE_MARKER.match(raw) or SLIDE_ONLY.match(raw):
            flush()
            continue
        line = clean_line(raw)
        if not line or PAGE_NUMBER_ONLY.match(line):
            flush() if not transcript else None
            continue
        if line == previous:  # repeated headers, OCR echoes
            continue
        previous = line
        if transcript:
            current.append(line)
            # Start a new paragraph after roughly five sentences of speech.
            if SENTENCE_END.search(line) and sum(len(x) for x in current) > 600:
                flush()
            continue
        if line.startswith("- ") or " | " in line:
            flush()
            paragraphs.append(line)
            continue
        if line[:1].islower():  # a sentence wrapped over two lines (PDF, OCR)
            if current and not SENTENCE_END.search(current[-1]):
                current.append(line)
                continue
            if not current and paragraphs and paragraphs[-1].startswith("- ") and not SENTENCE_END.search(paragraphs[-1]):
                paragraphs[-1] += " " + line
                continue
        flush()
        current.append(line)
    flush()

    text = "\n\n".join(p.strip() for p in paragraphs if p.strip())
    text = re.sub(r"\s+([,.;:!?])", r"\1", text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _looks_like_code(title: str) -> bool:
    words = re.findall(r"[^\W\d_]{3,}", title)
    return len(words) < 2


def clean_title(file_stem: str, text: str = "") -> str:
    """Readable title from a file name; falls back to the first heading when the name is a code."""
    title = _normalise_chars(file_stem)
    title = re.sub(r"\s+-\s+|\s*_-_\s*", " – ", title)
    title = title.replace("_", " ").replace("-", " ")
    title = TITLE_NOISE.sub(" ", title)
    title = re.sub(r"\s+", " ", title).strip(" –")
    if _looks_like_code(title) and text:
        lines = [line for line in text.split("\n") if line.strip()]
        first_sentence = re.split(r"(?<=[.!?])\s+", lines[0])[:1] if lines else []
        for candidate in lines + first_sentence:
            candidate = candidate.strip().lstrip("- ").split(" | ")[0]
            if 8 <= len(candidate) <= 90 and not _looks_like_code(candidate):
                title = candidate.rstrip(".:")
                break
    if title and title[0].islower():
        title = title[0].upper() + title[1:]
    return title or file_stem


def make_summary(text: str, limit: int = 320) -> str:
    """First prose sentences of the clean text (headings skipped), cut at a word boundary."""
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    prose = [p for p in paragraphs if len(p) >= 60 and re.search(r"[.!?]", p) and not p.startswith("- ")]
    flat = re.sub(r"\s+", " ", " ".join(prose or paragraphs)).strip()
    if not flat:
        return ""
    preview = ""
    for sentence in re.split(r"(?<=[.!?])\s+", flat):
        if len(preview) + len(sentence) + 1 > limit:
            break
        preview = f"{preview} {sentence}".strip()
    if len(preview) < 80:
        preview = flat[:limit].rsplit(" ", 1)[0] + ("…" if len(flat) > limit else "")
    return preview[:1].upper() + preview[1:]
