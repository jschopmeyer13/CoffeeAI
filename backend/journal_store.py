from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any


JOURNAL_VERSION = 1


def create_empty_journal() -> dict[str, Any]:
    return {
        "version": JOURNAL_VERSION,
        "beans": [],
        "roastBeans": [],
        "brews": [],
        "roasts": [],
        "brewProfiles": [],
        "roastProfiles": [],
    }


def _ensure_array(value: Any) -> list[Any]:
    return value if isinstance(value, list) else []


def normalize_journal(data: Any) -> dict[str, Any]:
    journal = create_empty_journal()
    if not isinstance(data, dict):
        return journal

    return {
        "version": JOURNAL_VERSION,
        "beans": _ensure_array(data.get("beans")),
        "roastBeans": _ensure_array(data.get("roastBeans")),
        "brews": _ensure_array(data.get("brews")),
        "roasts": _ensure_array(data.get("roasts")),
        "brewProfiles": _ensure_array(data.get("brewProfiles")),
        "roastProfiles": _ensure_array(data.get("roastProfiles")),
    }


def resolve_journal_path() -> Path:
    return Path(os.getenv("ROASTI_DATA_PATH", "./data/roasti-journal.json")).resolve()


def load_journal() -> dict[str, Any]:
    journal_path = resolve_journal_path()
    if not journal_path.exists():
        return create_empty_journal()

    try:
        raw = journal_path.read_text(encoding="utf-8")
    except OSError as exc:
        raise RuntimeError(f"Unable to read the shared journal file: {journal_path}") from exc

    if not raw.strip():
        return create_empty_journal()

    try:
        return normalize_journal(json.loads(raw))
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"The shared journal file is not valid JSON: {journal_path}") from exc
