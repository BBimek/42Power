"""Team prototypes: optional folders in prototypes/ that Leader Hub links to.

Each folder has a prototype.json. Deleting a folder removes its link; nothing else
in Leader Hub depends on them.
"""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any

LOGGER = logging.getLogger("leaderhub")
PROTOTYPE_ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")


def _text(value: Any) -> dict[str, str]:
    if isinstance(value, dict):
        en = str(value.get("en") or value.get("cs") or "")
        return {"en": en, "cs": str(value.get("cs") or en)}
    return {"en": str(value or ""), "cs": str(value or "")}


def list_prototypes(directory: Path) -> list[dict[str, Any]]:
    """Read every prototypes/<id>/prototype.json. Broken manifests are skipped."""
    if not directory.is_dir():
        return []
    result = []
    for manifest in sorted(directory.glob("*/prototype.json")):
        folder = manifest.parent
        if not PROTOTYPE_ID.match(folder.name):
            continue
        try:
            data = json.loads(manifest.read_text(encoding="utf-8-sig"))
        except (OSError, json.JSONDecodeError) as error:
            LOGGER.warning("Skipping %s: %s", manifest, error)
            continue
        item = {"id": folder.name, "title": _text(data.get("title") or folder.name),
                "description": _text(data.get("description")), "author": str(data.get("author") or "")}
        entry = str(data.get("entry") or "")
        url = str(data.get("url") or "")
        if entry and (folder / entry).is_file():
            item["href"] = f"/prototypes/{folder.name}/{entry}"
            item["external"] = False
        elif url.startswith(("http://", "https://")):
            item["href"] = url
            item["external"] = True
            item["run"] = str(data.get("run") or "")
        else:
            continue
        result.append(item)
    return result


def static_prototype_ids(directory: Path) -> set[str]:
    """IDs whose files Leader Hub may serve (those with an 'entry' page)."""
    return {p["id"] for p in list_prototypes(directory) if not p["external"]}
