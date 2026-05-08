from __future__ import annotations

import json
import logging
import os
import re
from typing import Any

from modules.website.collector import WebsiteSnapshot

LOGGER = logging.getLogger(__name__)

INDUSTRY_HINTS = {
    "Event SaaS": ("event", "registration", "ticket", "attendee", "booking"),
    "HR Tech": ("hr", "recruit", "employee", "payroll", "talent"),
    "Marketing Tech": ("marketing", "campaign", "content", "seo", "social media", "brand"),
    "Fintech": ("finance", "payment", "invoice", "banking", "accounting"),
    "EdTech": ("course", "learning", "student", "training", "education"),
    "E-commerce": ("commerce", "store", "checkout", "retail", "shopify"),
    "Developer Tools": ("api", "developer", "workflow", "deploy", "infrastructure"),
}


class WebsiteAnalyzer:
    """Infer company positioning, ICP expansion, and lead discovery strategy."""

    def __init__(self, model: str | None = None) -> None:
        self.model = model or os.getenv("OPENAI_MODEL", "gpt-4.1-mini")

    def analyze(self, website: WebsiteSnapshot) -> dict[str, Any]:
        if os.getenv("OPENAI_API_KEY"):
            try:
                return self._analyze_with_openai(website)
            except Exception as exc:
                LOGGER.warning("OpenAI website analysis failed for %s: %s", website.base_url, exc)
        return self._analyze_with_rules(website)

    def _analyze_with_openai(self, website: WebsiteSnapshot) -> dict[str, Any]:
        from openai import OpenAI

        client = OpenAI()
        response = client.responses.create(
            model=self.model,
            input=[
                {
                    "role": "system",
                    "content": (
                        "You analyze company websites for B2B sales lead discovery. "
                        "Be concrete, avoid generic personas, infer monetization and "
                        "real discovery paths, ignore site chrome/legal text, and return "
                        "only JSON matching the schema."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        "Identify the company product, industry, business model, use cases, "
                        "customer pain points, monetization, target industries, communities, "
                        "business types, personas, discovery paths, hashtags, and "
                        "platform-specific search queries.\n\n"
                        f"{self._context(website)}"
                    ),
                },
            ],
            text={
                "format": {
                    "type": "json_schema",
                    "name": "website_sales_analysis",
                    "schema": self._schema(),
                    "strict": True,
                }
            },
        )
        return self._normalize(json.loads(response.output_text), website)

    def _analyze_with_rules(self, website: WebsiteSnapshot) -> dict[str, Any]:
        text = self._combined_text(website)
        industry = self._infer_industry(text)
        roles = self._target_roles(text, industry)
        company_types = self._target_company_types(text, industry)
        target_industries = self._target_industries(text, industry)
        target_communities = self._target_communities(text, industry)
        use_cases = website.use_cases or self._fallback_use_cases(text, industry)
        pain_points = self._pain_points(text, industry)
        product_category = self._product_category(text, industry)
        business_model = self._business_model(text, product_category)
        return self._normalize(
            {
                "company_name": website.company_name,
                "website": website.base_url,
                "industry": industry,
                "product_category": product_category,
                "business_model": business_model,
                "monetization": self._monetization(text, business_model),
                "icp": self._icp(roles, company_types, product_category),
                "target_industries": target_industries,
                "target_communities": target_communities,
                "target_roles": roles,
                "target_company_types": company_types,
                "target_personas": roles,
                "use_cases": use_cases,
                "pain_points": pain_points,
                "keywords": website.keywords,
                "hashtags": self._hashtags(website.keywords, industry),
                "discovery_paths": self._discovery_paths(industry, target_communities, company_types),
                "platform_queries": self._platform_queries(roles, company_types, use_cases, website.keywords),
                "summary": website.description,
            },
            website,
        )

    def _schema(self) -> dict[str, Any]:
        return {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "company_name": {"type": "string"},
                "website": {"type": "string"},
                "industry": {"type": "string"},
                "product_category": {"type": "string"},
                "business_model": {"type": "string"},
                "monetization": {"type": "string"},
                "icp": {"type": "string"},
                "target_industries": {"type": "array", "items": {"type": "string"}},
                "target_communities": {"type": "array", "items": {"type": "string"}},
                "target_roles": {"type": "array", "items": {"type": "string"}},
                "target_company_types": {"type": "array", "items": {"type": "string"}},
                "target_personas": {"type": "array", "items": {"type": "string"}},
                "use_cases": {"type": "array", "items": {"type": "string"}},
                "pain_points": {"type": "array", "items": {"type": "string"}},
                "keywords": {"type": "array", "items": {"type": "string"}},
                "hashtags": {"type": "array", "items": {"type": "string"}},
                "discovery_paths": {"type": "array", "items": {"type": "string"}},
                "platform_queries": {"type": "array", "items": {"type": "string"}},
                "summary": {"type": "string"},
            },
            "required": [
                "company_name",
                "website",
                "industry",
                "product_category",
                "business_model",
                "monetization",
                "icp",
                "target_industries",
                "target_communities",
                "target_roles",
                "target_company_types",
                "target_personas",
                "use_cases",
                "pain_points",
                "keywords",
                "hashtags",
                "discovery_paths",
                "platform_queries",
                "summary",
            ],
        }

    def _normalize(self, result: dict[str, Any], website: WebsiteSnapshot) -> dict[str, Any]:
        return {
            "company_name": str(result.get("company_name") or website.company_name).strip(),
            "website": str(result.get("website") or website.base_url).strip(),
            "industry": str(result.get("industry") or "General B2B").strip(),
            "product_category": str(result.get("product_category") or "Business Software").strip(),
            "business_model": str(result.get("business_model") or "B2B software").strip(),
            "monetization": str(result.get("monetization") or "subscription or service revenue").strip(),
            "icp": str(result.get("icp") or "").strip(),
            "target_industries": self._clean_list(result.get("target_industries"), 12),
            "target_communities": self._clean_list(result.get("target_communities"), 16),
            "target_roles": self._clean_list(result.get("target_roles"), 8),
            "target_company_types": self._clean_list(result.get("target_company_types"), 8),
            "target_personas": self._clean_list(result.get("target_personas") or result.get("target_roles"), 12),
            "use_cases": self._clean_list(result.get("use_cases"), 10),
            "pain_points": self._clean_list(result.get("pain_points"), 10),
            "keywords": self._clean_list(result.get("keywords") or website.keywords, 20),
            "hashtags": self._clean_list(result.get("hashtags"), 20),
            "discovery_paths": self._clean_list(result.get("discovery_paths"), 20),
            "platform_queries": self._clean_list(result.get("platform_queries"), 40),
            "summary": str(result.get("summary") or website.description).strip(),
        }

    def _context(self, website: WebsiteSnapshot) -> str:
        pages = "\n".join(
            f"Page: {page.url}\nTitle: {page.title}\nDescription: {page.description}\nText: {page.text[:3000]}"
            for page in website.pages
        )
        return (
            f"Company: {website.company_name}\n"
            f"Website: {website.base_url}\n"
            f"Description: {website.description}\n"
            f"Product details: {website.product_details}\n"
            f"Target audience hints: {website.target_audience}\n"
            f"Use cases: {website.use_cases}\n"
            f"Keywords: {website.keywords}\n\n"
            f"{pages[:10000]}"
        )

    def _combined_text(self, website: WebsiteSnapshot) -> str:
        return " ".join(
            [
                website.description,
                website.product_details,
                website.target_audience,
                " ".join(website.use_cases),
                " ".join(website.keywords),
                " ".join(page.text for page in website.pages),
            ]
        ).lower()

    def _infer_industry(self, text: str) -> str:
        scores = {
            industry: sum(1 for hint in hints if self._has_phrase(text, hint))
            for industry, hints in INDUSTRY_HINTS.items()
        }
        industry, score = max(scores.items(), key=lambda item: item[1])
        return industry if score else "General B2B"

    def _product_category(self, text: str, industry: str) -> str:
        if self._has_phrase(text, "platform"):
            return f"{industry} Platform"
        if self._has_phrase(text, "automation"):
            return f"{industry} Automation"
        if self._has_phrase(text, "analytics"):
            return f"{industry} Analytics"
        if self._has_phrase(text, "services"):
            return f"{industry} Services"
        return industry

    def _target_roles(self, text: str, industry: str) -> list[str]:
        role_map = {
            "Event SaaS": ["Community Managers", "Event Managers", "Marketing Managers", "Founders"],
            "HR Tech": ["HR Managers", "Talent Leaders", "Operations Managers", "Founders"],
            "Marketing Tech": ["Marketing Managers", "Growth Leads", "Content Managers", "Founders"],
            "Fintech": ["Finance Managers", "Operations Managers", "Founders", "CFOs"],
            "EdTech": ["Course Creators", "Training Managers", "School Administrators", "Founders"],
            "E-commerce": ["E-commerce Managers", "DTC Founders", "Growth Marketers", "Store Owners"],
            "Developer Tools": ["CTOs", "Engineering Managers", "Developers", "DevOps Leads"],
        }
        roles = role_map.get(industry, ["Founders", "Operations Managers", "Marketing Managers"])
        if "creator" in text:
            roles.insert(0, "Creators")
        if "community" in text:
            roles.insert(0, "Community Managers")
        return self._dedupe(roles)[:6]

    def _target_company_types(self, text: str, industry: str) -> list[str]:
        types = ["Startups", "Small Businesses"]
        if "enterprise" in text:
            types.append("Enterprises")
        if "agency" in text:
            types.append("Agencies")
        if industry == "Event SaaS":
            types.extend(["Communities", "Event-led Brands", "Creator Businesses"])
        elif industry == "EdTech":
            types.extend(["Training Companies", "Online Education Businesses"])
        elif industry == "E-commerce":
            types.extend(["DTC Brands", "Online Stores"])
        return self._dedupe(types)[:6]

    def _target_industries(self, text: str, industry: str) -> list[str]:
        if industry == "Event SaaS":
            return [
                "Events",
                "Creator Economy",
                "Education",
                "Communities",
                "Marketing",
                "Coworking",
                "Professional Associations",
            ]
        if industry == "Marketing Tech":
            return ["SaaS", "Agencies", "E-commerce", "Creator Economy", "Local Services"]
        if industry == "HR Tech":
            return ["Technology", "Recruiting", "Professional Services", "Startups", "Enterprises"]
        if industry == "EdTech":
            return ["Education", "Coaching", "Creator Economy", "Corporate Training", "Communities"]
        return [industry, "Startups", "Agencies", "Communities", "Professional Services"]

    def _target_communities(self, text: str, industry: str) -> list[str]:
        base = [
            "startup founder communities",
            "local business networks",
            "LinkedIn professional groups",
            "Instagram niche communities",
            "agency owner communities",
        ]
        if industry == "Event SaaS":
            base = [
                "Instagram event communities",
                "creator workshop communities",
                "community manager groups",
                "startup meetup organizers",
                "college club organizers",
                "women founder circles",
                "marketing meetup groups",
                "wellness retreat communities",
            ]
        elif industry == "EdTech":
            base.extend(["course creator communities", "student clubs", "trainer networks"])
        elif industry == "Marketing Tech":
            base.extend(["growth marketer communities", "DTC founder groups", "content creator communities"])
        return self._dedupe(base)

    def _fallback_use_cases(self, text: str, industry: str) -> list[str]:
        if industry == "Event SaaS":
            return ["Event registration", "Attendee management", "Workshop bookings"]
        if industry == "Marketing Tech":
            return ["Campaign planning", "Audience growth", "Lead capture"]
        if industry == "HR Tech":
            return ["Hiring workflows", "Employee operations", "Talent management"]
        return ["Workflow management", "Customer acquisition", "Operational efficiency"]

    def _business_model(self, text: str, product_category: str) -> str:
        if self._has_phrase(text, "agency") or self._has_phrase(text, "done for you"):
            return "service or agency"
        if self._has_phrase(text, "subscription") or self._has_phrase(text, "pricing"):
            return "subscription software"
        if self._has_phrase(text, "marketplace"):
            return "marketplace"
        if "SaaS" in product_category or self._has_phrase(text, "platform"):
            return "B2B SaaS"
        return "B2B product or service"

    def _monetization(self, text: str, business_model: str) -> str:
        if self._has_phrase(text, "ticket") or self._has_phrase(text, "payment"):
            return "transaction fees or paid plans"
        if self._has_phrase(text, "pricing") or self._has_phrase(text, "subscription"):
            return "subscription plans"
        if "agency" in business_model:
            return "service retainers"
        return "paid product plans or services"

    def _pain_points(self, text: str, industry: str) -> list[str]:
        pains = []
        pain_hints = {
            "manual": "Manual workflows",
            "spreadsheet": "Spreadsheet-heavy operations",
            "time": "Time-consuming coordination",
            "fragment": "Fragmented tools and data",
            "conversion": "Low conversion from interest to action",
        }
        for hint, pain in pain_hints.items():
            if hint in text:
                pains.append(pain)
        if not pains:
            defaults = {
                "Event SaaS": ["Manual registrations", "Low attendee conversion", "Scattered event promotion"],
                "Marketing Tech": ["Slow campaign execution", "Poor audience targeting"],
                "HR Tech": ["Manual HR operations", "Slow hiring cycles"],
            }
            pains = defaults.get(industry, ["Manual work", "Low visibility", "Inefficient workflows"])
        return self._dedupe(pains)[:6]

    def _icp(self, roles: list[str], company_types: list[str], product_category: str) -> str:
        return f"{', '.join(roles[:3])} at {', '.join(company_types[:3])} needing {product_category.lower()}."

    def _hashtags(self, keywords: list[str], industry: str) -> list[str]:
        base = [keyword.replace(" ", "").replace("-", "") for keyword in keywords[:10]]
        extras = {
            "Event SaaS": ["eventprofs", "workshop", "communitymanager", "meetup", "eventplanner"],
            "Marketing Tech": ["growthmarketing", "digitalmarketing", "contentmarketing", "dtc"],
            "EdTech": ["coursecreator", "onlinelearning", "trainers", "edtech"],
            "HR Tech": ["hrtech", "recruiting", "peopleops", "talent"],
        }.get(industry, ["startup", "founders", "smallbusiness", "saas"])
        return [f"#{tag.lower()}" for tag in self._dedupe([*base, *extras]) if tag][:20]

    def _discovery_paths(
        self,
        industry: str,
        communities: list[str],
        company_types: list[str],
    ) -> list[str]:
        paths = [
            "Search Instagram bios and hashtags for niche communities with recurring events",
            "Search LinkedIn groups for active operators discussing the pain point",
            "Review local startup ecosystem directories and meetup pages",
            "Find agencies serving the same buyer and pitch service partnerships",
            "Search event directories for organizers using manual registration links",
            "Review creator communities on Instagram, YouTube, and newsletters",
        ]
        if industry == "Event SaaS":
            paths.extend(
                [
                    "Search Instagram for workshop hosts using 'DM to join' or 'link in bio'",
                    "Search college clubs and community pages announcing paid events",
                    "Find coworking spaces and founder circles hosting recurring sessions",
                ]
            )
        return self._dedupe([*paths, *[f"Explore {item}" for item in communities + company_types]])[:20]

    def _platform_queries(
        self,
        roles: list[str],
        company_types: list[str],
        use_cases: list[str],
        keywords: list[str],
    ) -> list[str]:
        queries = []
        for role in roles[:5]:
            for use_case in use_cases[:3]:
                queries.append(f'LinkedIn: "{role}" "{use_case}"')
                queries.append(f'Instagram: "{use_case}" "link in bio"')
        for company_type in company_types[:5]:
            queries.append(f'LinkedIn: "{company_type}" "{keywords[0] if keywords else "software"}"')
            queries.append(f'Google: site:instagram.com "{company_type}" "{use_cases[0] if use_cases else "community"}"')
        return self._dedupe(queries)[:40]

    def _clean_list(self, value: Any, limit: int) -> list[str]:
        if not isinstance(value, list):
            return []
        cleaned = []
        for item in value:
            text = re.sub(r"\s+", " ", str(item or "")).strip()
            if text and text.lower() not in {entry.lower() for entry in cleaned}:
                cleaned.append(text[:180])
            if len(cleaned) >= limit:
                break
        return cleaned

    def _dedupe(self, items: list[str]) -> list[str]:
        output = []
        seen = set()
        for item in items:
            key = item.lower()
            if key not in seen:
                output.append(item)
                seen.add(key)
        return output

    def _has_phrase(self, text: str, phrase: str) -> bool:
        escaped = re.escape(phrase).replace(r"\ ", r"\s+")
        return bool(re.search(rf"(?<![a-z0-9]){escaped}(?![a-z0-9])", text, flags=re.IGNORECASE))
