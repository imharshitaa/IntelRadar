from __future__ import annotations

import csv
import json
import logging
from pathlib import Path
from typing import Any

LOGGER = logging.getLogger(__name__)


class InstagramExporter:
    """Export Instagram intelligence results to JSON and CSV."""

    def save(
        self,
        results: list[dict[str, Any]],
        json_path: str | Path,
        csv_path: str | Path,
    ) -> None:
        json_path = Path(json_path)
        csv_path = Path(csv_path)
        json_path.parent.mkdir(parents=True, exist_ok=True)
        csv_path.parent.mkdir(parents=True, exist_ok=True)

        self.save_json(results, json_path)
        self.save_csv(results, csv_path)

    def save_json(self, results: list[dict[str, Any]], path: Path) -> None:
        path.write_text(
            json.dumps(results, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        LOGGER.debug("Wrote JSON results to %s", path)

    def save_csv(self, results: list[dict[str, Any]], path: Path) -> None:
        fieldnames = [
            "handle",
            "category",
            "followers",
            "summary",
            "event_title",
            "event_type",
            "event_description",
            "event_date",
            "event_link",
            "event_confidence",
        ]
        with path.open("w", newline="", encoding="utf-8") as file_obj:
            writer = csv.DictWriter(file_obj, fieldnames=fieldnames)
            writer.writeheader()
            for profile in results:
                events = profile.get("events") or [None]
                for event in events:
                    writer.writerow(self._csv_row(profile, event))
        LOGGER.debug("Wrote CSV results to %s", path)

    def _csv_row(
        self,
        profile: dict[str, Any],
        event: dict[str, Any] | None,
    ) -> dict[str, Any]:
        event = event or {}
        return {
            "handle": profile.get("handle", ""),
            "category": profile.get("category", ""),
            "followers": profile.get("followers", ""),
            "summary": profile.get("summary", ""),
            "event_title": event.get("title", ""),
            "event_type": event.get("type", ""),
            "event_description": event.get("description", ""),
            "event_date": event.get("date", ""),
            "event_link": event.get("link", ""),
            "event_confidence": event.get("confidence", ""),
        }
