"""Open challenges: short workplace problems that a leader solves with the library, My people and their own plan.

Each challenge (config/challenges/*.json) has a scenario, judging criteria and a set of possible moves.
The player explores, pins documents and people to a case file, picks up to a few moves and may write
their plan in their own words. The plan is judged against the criteria:

- by rules (always): a criterion is met when the case file and moves contain enough of its "any" items;
  a move can break a criterion (for example a promise the leader cannot keep);
- by Claude (only when LLM_API_KEY is set): the free-text plan can also meet a criterion.

"must" criteria are company policy, law or safety: missing one means the plan is not accepted.
Progress (best stars, attempts) is stored in the player file under "challenges".
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Callable

ID = re.compile(r"[a-z0-9][a-z0-9_-]{0,63}")
TOKEN = re.compile(r"(doc|person|action):([A-Za-z0-9][A-Za-z0-9_-]{0,63})")
MAX_PLAN = 3000
MAX_PINS = 12
MAX_SECONDS = 24 * 3600


class ChallengeError(ValueError):
    pass


# ---------------------------------------------------------------------------- content
def load_content(folder: Path) -> list[dict[str, Any]]:
    """All challenges in config/challenges, in play order."""
    if not folder.is_dir():
        return []
    items = [json.loads(path.read_text(encoding="utf-8")) for path in sorted(folder.glob("*.json"))]
    return sorted(items, key=lambda c: (c.get("order", 999), c.get("id", "")))


def validate(challenges: list[dict[str, Any]], person_ids: set[str]) -> list[str]:
    """Problems in the content. Person ids come from config/game (people and directory)."""
    errors: list[str] = []
    seen: set[str] = set()
    for c in challenges:
        cid = c.get("id", "?")
        if not ID.fullmatch(str(cid)) or cid in seen:
            errors.append(f"{cid}: id must be unique, lower case")
        seen.add(cid)
        for key in ("title", "teaser", "objective", "model_answer"):
            if not _both(c.get(key)):
                errors.append(f"{cid}: '{key}' needs cs and en")
        for line in c.get("scenario", []):
            if not _both(line.get("text")) or line.get("from") not in person_ids:
                errors.append(f"{cid}: each scenario line needs 'text' in cs and en and a known person in 'from'")
        actions = {a.get("id") for a in c.get("actions", [])}
        for action in c.get("actions", []):
            if not _both(action.get("text")) or not _both(action.get("feedback")):
                errors.append(f"{cid}: action {action.get('id')} needs 'text' and 'feedback' in cs and en")
        criteria = {k.get("id") for k in c.get("criteria", [])}
        for action in c.get("actions", []):
            for broken in action.get("breaks", []):
                if broken not in criteria:
                    errors.append(f"{cid}: action {action.get('id')} breaks unknown criterion {broken}")
        for crit in c.get("criteria", []):
            if not _both(crit.get("title")) or not _both(crit.get("good")):
                errors.append(f"{cid}: criterion {crit.get('id')} needs 'title' and 'good' in cs and en")
            items = crit.get("any", [])
            if not items and not crit.get("default"):
                errors.append(f"{cid}: criterion {crit.get('id')} needs 'any' items or 'default': true")
            for token in items + crit.get("sources", []):
                match = TOKEN.fullmatch(str(token))
                if not match:
                    errors.append(f"{cid}: bad item {token}")
                elif match[1] == "action" and match[2] not in actions:
                    errors.append(f"{cid}: unknown action {token}")
                elif match[1] == "person" and match[2] not in person_ids:
                    errors.append(f"{cid}: unknown person {token}")
        why = c.get("why") or {}
        if not _both(why.get("text")) or not str(why.get("link", "")).startswith("https://"):
            errors.append(f"{cid}: 'why' needs 'text' in cs and en and an https 'link' to its source")
        for clue in c.get("clues", []):
            if not _both(clue.get("text")) or (clue.get("search") is not None and not str(clue["search"]).strip()):
                errors.append(f"{cid}: each clue needs 'text' in cs and en (and a non-empty 'search' if given)")
        if not _both((c.get("reward") or {}).get("title")):
            errors.append(f"{cid}: 'reward' needs an id and a title in cs and en")
    return errors


def _both(value: Any) -> bool:
    return isinstance(value, dict) and all(isinstance(value.get(lang), str) and value[lang].strip() for lang in ("cs", "en"))


def find(challenges: list[dict[str, Any]], challenge_id: str) -> dict[str, Any]:
    for challenge in challenges:
        if challenge.get("id") == challenge_id:
            return challenge
    raise ChallengeError("Unknown challenge.")


# ---------------------------------------------------------------------------- progress
def progress_of(player: dict[str, Any]) -> dict[str, Any]:
    raw = player.get("challenges")
    return raw if isinstance(raw, dict) else {}


def unlocked(challenges: list[dict[str, Any]], progress: dict[str, Any]) -> set[str]:
    """The first challenge is open; each next one opens once the previous one has been tried."""
    out: set[str] = set()
    for index, challenge in enumerate(challenges):
        if index == 0 or progress.get(challenges[index - 1]["id"], {}).get("attempts", 0) > 0:
            out.add(challenge["id"])
        else:
            break
    return out


def list_view(challenges: list[dict[str, Any]], player: dict[str, Any], ai: bool) -> dict[str, Any]:
    progress = progress_of(player)
    open_ids = unlocked(challenges, progress)
    items = []
    for c in challenges:
        record = progress.get(c["id"], {})
        items.append({"id": c["id"], "icon": c.get("icon", "🎯"), "minutes": c.get("minutes", 4), "title": c["title"],
                      "teaser": c["teaser"], "why": c.get("why"), "unlocked": c["id"] in open_ids, "attempts": record.get("attempts", 0),
                      "stars": record.get("best_stars", 0), "reward": {"id": c["reward"]["id"], "title": c["reward"]["title"]}})
    return {"mode": "ai" if ai else "rules", "challenges": items,
            "stars": sum(i["stars"] for i in items), "max_stars": 3 * len(items),
            "done": sum(1 for i in items if i["attempts"]), "parts": [i["reward"]["id"] for i in items if i["stars"] >= 1]}


def public(challenge: dict[str, Any], people: dict[str, dict[str, Any]], ai: bool,
           search_finds: Callable[[str], bool] = lambda _query: True) -> dict[str, Any]:
    """What the player sees: no answers, no feedback, no model answer.

    A search hint is left out when the library has nothing for it (another company's files, an empty library).
    """
    return {
        "id": challenge["id"], "icon": challenge.get("icon", "🎯"), "minutes": challenge.get("minutes", 4),
        "title": challenge["title"], "objective": challenge["objective"], "mode": "ai" if ai else "rules",
        "why": challenge.get("why"),
        "clues": [{"text": k["text"], "search": k.get("search"), "people": bool(k.get("people"))}
                  for k in challenge.get("clues", []) if not k.get("search") or search_finds(k["search"])],
        "limits": {"pins": challenge.get("limits", {}).get("pins", 6), "actions": challenge.get("limits", {}).get("actions", 4)},
        "scenario": [{"from": _person_card(people.get(line["from"])), "text": line["text"]} for line in challenge.get("scenario", [])],
        "criteria": [{"id": k["id"], "title": k["title"], "must": bool(k.get("must"))} for k in challenge.get("criteria", [])],
        "actions": [{"id": a["id"], "text": a["text"]} for a in challenge.get("actions", [])],
        "reward": {"id": challenge["reward"]["id"], "title": challenge["reward"]["title"]},
    }


def _person_card(person: dict[str, Any] | None) -> dict[str, Any]:
    person = person or {}
    return {key: person.get(key) for key in ("id", "name", "initials", "color", "role")}


# ---------------------------------------------------------------------------- judging
def clean_submission(challenge: dict[str, Any], body: Any, known_people: set[str],
                     doc_exists: Callable[[str], bool]) -> dict[str, Any]:
    """Keep only pins that exist, the challenge's own moves (within the limit) and a short plan."""
    body = body if isinstance(body, dict) else {}
    limits = {"pins": challenge.get("limits", {}).get("pins", 6), "actions": challenge.get("limits", {}).get("actions", 4)}
    pins: list[str] = []
    for pin in body.get("pins", [])[:MAX_PINS] if isinstance(body.get("pins"), list) else []:
        if not isinstance(pin, dict):
            continue
        token = f"{pin.get('kind')}:{pin.get('id')}"
        match = TOKEN.fullmatch(token)
        if not match or match[1] == "action" or token in pins:
            continue
        if (match[1] == "person" and match[2] in known_people) or (match[1] == "doc" and doc_exists(match[2])):
            pins.append(token)
    allowed = [a["id"] for a in challenge.get("actions", [])]
    chosen = body.get("actions", []) if isinstance(body.get("actions"), list) else []
    actions = [a for a in allowed if a in chosen]
    if len(pins) > limits["pins"]:
        raise ChallengeError(f"The case file holds at most {limits['pins']} items.")
    if len(actions) > limits["actions"]:
        raise ChallengeError(f"Pick at most {limits['actions']} moves.")
    plan = body.get("plan", "")
    plan = plan.strip()[:MAX_PLAN] if isinstance(plan, str) else ""
    try:
        seconds = max(0, min(MAX_SECONDS, int(body.get("seconds", 0))))
    except (TypeError, ValueError):
        seconds = 0
    if not pins and not actions and not plan:
        raise ChallengeError("Your plan is empty: pin something, pick a move or write your plan.")
    return {"pins": pins, "actions": actions, "plan": plan, "seconds": seconds}


def judge_rules(challenge: dict[str, Any], submission: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """Per criterion: met (enough of its items are in the plan) and the moves that broke it."""
    have = set(submission["pins"]) | {f"action:{a}" for a in submission["actions"]}
    broken: dict[str, list[str]] = {}
    for action in challenge.get("actions", []):
        if action["id"] in submission["actions"]:
            for crit_id in action.get("breaks", []):
                broken.setdefault(crit_id, []).append(action["id"])
    out = {}
    for crit in challenge.get("criteria", []):
        items = crit.get("any", [])
        hits = [token for token in items if token in have]
        met = bool(crit.get("default")) or len(hits) >= crit.get("min", 1)
        out[crit["id"]] = {"met": met, "hits": hits, "broken_by": broken.get(crit["id"], [])}
    return out


def stars_for(challenge: dict[str, Any], verdict: dict[str, dict[str, Any]]) -> tuple[int, bool]:
    """(stars, accepted). A missed "must" criterion means 0 stars."""
    criteria = challenge.get("criteria", [])
    passed = [k for k in criteria if verdict[k["id"]]["final"]]
    if any(k.get("must") and not verdict[k["id"]]["final"] for k in criteria):
        return 0, False
    ratio = len(passed) / max(1, len(criteria))
    return (3 if ratio >= 1 else 2 if ratio >= 0.6 else 1), True


def result(challenge: dict[str, Any], submission: dict[str, Any], ai_verdict: dict[str, Any] | None,
           describe: Callable[[str], dict[str, Any] | None]) -> dict[str, Any]:
    """The full verdict: rules, optionally Claude's view of the free-text plan, stars and feedback."""
    rules = judge_rules(challenge, submission)
    ai_by_id = {item.get("id"): item for item in (ai_verdict or {}).get("criteria", []) if isinstance(item, dict)}
    criteria = []
    for crit in challenge.get("criteria", []):
        r = rules[crit["id"]]
        ai = ai_by_id.get(crit["id"], {})
        # Claude can credit the free-text plan; a move that breaks a rule always wins.
        final = (r["met"] or ai.get("met") is True) and not r["broken_by"]
        r["final"] = final
        criteria.append({
            "id": crit["id"], "title": crit["title"], "must": bool(crit.get("must")), "met": final,
            "by_plan": final and not r["met"], "good": crit["good"],
            "comment": str(ai.get("comment", ""))[:600] or None,
            "broken_by": [_action_text(challenge, a) for a in r["broken_by"]],
            "used": [d for d in (describe(t) for t in r["hits"]) if d],
            "sources": [d for d in (describe(t) for t in crit.get("sources", [])) if d],
        })
    stars, accepted = stars_for(challenge, rules)
    pins = [d for d in (describe(t) for t in submission["pins"]) if d]
    useful = {t for r in rules.values() for t in r["hits"]} | {t for k in challenge.get("criteria", []) for t in k.get("sources", [])}
    for pin, token in zip(pins, [t for t in submission["pins"] if describe(t)]):
        pin["useful"] = token in useful
    return {
        "challenge": challenge["id"], "stars": stars, "accepted": accepted, "mode": "ai" if ai_verdict else "rules",
        "met": sum(1 for k in criteria if k["met"]), "total": len(criteria), "criteria": criteria,
        "moves": [{"id": a["id"], "text": a["text"], "feedback": a["feedback"], "bad": bool(a.get("breaks"))}
                  for a in challenge.get("actions", []) if a["id"] in submission["actions"]],
        "pins": pins, "plan": submission["plan"], "seconds": submission["seconds"],
        "overall": str((ai_verdict or {}).get("overall", ""))[:800] or None,
        "model_answer": challenge["model_answer"], "reward": {"id": challenge["reward"]["id"], "title": challenge["reward"]["title"]},
    }


def _action_text(challenge: dict[str, Any], action_id: str) -> dict[str, str]:
    return next(a["text"] for a in challenge["actions"] if a["id"] == action_id)


def record(player: dict[str, Any], challenge_id: str, outcome: dict[str, Any], now_iso: str) -> dict[str, Any]:
    """Save the attempt; returns {"new_part": bool} when this attempt unlocked the reward."""
    progress = player.setdefault("challenges", {})
    entry = progress.setdefault(challenge_id, {"attempts": 0, "best_stars": 0})
    before = entry.get("best_stars", 0)
    entry["attempts"] = entry.get("attempts", 0) + 1
    entry["best_stars"] = max(before, outcome["stars"])
    entry["last_at"] = now_iso
    return {"new_part": before == 0 and outcome["stars"] >= 1, "best_stars": entry["best_stars"]}


# ---------------------------------------------------------------------------- Claude
def judge_request(challenge: dict[str, Any], submission: dict[str, Any], describe: Callable[[str], dict[str, Any] | None],
                  language: str) -> dict[str, Any]:
    """What Claude needs to judge the plan: the task, criteria and everything the player handed in."""
    lang = "cs" if language == "cs" else "en"

    def label(token: str) -> str:
        d = describe(token) or {}
        title = d.get("title") or {}
        return f"{d.get('kind', '')}: {title.get('en') or d.get('name') or token}" + (f" ({d['role']['en']})" if isinstance(d.get("role"), dict) else "")

    return {
        "language": lang,
        "scenario": [line["text"]["en"] for line in challenge.get("scenario", [])],
        "objective": challenge["objective"]["en"],
        "criteria": [{"id": k["id"], "title": k["title"]["en"], "must": bool(k.get("must")), "what_good_looks_like": k["good"]["en"]}
                     for k in challenge.get("criteria", [])],
        "case_file": [label(t) for t in submission["pins"]],
        "moves": [_action_text(challenge, a)["en"] for a in submission["actions"]],
        "plan": submission["plan"],
    }
