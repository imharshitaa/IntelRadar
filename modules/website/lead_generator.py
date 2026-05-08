from __future__ import annotations

import json
import logging
import os
import re
from typing import Any
from urllib.parse import quote_plus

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

DISCOVERY_PLATFORMS = (
    "Instagram",
    "LinkedIn",
    "Meetup",
    "Eventbrite",
    "Google",
)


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
        business_types = self._list(analysis.get("target_company_types")) or ["Startups"]
        hashtags = [
            tag
            for tag in self._list(analysis.get("hashtags"))
            if self._is_good_topic(tag.lstrip("#"))
        ] or [f"#{self._slug(topic)}" for topic in topics[:10]]

        targets = []
        index = 0
        while len(targets) < self.min_targets:
            topic = topics[index % len(topics)]
            city = CITIES[index % len(CITIES)]
            persona = personas[index % len(personas)]
            pain = pains[index % len(pains)]
            use_case = use_cases[index % len(use_cases)]
            business_type = business_types[index % len(business_types)]
            platform = DISCOVERY_PLATFORMS[index % len(DISCOVERY_PLATFORMS)]
            hashtag = hashtags[index % len(hashtags)].lstrip("#")
            target = self._discovery_target(platform, topic, city, persona, use_case, hashtag)
            target_name = self._make_unique_name(target["target_name"], targets, topic)
            relevance = (
                f"{target_name} is a real discovery path for finding {persona.lower()} "
                f"working on {use_case.lower()} in {business_type.lower()} or related communities."
            )
            pitch_angle = self._pitch_angle(company, use_case, pain)
            targets.append(
                {
                    "target_name": target_name,
                    "target_type": target["target_type"],
                    "platform": platform,
                    "target_persona": persona,
                    "relevance_reason": relevance,
                    "pain_point": pain,
                    "pitch_angle": pitch_angle,
                    "outreach_hook": self._outreach_hook(target_name, use_case, pain, company),
                    "search_keywords": self._search_keywords(target_name, persona, use_case, analysis),
                    "source_url": target["source_url"],
                    "discovery_query": target["discovery_query"],
                    "validation_status": "discovery_url",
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
                "source_url": {"type": "string"},
                "discovery_query": {"type": "string"},
                "validation_status": {"type": "string"},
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
                "source_url",
                "discovery_query",
                "validation_status",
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
            "source_url": self._clean(item.get("source_url")),
            "discovery_query": self._clean(item.get("discovery_query")),
            "validation_status": self._clean(item.get("validation_status") or "unverified"),
        }

    def _topics(self, analysis: dict[str, Any]) -> list[str]:
        values = []
        for key in ("target_industries", "target_communities", "keywords", "use_cases"):
            values.extend(self._list(analysis.get(key)))
        values = [value for value in values if self._is_good_topic(value)]
        return self._dedupe(values)[:24] or ["startup", "community", "events"]

    def _discovery_target(
        self,
        platform: str,
        topic: str,
        city: str,
        persona: str,
        use_case: str,
        hashtag: str,
    ) -> dict[str, str]:
        topic_title = self._title(topic)
        use_case_title = self._title(use_case)
        persona_title = self._title(persona)
        if platform == "Instagram":
            tag = self._slug(hashtag or topic)
            return {
                "target_name": f"Instagram #{tag}",
                "target_type": "Hashtag community",
                "source_url": f"https://www.instagram.com/explore/tags/{tag}/",
                "discovery_query": f"#{tag}",
            }
        if platform == "LinkedIn":
            query = f'{persona_title} {use_case_title} {topic_title}'
            return {
                "target_name": f"LinkedIn search: {query}",
                "target_type": "Professional search",
                "source_url": f"https://www.linkedin.com/search/results/all/?keywords={quote_plus(query)}",
                "discovery_query": query,
            }
        if platform == "Meetup":
            query = f"{topic_title} {use_case_title}"
            return {
                "target_name": f"Meetup search: {city} {query}",
                "target_type": "Event/community directory",
                "source_url": f"https://www.meetup.com/find/?keywords={quote_plus(query)}&location={quote_plus(city)}",
                "discovery_query": f"{city} {query}",
            }
        if platform == "Eventbrite":
            query = f"{topic_title} {use_case_title}"
            return {
                "target_name": f"Eventbrite search: {city} {query}",
                "target_type": "Event organizer directory",
                "source_url": f"https://www.eventbrite.com/d/online/{quote_plus(query)}/",
                "discovery_query": f"{city} {query}",
            }
        query = f'site:instagram.com "{topic_title}" "{use_case_title}" "{persona_title}"'
        return {
            "target_name": f"Google search: {topic_title} {use_case_title}",
            "target_type": "Search engine discovery",
            "source_url": f"https://www.google.com/search?q={quote_plus(query)}",
            "discovery_query": query,
        }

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

    def _slug(self, value: str) -> str:
        value = value.lstrip("#").lower()
        value = re.sub(r"[^a-z0-9]+", "", value)
        return value or "community"

    def _clean(self, value: Any) -> str:
        return re.sub(r"\s+", " ", str(value or "")).strip()[:240]

    def _is_good_topic(self, value: str) -> bool:
        lowered = value.lower().strip()
        if len(lowered) > 42:
            return False
        if re.search(r"\bfind\s*\d+", lowered):
            return False
        if lowered.startswith(("find ", "search ", "generate ")):
            return False
        return True
