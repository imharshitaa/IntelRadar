from __future__ import annotations

from typing import Any


class LeadEvaluator:
    """Score and filter candidate leads for sales usefulness."""

    def evaluate(self, lead: dict[str, Any], goal: str) -> dict[str, Any]:
        goal_terms = {term for term in goal.lower().replace('"', "").split() if len(term) > 3}
        text = " ".join(str(value) for value in lead.values()).lower()
        relevance = self._score_overlap(text, goal_terms)
        sales_fit = self._sales_fit(lead)
        conversion = self._conversion_likelihood(lead)
        quality = round((relevance * 0.35) + (sales_fit * 0.4) + (conversion * 0.25))
        reasons = []
        if relevance >= 60:
            reasons.append("matches goal language")
        if sales_fit >= 70:
            reasons.append("clear persona, pain point, and pitch")
        if conversion >= 70:
            reasons.append("reachable platform and actionable hook")
        enriched = dict(lead)
        enriched.update(
            {
                "relevance_score": relevance,
                "sales_fit_score": sales_fit,
                "conversion_likelihood": conversion,
                "quality_score": quality,
                "evaluation_reason": "; ".join(reasons) or "limited contextual match",
            }
        )
        return enriched

    def accept(self, lead: dict[str, Any], threshold: int) -> bool:
        return int(lead.get("quality_score") or 0) >= threshold

    def _score_overlap(self, text: str, goal_terms: set[str]) -> int:
        if not goal_terms:
            return 65
        hits = sum(1 for term in goal_terms if term in text)
        return min(100, 45 + hits * 15)

    def _sales_fit(self, lead: dict[str, Any]) -> int:
        score = 35
        for key in ("target_persona", "pain_point", "pitch_angle", "relevance_reason"):
            if lead.get(key):
                score += 14
        if lead.get("target_type"):
            score += 5
        return min(score, 100)

    def _conversion_likelihood(self, lead: dict[str, Any]) -> int:
        score = 40
        platform = str(lead.get("platform") or "").lower()
        if platform in {"instagram", "linkedin", "events", "github", "youtube", "meetup", "eventbrite", "google"}:
            score += 20
        if lead.get("outreach_hook"):
            score += 25
        if lead.get("search_keywords"):
            score += 10
        if lead.get("source_url"):
            score += 5
        return min(score, 100)
