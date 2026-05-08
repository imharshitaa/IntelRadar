from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

from core.agent import IntelRadarAgent
from modules.instagram.analyzer import InstagramAnalyzer
from modules.instagram.collector import InstagramCollector
from modules.instagram.exporter import InstagramExporter
from modules.website.analyzer import WebsiteAnalyzer
from modules.website.collector import WebsiteCollector
from modules.website.exporter import WebsiteLeadExporter
from modules.website.lead_generator import WebsiteLeadGenerator


def configure_logging(verbose: bool = False) -> None:
    level = logging.DEBUG if verbose else logging.INFO
    logging.basicConfig(
        level=level,
        format="%(asctime)s %(levelname)s %(name)s - %(message)s",
    )


def load_profile_inputs(input_value: str) -> list[str]:
    input_path = Path(input_value)
    if input_path.exists() and input_path.is_file():
        return [
            line.strip()
            for line in input_path.read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.strip().startswith("#")
        ]

    return [item.strip() for item in input_value.split(",") if item.strip()]


def run_instagram(args: argparse.Namespace) -> int:
    urls = load_profile_inputs(args.input)
    if not urls:
        logging.error("No Instagram profile URLs found in input.")
        return 2

    collector = InstagramCollector(
        timeout_ms=args.timeout_ms,
        max_posts=args.max_posts,
        headless=not args.headed,
    )
    analyzer = InstagramAnalyzer(model=args.model)
    exporter = InstagramExporter()

    results = []
    for url in urls:
        try:
            logging.info("Collecting profile: %s", url)
            profile = collector.collect(url)
            logging.info("Analyzing profile: %s", profile.handle or url)
            results.append(analyzer.analyze(profile))
        except Exception as exc:  # pragma: no cover - CLI safety net
            logging.exception("Failed to process %s: %s", url, exc)
            results.append(
                {
                    "handle": "",
                    "page_type": "unknown",
                    "audience_type": "unknown",
                    "event_activity_level": "none",
                    "sales_fit_score": 0,
                    "possible_pain_points": [],
                    "best_pitch_angle": "",
                    "recommended_service": "",
                    "summary": f"Failed to process profile: {exc}",
                    "event_frequency": "none",
                    "monetization_type": "unknown",
                    "collaboration_signals": [],
                    "business_maturity": "unknown",
                    "personalized_outreach_hook": "",
                    "source_url": url,
                    "error": str(exc),
                }
            )

    output_path = Path(args.output)
    csv_path = Path(args.csv_output) if args.csv_output else output_path.with_suffix(".csv")
    exporter.save(results, output_path, csv_path)
    logging.info("Saved JSON: %s", output_path)
    logging.info("Saved CSV: %s", csv_path)
    return 0


def run_website(args: argparse.Namespace) -> int:
    urls = load_profile_inputs(args.input)
    if not urls:
        logging.error("No website URLs found in input.")
        return 2

    collector = WebsiteCollector(timeout_ms=args.timeout_ms, max_pages=args.max_pages)
    analyzer = WebsiteAnalyzer(model=args.model)
    lead_generator = WebsiteLeadGenerator(model=args.model)
    exporter = WebsiteLeadExporter()

    results = []
    for url in urls:
        try:
            logging.info("Collecting website: %s", url)
            website = collector.collect(url)
            logging.info("Analyzing website: %s", website.company_name or website.base_url)
            analysis = analyzer.analyze(website)
            results.append(lead_generator.generate(analysis))
        except Exception as exc:  # pragma: no cover - CLI safety net
            logging.exception("Failed to process %s: %s", url, exc)
            results.append(
                {
                    "company_name": "",
                    "website": url,
                    "industry": "",
                    "product_category": "",
                    "icp": "",
                    "lead_targets": [],
                    "lead_segments": [],
                    "target_count": 0,
                    "use_cases": [],
                    "pain_points": [],
                    "summary": f"Failed to process website: {exc}",
                    "error": str(exc),
                }
            )

    output_path = Path(args.output)
    if output_path.suffix.lower() == ".json":
        json_path = output_path
        csv_path = output_path.with_suffix(".csv")
    else:
        csv_path = output_path
        json_path = Path(args.json_output) if args.json_output else output_path.with_suffix(".json")

    exporter.save(results, csv_path, json_path)
    logging.info("Saved CSV: %s", csv_path)
    logging.info("Saved JSON: %s", json_path)
    return 0


def run_agent(args: argparse.Namespace) -> int:
    agent = IntelRadarAgent(memory_path=args.memory, output_dir=Path(args.output).parent)
    result = agent.run(
        goal=args.goal,
        max_iterations=args.max_iterations,
        quality_threshold=args.quality_threshold,
        output=args.output,
    )
    logging.info("Agent accepted %s/%s leads", result["accepted_count"], result["target_count"])
    logging.info("Saved CSV: %s", result["csv_path"])
    logging.info("Saved JSON: %s", result["json_path"])
    stats = result.get("statistics", {})
    if stats:
        logging.info(
            "Agent stats: avg_quality=%s export_rate=%s%% platforms=%s",
            stats.get("average_quality_score"),
            stats.get("export_rate_percent"),
            stats.get("platform_breakdown"),
        )
    for summary in result["iterations"]:
        logging.info("Agent summary: %s", summary)
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="IntelRadar intelligence modules")
    parser.add_argument("--verbose", action="store_true", help="Enable debug logging")

    subparsers = parser.add_subparsers(dest="command", required=True)
    instagram = subparsers.add_parser(
        "instagram",
        help="Analyze Instagram profiles for events, workshops, and creator activity",
    )
    instagram.add_argument(
        "--input",
        default="inputs/instagram/profiles.txt",
        help="Path to a text file of profile URLs, a single URL, or comma-separated URLs",
    )
    instagram.add_argument(
        "--output",
        default="outputs/events.json",
        help="JSON output path",
    )
    instagram.add_argument(
        "--csv-output",
        default=None,
        help="Optional CSV output path. Defaults to the JSON path with .csv extension.",
    )
    instagram.add_argument(
        "--max-posts",
        type=int,
        default=10,
        help="Maximum recent captions to extract when accessible",
    )
    instagram.add_argument(
        "--timeout-ms",
        type=int,
        default=30000,
        help="Browser/page timeout in milliseconds",
    )
    instagram.add_argument(
        "--model",
        default=None,
        help="OpenAI model name. Defaults to OPENAI_MODEL or gpt-4.1-mini.",
    )
    instagram.add_argument(
        "--headed",
        action="store_true",
        help="Run Playwright in headed mode for debugging",
    )
    instagram.set_defaults(func=run_instagram)

    website = subparsers.add_parser(
        "website",
        help="Analyze company websites and generate sales lead segments",
    )
    website.add_argument(
        "--input",
        default="inputs/websites/sites.txt",
        help="Path to a text file of website URLs, a single URL, or comma-separated URLs",
    )
    website.add_argument(
        "--output",
        default="outputs/leads.csv",
        help="CSV output path. Use .json to make JSON the primary output.",
    )
    website.add_argument(
        "--json-output",
        default=None,
        help="Optional JSON output path. Defaults to the CSV path with .json extension.",
    )
    website.add_argument(
        "--max-pages",
        type=int,
        default=5,
        help="Maximum key pages to collect per website",
    )
    website.add_argument(
        "--timeout-ms",
        type=int,
        default=20000,
        help="HTTP request timeout in milliseconds",
    )
    website.add_argument(
        "--model",
        default=None,
        help="OpenAI model name. Defaults to OPENAI_MODEL or gpt-4.1-mini.",
    )
    website.set_defaults(func=run_website)

    agent = subparsers.add_parser(
        "agent",
        help="Run IntelRadar as a goal-driven sales intelligence agent",
    )
    agent.add_argument(
        "--goal",
        required=True,
        help='High-level goal, e.g. "Find 50 sales leads for Growezy"',
    )
    agent.add_argument(
        "--output",
        default="outputs/agent_leads.csv",
        help="Agent lead CSV output path. JSON is written beside it.",
    )
    agent.add_argument(
        "--memory",
        default="memory/intelradar.db",
        help="SQLite memory database path.",
    )
    agent.add_argument(
        "--max-iterations",
        type=int,
        default=3,
        help="Maximum PLAN-ACT-ANALYZE-REFLECT iterations.",
    )
    agent.add_argument(
        "--quality-threshold",
        type=int,
        default=65,
        help="Minimum quality score for accepted leads.",
    )
    agent.set_defaults(func=run_agent)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    configure_logging(args.verbose)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
