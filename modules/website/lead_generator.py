from __future__ import annotations

import json
import logging
import os
import re
from typing import Any

LOGGER = logging.getLogger(__name__)

MIN_TARGETS = 50

PLATFORM_BY_TYPE = {
    "Instagram community": "Instagram",
    "LinkedIn group": "LinkedIn",
    "Startup ecosystem": "LinkedIn",
    "Creator community": "Instagram",
    "Event organizer": "Instagram",
    "Agency": "LinkedIn",
    "Educational community": "Instagram",
    "Coworking space": "LinkedIn",
}

TARGET_ARCHETYPES = [
    ("Instagram community", "{topic} Community"),
    ("Instagram community", "{topic} Circle"),
    ("LinkedIn group", "{topic} Professionals Network"),
    ("Startup ecosystem", "{city} Startup Hub"),
    ("Startup ecosystem", "{city} Founders Circle"),
    ("Creator community", "{topic} Creator Collective"),
    ("Event organizer", "{topic} Meetup Organizers"),
    ("Event organizer", "{city} Workshop Hosts"),
    ("Agency", "{topic} Growth Agency"),
    ("Agency", "{topic} Experience Studio"),
    ("Educational community", "{topic} Learning Club"),
    ("Educational community", "{city} Student Builders"),
    ("Coworking space", "{city} Coworking Events"),
]

CITIES = [
    "Bangalore",
    "Mumbai",
    "Delhi",
    "Pune",
    "Hyderabad",
    "Chennai",
    "Ahmedabad",
    "Jaipur",
    "Kolkata",
    "Remote",
]


class WebsiteLeadGenerator:
    """Generate concrete, sales-ready lead targets from website analysis."""

    def __init__(self, model: str | None = None, min_targets: int = MIN_TARGETS) -> None:
        self.model = model or os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
        self.min_targets = max(50, min_targets)

    def generate(self, analysis: dict[str, Any]) -> dict[str, Any]:
        generated: dict[str, Any] = {}
        if os.getenv("OPENAI_API_KEY"):
            try:
                generated = self._generate_with_openai(analysis)
            except Exception as exc:
                LOGGER.warning("OpenAI lead generation failed for %s: %s", analysis.get("website"), exc)

        fallback = self._generate_with_rules(analysis)
        merged = self._merge_targets(generated.get("lead_targets"), fallback["lead_targets"])
        output = dict(analysis)
        output["lead_targets"] = merged[: self.min_targets]
        output["lead_segments"] = output["lead_targets"]
        output["target_count"] = len(output["lead_targets"])
        output["search_intelligence"] = {
            "keywords": analysis.get("keywords", []),
            "hashtags": analysis.get("hashtags", []),
            "platform_queries": analysis.get("platform_queries", []),
            "discovery_paths": analysis.get("discovery_paths", []),
        }
        return output

    def _generate_with_openai(self, analysis: dict[str, Any]) -> dict[str, Any]:
        from openai import OpenAI

        client = OpenAI()
        response = client.responses.create(
            model=self.model,
            input=[
                {
                    "role": "system",
                    "content": (
                        "Generate at least 50 realistic, unique, actionable sales targets "
                        "from website ICP analysis. Targets can be specific communities, "
                        "company categories, event organizers, agencies, ecosystems, or "
                        "education groups. Avoid generic summaries. Return only JSON."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        "Create sales targets useful for outbound, onboarding, customer "
                        "success, and agency service pitching. Each target needs name, type, "
                        "platform, persona, relevance reason, pain point, pitch angle, and "
                        f"outreach hook.\n\n{json.dumps(analysis, indent=2)}"
                    ),
                },
            ],
            text={
                "format": {
                    "type": "json_schema",
                    "name": "website_sales_targets",
                    "schema": self._schema(),
                    "strict": True,
                }
            },
        )
        return json.loads(response.output_text)

    def _generate_with_rules(self, analysis: dict[str, Any]) -> dict[str, Any]:
        company = analysis.get("company_name") or "this product"
        topics = self._topics(analysis)
        personas = self._list(analysis.get("target_personas") or analysis.get("target_roles")) or ["Founders"]
        pains = self._list(analysis.get("pain_points")) or ["Manual workflows"]
        use_cases = self._list(analysis.get("use_cases")) or ["Workflow management"]
        communities = self._list(analysis.get("target_communities"))
        business_types = self._list(analysis.get("target_company_types")) or ["Startups"]

        targets = []
        index = 0
        while len(targets) < self.min_targets:
            archetype_type, name_template = TARGET_ARCHETYPES[index % len(TARGET_ARCHETYPES)]
            topic = topics[index % len(topics)]
            city = CITIES[index % len(CITIES)]
            persona = personas[index % len(personas)]
            pain = pains[index % len(pains)]
            use_case = use_cases[index % len(use_cases)]
            business_type = business_types[index % len(business_types)]
            community_hint = communities[index % len(communities)] if communities else topic
            target_name = name_template.format(topic=self._title(topic), city=city)
            target_name = self._make_unique_name(target_name, targets, community_hint)
            platform = PLATFORM_BY_TYPE.get(archetype_type, "LinkedIn")
            relevance = (
                f"{target_name} likely gathers {persona.lower()} around {use_case.lower()} "
                f"and matches the {business_type.lower()} ICP."
            )
            pitch_angle = self._pitch_angle(company, use_case, pain)
            targets.append(
                {
                    "target_name": target_name,
                    "target_type": archetype_type,
                    "platform": platform,
                    "target_persona": persona,
                    "relevance_reason": relevance,
                    "pain_point": pain,
                    "pitch_angle": pitch_angle,
                    "outreach_hook": self._outreach_hook(target_name, use_case, pain, company),
                    "search_keywords": self._search_keywords(target_name, persona, use_case, analysis),
                }
            )
            index += 1

        return {"lead_targets": targets}

    def _schema(self) -> dict[str, Any]:
        target = {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "target_name": {"type": "string"},
                "target_type": {"type": "string"},
                "platform": {"type": "string"},
                "target_persona": {"type": "string"},
                "relevance_reason": {"type": "string"},
                "pain_point": {"type": "string"},
                "pitch_angle": {"type": "string"},
                "outreach_hook": {"type": "string"},
                "search_keywords": {"type": "array", "items": {"type": "string"}},
            },
            "required": [
                "target_name",
                "target_type",
                "platform",
                "target_persona",
                "relevance_reason",
                "pain_point",
                "pitch_angle",
                "outreach_hook",
                "search_keywords",
            ],
        }
        return {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "lead_targets": {"type": "array", "items": target, "minItems": 50},
            },
            "required": ["lead_targets"],
        }

    def _merge_targets(self, primary: Any, fallback: list[dict[str, Any]]) -> list[dict[str, Any]]:
        targets = []
        seen = set()
        for source in (primary if isinstance(primary, list) else []), fallback:
            for item in source:
                target = self._normalize_target(item)
                key = (target["target_name"].lower(), target["platform"].lower())
                if target["target_name"] and key not in seen:
                    targets.append(target)
                    seen.add(key)
                if len(targets) >= self.min_targets:
                    return targets
        return targets

    def _normalize_target(self, item: dict[str, Any]) -> dict[str, Any]:
        keywords = item.get("search_keywords") if isinstance(item.get("search_keywords"), list) else []
        return {
            "target_name": self._clean(item.get("target_name")),
            "target_type": self._clean(item.get("target_type")),
            "platform": self._clean(item.get("platform")),
            "target_persona": self._clean(item.get("target_persona")),
            "relevance_reason": self._clean(item.get("relevance_reason")),
            "pain_point": self._clean(item.get("pain_point")),
            "pitch_angle": self._clean(item.get("pitch_angle")),
            "outreach_hook": self._clean(item.get("outreach_hook")),
            "search_keywords": [self._clean(keyword) for keyword in keywords if self._clean(keyword)][:8],
        }

    def _topics(self, analysis: dict[str, Any]) -> list[str]:
        values = []
        for key in ("target_industries", "target_communities", "keywords", "use_cases"):
            values.extend(self._list(analysis.get(key)))
        return self._dedupe(values)[:24] or ["startup", "community", "events"]

    def _search_keywords(
        self,
        target_name: str,
        persona: str,
        use_case: str,
        analysis: dict[str, Any],
    ) -> list[str]:
        keywords = self._list(analysis.get("keywords"))
        hashtags = self._list(analysis.get("hashtags"))
        return self._dedupe(
            [
                f'"{target_name}"',
                f'"{persona}" "{use_case}"',
                f'"{use_case}" "link in bio"',
                f'"{persona}" community',
                *keywords[:3],
                *hashtags[:3],
            ]
        )[:8]

    def _pitch_angle(self, company: str, use_case: str, pain: str) -> str:
        return f"Use {company} to improve {use_case.lower()} and reduce {pain.lower()}."

    def _outreach_hook(self, target_name: str, use_case: str, pain: str, company: str) -> str:
        return (
            f"Saw {target_name} is likely active around {use_case.lower()}. "
            f"{company} could help reduce {pain.lower()} for that audience."
        )

    def _make_unique_name(
        self,
        name: str,
        existing: list[dict[str, Any]],
        community_hint: str,
    ) -> str:
        used = {target["target_name"].lower() for target in existing}
        if name.lower() not in used:
            return name
        variant = f"{name} - {self._title(community_hint)}"
        if variant.lower() not in used:
            return variant
        return f"{variant} #{len(existing) + 1}"

    def _list(self, value: Any) -> list[str]:
        if not isinstance(value, list):
            return []
        return [self._clean(item) for item in value if self._clean(item)]

    def _dedupe(self, values: list[str]) -> list[str]:
        output = []
        seen = set()
        for value in values:
            key = value.lower()
            if key not in seen:
                output.append(value)
                seen.add(key)
        return output

    def _title(self, value: str) -> str:
        value = re.sub(r"[_#-]+", " ", value)
        return " ".join(word.capitalize() for word in value.split())

    def _clean(self, value: Any) -> str:
        return re.sub(r"\s+", " ", str(value or "")).strip()[:240]
