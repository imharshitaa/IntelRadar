from __future__ import annotations

from typing import Any


class PitchGenerator:
    """Generate pain-point-based hooks and concise outreach messages."""

    def generate(self, lead: dict[str, Any], context: dict[str, Any] | None = None) -> dict[str, Any]:
        context = context or {}
        company = context.get("company_name") or context.get("target_company") or "IntelRadar"
        target_name = lead.get("target_name") or "your community"
        pain = lead.get("pain_point") or "manual work"
        persona = lead.get("target_persona") or "your team"
        pitch_angle = lead.get("pitch_angle") or f"Reduce {pain.lower()} with a cleaner workflow."
        hook = lead.get("outreach_hook") or (
            f"Saw {target_name} is active in this space. "
            f"{company} may help {persona.lower()} reduce {pain.lower()}."
        )
        message = f"{hook} {pitch_angle} Open to a quick look?"
        enriched = dict(lead)
        enriched.update(
            {
                "pitch_angle": pitch_angle,
                "outreach_hook": hook,
                "outreach_message": message,
            }
        )
        return enriched
