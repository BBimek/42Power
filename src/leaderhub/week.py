"""The week game and 'My people': content loading, game rules and the people you meet.

A week is a deck of situation cards, a few per day. For each card the player picks who to
involve (from the people they know) and what to do. Good choices earn points, team trust,
new contacts and facts about people. Bad choices can come back later as follow-up cards.

Everything here is pure (no file access except load_content) so it is easy to test.
"""

from __future__ import annotations

import json
import random
from pathlib import Path
from typing import Any

MAX_POINTS_PER_CARD = 3          # 2 for the best action + 1 for involving the right person
START_TRUST = 50
STAR_THRESHOLDS = (0.5, 0.7, 0.9)
FOLLOWUP_DELAY_DAYS = 2
MAX_NOTE = 2000
MAX_TOPICS = 12
MAX_TOPIC = 60
ADDED_GROUP = "added"
STATUSES = ("not_met", "met", "one_to_one")


class WeekError(ValueError):
    """The move is not allowed (unknown card, person or action, finished run...)."""


# ---------------------------------------------------------------- content

def load_content(game_dir: Path) -> dict[str, Any]:
    """Read config/game: people.json, company.json and weeks/*.json."""
    def read(path: Path) -> Any:
        return json.loads(path.read_text(encoding="utf-8"))

    people = read(game_dir / "people.json") if (game_dir / "people.json").is_file() else {"groups": [], "people": []}
    company = read(game_dir / "company.json") if (game_dir / "company.json").is_file() else {"pillars": []}
    directory = read(game_dir / "directory.json") if (game_dir / "directory.json").is_file() else {"people": []}
    history = read(game_dir / "history.json") if (game_dir / "history.json").is_file() else {"eras": []}
    weeks = {}
    weeks_dir = game_dir / "weeks"
    if weeks_dir.is_dir():
        for path in sorted(weeks_dir.glob("*.json")):
            week = read(path)
            weeks[week["id"]] = week
    return {"groups": people.get("groups", []), "people": people.get("people", []),
            "company": company, "weeks": weeks, "directory": directory.get("people", []), "history": history}


def validate_content(content: dict[str, Any]) -> list[str]:
    """Return a list of problems. An empty list means the content is valid."""
    errors: list[str] = []
    people = {p.get("id"): p for p in content["people"]}
    groups = {g.get("id") for g in content["groups"]}
    pillars = {p.get("id") for p in content["company"].get("pillars", [])}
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
    for week_id, week in content["weeks"].items():
        ids = {c.get("id") for c in week.get("cards", [])}
        days = {c.get("day") for c in week.get("cards", []) if not c.get("followup_only")}
        if not days:
            errors.append(f"week {week_id}: needs cards")
        for card in week.get("cards", []):
            where = f"week {week_id}, card {card.get('id')}"
            if card.get("from") is not None and card["from"] not in people:
                errors.append(f"{where}: unknown 'from' person {card['from']}")
            if card.get("pillar") not in pillars:
                errors.append(f"{where}: unknown pillar {card.get('pillar')}")
            for helper in card.get("helpers", {}):
                if helper not in people:
                    errors.append(f"{where}: unknown helper {helper}")
            actions = card.get("actions", [])
            if len(actions) < 2:
                errors.append(f"{where}: needs at least two actions")
            if not any(a.get("score") == 2 for a in actions):
                errors.append(f"{where}: needs one action with score 2")
            for action in actions:
                if action.get("score") not in (0, 1, 2):
                    errors.append(f"{where}, action {action.get('id')}: score must be 0, 1 or 2")
                for met in action.get("meet", []):
                    if met not in people:
                        errors.append(f"{where}, action {action.get('id')}: unknown person to meet {met}")
                if action.get("followup") and action["followup"] not in ids:
                    errors.append(f"{where}, action {action.get('id')}: unknown follow-up {action['followup']}")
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
        raise WeekError(f"Unknown era: {era_id}")
    question = era["question"]
    if not isinstance(choice, int) or isinstance(choice, bool) or not 0 <= choice < len(question["options"]):
        raise WeekError("Choose one of the answers.")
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


def card_by_id(week: dict[str, Any], card_id: str) -> dict[str, Any]:
    for card in week.get("cards", []):
        if card.get("id") == card_id:
            return card
    raise WeekError(f"Unknown card: {card_id}")


def pillar(content: dict[str, Any], pillar_id: str | None) -> dict[str, Any] | None:
    return next((p for p in content["company"].get("pillars", []) if p.get("id") == pillar_id), None)


# ---------------------------------------------------------------- player (people + weeks)

def new_player(user: str) -> dict[str, Any]:
    return {"user": user, "people": {}, "weeks": {}, "contacts": []}


def directory_by_id(content: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {p["id"]: p for p in content.get("directory", [])}


def contact_ids(player: dict[str, Any]) -> list[str]:
    """Directory people the player added to My people, in the order they were added."""
    return player.setdefault("contacts", [])


def add_contact(content: dict[str, Any], player: dict[str, Any], directory_id: str, now_iso: str) -> None:
    if directory_id not in directory_by_id(content):
        raise WeekError("Unknown person in the company directory.")
    if directory_id in contact_ids(player):
        raise WeekError("This person is already in your contacts.")
    contact_ids(player).append(directory_id)
    state = person_state(player, directory_id)
    if state["status"] == "not_met":
        state.update(status="met", met_at=now_iso, met_via="you")


def remove_contact(player: dict[str, Any], directory_id: str) -> None:
    if directory_id not in contact_ids(player):
        raise WeekError("Only people you added can be removed.")
    contact_ids(player).remove(directory_id)
    player["people"].pop(directory_id, None)


def directory_view(content: dict[str, Any], player: dict[str, Any]) -> list[dict[str, Any]]:
    added = set(contact_ids(player))
    return [{key: entry.get(key) for key in ("id", "name", "initials", "color", "role", "department", "where", "ask_about")}
            | {"added": entry["id"] in added} for entry in content.get("directory", [])]


def person_state(player: dict[str, Any], person_id: str) -> dict[str, Any]:
    return player["people"].setdefault(person_id, {"status": "not_met", "facts": [], "note": ""})


def is_met(player: dict[str, Any], person_id: str) -> bool:
    return player["people"].get(person_id, {}).get("status", "not_met") != "not_met"


def deck_ids(content: dict[str, Any], player: dict[str, Any]) -> list[str]:
    """People the player can involve: everyone known from the start plus everyone they have met."""
    return [p["id"] for p in content["people"] if p.get("known") or is_met(player, p["id"])]


def meet(player: dict[str, Any], person_id: str, now_iso: str, via: str) -> bool:
    """Mark a person as met. Returns True when this is a new contact."""
    state = person_state(player, person_id)
    if state["status"] != "not_met":
        return False
    state.update(status="met", met_at=now_iso, met_via=via)
    return True


def learn_fact(player: dict[str, Any], person_id: str, card_id: str, fact: dict[str, str]) -> bool:
    state = person_state(player, person_id)
    if any(f.get("card") == card_id for f in state["facts"]):
        return False
    state["facts"].append({"card": card_id, "text": fact})
    return True


def update_person(content: dict[str, Any], player: dict[str, Any], person_id: str,
                  changes: dict[str, Any], now_iso: str) -> dict[str, Any]:
    """Apply a note or status change from 'My people'."""
    if person_id not in people_by_id(content) and person_id not in contact_ids(player):
        raise WeekError("Unknown person.")
    state = person_state(player, person_id)
    if "note" in changes:
        if not isinstance(changes["note"], str):
            raise WeekError("The note must be text.")
        state["note"] = changes["note"].strip()[:MAX_NOTE]
        state["note_at"] = now_iso
    if "topics" in changes:
        topics = changes["topics"]
        if topics is None:
            state.pop("topics", None)  # back to the default topics
        else:
            if not isinstance(topics, list) or not all(isinstance(item, str) for item in topics):
                raise WeekError("Topics must be a list of text.")
            cleaned = []
            for item in topics:
                item = " ".join(item.split())[:MAX_TOPIC]
                if item and item.lower() not in {c.lower() for c in cleaned}:
                    cleaned.append(item)
            state["topics"] = cleaned[:MAX_TOPICS]
    if "status" in changes:
        status = changes["status"]
        if status not in STATUSES:
            raise WeekError(f"Status must be one of {', '.join(STATUSES)}.")
        if status != "not_met" and state["status"] == "not_met":
            state["met_at"] = now_iso
            state["met_via"] = "you"
        if status == "one_to_one":
            state["one_to_one_at"] = now_iso
        state["status"] = status
    return state


def person_public(person: dict[str, Any]) -> dict[str, Any]:
    """What the game shows about a person on a card or in the deck."""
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


# ---------------------------------------------------------------- runs

def start_run(week: dict[str, Any], now_iso: str, rng: random.Random | None = None) -> dict[str, Any]:
    """Pick the cards for each day (shuffled within the day)."""
    rng = rng or random.Random()
    per_day = int(week.get("cards_per_day", 3))
    by_day: dict[int, list[str]] = {}
    for card in week.get("cards", []):
        if not card.get("followup_only"):
            by_day.setdefault(int(card.get("day", 1)), []).append(card["id"])
    days = []
    for day in sorted(by_day):
        ids = by_day[day][:]
        rng.shuffle(ids)
        days.append(ids[:per_day])
    return {"week": week["id"], "started_at": now_iso, "days": days, "day": 0, "slot": 0,
            "trust": START_TRUST, "score": 0, "max": 0, "played": [], "met": [], "facts": 0,
            "pillars": {}, "streak": 0, "best_streak": 0, "finished": False}


def current_card_id(run: dict[str, Any]) -> str | None:
    if run["finished"] or run["day"] >= len(run["days"]):
        return None
    return run["days"][run["day"]][run["slot"]]


def stars_for(score: int, maximum: int) -> int:
    share = score / maximum if maximum else 0
    return sum(1 for threshold in STAR_THRESHOLDS if share >= threshold - 1e-9)


def _hint(content: dict[str, Any], player: dict[str, Any], card: dict[str, Any], exclude: str | None) -> dict[str, Any] | None:
    """The person who could have helped. Prefer someone the player already knows."""
    people = people_by_id(content)
    deck = set(deck_ids(content, player))
    helpers = [h for h in card.get("helpers", {}) if h != exclude and h in people]
    if not helpers:
        return None
    helpers.sort(key=lambda h: h not in deck)
    best = helpers[0]
    return {"person": person_public(people[best]), "in_deck": best in deck}


def play_card(content: dict[str, Any], week: dict[str, Any], run: dict[str, Any], player: dict[str, Any],
              person_id: str | None, action_id: str, now_iso: str) -> dict[str, Any]:
    """Resolve the current card. Changes ``run`` and ``player`` and returns what happened."""
    card_id = current_card_id(run)
    if card_id is None:
        raise WeekError("This week is already finished.")
    card = card_by_id(week, card_id)
    people = people_by_id(content)
    if person_id is not None and person_id not in deck_ids(content, player):
        raise WeekError("You can only involve people you know.")
    action = next((a for a in card.get("actions", []) if a.get("id") == action_id), None)
    if action is None:
        raise WeekError("Pick one of the actions.")

    helpers = card.get("helpers", {})
    right_person = (person_id in helpers) if helpers else (person_id is None)
    points = int(action.get("score", 0)) + (1 if right_person else 0)

    reply = None
    fact_learned = False
    if person_id is not None:
        person = people[person_id]
        if person_id in helpers:
            reply = helpers[person_id].get("reply")
            if helpers[person_id].get("fact"):
                fact_learned = learn_fact(player, person_id, card_id, helpers[person_id]["fact"])
            if meet(player, person_id, now_iso, week["id"]):
                run["met"].append(person_id)
        else:
            reply = person.get("not_my_area")
    hint = None if right_person else _hint(content, player, card, person_id)

    newly_met = []
    if card.get("from") in people and meet(player, card["from"], now_iso, week["id"]):
        run["met"].append(card["from"])  # whoever brings the card has talked to you
    for other in action.get("meet", []):
        if meet(player, other, now_iso, week["id"]):
            newly_met.append(other)
            run["met"].append(other)

    trust_before = run["trust"]
    run["trust"] = max(0, min(100, run["trust"] + int(action.get("trust", 0))))
    run["score"] += points
    # A streak counts perfect cards in a row (best action and the right person).
    run["streak"] = run.get("streak", 0) + 1 if points == MAX_POINTS_PER_CARD else 0
    run["best_streak"] = max(run.get("best_streak", 0), run["streak"])
    run["max"] += MAX_POINTS_PER_CARD
    run["facts"] += int(fact_learned)
    tally = run["pillars"].setdefault(card.get("pillar") or "company", {"good": 0, "missed": 0})
    if action.get("score") == 2:
        tally["good"] += 1
    elif action.get("score") == 0:
        tally["missed"] += 1

    followup = action.get("followup")
    if followup and all(followup not in day for day in run["days"]):
        target = min(run["day"] + FOLLOWUP_DELAY_DAYS, len(run["days"]) - 1)
        run["days"][target].append(followup)

    run["played"].append({"card": card_id, "person": person_id, "action": action_id, "points": points,
                          "best": action.get("score") == 2, "right_person": right_person})
    run["slot"] += 1
    if run["slot"] >= len(run["days"][run["day"]]):
        run["day"] += 1
        run["slot"] = 0
    day_ended = run["slot"] == 0
    if run["day"] >= len(run["days"]):
        run["finished"] = True
        run["finished_at"] = now_iso

    best_action = next(a for a in card["actions"] if a.get("score") == 2)
    return {
        "card": card_id, "points": points, "max_points": MAX_POINTS_PER_CARD,
        "best": action.get("score") == 2, "right_person": right_person,
        "result": action.get("result"), "reply": reply, "hint": hint,
        "self_was_right": not helpers,
        "best_action": None if action.get("score") == 2 else best_action.get("text"),
        "fact_learned": helpers[person_id].get("fact") if fact_learned else None,
        "met": [person_public(people[p]) for p in newly_met],
        "trust": run["trust"], "trust_change": run["trust"] - trust_before, "streak": run["streak"],
        "followup_coming": bool(followup), "lesson": card.get("lesson"),
        "sources": card.get("sources", []), "day_ended": day_ended, "finished": run["finished"],
    }


def recap(content: dict[str, Any], week: dict[str, Any], run: dict[str, Any]) -> dict[str, Any]:
    people = people_by_id(content)
    stars = stars_for(run["score"], run["max"])
    pillars = []
    for item in content["company"].get("pillars", []):
        tally = run["pillars"].get(item["id"])
        if tally:
            pillars.append({**item, **tally})
    review = []
    for played in run["played"]:
        if played["best"]:
            continue
        card = card_by_id(week, played["card"])
        review.append({"card": card["id"], "text": card.get("text"), "lesson": card.get("lesson"),
                       "sources": card.get("sources", [])})
    return {"score": run["score"], "max": run["max"], "stars": stars,
            "percent": round(100 * run["score"] / run["max"]) if run["max"] else 0,
            "trust": run["trust"], "trust_change": run["trust"] - START_TRUST, "pillars": pillars,
            "met": [person_public(people[p]) for p in run["met"] if p in people],
            "facts": run["facts"], "cards": len(run["played"]), "review": review,
            "best_streak": run.get("best_streak", 0),
            "perfect": sum(1 for played in run["played"] if played["points"] == MAX_POINTS_PER_CARD),
            "passed": stars >= 1}


def finish(player: dict[str, Any], week_id: str, summary: dict[str, Any], now_iso: str) -> bool:
    """Store the best result. Returns True when this run is a new best."""
    record = player["weeks"].setdefault(week_id, {"plays": 0, "best": None})
    record["plays"] += 1
    best = record.get("best")
    if best is None or summary["score"] / max(summary["max"], 1) > best["score"] / max(best["max"], 1):
        record["best"] = {"score": summary["score"], "max": summary["max"], "stars": summary["stars"],
                          "percent": summary["percent"], "at": now_iso}
        return True
    return False


def week_view(content: dict[str, Any], week: dict[str, Any], player: dict[str, Any]) -> dict[str, Any]:
    """Everything the game screen needs. Scores of actions are never sent."""
    people = people_by_id(content)
    record = player["weeks"].get(week["id"], {})
    run = record.get("run")
    view: dict[str, Any] = {
        "week": {"id": week["id"], "title": week.get("title"), "intro": week.get("intro"),
                 "days": len({c.get("day") for c in week.get("cards", []) if not c.get("followup_only")}),
                 "cards_per_day": week.get("cards_per_day", 3)},
        "best": record.get("best"), "plays": record.get("plays", 0),
        "company": {key: content["company"].get(key) for key in ("mission", "pillars")},
        "deck": [person_public(people[p]) for p in deck_ids(content, player)],
        "run": None, "card": None, "recap": None,
    }
    if not run:
        return view
    view["run"] = {"day": min(run["day"], len(run["days"]) - 1), "days_total": len(run["days"]),
                   "slot": run["slot"], "cards_today": len(run["days"][min(run["day"], len(run["days"]) - 1)]),
                   "trust": run["trust"], "score": run["score"], "max": run["max"], "finished": run["finished"],
                   "streak": run.get("streak", 0), "played": len(run["played"])}
    card_id = current_card_id(run)
    if card_id:
        card = card_by_id(week, card_id)
        view["card"] = {"id": card["id"], "text": card.get("text"),
                        "from": person_public(people[card["from"]]) if card.get("from") in people else None,
                        "pillar": pillar(content, card.get("pillar")), "followup": bool(card.get("followup_only")),
                        "actions": [{"id": a["id"], "text": a.get("text")} for a in card.get("actions", [])]}
    else:
        view["recap"] = recap(content, week, run)
    return view
