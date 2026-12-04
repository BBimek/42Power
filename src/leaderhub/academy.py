"""Škoda Training Academy (johtadro's driving campus game) inside Leader Hub.

The game runs in the browser (src/web/academy/). This module stores each player's progress in the
player file under "academy" and runs the game's AI coach through Claude, so the API key stays on
the server. The browser sends a prompt built from game state; the system prompt is fixed here.
"""

from __future__ import annotations

import json
from typing import Any

from . import assistant
from .config import Settings

MAX_PROGRESS_BYTES = 200_000
MAX_PROMPT_CHARS = 12_000
CHAPTERS = 10
TASKS_PER_CHAPTER = 10
COACH_KINDS = {"text", "exam"}

COACH_PROMPT = ("You are a supportive coach in a fictional leadership training game for new team leaders. "
                "Use only the game facts you are given. Do not invent actions or scores, and do not claim to know "
                "official Škoda policy. Keep answers short and practical, in plain text without Markdown.")

# The game's Crash Exam expects this shape (see enrichExamWithGemini in src/web/academy/js/academy.js).
EXAM_SCHEMA = {
    "type": "object",
    "properties": {
        "trainingSummary": {"type": "string"},
        "questions": {"type": "array", "items": {
            "type": "object",
            "properties": {"q": {"type": "string"}, "opts": {"type": "array", "items": {"type": "string"}},
                           "correct": {"type": "integer"}},
            "required": ["q", "opts", "correct"], "additionalProperties": False}},
    },
    "required": ["trainingSummary", "questions"],
    "additionalProperties": False,
}


class AcademyError(ValueError):
    pass


def clean_progress(raw: Any) -> dict[str, Any]:
    """Keeps the two saves the game writes ("campus" journey and "field" missions), within a size cap."""
    raw = raw if isinstance(raw, dict) else {}
    progress = {key: raw[key] for key in ("campus", "field") if isinstance(raw.get(key), dict)}
    if len(json.dumps(progress, ensure_ascii=False).encode("utf-8")) > MAX_PROGRESS_BYTES:
        raise AcademyError("Progress is too large.")
    return progress


def _number(value: Any, high: int) -> int:
    try:
        return max(0, min(high, int(value)))
    except (TypeError, ValueError):
        return 0


def summary(progress: dict[str, Any]) -> dict[str, Any]:
    """Chapters and tasks done for the Leader Hub Games tile."""
    state = progress.get("campus", {}).get("state")
    state = state if isinstance(state, dict) else {}
    runtimes = [r for r in state.get("runtimes", []) if isinstance(r, dict)][:CHAPTERS] \
        if isinstance(state.get("runtimes"), list) else []
    tasks = sum(min(TASKS_PER_CHAPTER, len(r["stepsTaken"])) for r in runtimes if isinstance(r.get("stepsTaken"), list))
    return {"chapters": sum(1 for r in runtimes if r.get("completed") is True), "chapters_total": CHAPTERS,
            "tasks": tasks, "tasks_total": CHAPTERS * TASKS_PER_CHAPTER,
            "saved": _number(state.get("totalSaved"), 10_000_000), "warnings": _number(state.get("warnings"), 100)}


def coach(settings: Settings, prompt: Any, kind: Any = "text") -> str | None:
    """Asks Claude for coaching text (or exam JSON). None when Claude is off or unavailable."""
    if not isinstance(prompt, str) or not prompt.strip():
        raise AcademyError("Missing prompt.")
    if len(prompt) > MAX_PROMPT_CHARS:
        raise AcademyError("Prompt is too long.")
    kind = kind if kind in COACH_KINDS else "text"
    client = assistant._client(settings)
    if client is None:
        return None
    output_config: dict[str, Any] = {"effort": "low"}
    if kind == "exam":
        output_config["format"] = {"type": "json_schema", "schema": EXAM_SCHEMA}
    response = assistant._create(client, {
        "model": settings.llm_model,
        "max_tokens": 2000,
        "system": COACH_PROMPT,
        "output_config": output_config,
        "messages": [{"role": "user", "content": prompt}],
    })
    return (assistant._text_of(response) or None) if response is not None else None
