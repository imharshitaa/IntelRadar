from __future__ import annotations

from typing import Any

from modules.website.lead_generator import WebsiteLeadGenerator


class LeadFinder:
    """Expand analysis context into candidate lead targets."""

    def __init__(self, min_targets: int = 50) -> None:
        self.min_targets = min_targets
        self.website_generator = WebsiteLeadGenerator(min_targets=min_targets)

    def from_website_analysis(self, analysis: dict[str, Any]) -> list[dict[str, Any]]:
        return self.website_generator.generate(analysis).get("lead_targets", [])

    def from_goal(self, goal: str, seed_queries: list[str]) -> list[dict[str, Any]]:
        analysis = {
            "company_name": self._company_from_goal(goal),
            "industry": "Sales Intelligence",
            "product_category": "Sales Intelligence",
            "target_personas": self._personas(goal),
            "target_roles": self._personas(goal),
            "target_company_types": self._company_types(goal),
            "target_industries": self._industries(goal),
            "target_communities": self._communities(goal, seed_queries),
            "use_cases": self._use_cases(goal),
            "pain_points": self._pain_points(goal),
            "keywords": seed_queries,
            "hashtags": [f"#{query.replace(' ', '').lower()}" for query in seed_queries[:10]],
            "platform_queries": seed_queries,
            "discovery_paths": seed_queries,
        }
        return self.from_website_analysis(analysis)

    def _company_from_goal(self, goal: str) -> str:
        lowered = goal.lower()
        if "growezy" in lowered:
            return "Growezy"
        return "IntelRadar"

    def _personas(self, goal: str) -> list[str]:
        lowered = goal.lower()
        personas = ["Founders", "Community Managers", "Marketing Managers"]
        if "creator" in lowered:
            personas = ["Creators", "Workshop Hosts", "Community Managers", *personas]
        if "event" in lowered or "workshop" in lowered:
            personas = ["Event Organizers", "Community Managers", "Workshop Hosts", *personas]
        return self._dedupe(personas)

    def _company_types(self, goal: str) -> list[str]:
        lowered = goal.lower()
        types = ["Startups", "Communities", "Agencies", "Small Businesses"]
        if "creator" in lowered:
            types.insert(0, "Creator Businesses")
        if "event" in lowered:
            types.insert(0, "Event-led Brands")
        return self._dedupe(types)

    def _industries(self, goal: str) -> list[str]:
        lowered = goal.lower()
        industries = ["Startups", "Communities", "Creator Economy", "Events"]
        if "education" in lowered or "workshop" in lowered:
            industries.append("Education")
        return self._dedupe(industries)

    def _communities(self, goal: str, seed_queries: list[str]) -> list[str]:
        return self._dedupe(
            [
                "Instagram event communities",
                "LinkedIn founder groups",
                "startup ecosystems",
                "creator communities",
                "educational communities",
                *seed_queries,
            ]
        )

    def _use_cases(self, goal: str) -> list[str]:
        if "event" in goal.lower() or "workshop" in goal.lower():
            return ["Event registration", "Workshop bookings", "Attendee management"]
        return ["Lead discovery", "Community outreach", "Sales prospecting"]

    def _pain_points(self, goal: str) -> list[str]:
        if "event" in goal.lower() or "workshop" in goal.lower():
            return ["Manual registrations", "Attendee coordination", "Payment collection"]
        return ["Manual prospecting", "Low reply rates", "Poor targeting"]

    def _dedupe(self, values: list[str]) -> list[str]:
        output = []
        seen = set()
        for value in values:
            key = value.lower()
            if key not in seen:
                output.append(value)
                seen.add(key)
        return output
