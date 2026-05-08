from __future__ import annotations

import json
import logging
import os
from typing import Any

LOGGER = logging.getLogger(__name__)

PLATFORM_DEFAULTS = {
    "Community Managers": ["Instagram", "LinkedIn", "Events"],
    "Event Managers": ["LinkedIn", "Events", "Instagram"],
    "Marketing Managers": ["LinkedIn", "Instagram", "X"],
    "Growth Leads": ["LinkedIn", "X", "SaaS communities"],
    "Founders": ["LinkedIn", "X", "Startup events"],
    "Creators": ["Instagram", "YouTube", "Creator communities"],
    "HR Managers": ["LinkedIn", "HR communities", "Events"],
    "CTOs": ["LinkedIn", "GitHub", "Developer communities"],
    "Developers": ["GitHub", "Developer communities", "X"],
}


class WebsiteLeadGenerator:
    """Turn website analysis into sales-team-ready lead segments and pitches."""

    def __init__(self, model: str | None = None) -> None:
        self.model = model or os.getenv("OPENAI_MODEL", "gpt-4.1-mini")

    def generate(self, analysis: dict[str, Any]) -> dict[str, Any]:
        if os.getenv("OPENAI_API_KEY"):
            try:
                enriched = self._generate_with_openai(analysis)
                return self._normalize(enriched, analysis)
            except Exception as exc:
                LOGGER.warning("OpenAI lead generation failed for %s: %s", analysis.get("website"), exc)
        return self._normalize(self._generate_with_rules(analysis), analysis)

    def _generate_with_openai(self, analysis: dict[str, Any]) -> dict[str, Any]:
        from openai import OpenAI

        client = OpenAI()
        response = client.responses.create(
            model=self.model,
            input=[
                {
                    "role": "system",
                    "content": (
                        "Generate practical sales lead segments from website ICP analysis. "
                        "Keep pitches short, specific, and useful for outbound."
                    ),
                },
                {
                    "role": "user",
                    "content": f"Create lead segments and outreach insights for this company:\n{json.dumps(analysis, indent=2)}",
                },
            ],
            text={
                "format": {
                    "type": "json_schema",
                    "name": "website_lead_segments",
                    "schema": self._schema(),
                    "strict": True,
                }
            },
        )
        return json.loads(response.output_text)

    def _generate_with_rules(self, analysis: dict[str, Any]) -> dict[str, Any]:
        company = analysis.get("company_name", "this product")
        industry = analysis.get("industry", "")
        use_cases = analysis.get("use_cases") or ["Workflow improvement"]
        pain_points = analysis.get("pain_points") or ["Manual work"]
        roles = analysis.get("target_roles") or ["Founders", "Operations Managers"]
        company_types = analysis.get("target_company_types") or ["Startups"]
        keywords = analysis.get("keywords") or [industry, company]

        segments = []
        for index, role in enumerate(roles[:6]):
            use_case = use_cases[index % len(use_cases)]
            pain_point = pain_points[index % len(pain_points)]
            platforms = PLATFORM_DEFAULTS.get(role, ["LinkedIn", "Instagram", "Events"])
            target_company_type = company_types[index % len(company_types)]
            search_keywords = self._search_keywords(role, target_company_type, use_case, keywords)
            hook = f"Noticed your team is working on {use_case.lower()}."
            value_prop = f"{company} helps reduce {pain_point.lower()} for {target_company_type.lower()}."
            pitch = f"{hook} {value_prop} Worth a quick look?"
            segments.append(
                {
                    "target_persona": role,
                    "target_company_type": target_company_type,
                    "target_platforms": platforms,
                    "use_case": use_case,
                    "pain_point": pain_point,
                    "search_keywords": search_keywords,
                    "hook": hook,
                    "value_proposition": value_prop,
                    "outreach_message": pitch,
                }
            )
        return {"lead_segments": segments}

    def _schema(self) -> dict[str, Any]:
        segment = {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "target_persona": {"type": "string"},
                "target_company_type": {"type": "string"},
                "target_platforms": {"type": "array", "items": {"type": "string"}},
                "use_case": {"type": "string"},
                "pain_point": {"type": "string"},
                "search_keywords": {"type": "array", "items": {"type": "string"}},
                "hook": {"type": "string"},
                "value_proposition": {"type": "string"},
                "outreach_message": {"type": "string"},
            },
            "required": [
                "target_persona",
                "target_company_type",
                "target_platforms",
                "use_case",
                "pain_point",
                "search_keywords",
                "hook",
                "value_proposition",
                "outreach_message",
            ],
        }
        return {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "lead_segments": {"type": "array", "items": segment},
            },
            "required": ["lead_segments"],
        }

    def _normalize(self, generated: dict[str, Any], analysis: dict[str, Any]) -> dict[str, Any]:
        segments = []
        for segment in generated.get("lead_segments") or []:
            if not isinstance(segment, dict):
                continue
            platforms = segment.get("target_platforms") or []
            if isinstance(platforms, str):
                platforms = [platforms]
            segments.append(
                {
                    "target_persona": str(segment.get("target_persona") or "").strip(),
                    "target_company_type": str(segment.get("target_company_type") or "").strip(),
                    "target_platforms": [str(item).strip() for item in platforms if str(item).strip()][:5],
                    "use_case": str(segment.get("use_case") or "").strip(),
                    "pain_point": str(segment.get("pain_point") or "").strip(),
                    "search_keywords": self._clean_keywords(segment.get("search_keywords")),
                    "hook": str(segment.get("hook") or "").strip(),
                    "value_proposition": str(segment.get("value_proposition") or "").strip(),
                    "outreach_message": str(segment.get("outreach_message") or "").strip(),
                }
            )

        output = dict(analysis)
        output["lead_segments"] = [segment for segment in segments if segment["target_persona"]]
        return output

    def _search_keywords(
        self,
        role: str,
        company_type: str,
        use_case: str,
        keywords: list[str],
    ) -> list[str]:
        base = [
            f"{role} {use_case}",
            f"{company_type} {use_case}",
            f"{role} looking for {keywords[0] if keywords else use_case}",
            f"{use_case} tools",
        ]
        return self._clean_keywords([*base, *keywords[:4]])[:8]

    def _clean_keywords(self, value: Any) -> list[str]:
        if not isinstance(value, list):
            return []
        output = []
        seen = set()
        for item in value:
            text = " ".join(str(item or "").split())
            key = text.lower()
            if text and key not in seen:
                output.append(text[:90])
                seen.add(key)
        return output
