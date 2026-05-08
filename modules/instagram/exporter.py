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
            "page_type",
            "audience_type",
            "event_activity_level",
            "sales_fit_score",
            "possible_pain_points",
            "best_pitch_angle",
            "recommended_service",
            "personalized_outreach_hook",
            "event_frequency",
            "monetization_type",
            "business_maturity",
            "collaboration_signals",
            "summary",
        ]
        with path.open("w", newline="", encoding="utf-8") as file_obj:
            writer = csv.DictWriter(file_obj, fieldnames=fieldnames)
            writer.writeheader()
            for profile in results:
                writer.writerow(self._csv_row(profile))
        LOGGER.debug("Wrote CSV results to %s", path)

    def _csv_row(self, profile: dict[str, Any]) -> dict[str, Any]:
        return {
            "handle": profile.get("handle", ""),
            "page_type": profile.get("page_type", ""),
            "audience_type": profile.get("audience_type", ""),
            "event_activity_level": profile.get("event_activity_level", ""),
            "sales_fit_score": profile.get("sales_fit_score", ""),
            "possible_pain_points": self._join(profile.get("possible_pain_points")),
            "best_pitch_angle": profile.get("best_pitch_angle", ""),
            "recommended_service": profile.get("recommended_service", ""),
            "personalized_outreach_hook": profile.get("personalized_outreach_hook", ""),
            "event_frequency": profile.get("event_frequency", ""),
            "monetization_type": profile.get("monetization_type", ""),
            "business_maturity": profile.get("business_maturity", ""),
            "collaboration_signals": self._join(profile.get("collaboration_signals")),
            "summary": profile.get("summary", ""),
        }

    def _join(self, value: Any) -> str:
        if not isinstance(value, list):
            return ""
        return " | ".join(str(item) for item in value if str(item).strip())
