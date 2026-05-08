from __future__ import annotations

import json
import logging
import os
import re
from typing import Any

from modules.instagram.collector import InstagramProfile

LOGGER = logging.getLogger(__name__)

EVENT_KEYWORDS = (
    "workshop",
    "webinar",
    "masterclass",
    "bootcamp",
    "event",
    "meetup",
    "session",
    "training",
    "seminar",
    "live class",
)
NOISE_KEYWORDS = (
    "giveaway",
    "discount",
    "sale",
    "shop now",
    "dm for collab",
    "follow for more",
    "sponsored",
)
CATEGORY_KEYWORDS = {
    "community": ("community", "club", "collective", "chapter", "network", "meetup"),
    "brand": ("brand", "store", "official", "shop", "studio", "agency", "company"),
    "creator": ("creator", "artist", "coach", "mentor", "educator", "instructor", "speaker"),
}


class InstagramAnalyzer:
    """Analyze collected Instagram data using OpenAI, with deterministic fallback."""

    def __init__(self, model: str | None = None) -> None:
        self.model = model or os.getenv("OPENAI_MODEL", "gpt-4.1-mini")

    def analyze(self, profile: InstagramProfile) -> dict[str, Any]:
        if os.getenv("OPENAI_API_KEY"):
            try:
                return self._analyze_with_openai(profile)
            except Exception as exc:
                LOGGER.warning("OpenAI analysis failed for %s: %s", profile.handle, exc)

        return self._analyze_with_rules(profile)

    def _analyze_with_openai(self, profile: InstagramProfile) -> dict[str, Any]:
        from openai import OpenAI

        client = OpenAI()
        context = self._profile_context(profile)
        response = client.responses.create(
            model=self.model,
            input=[
                {
                    "role": "system",
                    "content": (
                        "You analyze Instagram profiles for real workshops, webinars, "
                        "events, and creator activity. Filter out generic promotions, "
                        "giveaways, unrelated sale posts, and vague motivational captions. "
                        "Return only valid JSON matching the requested shape."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        "Analyze this profile and return JSON with keys: handle, category, "
                        "followers, events, summary. Category must be creator, community, "
                        "brand, or irrelevant. Each event must contain title, type, "
                        "description, date, link, confidence. Confidence is 0-100.\n\n"
                        f"{context}"
                    ),
                },
            ],
            text={
                "format": {
                    "type": "json_schema",
                    "name": "instagram_intelligence_result",
                    "schema": self._schema(),
                    "strict": True,
                }
            },
        )
        parsed = json.loads(response.output_text)
        return self._normalize_result(parsed, profile)

    def _analyze_with_rules(self, profile: InstagramProfile) -> dict[str, Any]:
        text_items = [profile.bio, *profile.recent_captions]
        events = []
        for text in text_items:
            lowered = text.lower()
            if not self._keyword_hits(lowered, EVENT_KEYWORDS):
                continue
            if self._is_noise(lowered):
                continue

            event_type = self._event_type(lowered)
            events.append(
                {
                    "title": self._title_from_text(text, event_type),
                    "type": event_type,
                    "description": text[:500],
                    "date": self._extract_date(text),
                    "link": self._extract_link(text) or profile.external_link,
                    "confidence": self._confidence(lowered),
                }
            )

        return self._normalize_result(
            {
                "handle": profile.handle,
                "category": self._classify(profile),
                "followers": profile.followers,
                "events": events[:5],
                "summary": self._summary(profile, events),
            },
            profile,
        )

    def _schema(self) -> dict[str, Any]:
        event = {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "title": {"type": "string"},
                "type": {"type": "string", "enum": ["workshop", "webinar", "event"]},
                "description": {"type": "string"},
                "date": {"type": "string"},
                "link": {"type": "string"},
                "confidence": {"type": "integer", "minimum": 0, "maximum": 100},
            },
            "required": ["title", "type", "description", "date", "link", "confidence"],
        }
        return {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "handle": {"type": "string"},
                "category": {
                    "type": "string",
                    "enum": ["creator", "community", "brand", "irrelevant"],
                },
                "followers": {"type": "string"},
                "events": {"type": "array", "items": event},
                "summary": {"type": "string"},
            },
            "required": ["handle", "category", "followers", "events", "summary"],
        }

    def _profile_context(self, profile: InstagramProfile) -> str:
        captions = "\n".join(f"- {caption}" for caption in profile.recent_captions)
        return (
            f"Handle: {profile.handle}\n"
            f"Followers: {profile.followers}\n"
            f"Bio: {profile.bio}\n"
            f"External link: {profile.external_link}\n"
            f"Recent captions:\n{captions or '- None collected'}\n"
            f"Page text excerpt: {profile.raw_text[:2500]}"
        )

    def _normalize_result(self, result: dict[str, Any], profile: InstagramProfile) -> dict[str, Any]:
        category = result.get("category") or "irrelevant"
        if category not in {"creator", "community", "brand", "irrelevant"}:
            category = "irrelevant"

        events = []
        for event in result.get("events") or []:
            if not isinstance(event, dict):
                continue
            confidence = self._coerce_confidence(event.get("confidence"))
            if confidence < 35:
                continue
            events.append(
                {
                    "title": str(event.get("title") or "").strip(),
                    "type": self._valid_event_type(event.get("type")),
                    "description": str(event.get("description") or "").strip(),
                    "date": str(event.get("date") or "").strip(),
                    "link": str(event.get("link") or profile.external_link or "").strip(),
                    "confidence": confidence,
                }
            )

        return {
            "handle": str(result.get("handle") or profile.handle or "").strip(),
            "category": category,
            "followers": str(result.get("followers") or profile.followers or "").strip(),
            "events": events,
            "summary": str(result.get("summary") or self._summary(profile, events)).strip(),
        }

    def _classify(self, profile: InstagramProfile) -> str:
        text = " ".join([profile.handle, profile.bio, *profile.recent_captions[:3]]).lower()
        if not text.strip():
            return "irrelevant"
        scores = {
            category: self._keyword_hits(text, keywords)
            for category, keywords in CATEGORY_KEYWORDS.items()
        }
        category, score = max(scores.items(), key=lambda item: item[1])
        if score:
            return category
        if self._keyword_hits(text, EVENT_KEYWORDS):
            return "creator"
        return "irrelevant"

    def _summary(self, profile: InstagramProfile, events: list[dict[str, Any]]) -> str:
        if events:
            kinds = sorted({event.get("type", "event") for event in events})
            return f"Profile appears active around {', '.join(kinds)} content."
        if profile.bio:
            return f"No high-confidence event activity detected. Bio focus: {profile.bio[:160]}"
        return "No high-confidence event activity detected from accessible public data."

    def _is_noise(self, lowered: str) -> bool:
        return self._keyword_hits(lowered, NOISE_KEYWORDS) > 0 and self._keyword_hits(
            lowered,
            ("register", "join", "date", "rsvp", "ticket"),
        ) == 0

    def _keyword_hits(self, text: str, keywords: tuple[str, ...]) -> int:
        hits = 0
        for keyword in keywords:
            escaped = re.escape(keyword).replace(r"\ ", r"\s+")
            if re.search(rf"(?<![a-z0-9]){escaped}(?![a-z0-9])", text, flags=re.IGNORECASE):
                hits += 1
        return hits

    def _event_type(self, lowered: str) -> str:
        if "workshop" in lowered or "masterclass" in lowered or "bootcamp" in lowered:
            return "workshop"
        if "webinar" in lowered:
            return "webinar"
        return "event"

    def _title_from_text(self, text: str, event_type: str) -> str:
        first_sentence = re.split(r"[.!?\n]", text, maxsplit=1)[0]
        first_sentence = re.sub(r"https?://\S+", "", first_sentence).strip(" -:")
        if 5 <= len(first_sentence) <= 90:
            return first_sentence
        return event_type.title()

    def _extract_date(self, text: str) -> str:
        patterns = [
            r"\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{2,4}\b",
            r"\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:,\s*\d{2,4})?\b",
            r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b",
        ]
        for pattern in patterns:
            match = re.search(pattern, text, flags=re.IGNORECASE)
            if match:
                return match.group(0)
        return ""

    def _extract_link(self, text: str) -> str:
        match = re.search(r"https?://\S+", text)
        return match.group(0).rstrip(").,") if match else ""

    def _confidence(self, lowered: str) -> int:
        score = 45
        if any(word in lowered for word in ("register", "rsvp", "tickets", "sign up", "join")):
            score += 20
        if self._extract_date(lowered):
            score += 15
        if self._extract_link(lowered):
            score += 10
        if "free" in lowered or "limited seats" in lowered:
            score += 5
        return min(score, 95)

    def _coerce_confidence(self, value: Any) -> int:
        try:
            return max(0, min(100, int(float(value))))
        except (TypeError, ValueError):
            return 0

    def _valid_event_type(self, value: Any) -> str:
        value = str(value or "").lower().strip()
        return value if value in {"workshop", "webinar", "event"} else "event"
