"""Leader on Duty (Alex's plant-map game) inside Leader Hub: content files and per-user progress.

The game itself runs in the browser (web/duty/). Content lives in config/duty/ and progress is
stored in the player file under "duty". The simulation runs on the client, so progress is
cleaned and capped here rather than re-computed.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

CONTENT_PATH = re.compile(r"(?:levels/)?[a-z0-9][a-z0-9_-]{0,63}\.json")
SHORT_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,63}")
MAX_CONTENT_BYTES = 500_000
MAX_LEVEL_XP = 5000


class DutyError(ValueError):
    pass


def content_file(duty_dir: Path, relative: str) -> Path:
    """The content file for a request path, or DutyError. Only .json files directly in config/duty or levels/."""
    if not CONTENT_PATH.fullmatch(relative):
        raise DutyError("Unknown content file.")
    return duty_dir / relative


def save_content(duty_dir: Path, relative: str, payload: Any) -> tuple[Path, str]:
    """Checks an admin edit and returns where to write it and the text."""
    path = content_file(duty_dir, relative)
    text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    if len(text.encode("utf-8")) > MAX_CONTENT_BYTES:
        raise DutyError("Content file is too large.")
    return path, text


def _ids(values: Any, limit: int = 300) -> list[str]:
    if not isinstance(values, list):
        return []
    out: list[str] = []
    for value in values:
        if isinstance(value, str) and SHORT_ID.fullmatch(value) and value not in out:
            out.append(value)
    return out[:limit]


def _int(value: Any, low: int, high: int) -> int:
    try:
        return int(max(low, min(high, int(value))))
    except (TypeError, ValueError):
        return low


def clean_progress(raw: Any) -> dict[str, Any]:
    """Keeps only the fields the game uses, with sane types and limits."""
    raw = raw if isinstance(raw, dict) else {}
    levels: dict[str, Any] = {}
    for level_id, record in list((raw.get("levels") or {}).items())[:50] if isinstance(raw.get("levels"), dict) else []:
        if not (isinstance(level_id, str) and SHORT_ID.fullmatch(level_id) and isinstance(record, dict)):
            continue
        levels[level_id] = {"stars": _int(record.get("stars"), 0, 3), "xp": _int(record.get("xp"), 0, MAX_LEVEL_XP),
                            "done": bool(record.get("done")), "quizTries": _int(record.get("quizTries"), 0, 1000),
                            "quizStar": bool(record.get("quizStar"))}
    tests = []
    for test in (raw.get("tests") or [])[-20:] if isinstance(raw.get("tests"), list) else []:
        if isinstance(test, dict):
            tests.append({"mode": "short" if test.get("mode") == "short" else "full", "percent": _int(test.get("percent"), 0, 100),
                          "passed": bool(test.get("passed")), "date": str(test.get("date", ""))[:40]})
    voucher = raw.get("voucher")
    if isinstance(voucher, dict) and isinstance(voucher.get("code"), str):
        voucher = {"code": voucher["code"][:40], "date": str(voucher.get("date", ""))[:40]}
    else:
        voucher = None
    return {"levels": levels, "contacts": _ids(raw.get("contacts")), "policies": _ids(raw.get("policies")),
            "badges": _ids(raw.get("badges"), 50), "tests": tests, "unlocked": _ids(raw.get("unlocked"), 50),
            "certified": bool(raw.get("certified")), "voucher": voucher}


def challenge_ids(duty_dir: Path) -> set[str]:
    """Ids of the open challenges that levels use as major conflicts ("challenge" in an event or follow-up)."""
    ids: set[str] = set()
    for path in sorted((duty_dir / "levels").glob("*.json")):
        try:
            level = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        for event in [*level.get("events", []), *level.get("followups", [])]:
            if isinstance(event, dict) and isinstance(event.get("challenge"), str):
                ids.add(event["challenge"])
    return ids


def summary(duty_dir: Path, progress: dict[str, Any]) -> dict[str, Any]:
    """XP, stars and badges for the Leader Hub Games tile."""
    journey = json.loads((duty_dir / "journey.json").read_text(encoding="utf-8"))
    levels = progress.get("levels", {})
    return {"xp": sum(r.get("xp", 0) for r in levels.values()), "xp_goal": journey.get("xpGoal"),
            "stars": sum(r.get("stars", 0) for r in levels.values()), "max_stars": 3 * len(journey.get("levels", [])),
            "played": len(levels), "certified": bool(progress.get("certified"))}
