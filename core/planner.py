from __future__ import annotations

import re
from dataclasses import dataclass, field


@dataclass(slots=True)
class AgentPlan:
    goal: str
    target_count: int
    modules: list[str]
    seed_queries: list[str]
    strategy: list[str]
    max_iterations: int = 3
    quality_threshold: int = 65
    target_company: str = ""
    target_website: str = ""
    task_summaries: list[str] = field(default_factory=list)


class AgentPlanner:
    """Convert a high-level user goal into module/tool tasks."""

    def plan(self, goal: str, max_iterations: int = 3, quality_threshold: int = 65) -> AgentPlan:
        target_count = self._target_count(goal)
        target_company = self._target_company(goal)
        target_website = self._website(goal)
        modules = self._modules(goal, target_website)
        seed_queries = self._seed_queries(goal, target_company)
        strategy = self._strategy(goal, modules)
        return AgentPlan(
            goal=goal,
            target_count=target_count,
            modules=modules,
            seed_queries=seed_queries,
            strategy=strategy,
            max_iterations=max_iterations,
            quality_threshold=quality_threshold,
            target_company=target_company,
            target_website=target_website,
        )

    def _target_count(self, goal: str) -> int:
        match = re.search(r"\b(\d{1,4})\b", goal)
        if match:
            return max(1, int(match.group(1)))
        return 50

    def _target_company(self, goal: str) -> str:
        match = re.search(r"\bfor\s+([A-Z][A-Za-z0-9 .&-]{1,60})", goal)
        if match:
            return match.group(1).strip(" .")
        return ""

    def _website(self, goal: str) -> str:
        match = re.search(r"https?://\S+|[A-Za-z0-9-]+\.[A-Za-z]{2,}(?:/\S*)?", goal)
        return match.group(0).rstrip(".,") if match else ""

    def _modules(self, goal: str, target_website: str) -> list[str]:
        lowered = goal.lower()
        modules = []
        if target_website or any(word in lowered for word in ("company", "website", "leads", "sales", "growezy")):
            modules.append("website")
        if any(word in lowered for word in ("instagram", "creator", "workshop", "event", "community")):
            modules.append("instagram")
        modules.extend(["leadfinder", "evaluator", "pitch", "exporter"])
        return self._dedupe(modules)

    def _seed_queries(self, goal: str, target_company: str) -> list[str]:
        lowered = goal.lower()
        queries = [goal]
        if target_company:
            queries.extend([target_company, f"{target_company}.com", f"{target_company} website"])
        if "startup" in lowered:
            queries.extend(["startup communities", "founder communities", "startup events"])
        if "creator" in lowered:
            queries.extend(["creator workshops", "creator communities", "paid workshops"])
        if "event" in lowered or "workshop" in lowered:
            queries.extend(["event organizers", "workshop hosts", "community events"])
        return self._dedupe(queries)

    def _strategy(self, goal: str, modules: list[str]) -> list[str]:
        steps = ["Parse goal and infer ICP/search direction"]
        if "website" in modules:
            steps.append("Analyze website or company context to infer product and ICP")
        if "instagram" in modules:
            steps.append("Use Instagram intelligence for community/event/creator signals")
        steps.extend(
            [
                "Generate candidate lead targets from discovery paths",
                "Evaluate relevance, sales fit, and conversion likelihood",
                "Generate pain-point-based outreach hooks",
                "Reflect on gaps and repeat with expanded search patterns",
            ]
        )
        return steps

    def _dedupe(self, values: list[str]) -> list[str]:
        output = []
        seen = set()
        for value in values:
            key = value.lower()
            if key not in seen:
                output.append(value)
                seen.add(key)
        return output
