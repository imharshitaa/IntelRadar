from __future__ import annotations

from pathlib import Path
from typing import Any, Callable

from modules.instagram.analyzer import InstagramAnalyzer
from modules.instagram.collector import InstagramCollector
from modules.leadfinder import LeadFinder
from modules.pitch import PitchGenerator
from modules.website.analyzer import WebsiteAnalyzer
from modules.website.collector import WebsiteCollector, WebsiteSnapshot
from modules.website.exporter import WebsiteLeadExporter
from modules.website.lead_generator import WebsiteLeadGenerator


class ToolRegistry:
    """Registry for callable agent tools."""

    def __init__(self) -> None:
        self.instagram_collector = InstagramCollector()
        self.instagram_analyzer = InstagramAnalyzer()
        self.website_collector = WebsiteCollector()
        self.website_analyzer = WebsiteAnalyzer()
        self.website_lead_generator = WebsiteLeadGenerator(min_targets=200)
        self.leadfinder = LeadFinder(min_targets=200)
        self.pitch_generator = PitchGenerator()
        self.website_exporter = WebsiteLeadExporter()
        self.tools: dict[str, Callable[..., Any]] = {
            "instagram.analyze": self.analyze_instagram,
            "website.analyze": self.analyze_website,
            "leadfinder.from_website": self.find_leads_from_website,
            "leadfinder.from_goal": self.find_leads_from_goal,
            "pitch.generate": self.generate_pitch,
            "exporter.website_targets": self.export_targets,
        }

    def call(self, name: str, **kwargs: Any) -> Any:
        if name not in self.tools:
            raise KeyError(f"Unknown tool: {name}")
        return self.tools[name](**kwargs)

    def analyze_instagram(self, url: str) -> dict[str, Any]:
        return self.instagram_analyzer.analyze(self.instagram_collector.collect(url))

    def analyze_website(self, url: str | None = None, company_name: str | None = None) -> dict[str, Any]:
        if url:
            snapshot = self.website_collector.collect(url)
        else:
            snapshot = self._fallback_snapshot(company_name or "Target Company")
        return self.website_analyzer.analyze(snapshot)

    def _fallback_snapshot(self, company_name: str) -> WebsiteSnapshot:
        if company_name.lower() == "growezy":
            return WebsiteSnapshot(
                base_url="https://growezy.club/",
                company_name="Growezy",
                description=(
                    "Event and community SaaS for creators, communities, and organizers "
                    "to manage registrations, bookings, attendees, and event operations."
                ),
                product_details=(
                    "Platform for event registration, workshop bookings, ticketing, "
                    "attendee coordination, lead capture, and community event workflows."
                ),
                target_audience="Community managers, creators, founders, workshop hosts, and event organizers.",
                use_cases=["Event registration", "Workshop bookings", "Attendee management", "Ticketing"],
                keywords=["event", "registration", "workshop", "community", "tickets", "attendees"],
            )
        return WebsiteSnapshot(
            base_url="",
            company_name=company_name,
            description=f"{company_name} sales intelligence target inferred from the user goal.",
            product_details="Goal-derived product context",
            target_audience="Communities, creators, startups, and operators",
            use_cases=["Lead discovery", "Sales outreach", "Community targeting"],
            keywords=[company_name, "sales", "leads", "communities"],
        )

    def find_leads_from_website(self, analysis: dict[str, Any]) -> list[dict[str, Any]]:
        return self.website_lead_generator.generate(analysis).get("lead_targets", [])

    def find_leads_from_goal(self, goal: str, seed_queries: list[str]) -> list[dict[str, Any]]:
        return self.leadfinder.from_goal(goal, seed_queries)

    def generate_pitch(self, lead: dict[str, Any], context: dict[str, Any] | None = None) -> dict[str, Any]:
        return self.pitch_generator.generate(lead, context)

    def export_targets(
        self,
        results: list[dict[str, Any]],
        csv_path: str | Path,
        json_path: str | Path,
    ) -> None:
        self.website_exporter.save(results, csv_path, json_path)
