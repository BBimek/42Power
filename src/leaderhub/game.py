"""Gamification rules: step evaluation, unlocking, XP ranks, badges and streaks.

Everything here is pure (no file access) so it is easy to test.
"""

from __future__ import annotations

import unicodedata
from datetime import date, timedelta
from typing import Any, Iterator

STEP_TYPES = {
    "article", "video", "audio", "module", "quiz", "scenario",
    "reflect", "real_life", "discovery", "assistant", "week",
}
AUDIENCES = {"all", "first_time", "experienced"}
EXPERIENCE_LEVELS = {"first_time", "experienced"}
PERFECT_QUIZ_BONUS = 10
DEFAULT_MIN_REFLECTION = 40
MAX_TEXT = 4000

RANKS = [
    {"xp": 0, "title": {"cs": "Nováček", "en": "Newcomer"}},
    {"xp": 150, "title": {"cs": "Průzkumník", "en": "Explorer"}},
    {"xp": 400, "title": {"cs": "Kapitán týmu", "en": "Team captain"}},
    {"xp": 800, "title": {"cs": "Navigátor", "en": "Navigator"}},
    {"xp": 1300, "title": {"cs": "Sebevědomý lídr", "en": "Confident leader"}},
]


class StepError(ValueError):
    """The submission does not complete the step."""


class UnknownStepError(LookupError):
    """The mission or step does not exist in the journey."""


def is_int(value: Any) -> bool:
    """True for real integers only (bool is not accepted)."""
    return type(value) is int


# ---------------------------------------------------------------- journey helpers

def iter_missions(journey: dict[str, Any]) -> Iterator[tuple[int, dict[str, Any], dict[str, Any]]]:
    for level_index, level in enumerate(journey.get("levels", [])):
        for mission in level.get("missions", []):
            yield level_index, level, mission


def mission_visible(mission: dict[str, Any], profile: dict[str, Any]) -> bool:
    audience = mission.get("audience", "all")
    experience = profile.get("experience")
    return audience == "all" or not experience or audience == experience


def find_step(journey: dict[str, Any], mission_id: str, step_id: str) -> tuple[dict, dict]:
    for _, _, mission in iter_missions(journey):
        if mission.get("id") == mission_id:
            for step in mission.get("steps", []):
                if step.get("id") == step_id:
                    return mission, step
            raise UnknownStepError(f"Unknown step: {step_id}")
    raise UnknownStepError(f"Unknown mission: {mission_id}")


def step_key(mission_id: str, step_id: str) -> str:
    return f"{mission_id}/{step_id}"


def normalise(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", str(text).lower())
    return " ".join("".join(c for c in decomposed if not unicodedata.combining(c)).split())


# ---------------------------------------------------------------- step evaluation

def evaluate_step(step: dict[str, Any], submission: dict[str, Any]) -> dict[str, Any]:
    """Check a submission and return {xp, score, max_score, perfect, data, feedback}."""
    step_type = step.get("type")
    base_xp = int(step.get("xp", 10))
    result: dict[str, Any] = {"xp": base_xp, "score": None, "max_score": None,
                              "perfect": False, "data": {}, "feedback": []}

    if step_type in {"article", "video", "audio", "module", "assistant"}:
        return result

    if step_type == "quiz":
        questions = step.get("questions", [])
        answers = submission.get("answers")
        if not isinstance(answers, list) or len(answers) != len(questions):
            raise StepError("Answer every question.")
        correct = 0
        for question, answer in zip(questions, answers):
            is_correct = is_int(answer) and answer == question.get("correct")
            correct += int(is_correct)
            result["feedback"].append({"correct": is_correct, "correct_index": question.get("correct"),
                                       "explanation": question.get("explanation")})
        total = max(len(questions), 1)
        result.update(score=correct, max_score=len(questions), perfect=correct == len(questions))
        result["xp"] = round(base_xp * correct / total) + (PERFECT_QUIZ_BONUS if result["perfect"] else 0)
        result["data"] = {"answers": answers}
        return result

    if step_type == "scenario":
        choices = step.get("choices", [])
        choice = submission.get("choice")
        if not is_int(choice) or not 0 <= choice < len(choices):
            raise StepError("Pick one option.")
        best = max((int(c.get("score", 0)) for c in choices), default=0) or 1
        score = int(choices[choice].get("score", 0))
        result.update(score=score, max_score=best, perfect=score == best)
        result["xp"] = max(round(base_xp * score / best), 5)
        result["feedback"] = [{"choice": choice, "feedback": choices[choice].get("feedback"),
                               "best_index": max(range(len(choices)), key=lambda i: choices[i].get("score", 0))}]
        result["data"] = {"choice": choice}
        return result

    if step_type == "reflect":
        text = str(submission.get("text", "")).strip()
        minimum = int(step.get("min_chars", DEFAULT_MIN_REFLECTION))
        if len(text) < minimum:
            raise StepError(f"Write at least {minimum} characters.")
        result["data"] = {"text": text[:MAX_TEXT]}
        return result

    if step_type == "real_life":
        if submission.get("confirmed") is not True:
            raise StepError("Confirm that you have done the action.")
        note = str(submission.get("note", "")).strip()
        result["data"] = {"note": note[:MAX_TEXT]} if note else {}
        return result

    if step_type == "discovery":
        answer = normalise(submission.get("answer", ""))
        accepted = [normalise(a) for a in step.get("accepted_answers", []) if str(a).strip()]
        if not answer:
            raise StepError("Enter what you found.")
        if accepted and not any(a in answer or answer in a for a in accepted if len(answer) >= 3):
            raise StepError("Not quite. Use the hint or search the library.")
        result["data"] = {"answer": str(submission.get("answer", ""))[:300]}
        return result

    if step_type == "week":
        # Sent by the server when a week run ends, never by the client (see complete_step).
        score, maximum, stars = (submission.get(k) for k in ("score", "max_score", "stars"))
        if not (is_int(score) and is_int(maximum) and is_int(stars)) or maximum <= 0:
            raise StepError("Play the week to complete this step.")
        if stars < 1:
            raise StepError("Earn at least one star to complete the week.")
        result.update(score=score, max_score=maximum, perfect=stars >= 3)
        result["xp"] = max(round(base_xp * score / maximum), 5)
        result["data"] = {"stars": stars}
        return result

    raise StepError(f"Unsupported step type: {step_type}")


# ---------------------------------------------------------------- progress

def new_progress(user: str, journey_id: str) -> dict[str, Any]:
    return {"user": user, "journey_id": journey_id, "profile": {}, "steps": {},
            "missions_completed": {}, "xp": 0, "activity_days": [], "badges": {},
            "feedback": [], "started_at": None}


def record_activity(progress: dict[str, Any], today: date) -> None:
    day = today.isoformat()
    if day not in progress["activity_days"]:
        progress["activity_days"].append(day)
        progress["activity_days"].sort()


def streak_days(activity_days: list[str], today: date) -> int:
    days = {date.fromisoformat(d) for d in activity_days}
    cursor = today if today in days else today - timedelta(days=1)
    count = 0
    while cursor in days:
        count += 1
        cursor -= timedelta(days=1)
    return count


def rank_for(xp: int) -> dict[str, Any]:
    current = RANKS[0]
    for rank in RANKS:
        if xp >= rank["xp"]:
            current = rank
    index = RANKS.index(current)
    following = RANKS[index + 1] if index + 1 < len(RANKS) else None
    return {"index": index, "title": current["title"], "xp": current["xp"],
            "next_xp": following["xp"] if following else None,
            "next_title": following["title"] if following else None}


def mission_complete(mission: dict[str, Any], progress: dict[str, Any]) -> bool:
    steps = mission.get("steps", [])
    return bool(steps) and all(step_key(mission["id"], s["id"]) in progress["steps"] for s in steps)


def level_states(journey: dict[str, Any], progress: dict[str, Any]) -> list[dict[str, Any]]:
    """Return unlock and completion state for each level and its visible missions."""
    profile = progress.get("profile", {})
    priorities = set(profile.get("priorities", []))
    states = []
    previous_done = True
    for level in journey.get("levels", []):
        missions = [m for m in level.get("missions", []) if mission_visible(m, profile)]
        # An "anytime" level is always open and does not hold back the levels after it.
        anytime = bool(level.get("anytime"))
        unlocked = previous_done or anytime
        mission_states = []
        for mission in missions:
            done_steps = sum(1 for s in mission.get("steps", [])
                             if step_key(mission["id"], s["id"]) in progress["steps"])
            complete = mission_complete(mission, progress)
            mission_states.append({
                "id": mission["id"],
                "status": "completed" if complete else ("available" if unlocked else "locked"),
                "steps_done": done_steps,
                "steps_total": len(mission.get("steps", [])),
                "recommended": mission.get("category") in priorities,
            })
        required = [s for s, m in zip(mission_states, missions) if m.get("required", True)]
        if anytime:  # optional events: done only when every mission is done
            completed = bool(mission_states) and all(s["status"] == "completed" for s in mission_states)
        else:
            completed = all(s["status"] == "completed" for s in required) if required else unlocked
        states.append({"id": level["id"], "unlocked": unlocked, "completed": unlocked and completed,
                       "missions": mission_states})
        if not anytime:
            previous_done = unlocked and completed
    return states


def badge_earned(rule: dict[str, Any], journey: dict[str, Any], progress: dict[str, Any],
                 levels: list[dict[str, Any]], today: date) -> bool:
    kind = rule.get("type")
    count = int(rule.get("count", 1))
    if kind == "missions_completed":
        return len(progress["missions_completed"]) >= count
    if kind == "level_completed":
        return any(l["id"] == rule.get("level") and l["completed"] and l["missions"] for l in levels)
    if kind == "perfect_quiz":
        return sum(1 for s in progress["steps"].values() if s.get("type") == "quiz" and s.get("perfect")) >= count
    if kind == "real_life_done":
        return sum(1 for s in progress["steps"].values() if s.get("type") == "real_life") >= count
    if kind == "reflections":
        return sum(1 for s in progress["steps"].values() if s.get("type") == "reflect") >= count
    if kind == "streak_days":
        return streak_days(progress["activity_days"], today) >= count
    if kind == "xp":
        return progress["xp"] >= count
    return False


def complete_step(journey: dict[str, Any], progress: dict[str, Any], mission_id: str,
                  step_id: str, submission: dict[str, Any], now_iso: str, today: date,
                  from_game: bool = False) -> dict[str, Any]:
    """Apply a step submission to progress. Returns the outcome shown to the user.

    Week steps are completed only by the server when a week run ends (``from_game=True``).
    """
    if not isinstance(submission, dict):
        raise StepError("Send the answer as a JSON object.")
    mission, step = find_step(journey, mission_id, step_id)
    if step.get("type") == "week" and not from_game:
        raise StepError("Play the week to complete this step.")
    levels = level_states(journey, progress)
    status = next((m["status"] for l in levels for m in l["missions"] if m["id"] == mission_id), None)
    if status is None:
        raise StepError("This mission is not part of your journey.")
    if status == "locked":
        raise StepError("Finish the previous level first.")

    key = step_key(mission_id, step_id)
    outcome = evaluate_step(step, submission)
    previous = progress["steps"].get(key)
    gained = 0 if previous else outcome["xp"]
    if previous and outcome["xp"] > previous.get("xp", 0):
        gained = outcome["xp"] - previous.get("xp", 0)  # a better retry earns the difference

    progress["started_at"] = progress.get("started_at") or now_iso
    if not previous or outcome["xp"] >= previous.get("xp", 0):
        progress["steps"][key] = {"type": step["type"], "xp": outcome["xp"], "score": outcome["score"],
                                  "perfect": outcome["perfect"] or bool((previous or {}).get("perfect")),
                                  "completed_at": now_iso, "data": outcome["data"]}
    # a worse retry keeps the best earlier result
    progress["xp"] += gained
    record_activity(progress, today)

    mission_done_now = False
    if mission_complete(mission, progress) and mission_id not in progress["missions_completed"]:
        progress["missions_completed"][mission_id] = now_iso
        mission_done_now = True

    levels_after = level_states(journey, progress)
    new_badges = []
    for badge in journey.get("badges", []):
        if badge["id"] not in progress["badges"] and badge_earned(badge.get("rule", {}), journey, progress, levels_after, today):
            progress["badges"][badge["id"]] = now_iso
            new_badges.append(badge["id"])

    unlocked_levels = [after["id"] for before, after in zip(levels, levels_after)
                       if after["unlocked"] and not before["unlocked"]]
    return {"xp_gained": gained, "mission_completed": mission_done_now, "new_badges": new_badges,
            "levels_unlocked": unlocked_levels, "result": {k: outcome[k] for k in ("score", "max_score", "perfect", "feedback")}}


def summary(journey: dict[str, Any], progress: dict[str, Any], today: date) -> dict[str, Any]:
    levels = level_states(journey, progress)
    visible = [m for l in levels for m in l["missions"]]
    return {
        "xp": progress["xp"],
        "rank": rank_for(progress["xp"]),
        "streak": streak_days(progress["activity_days"], today),
        "levels": levels,
        "missions_done": sum(1 for m in visible if m["status"] == "completed"),
        "missions_total": len(visible),
        "badges": progress["badges"],
        "profile": progress.get("profile", {}),
        "completed_steps": {k: {"xp": v.get("xp"), "score": v.get("score"), "perfect": v.get("perfect"),
                                "data": v.get("data", {})} for k, v in progress["steps"].items()},
    }


# ---------------------------------------------------------------- validation

def _check_text(value: Any, where: str, errors: list[str]) -> None:
    if not isinstance(value, dict) or not str(value.get("en", "")).strip() or not str(value.get("cs", "")).strip():
        errors.append(f"{where}: needs non-empty 'cs' and 'en' text")


def validate_journey(journey: Any) -> list[str]:
    """Return a list of problems. An empty list means the journey is valid."""
    errors: list[str] = []
    if not isinstance(journey, dict):
        return ["Journey must be a JSON object"]
    if not isinstance(journey.get("id"), str) or not journey["id"].strip():
        errors.append("Journey needs an 'id'")
    _check_text(journey.get("title"), "journey title", errors)
    levels = journey.get("levels")
    if not isinstance(levels, list) or not levels:
        return errors + ["Journey needs at least one level"]
    seen: set[str] = set()
    for li, level in enumerate(levels):
        where = f"level {li + 1}"
        if not isinstance(level, dict) or not level.get("id"):
            errors.append(f"{where}: needs an 'id'")
            continue
        if level["id"] in seen:
            errors.append(f"{where}: duplicate id '{level['id']}'")
        seen.add(level["id"])
        _check_text(level.get("title"), f"{where} title", errors)
        for mi, mission in enumerate(level.get("missions", [])):
            mwhere = f"{where}, mission {mi + 1}"
            if not isinstance(mission, dict) or not mission.get("id"):
                errors.append(f"{mwhere}: needs an 'id'")
                continue
            if mission["id"] in seen:
                errors.append(f"{mwhere}: duplicate id '{mission['id']}'")
            seen.add(mission["id"])
            _check_text(mission.get("title"), f"{mwhere} title", errors)
            if mission.get("audience", "all") not in AUDIENCES:
                errors.append(f"{mwhere}: audience must be one of {sorted(AUDIENCES)}")
            steps = mission.get("steps")
            if not isinstance(steps, list) or not steps:
                errors.append(f"{mwhere}: needs at least one step")
                continue
            step_ids: set[str] = set()
            for si, step in enumerate(steps):
                swhere = f"{mwhere}, step {si + 1}"
                if not isinstance(step, dict) or not step.get("id"):
                    errors.append(f"{swhere}: needs an 'id'")
                    continue
                if step["id"] in step_ids:
                    errors.append(f"{swhere}: duplicate id '{step['id']}'")
                step_ids.add(step["id"])
                if step.get("type") not in STEP_TYPES:
                    errors.append(f"{swhere}: type must be one of {sorted(STEP_TYPES)}")
                _check_text(step.get("title"), f"{swhere} title", errors)
                if "xp" in step and (not is_int(step["xp"]) or not 0 <= step["xp"] <= 1000):
                    errors.append(f"{swhere}: 'xp' must be a whole number from 0 to 1000")
                if step.get("type") == "quiz":
                    questions = step.get("questions")
                    if not isinstance(questions, list) or not questions:
                        errors.append(f"{swhere}: quiz needs questions")
                        questions = []
                    for qi, question in enumerate(questions):
                        options = question.get("options") if isinstance(question, dict) else None
                        if not isinstance(options, list) or len(options) < 2:
                            errors.append(f"{swhere}, question {qi + 1}: needs at least two options")
                            continue
                        if not is_int(question.get("correct")) or not 0 <= question["correct"] < len(options):
                            errors.append(f"{swhere}, question {qi + 1}: 'correct' must point to an option")
                if step.get("type") == "week" and (not isinstance(step.get("week"), str) or not step["week"].strip()):
                    errors.append(f"{swhere}: week step needs a 'week' id (a file in config/game/weeks)")
                if step.get("type") == "scenario":
                    choices = step.get("choices")
                    if not isinstance(choices, list) or len(choices) < 2:
                        errors.append(f"{swhere}: scenario needs at least two choices")
                    elif not all(isinstance(c, dict) and is_int(c.get("score", 0)) for c in choices):
                        errors.append(f"{swhere}: each choice needs a whole-number 'score'")
    return errors
