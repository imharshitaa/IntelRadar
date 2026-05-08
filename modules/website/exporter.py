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
            "target_name",
            "target_type",
            "platform",
            "target_persona",
            "relevance_reason",
            "pain_point",
            "pitch_angle",
            "outreach_hook",
            "source_url",
            "discovery_query",
            "validation_status",
            "relevance_score",
            "sales_fit_score",
            "conversion_likelihood",
            "quality_score",
            "evaluation_reason",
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
        targets = company.get("lead_targets") or company.get("lead_segments") or [None]
        for target in targets:
            target = target or {}
            rows.append(
                {
                    "target_name": str(target.get("target_name", "")),
                    "target_type": str(target.get("target_type", "")),
                    "platform": str(target.get("platform", "")),
                    "target_persona": str(target.get("target_persona", "")),
                    "relevance_reason": str(target.get("relevance_reason", "")),
                    "pain_point": str(target.get("pain_point", "")),
                    "pitch_angle": str(target.get("pitch_angle", "")),
                    "outreach_hook": str(target.get("outreach_hook", "")),
                    "source_url": str(target.get("source_url", "")),
                    "discovery_query": str(target.get("discovery_query", "")),
                    "validation_status": str(target.get("validation_status", "")),
                    "relevance_score": str(target.get("relevance_score", "")),
                    "sales_fit_score": str(target.get("sales_fit_score", "")),
                    "conversion_likelihood": str(target.get("conversion_likelihood", "")),
                    "quality_score": str(target.get("quality_score", "")),
                    "evaluation_reason": str(target.get("evaluation_reason", "")),
                }
            )
        return rows
