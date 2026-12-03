#!/usr/bin/env python3
"""Start the Leader Hub web app (frontend, API and media) from the repository root."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from leaderhub.server import main  # noqa: E402

if __name__ == "__main__":
    raise SystemExit(main())
