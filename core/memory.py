from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any


class AgentMemory:
    """SQLite-backed memory for leads, rejected leads, patterns, and pitches."""

    def __init__(self, db_path: str | Path = "memory/intelradar.db") -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(self.db_path)

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS leads (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    target_name TEXT NOT NULL,
                    platform TEXT,
                    target_type TEXT,
                    score INTEGER,
                    status TEXT NOT NULL,
                    goal TEXT,
                    payload TEXT NOT NULL,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(target_name, platform, goal)
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS search_patterns (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    goal TEXT,
                    pattern TEXT NOT NULL,
                    result_count INTEGER DEFAULT 0,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS pitches (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    target_name TEXT,
                    goal TEXT,
                    pitch TEXT NOT NULL,
                    payload TEXT NOT NULL,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS runs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    goal TEXT NOT NULL,
                    summary TEXT,
                    payload TEXT NOT NULL,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
                """
            )

    def seen_lead(self, target_name: str, platform: str, goal: str) -> bool:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT 1 FROM leads WHERE lower(target_name)=lower(?) AND lower(platform)=lower(?) AND goal=?",
                (target_name, platform, goal),
            ).fetchone()
        return row is not None

    def save_lead(self, lead: dict[str, Any], goal: str, status: str = "accepted") -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR IGNORE INTO leads(target_name, platform, target_type, score, status, goal, payload)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    lead.get("target_name", ""),
                    lead.get("platform", ""),
                    lead.get("target_type", ""),
                    int(lead.get("quality_score") or 0),
                    status,
                    goal,
                    json.dumps(lead, ensure_ascii=False),
                ),
            )

    def save_pattern(self, goal: str, pattern: str, result_count: int) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO search_patterns(goal, pattern, result_count) VALUES (?, ?, ?)",
                (goal, pattern, result_count),
            )

    def save_pitch(self, target_name: str, goal: str, pitch: dict[str, Any]) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO pitches(target_name, goal, pitch, payload) VALUES (?, ?, ?, ?)",
                (
                    target_name,
                    goal,
                    pitch.get("outreach_hook") or pitch.get("pitch_angle") or "",
                    json.dumps(pitch, ensure_ascii=False),
                ),
            )

    def save_run(self, goal: str, summary: str, payload: dict[str, Any]) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO runs(goal, summary, payload) VALUES (?, ?, ?)",
                (goal, summary, json.dumps(payload, ensure_ascii=False)),
            )

    def successful_patterns(self, limit: int = 10) -> list[str]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT pattern FROM search_patterns
                ORDER BY result_count DESC, created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [row[0] for row in rows]
