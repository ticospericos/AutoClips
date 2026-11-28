"""Persistent creator and campaign registry for AutoClips AI.

Uses SQLite from the Python standard library. This registry is deliberately
separate from the clipping job store so existing jobs remain untouched.
"""
from __future__ import annotations

import os
import sqlite3
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
DB_PATH = Path(os.environ.get("AUTOCLIPS_PLATFORM_DB", ROOT / "outputs" / "autoclips_platform.sqlite3"))


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def initialize() -> None:
    with _connect() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS creators (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            handle TEXT NOT NULL DEFAULT '',
            platform TEXT NOT NULL DEFAULT 'YouTube',
            source_url TEXT NOT NULL DEFAULT '',
            permission_status TEXT NOT NULL DEFAULT 'pending',
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS campaigns (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            creator TEXT NOT NULL DEFAULT '',
            platform TEXT NOT NULL DEFAULT 'YouTube',
            payout_type TEXT NOT NULL DEFAULT 'CPM',
            rate REAL NOT NULL DEFAULT 0,
            currency TEXT NOT NULL DEFAULT 'USD',
            budget REAL,
            max_per_clip REAL,
            status TEXT NOT NULL DEFAULT 'research',
            brief_url TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_creators_name ON creators(name);
        CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
        """)


def _clean(data: dict[str, Any], allowed: set[str]) -> dict[str, Any]:
    return {key: value for key, value in data.items() if key in allowed}


CREATOR_FIELDS = {"name", "handle", "platform", "source_url", "permission_status", "notes"}
CAMPAIGN_FIELDS = {"name", "creator", "platform", "payout_type", "rate", "currency", "budget", "max_per_clip", "status", "brief_url", "notes"}


def list_records(table: str) -> list[dict[str, Any]]:
    if table not in {"creators", "campaigns"}:
        raise ValueError("Unsupported registry")
    with _connect() as conn:
        return [dict(row) for row in conn.execute(f"SELECT * FROM {table} ORDER BY updated_at DESC, id DESC")]


def create_record(table: str, data: dict[str, Any]) -> dict[str, Any]:
    fields = CREATOR_FIELDS if table == "creators" else CAMPAIGN_FIELDS
    values = _clean(data, fields)
    if not str(values.get("name", "")).strip():
        raise ValueError("Name is required")
    values["name"] = str(values["name"]).strip()[:160]
    for key in ("handle", "creator", "platform", "source_url", "permission_status", "payout_type", "currency", "status", "brief_url", "notes"):
        if key in values:
            values[key] = str(values[key] or "").strip()[:2000]
    if table == "campaigns":
        for key in ("rate", "budget", "max_per_clip"):
            if values.get(key) is not None:
                values[key] = float(values[key])
                if values[key] < 0:
                    raise ValueError(f"{key} cannot be negative")
    columns = list(values)
    placeholders = ", ".join("?" for _ in columns)
    with _connect() as conn:
        cur = conn.execute(
            f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})",
            [values[key] for key in columns],
        )
        row = conn.execute(f"SELECT * FROM {table} WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)


def delete_record(table: str, record_id: int) -> bool:
    if table not in {"creators", "campaigns"}:
        raise ValueError("Unsupported registry")
    with _connect() as conn:
        cur = conn.execute(f"DELETE FROM {table} WHERE id = ?", (record_id,))
        return cur.rowcount > 0
