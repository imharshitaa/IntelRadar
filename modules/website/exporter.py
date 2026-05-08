from __future__ import annotations

import csv
import json
import logging
from pathlib import Path
from typing import Any

LOGGER = logging.getLogger(__name__)


class WebsiteLeadExporter:
    """Export website sales lead discovery results."""

    def save(
        self,
        results: list[dict[str, Any]],
        csv_path: str | Path,
        json_path: str | Path,
    ) -> None:
        csv_path = Path(csv_path)
        json_path = Path(json_path)
        csv_path.parent.mkdir(parents=True, exist_ok=True)
        json_path.parent.mkdir(parents=True, exist_ok=True)
        self.save_csv(results, csv_path)
        self.save_json(results, json_path)

    def save_json(self, results: list[dict[str, Any]], path: Path) -> None:
        path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
        LOGGER.debug("Wrote website lead JSON to %s", path)

    def save_csv(self, results: list[dict[str, Any]], path: Path) -> None:
        fieldnames = [
            "company_name",
            "industry",
            "target_persona",
            "target_platform",
            "use_case",
            "pain_point",
            "pitch",
        ]
        with path.open("w", newline="", encoding="utf-8") as file_obj:
            writer = csv.DictWriter(file_obj, fieldnames=fieldnames)
            writer.writeheader()
            for company in results:
                for row in self._rows(company):
                    writer.writerow(row)
        LOGGER.debug("Wrote website lead CSV to %s", path)

    def _rows(self, company: dict[str, Any]) -> list[dict[str, str]]:
        rows = []
        segments = company.get("lead_segments") or [None]
        for segment in segments:
            segment = segment or {}
            platforms = segment.get("target_platforms") or [""]
            for platform in platforms:
                rows.append(
                    {
                        "company_name": str(company.get("company_name", "")),
                        "industry": str(company.get("industry", "")),
                        "target_persona": str(segment.get("target_persona", "")),
                        "target_platform": str(platform),
                        "use_case": str(segment.get("use_case", "")),
                        "pain_point": str(segment.get("pain_point", "")),
                        "pitch": str(segment.get("outreach_message", "")),
                    }
                )
        return rows
