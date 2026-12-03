"""Daily Four: one shared puzzle a day, in the style of word-grouping games.

Sixteen tiles hide four groups of four (lean, standards, Škoda history, who to call, …). The player picks four
tiles and submits them; four mistakes end the game. Every solved group shows why it belongs together, so
each day teaches something. Puzzles live in config/daily/*.json and rotate by date, so everyone plays the
same one and can compare results on the leaderboard.

Answers never reach the browser before they are found: tiles carry opaque ids and guesses are checked here.
Results are stored in the player file under "daily", one entry per date.
"""

from __future__ import annotations

import hashlib
import json
import random
from datetime import date, datetime
from pathlib import Path
from typing import Any

EPOCH = date(2026, 1, 1)  # puzzle No. 1
MAX_MISTAKES = 4
GROUPS = 4
SIZE = 4
KEEP_DAYS = 120


class DailyError(ValueError):
    pass


# ---------------------------------------------------------------------------- content
def load_puzzles(folder: Path) -> list[dict[str, Any]]:
    """All puzzles, in file-name order (the rotation order)."""
    if not folder.is_dir():
        return []
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(folder.glob("*.json"))]


def _both(value: Any) -> bool:
    return isinstance(value, dict) and all(isinstance(value.get(k), str) and value[k].strip() for k in ("cs", "en"))


def validate(puzzles: list[dict[str, Any]]) -> list[str]:
    errors: list[str] = []
    seen: set[str] = set()
    for puzzle in puzzles:
        pid = str(puzzle.get("id", "?"))
        if pid in seen:
            errors.append(f"{pid}: duplicate id")
        seen.add(pid)
        if not _both(puzzle.get("theme")):
            errors.append(f"{pid}: 'theme' needs cs and en")
        groups = puzzle.get("groups", [])
        if len(groups) != GROUPS:
            errors.append(f"{pid}: needs exactly {GROUPS} groups")
        if sorted(g.get("level") for g in groups) != list(range(1, GROUPS + 1)):
            errors.append(f"{pid}: group levels must be 1, 2, 3 and 4 (easiest to hardest)")
        texts = {"cs": set(), "en": set()}
        for group in groups:
            if not _both(group.get("title")) or not _both(group.get("why")):
                errors.append(f"{pid}: each group needs 'title' and 'why' in cs and en")
            if group.get("search") is not None and not str(group["search"]).strip():
                errors.append(f"{pid}: 'search' must not be empty")
            items = group.get("items", [])
            if len(items) != SIZE or not all(_both(i) for i in items):
                errors.append(f"{pid}: each group needs {SIZE} items with cs and en")
                continue
            for item in items:
                for lang in ("cs", "en"):
                    key = item[lang].strip().casefold()
                    if key in texts[lang]:
                        errors.append(f"{pid}: tile '{item[lang]}' appears twice")
                    texts[lang].add(key)
    return errors


# ---------------------------------------------------------------------------- the puzzle of the day
def number_for(day: date) -> int:
    return (day - EPOCH).days + 1


def puzzle_for(puzzles: list[dict[str, Any]], day: date) -> dict[str, Any]:
    if not puzzles:
        raise DailyError("No daily puzzles yet.")
    return puzzles[(number_for(day) - 1) % len(puzzles)]


def _tiles(puzzle: dict[str, Any]) -> list[dict[str, Any]]:
    """Every tile with an opaque id that does not reveal its group."""
    tiles = []
    for gi, group in enumerate(puzzle["groups"]):
        for ii, item in enumerate(group["items"]):
            tid = hashlib.sha256(f"{puzzle['id']}|{gi}|{ii}".encode()).hexdigest()[:10]
            tiles.append({"id": tid, "group": gi, "text": item})
    return tiles


def new_entry(puzzle: dict[str, Any], now_iso: str) -> dict[str, Any]:
    return {"puzzle": puzzle["id"], "found": [], "mistakes": 0, "rows": [], "tried": [],
            "started": now_iso, "finished": None}


def entry_for(player: dict[str, Any], puzzle: dict[str, Any], day: date, now_iso: str) -> dict[str, Any]:
    """Today's entry, created when the player first opens the puzzle (the clock starts then)."""
    daily = player.setdefault("daily", {})
    entry = daily.get(day.isoformat())
    if not entry or entry.get("puzzle") != puzzle["id"]:
        entry = daily[day.isoformat()] = new_entry(puzzle, now_iso)
        for old in sorted(daily)[:-KEEP_DAYS]:
            daily.pop(old, None)
    return entry


def _seconds(entry: dict[str, Any]) -> int | None:
    if not entry.get("finished"):
        return None
    start = datetime.fromisoformat(entry["started"])
    end = datetime.fromisoformat(entry["finished"])
    return max(0, int((end - start).total_seconds()))


def view(puzzle: dict[str, Any], day: date, entry: dict[str, Any], streak: int) -> dict[str, Any]:
    """What the player sees: the tiles still in play (shuffled for the day) and the groups found so far."""
    tiles = _tiles(puzzle)
    done = entry["finished"] is not None
    won = len(entry["found"]) == GROUPS
    shown = entry["found"] if not done or won else entry["found"] + [g for g in range(GROUPS) if g not in entry["found"]]
    left = [t for t in tiles if t["group"] not in shown]
    random.Random(f"{day.isoformat()}|{puzzle['id']}").shuffle(left)
    groups = puzzle["groups"]
    return {
        "date": day.isoformat(), "number": number_for(day), "theme": puzzle["theme"],
        "tiles": [{"id": t["id"], "text": t["text"]} for t in left],
        "found": [{"level": groups[g]["level"], "title": groups[g]["title"], "why": groups[g]["why"],
                   "search": groups[g].get("search"), "items": groups[g]["items"], "solved": g in entry["found"]}
                  for g in shown],
        "mistakes": entry["mistakes"], "max_mistakes": MAX_MISTAKES,
        "rows": entry["rows"] if done else [],  # the colours of earlier guesses would give the groups away
        "done": done, "won": won, "seconds": _seconds(entry), "streak": streak,
    }


def guess(puzzle: dict[str, Any], entry: dict[str, Any], ids: Any, now_iso: str) -> str:
    """Check four tiles. Returns 'correct', 'one_away', 'wrong' or 'repeat' (already tried, not counted)."""
    if entry["finished"]:
        raise DailyError("Today's puzzle is finished. Come back tomorrow!")
    if not isinstance(ids, list) or len(ids) != SIZE or len(set(map(str, ids))) != SIZE:
        raise DailyError(f"Pick exactly {SIZE} different tiles.")
    by_id = {t["id"]: t for t in _tiles(puzzle)}
    picked = [by_id.get(str(i)) for i in ids]
    if any(t is None or t["group"] in entry["found"] for t in picked):
        raise DailyError("Those tiles are not in play.")
    key = sorted(str(i) for i in ids)
    if key in entry["tried"]:
        return "repeat"
    entry["tried"].append(key)
    levels = [puzzle["groups"][t["group"]]["level"] for t in picked]
    entry["rows"].append(levels)  # for the shareable result grid
    counts = {}
    for t in picked:
        counts[t["group"]] = counts.get(t["group"], 0) + 1
    best_group, best = max(counts.items(), key=lambda kv: kv[1])
    if best == SIZE:
        entry["found"].append(best_group)
        if len(entry["found"]) == GROUPS:
            entry["finished"] = now_iso
        return "correct"
    entry["mistakes"] += 1
    if entry["mistakes"] >= MAX_MISTAKES:
        entry["finished"] = now_iso
    return "one_away" if best == SIZE - 1 else "wrong"


# ---------------------------------------------------------------------------- streaks and the leaderboard
def streak(player: dict[str, Any], day: date) -> int:
    """Puzzles won in a row, up to today (or yesterday, if today is not solved yet)."""
    daily = player.get("daily", {})
    won = {d for d, e in daily.items() if e.get("finished") and len(e.get("found", [])) == GROUPS}
    current = day if day.isoformat() in won else date.fromordinal(day.toordinal() - 1)
    count = 0
    while current.isoformat() in won:
        count += 1
        current = date.fromordinal(current.toordinal() - 1)
    return count


def leaderboard(players: list[dict[str, Any]], day: date, me: str) -> dict[str, Any]:
    """Everyone who finished today's puzzle: solved first, then fewer mistakes, then faster."""
    rows = []
    for player in players:
        entry = player.get("daily", {}).get(day.isoformat())
        if not entry or not entry.get("finished"):
            continue
        rows.append({"user": player.get("user"), "me": player.get("user") == me,
                     "won": len(entry["found"]) == GROUPS, "found": len(entry["found"]),
                     "mistakes": entry["mistakes"], "seconds": _seconds(entry), "streak": streak(player, day)})
    rows.sort(key=lambda r: (not r["won"], -r["found"], r["mistakes"], r["seconds"] or 0))
    for rank, row in enumerate(rows, start=1):
        row["rank"] = rank
    return {"date": day.isoformat(), "number": number_for(day), "rows": rows}


def summary(player: dict[str, Any], players: list[dict[str, Any]], day: date) -> dict[str, Any]:
    """Today at a glance, without opening the puzzle (opening it starts the clock)."""
    entry = player.get("daily", {}).get(day.isoformat()) or {}
    finished = sum(1 for p in players if (p.get("daily", {}).get(day.isoformat()) or {}).get("finished"))
    return {"number": number_for(day), "started": bool(entry), "done": bool(entry.get("finished")),
            "won": len(entry.get("found", [])) == GROUPS, "mistakes": entry.get("mistakes", 0),
            "streak": streak(player, day), "finished_today": finished}
