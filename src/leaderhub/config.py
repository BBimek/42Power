"""Settings loaded from .env (falls back to .env.example for local demos)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
PLACEHOLDER_SECRETS = {"", "changeme", "your-api-key"}


def read_env_file(path: Path) -> dict[str, str]:
    """Parse simple KEY=VALUE lines. Comments and blank lines are ignored."""
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw_line in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


@dataclass(frozen=True)
class Settings:
    root: Path
    admin_user: str
    admin_password: str
    demo_user: str
    demo_password: str
    llm_api_key: str
    llm_model: str
    using_example_env: bool

    @property
    def web_dir(self) -> Path:
        return self.root / "web"

    @property
    def processed_dir(self) -> Path:
        return self.root / "data" / "processed"

    @property
    def raw_dir(self) -> Path:
        return self.root / "data" / "raw"

    @property
    def uploads_dir(self) -> Path:
        """Files uploaded in the library. Indexed by the same pipeline as data/raw."""
        return self.root / "data" / "uploads"

    @property
    def categories_path(self) -> Path:
        return self.root / "config" / "categories.json"

    @property
    def segments_path(self) -> Path:
        return self.root / "config" / "segments.json"

    @property
    def journeys_dir(self) -> Path:
        return self.root / "config" / "journeys"

    @property
    def game_dir(self) -> Path:
        """People, company compass, company directory and Drive through time (config/game)."""
        return self.root / "config" / "game"

    @property
    def duty_dir(self) -> Path:
        """Content of the Leader on Duty game (config/duty)."""
        return self.root / "config" / "duty"

    @property
    def daily_dir(self) -> Path:
        """Daily Four puzzles, one file each, rotating by date (config/daily)."""
        return self.root / "config" / "daily"

    @property
    def challenges_dir(self) -> Path:
        """Open challenges: scenarios, judging criteria and moves (config/challenges)."""
        return self.root / "config" / "challenges"

    @property
    def prototypes_dir(self) -> Path:
        return self.root / "prototypes"

    @property
    def state_dir(self) -> Path:
        return self.root / "data" / "state"

    @property
    def ai_cache_dir(self) -> Path:
        """AI results per file hash (pipelines/enrich.py); kept outside data/processed."""
        return self.state_dir / "ai-ingest"

    @property
    def llm_enabled(self) -> bool:
        return self.llm_api_key not in PLACEHOLDER_SECRETS


def load_settings(root: Path | None = None) -> Settings:
    root = root or PROJECT_ROOT
    env_file = root / ".env"
    using_example = not env_file.is_file()
    file_values = read_env_file(env_file if not using_example else root / ".env.example")

    def get(key: str, default: str) -> str:
        return os.environ.get(key) or file_values.get(key) or default

    return Settings(
        root=root,
        admin_user=get("APP_ADMIN_USER", "admin"),
        admin_password=get("APP_ADMIN_PASSWORD", "changeme"),
        demo_user=get("APP_DEMO_USER", "leader"),
        demo_password=get("APP_DEMO_PASSWORD", "leader123"),
        llm_api_key=get("LLM_API_KEY", ""),
        llm_model=get("LLM_MODEL", "claude-opus-5-5"),
        using_example_env=using_example,
    )
