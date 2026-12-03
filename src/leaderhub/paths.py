"""Make the repository's pipelines package importable from the web app.

The web app (src/leaderhub) reuses the ingestion pipeline (pipelines/) for
uploads and the text cleaner. Both live in this repository; nothing is installed.
"""

from __future__ import annotations

import sys

from .config import PROJECT_ROOT

if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from pipelines import enrich, ingest, textclean  # noqa: E402

UPLOAD_PREFIX = ingest.UPLOAD_PREFIX

__all__ = ["enrich", "ingest", "textclean", "UPLOAD_PREFIX"]
