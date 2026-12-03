"""'My people', the company directory and Drive through time: content loading and rules.

Everything here is pure (no file access except load_content) so it is easy to test.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

MAX_NOTE = 2000
MAX_TOPICS = 12
MAX_TOPIC = 60
ADDED_GROUP = "added"
STATUSES = ("not_met", "met", "one_to_one")


class PeopleError(ValueError):
    """The change is not allowed (unknown person, bad note or status...)."""


# ---------------------------------------------------------------- content

def load_content(game_dir: Path) -> dict[str, Any]:
    """Read config/game: people.json, company.json, directory.json and history.json."""
    def read(path: Path) -> Any:
        return json.loads(path.read_text(encoding="utf-8"))

    people = read(game_dir / "people.json") if (game_dir / "people.json").is_file() else {"groups": [], "people": []}
    company = read(game_dir / "company.json") if (game_dir / "company.json").is_file() else {"pillars": []}
    directory = read(game_dir / "directory.json") if (game_dir / "directory.json").is_file() else {"people": []}
    history = read(game_dir / "history.json") if (game_dir / "history.json").is_file() else {"eras": []}
    return {"groups": people.get("groups", []), "people": people.get("people", []),
            "company": company, "directory": directory.get("people", []), "history": history}


def validate_content(content: dict[str, Any]) -> list[str]:
    """Return a list of problems. An empty list means the content is valid."""
    errors: list[str] = []
    people = {p.get("id"): p for p in content["people"]}
    groups = {g.get("id") for g in content["groups"]}
    for person in content["people"]:
        if person.get("group") not in groups:
            errors.append(f"person {person.get('id')}: unknown group {person.get('group')}")
        hours = person.get("hours")
        if hours is not None and not (isinstance(hours, dict) and hours.get("days") and _is_time(hours.get("from"))
                                      and _is_time(hours.get("to"))):
            errors.append(f"person {person.get('id')}: 'hours' needs 'days', 'from' and 'to' (HH:MM)")
        for key in ("role", "helps", "not_my_area"):
            if not isinstance(person.get(key), dict) or not person[key].get("en") or not person[key].get("cs"):
                errors.append(f"person {person.get('id')}: '{key}' needs 'en' and 'cs'")
    for entry in content.get("directory", []):
        if entry.get("id") in people or not str(entry.get("id", "")).startswith("d-"):
            errors.append(f"directory {entry.get('id')}: ids start with 'd-' and differ from the game cast")
        if not entry.get("name") or not isinstance(entry.get("role"), dict):
            errors.append(f"directory {entry.get('id')}: needs 'name' and 'role'")
    errors += validate_history(content.get("history", {"eras": []}))
    return errors


HISTORY_VEHICLES = {"bicycle", "motorcycle", "veteran", "twenties", "thirties", "fifties", "sixties", "eighties", "nineties", "ev"}
HISTORY_SKIES = {"sepia", "classic", "war", "modern", "electric"}


def validate_history(history: dict[str, Any]) -> list[str]:
    """Checks for config/game/history.json (the "Drive through time" game)."""
    errors: list[str] = []
    seen: set[str] = set()
    for i, era in enumerate(history.get("eras", [])):
        where = f"history era {era.get('id') or i + 1}"
        if not era.get("id") or era["id"] in seen:
            errors.append(f"{where}: needs a unique 'id'")
        seen.add(era.get("id"))
        vehicle = era.get("vehicle") or {}
        if vehicle.get("kind") not in HISTORY_VEHICLES:
            errors.append(f"{where}: vehicle kind must be one of {sorted(HISTORY_VEHICLES)}")
        if not isinstance(vehicle.get("top_kmh"), (int, float)) or vehicle["top_kmh"] <= 0:
            errors.append(f"{where}: vehicle needs a positive 'top_kmh'")
        if era.get("sky") not in HISTORY_SKIES:
            errors.append(f"{where}: sky must be one of {sorted(HISTORY_SKIES)}")
        if not era.get("facts"):
            errors.append(f"{where}: needs at least one fact")
        question = era.get("question") or {}
        options = question.get("options") or []
        if len(options) < 2 or not isinstance(question.get("correct"), int) or not 0 <= question["correct"] < len(options):
            errors.append(f"{where}: question needs 2+ options and a valid 'correct' index")
        for link in era.get("links", []) + (history.get("sources", []) if i == 0 else []):
            if not str(link.get("url", "")).startswith("https://"):
                errors.append(f"{where}: link '{link.get('label')}' must use https://")
    return errors


# ---------------------------------------------------------------- "Drive through time" milestones

def history_record(player: dict[str, Any]) -> dict[str, Any]:
    record = player.setdefault("history", {})
    record.setdefault("milestones", {})
    record.setdefault("best", None)
    record.setdefault("plays", 0)
    return record


def history_progress(content: dict[str, Any], player: dict[str, Any]) -> dict[str, Any]:
    """Milestones per era: earned (answered right at least once) or only tried."""
    record = history_record(player)
    eras = content["history"].get("eras", [])
    milestones = {e["id"]: record["milestones"][e["id"]] for e in eras if e["id"] in record["milestones"]}
    return {"milestones": milestones, "earned": sum(1 for m in milestones.values() if m.get("right")),
            "total": len(eras), "best": record["best"], "plays": record["plays"]}


def history_view(content: dict[str, Any], player: dict[str, Any]) -> dict[str, Any]:
    """The history content without answers, plus the player's progress."""
    history = content["history"]
    eras = []
    for era in history.get("eras", []):
        question = {k: v for k, v in (era.get("question") or {}).items() if k not in {"correct", "explanation"}}
        eras.append({**era, "question": question})
    return {**history, "eras": eras, "progress": history_progress(content, player)}


def history_answer(content: dict[str, Any], player: dict[str, Any], era_id: str, choice: Any, now_iso: str) -> dict[str, Any]:
    era = next((e for e in content["history"].get("eras", []) if e.get("id") == era_id), None)
    if era is None:
        raise PeopleError(f"Unknown era: {era_id}")
    question = era["question"]
    if not isinstance(choice, int) or isinstance(choice, bool) or not 0 <= choice < len(question["options"]):
        raise PeopleError("Choose one of the answers.")
    right = choice == question["correct"]
    milestone = history_record(player)["milestones"].setdefault(era_id, {"right": False, "tries": 0, "at": None})
    milestone["tries"] += 1
    new_milestone = right and not milestone["right"]
    if new_milestone:
        milestone["right"] = True
        milestone["at"] = now_iso
    return {"right": right, "correct": question["correct"], "explanation": question.get("explanation"),
            "new_milestone": new_milestone,
            "progress": history_progress(content, player)}


def history_finish(content: dict[str, Any], player: dict[str, Any], body: dict[str, Any], now_iso: str) -> dict[str, Any]:
    """Records a finished drive. Only full runs (all eras) count for the best score."""
    record = history_record(player)
    total = len(content["history"].get("eras", []))

    def clamp(value: Any, high: float) -> int:
        try:
            return int(max(0, min(high, float(value))))
        except (TypeError, ValueError):
            return 0

    record["plays"] += 1
    new_best = False
    if body.get("full") is True:
        score = clamp(body.get("score"), total * 120)
        result = {"score": score, "right": clamp(body.get("right"), total), "time": clamp(body.get("time"), 24 * 3600), "at": now_iso}
        if record["best"] is None or score > record["best"].get("score", 0):
            record["best"] = result
            new_best = True
    return {"new_best": new_best, "progress": history_progress(content, player)}


def _is_time(value: Any) -> bool:
    text = str(value or "")
    return len(text) == 5 and text[2] == ":" and text[:2].isdigit() and text[3:].isdigit()         and int(text[:2]) < 24 and int(text[3:]) < 60


def people_by_id(content: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {p["id"]: p for p in content["people"]}


# ---------------------------------------------------------------- player (people)

def new_player(user: str) -> dict[str, Any]:
    return {"user": user, "people": {}, "contacts": []}


def directory_by_id(content: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {p["id"]: p for p in content.get("directory", [])}


def contact_ids(player: dict[str, Any]) -> list[str]:
    """Directory people the player added to My people, in the order they were added."""
    return player.setdefault("contacts", [])


def add_contact(content: dict[str, Any], player: dict[str, Any], directory_id: str, now_iso: str) -> None:
    if directory_id not in directory_by_id(content):
        raise PeopleError("Unknown person in the company directory.")
    if directory_id in contact_ids(player):
        raise PeopleError("This person is already in your contacts.")
    contact_ids(player).append(directory_id)
    state = person_state(player, directory_id)
    if state["status"] == "not_met":
        state.update(status="met", met_at=now_iso, met_via="you")


def remove_contact(player: dict[str, Any], directory_id: str) -> None:
    if directory_id not in contact_ids(player):
        raise PeopleError("Only people you added can be removed.")
    contact_ids(player).remove(directory_id)
    player["people"].pop(directory_id, None)


def directory_view(content: dict[str, Any], player: dict[str, Any]) -> list[dict[str, Any]]:
    added = set(contact_ids(player))
    return [{key: entry.get(key) for key in ("id", "name", "initials", "color", "role", "department", "where", "ask_about")}
            | {"added": entry["id"] in added} for entry in content.get("directory", [])]


def person_state(player: dict[str, Any], person_id: str) -> dict[str, Any]:
    return player["people"].setdefault(person_id, {"status": "not_met", "facts": [], "note": ""})


def update_person(content: dict[str, Any], player: dict[str, Any], person_id: str,
                  changes: dict[str, Any], now_iso: str) -> dict[str, Any]:
    """Apply a note or status change from 'My people'."""
    if person_id not in people_by_id(content) and person_id not in contact_ids(player):
        raise PeopleError("Unknown person.")
    state = person_state(player, person_id)
    if "note" in changes:
        if not isinstance(changes["note"], str):
            raise PeopleError("The note must be text.")
        state["note"] = changes["note"].strip()[:MAX_NOTE]
        state["note_at"] = now_iso
    if "topics" in changes:
        topics = changes["topics"]
        if topics is None:
            state.pop("topics", None)  # back to the default topics
        else:
            if not isinstance(topics, list) or not all(isinstance(item, str) for item in topics):
                raise PeopleError("Topics must be a list of text.")
            cleaned = []
            for item in topics:
                item = " ".join(item.split())[:MAX_TOPIC]
                if item and item.lower() not in {c.lower() for c in cleaned}:
                    cleaned.append(item)
            state["topics"] = cleaned[:MAX_TOPICS]
    if "status" in changes:
        status = changes["status"]
        if status not in STATUSES:
            raise PeopleError(f"Status must be one of {', '.join(STATUSES)}.")
        if status != "not_met" and state["status"] == "not_met":
            state["met_at"] = now_iso
            state["met_via"] = "you"
        if status == "one_to_one":
            state["one_to_one_at"] = now_iso
        state["status"] = status
    return state


def person_public(person: dict[str, Any]) -> dict[str, Any]:
    """The basic facts shown about a person."""
    return {key: person.get(key) for key in ("id", "name", "initials", "color", "role", "group")}


def people_view(content: dict[str, Any], player: dict[str, Any]) -> dict[str, Any]:
    directory = directory_by_id(content)
    entries = [(person, False) for person in content["people"]]
    entries += [({**directory[pid], "group": ADDED_GROUP, "known": True}, True) for pid in contact_ids(player) if pid in directory]
    people = []
    for person, added in entries:
        state = player["people"].get(person["id"], {})
        people.append({**person_public(person),
                       **{key: person.get(key) for key in ("where", "helps", "known", "hours", "email", "phone", "ask_about", "quiz",
                                                           "department")},
                       "added": added, "topics": state.get("topics"),
                       "status": state.get("status", "not_met"), "met_at": state.get("met_at"),
                       "met_via": state.get("met_via"), "facts": [f["text"] for f in state.get("facts", [])],
                       "note": state.get("note", "")})
    groups = content["groups"] + [{"id": ADDED_GROUP, "title": {"en": "Added by you", "cs": "Přidané vámi"}}]
    return {"groups": groups, "people": people,
            "company": {key: content["company"].get(key) for key in ("mission", "values", "pillars")}}
