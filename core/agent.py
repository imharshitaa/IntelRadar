from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

from core.evaluator import LeadEvaluator
from core.memory import AgentMemory
from core.planner import AgentPlan, AgentPlanner
from core.tool_registry import ToolRegistry

LOGGER = logging.getLogger(__name__)


class IntelRadarAgent:
    """Goal-driven sales intelligence agent.

    Runs a PLAN -> ACT -> ANALYZE -> REFLECT loop until enough quality leads are found
    or iteration limits are reached.
    """

    def __init__(
        self,
        memory_path: str | Path = "memory/intelradar.db",
        output_dir: str | Path = "outputs",
    ) -> None:
        self.memory = AgentMemory(memory_path)
        self.planner = AgentPlanner()
        self.registry = ToolRegistry()
        self.evaluator = LeadEvaluator()
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def run(
        self,
        goal: str,
        max_iterations: int = 3,
        quality_threshold: int = 65,
        output: str | Path = "outputs/agent_leads.csv",
    ) -> dict[str, Any]:
        plan = self.planner.plan(goal, max_iterations=max_iterations, quality_threshold=quality_threshold)
        LOGGER.info("Agent plan: target_count=%s modules=%s", plan.target_count, ", ".join(plan.modules))
        accepted: list[dict[str, Any]] = []
        rejected: list[dict[str, Any]] = []
        context: dict[str, Any] = {"target_company": plan.target_company}
        iteration_summaries = []
        total_candidates_evaluated = 0
        qualified_not_exported = 0

        for iteration in range(1, plan.max_iterations + 1):
            LOGGER.info("Agent iteration %s/%s", iteration, plan.max_iterations)
            candidates, context = self._act(plan, context, iteration)
            analyzed = self._analyze_candidates(candidates, plan, context)
            total_candidates_evaluated += len(analyzed)
            new_accepted, new_rejected = self._filter_new(analyzed, plan)
            remaining_capacity = max(0, plan.target_count - len(accepted))
            overflow = new_accepted[remaining_capacity:]
            qualified_not_exported += len(overflow)
            new_accepted = new_accepted[:remaining_capacity]
            accepted.extend(new_accepted)
            rejected.extend(new_rejected)
            self._remember(plan, new_accepted, new_rejected, context)
            summary = self._reflect(plan, iteration, accepted, rejected, context)
            iteration_summaries.append(summary)
            plan.task_summaries.append(summary)
            LOGGER.info(summary)
            if len(accepted) >= plan.target_count:
                break
            self._expand_plan(plan, accepted, rejected)

        accepted = accepted[: plan.target_count]
        output_path = Path(output)
        csv_path = output_path if output_path.suffix.lower() == ".csv" else output_path.with_suffix(".csv")
        json_path = output_path.with_suffix(".json")
        payload = {
            "goal": goal,
            "plan": self._plan_dict(plan),
            "lead_targets": accepted,
            "rejected_count": len(rejected),
            "iterations": iteration_summaries,
            "statistics": self._statistics(
                accepted,
                rejected,
                total_candidates_evaluated,
                qualified_not_exported,
            ),
        }
        self.registry.call("exporter.website_targets", results=[payload], csv_path=csv_path, json_path=json_path)
        self.memory.save_run(goal, self._final_summary(plan, accepted, rejected), payload)
        return {
            "goal": goal,
            "target_count": plan.target_count,
            "accepted_count": len(accepted),
            "rejected_count": len(rejected),
            "csv_path": str(csv_path),
            "json_path": str(json_path),
            "iterations": iteration_summaries,
            "statistics": payload["statistics"],
            "leads": accepted,
        }

    def _act(
        self,
        plan: AgentPlan,
        context: dict[str, Any],
        iteration: int,
    ) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        candidates: list[dict[str, Any]] = []
        if iteration == 1 and "website" in plan.modules:
            website_url = plan.target_website or self._default_website_url()
            try:
                website_analysis = self.registry.call(
                    "website.analyze",
                    url=website_url or None,
                    company_name=plan.target_company or None,
                )
            except Exception as exc:
                LOGGER.warning("Website analysis failed, falling back to goal context: %s", exc)
                website_analysis = self.registry.call(
                    "website.analyze",
                    url=None,
                    company_name=plan.target_company or "Goal Target",
                )
            context.update(website_analysis)
            candidates.extend(self.registry.call("leadfinder.from_website", analysis=website_analysis))
            self.memory.save_pattern(plan.goal, "website.icp_expansion", len(candidates))
        else:
            candidates.extend(
                self.registry.call(
                    "leadfinder.from_goal",
                    goal=plan.goal,
                    seed_queries=plan.seed_queries + self.memory.successful_patterns(limit=5),
                )
            )
            self.memory.save_pattern(plan.goal, f"goal.expansion.iteration_{iteration}", len(candidates))
        return candidates, context

    def _default_website_url(self) -> str:
        path = Path("inputs/websites/sites.txt")
        if not path.exists():
            return ""
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#"):
                return line
        return ""

    def _analyze_candidates(
        self,
        candidates: list[dict[str, Any]],
        plan: AgentPlan,
        context: dict[str, Any],
    ) -> list[dict[str, Any]]:
        analyzed = []
        for candidate in candidates:
            pitched = self.registry.call("pitch.generate", lead=candidate, context=context)
            evaluated = self.evaluator.evaluate(pitched, plan.goal)
            analyzed.append(evaluated)
        analyzed.sort(key=lambda lead: int(lead.get("quality_score") or 0), reverse=True)
        return analyzed

    def _filter_new(
        self,
        leads: list[dict[str, Any]],
        plan: AgentPlan,
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        accepted = []
        rejected = []
        seen_this_round = set()
        for lead in leads:
            key = (lead.get("target_name", "").lower(), lead.get("platform", "").lower())
            if key in seen_this_round or self.memory.seen_lead(key[0], key[1], plan.goal):
                continue
            seen_this_round.add(key)
            if self.evaluator.accept(lead, plan.quality_threshold):
                accepted.append(lead)
            else:
                rejected.append(lead)
        return accepted, rejected

    def _remember(
        self,
        plan: AgentPlan,
        accepted: list[dict[str, Any]],
        rejected: list[dict[str, Any]],
        context: dict[str, Any],
    ) -> None:
        for lead in accepted:
            self.memory.save_lead(lead, plan.goal, "accepted")
            self.memory.save_pitch(lead.get("target_name", ""), plan.goal, lead)
        for lead in rejected:
            self.memory.save_lead(lead, plan.goal, "rejected")
        for query in context.get("platform_queries", [])[:10]:
            self.memory.save_pattern(plan.goal, query, len(accepted))

    def _reflect(
        self,
        plan: AgentPlan,
        iteration: int,
        accepted: list[dict[str, Any]],
        rejected: list[dict[str, Any]],
        context: dict[str, Any],
    ) -> str:
        gap = max(0, plan.target_count - len(accepted))
        top_context = context.get("industry") or context.get("product_category") or "goal-derived ICP"
        return (
            f"Iteration {iteration}: accepted {len(accepted)}/{plan.target_count} leads, "
            f"rejected {len(rejected)}, gap {gap}, context={top_context}."
        )

    def _expand_plan(self, plan: AgentPlan, accepted: list[dict[str, Any]], rejected: list[dict[str, Any]]) -> None:
        if len(accepted) < plan.target_count:
            plan.seed_queries.extend(
                [
                    "Instagram communities with link in bio",
                    "LinkedIn event organizer groups",
                    "startup meetup organizers",
                    "creator workshop hosts",
                ]
            )
            plan.seed_queries = self._dedupe(plan.seed_queries)

    def _final_summary(
        self,
        plan: AgentPlan,
        accepted: list[dict[str, Any]],
        rejected: list[dict[str, Any]],
    ) -> str:
        return (
            f"Found {len(accepted)} accepted leads for '{plan.goal}' "
            f"with {len(rejected)} rejected candidates."
        )

    def _statistics(
        self,
        accepted: list[dict[str, Any]],
        rejected: list[dict[str, Any]],
        total_candidates_evaluated: int,
        qualified_not_exported: int,
    ) -> dict[str, Any]:
        return {
            "accepted_count": len(accepted),
            "quality_rejected_count": len(rejected),
            "qualified_not_exported_count": qualified_not_exported,
            "total_candidates_evaluated": total_candidates_evaluated,
            "export_rate_percent": self._percent(len(accepted), total_candidates_evaluated),
            "average_quality_score": self._average(accepted, "quality_score"),
            "average_relevance_score": self._average(accepted, "relevance_score"),
            "average_sales_fit_score": self._average(accepted, "sales_fit_score"),
            "average_conversion_likelihood": self._average(accepted, "conversion_likelihood"),
            "platform_breakdown": self._count_by(accepted, "platform"),
            "target_type_breakdown": self._count_by(accepted, "target_type"),
            "persona_breakdown": self._count_by(accepted, "target_persona"),
            "validation_breakdown": self._count_by(accepted, "validation_status"),
            "top_quality_score": max([int(lead.get("quality_score") or 0) for lead in accepted] or [0]),
            "lowest_accepted_quality_score": min([int(lead.get("quality_score") or 0) for lead in accepted] or [0]),
        }

    def _average(self, leads: list[dict[str, Any]], key: str) -> int:
        values = [int(lead.get(key) or 0) for lead in leads]
        return round(sum(values) / len(values)) if values else 0

    def _percent(self, numerator: int, denominator: int) -> int:
        return round((numerator / denominator) * 100) if denominator else 0

    def _count_by(self, leads: list[dict[str, Any]], key: str) -> dict[str, int]:
        counts: dict[str, int] = {}
        for lead in leads:
            value = str(lead.get(key) or "unknown")
            counts[value] = counts.get(value, 0) + 1
        return dict(sorted(counts.items(), key=lambda item: item[1], reverse=True))

    def _plan_dict(self, plan: AgentPlan) -> dict[str, Any]:
        return {
            "goal": plan.goal,
            "target_count": plan.target_count,
            "modules": plan.modules,
            "seed_queries": plan.seed_queries,
            "strategy": plan.strategy,
            "max_iterations": plan.max_iterations,
            "quality_threshold": plan.quality_threshold,
            "target_company": plan.target_company,
            "target_website": plan.target_website,
            "task_summaries": plan.task_summaries,
        }

    def _dedupe(self, values: list[str]) -> list[str]:
        output = []
        seen = set()
        for value in values:
            key = value.lower()
            if key not in seen:
                output.append(value)
                seen.add(key)
        return output
