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
        self.website_lead_generator = WebsiteLeadGenerator()
        self.leadfinder = LeadFinder()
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
            name = company_name or "Target Company"
            snapshot = WebsiteSnapshot(
                base_url="",
                company_name=name,
                description=f"{name} sales intelligence target inferred from the user goal.",
                product_details="Goal-derived product context",
                target_audience="Communities, creators, startups, and operators",
                use_cases=["Lead discovery", "Sales outreach", "Community targeting"],
                keywords=[name, "sales", "leads", "communities"],
            )
        return self.website_analyzer.analyze(snapshot)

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
