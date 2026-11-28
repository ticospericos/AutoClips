"""Persistent creator and campaign registry for AutoClips AI."""
from __future__ import annotations
import os, sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
DB_PATH = Path(os.environ.get("AUTOCLIPS_PLATFORM_DB", ROOT / "outputs" / "autoclips_platform.sqlite3"))

@contextmanager
def _connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def initialize():
    with _connect() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS creators (
          id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
          handle TEXT NOT NULL DEFAULT '', platform TEXT NOT NULL DEFAULT 'YouTube',
          source_url TEXT NOT NULL DEFAULT '', permission_status TEXT NOT NULL DEFAULT 'pending',
          permission_evidence_url TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS campaigns (
          id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
          creator TEXT NOT NULL DEFAULT '', platform TEXT NOT NULL DEFAULT 'YouTube',
          payout_type TEXT NOT NULL DEFAULT 'CPM', rate REAL NOT NULL DEFAULT 0,
          currency TEXT NOT NULL DEFAULT 'USD', budget REAL, max_per_clip REAL,
          status TEXT NOT NULL DEFAULT 'research', brief_url TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE INDEX IF NOT EXISTS idx_creators_name ON creators(name);
        CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
        """)
        creator_columns = {row["name"] for row in conn.execute("PRAGMA table_info(creators)")}
        if "permission_evidence_url" not in creator_columns:
            conn.execute("ALTER TABLE creators ADD COLUMN permission_evidence_url TEXT NOT NULL DEFAULT ''")

CREATOR_FIELDS={"name","handle","platform","source_url","permission_status","permission_evidence_url","notes"}
CAMPAIGN_FIELDS={"name","creator","platform","payout_type","rate","currency","budget","max_per_clip","status","brief_url","notes"}

def list_records(table: str) -> list[dict[str, Any]]:
    if table not in {"creators","campaigns"}: raise ValueError("Unsupported registry")
    with _connect() as conn:
        return [dict(row) for row in conn.execute(f"SELECT * FROM {table} ORDER BY updated_at DESC, id DESC")]

def get_record(table: str, record_id: int) -> dict[str, Any] | None:
    if table not in {"creators","campaigns"}: raise ValueError("Unsupported registry")
    with _connect() as conn:
        row = conn.execute(f"SELECT * FROM {table} WHERE id=?", (record_id,)).fetchone()
        return dict(row) if row else None

def create_record(table: str, data: dict[str, Any]) -> dict[str, Any]:
    if table not in {"creators","campaigns"}: raise ValueError("Unsupported registry")
    fields=CREATOR_FIELDS if table=="creators" else CAMPAIGN_FIELDS
    values={k:v for k,v in data.items() if k in fields}
    if not str(values.get("name","")).strip(): raise ValueError("Name is required")
    values["name"]=str(values["name"]).strip()[:160]
    for key in ("handle","creator","platform","source_url","permission_status","permission_evidence_url","payout_type","currency","status","brief_url","notes"):
        if key in values: values[key]=str(values[key] or "").strip()[:2000]
    if table=="campaigns":
        for key in ("rate","budget","max_per_clip"):
            if values.get(key) is not None:
                values[key]=float(values[key])
                if values[key]<0: raise ValueError(f"{key} cannot be negative")
    cols=list(values); marks=", ".join("?" for _ in cols)
    with _connect() as conn:
        cur=conn.execute(f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({marks})",[values[k] for k in cols])
        return dict(conn.execute(f"SELECT * FROM {table} WHERE id=?",(cur.lastrowid,)).fetchone())

def delete_record(table: str, record_id: int) -> bool:
    if table not in {"creators","campaigns"}: raise ValueError("Unsupported registry")
    with _connect() as conn:
        cur=conn.execute(f"DELETE FROM {table} WHERE id=?",(record_id,))
        return cur.rowcount>0

def update_record(table: str, record_id: int, data: dict[str, Any]) -> dict[str, Any] | None:
    if table not in {"creators","campaigns"}: raise ValueError("Unsupported registry")
    fields=CREATOR_FIELDS if table=="creators" else CAMPAIGN_FIELDS
    values={k:v for k,v in data.items() if k in fields}
    if not values: raise ValueError("At least one field is required")
    if "name" in values:
        values["name"]=str(values["name"]).strip()[:160]
        if not values["name"]: raise ValueError("Name is required")
    for key in ("handle","creator","platform","source_url","permission_status","permission_evidence_url","payout_type","currency","status","brief_url","notes"):
        if key in values: values[key]=str(values[key] or "").strip()[:2000]
    if table=="campaigns":
        for key in ("rate","budget","max_per_clip"):
            if key in values and values[key] is not None:
                values[key]=float(values[key])
                if values[key]<0: raise ValueError(f"{key} cannot be negative")
    assignments=", ".join(f"{key}=?" for key in values)
    with _connect() as conn:
        cur=conn.execute(
            f"UPDATE {table} SET {assignments}, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            [*values.values(),record_id],
        )
        if not cur.rowcount: return None
        row=conn.execute(f"SELECT * FROM {table} WHERE id=?",(record_id,)).fetchone()
        return dict(row)
