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
    "workshops",
    "webinar",
    "webinars",
    "masterclass",
    "masterclasses",
    "bootcamp",
    "bootcamps",
    "event",
    "events",
    "meetup",
    "meetups",
    "session",
    "sessions",
    "training",
    "seminar",
    "seminars",
    "live class",
    "class",
    "classes",
    "retreat",
    "retreats",
    "conference",
    "conferences",
)
CTA_KEYWORDS = (
    "register",
    "registration",
    "join us",
    "join now",
    "tickets",
    "ticket",
    "rsvp",
    "book now",
    "sign up",
    "dm to join",
    "dm us",
    "link in bio",
    "limited seats",
    "apply now",
)
MONETIZATION_KEYWORDS = (
    "paid",
    "pricing",
    "ticket",
    "tickets",
    "course",
    "cohort",
    "membership",
    "subscription",
    "consultation",
    "book a call",
    "shop",
    "store",
    "sponsor",
    "sponsors",
    "sponsorship",
    "sponsorships",
)
COLLABORATION_KEYWORDS = (
    "collab",
    "collaboration",
    "partner",
    "partnership",
    "sponsor",
    "sponsors",
    "sponsorship",
    "sponsorships",
    "sponsored",
    "brand deal",
    "guest speaker",
    "in association with",
    "powered by",
)
AUDIENCE_BUILDING_KEYWORDS = (
    "community",
    "newsletter",
    "follow",
    "subscribe",
    "members",
    "creators",
    "founders",
    "students",
    "professionals",
    "marketers",
)
PAIN_RULES = {
    "manual registrations": ("register", "registration", "forms", "google form", "dm to join", "dm us"),
    "attendee coordination": ("rsvp", "limited seats", "venue", "slots", "batch", "calendar"),
    "payment collection": ("paid", "ticket", "tickets", "payment", "upi", "fee", "price"),
    "onboarding friction": ("join us", "apply now", "cohort", "orientation", "onboarding"),
    "engagement dropoff": ("community", "members", "engagement", "reminder", "follow up"),
}
PAGE_TYPE_KEYWORDS = {
    "community": ("community", "club", "collective", "chapter", "network", "meetup", "members"),
    "creator": ("creator", "artist", "coach", "mentor", "educator", "instructor", "speaker"),
    "event organizer": ("events", "workshops", "webinars", "meetups", "sessions", "ticketing"),
    "brand": ("brand", "store", "official", "studio", "agency", "company"),
}
NOISE_KEYWORDS = (
    "giveaway",
    "discount",
    "sale",
    "shop now",
    "follow for more",
    "meme",
    "repost",
)


class InstagramAnalyzer:
    """Turn public Instagram profile data into sales intelligence."""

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
        response = client.responses.create(
            model=self.model,
            input=[
                {
                    "role": "system",
                    "content": (
                        "You are a sales intelligence analyst. Analyze Instagram profiles "
                        "for outreach targeting. Use contextual reasoning from bio, captions, "
                        "hashtags, links, CTA language, and repeated behavior. Do not classify "
                        "active event, workshop, webinar, creator, or community pages as weak "
                        "or irrelevant just because a specific event date is missing. Filter "
                        "generic noise and return only valid JSON matching the schema."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        "Generate sales intelligence for this Instagram profile. Infer recurring "
                        "event activity, monetization, collaboration signals, audience behavior, "
                        "pain points, business maturity, pitch angle, recommended service, and "
                        "a personalized outreach hook.\n\n"
                        f"{self._profile_context(profile)}"
                    ),
                },
            ],
            text={
                "format": {
                    "type": "json_schema",
                    "name": "instagram_sales_intelligence",
                    "schema": self._schema(),
                    "strict": True,
                }
            },
        )
        return self._normalize_result(json.loads(response.output_text), profile)

    def _analyze_with_rules(self, profile: InstagramProfile) -> dict[str, Any]:
        signals = self._signals(profile)
        page_type = self._page_type(profile, signals)
        audience_type = self._audience_type(profile)
        event_activity_level = self._event_activity_level(signals)
        monetization_type = self._monetization_type(signals)
        pain_points = self._pain_points(signals)
        business_maturity = self._business_maturity(signals, monetization_type)
        sales_fit_score = self._sales_fit_score(signals, pain_points, business_maturity)
        recommended_service = self._recommended_service(pain_points, event_activity_level)
        pitch_angle = self._pitch_angle(pain_points, monetization_type, event_activity_level)
        hook = self._outreach_hook(profile, signals, pitch_angle)

        return self._normalize_result(
            {
                "handle": profile.handle,
                "page_type": page_type,
                "audience_type": audience_type,
                "event_activity_level": event_activity_level,
                "event_frequency": event_activity_level,
                "monetization_type": monetization_type,
                "collaboration_signals": signals["collaboration_signals"],
                "possible_pain_points": pain_points,
                "business_maturity": business_maturity,
                "sales_fit_score": sales_fit_score,
                "best_pitch_angle": pitch_angle,
                "recommended_service": recommended_service,
                "personalized_outreach_hook": hook,
                "summary": self._summary(profile, signals, page_type, event_activity_level),
            },
            profile,
        )

    def _schema(self) -> dict[str, Any]:
        return {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "handle": {"type": "string"},
                "page_type": {"type": "string"},
                "audience_type": {"type": "string"},
                "event_activity_level": {"type": "string"},
                "event_frequency": {"type": "string"},
                "monetization_type": {"type": "string"},
                "collaboration_signals": {"type": "array", "items": {"type": "string"}},
                "possible_pain_points": {"type": "array", "items": {"type": "string"}},
                "business_maturity": {"type": "string"},
                "sales_fit_score": {"type": "integer", "minimum": 0, "maximum": 100},
                "best_pitch_angle": {"type": "string"},
                "recommended_service": {"type": "string"},
                "personalized_outreach_hook": {"type": "string"},
                "summary": {"type": "string"},
            },
            "required": [
                "handle",
                "page_type",
                "audience_type",
                "event_activity_level",
                "event_frequency",
                "monetization_type",
                "collaboration_signals",
                "possible_pain_points",
                "business_maturity",
                "sales_fit_score",
                "best_pitch_angle",
                "recommended_service",
                "personalized_outreach_hook",
                "summary",
            ],
        }

    def _normalize_result(self, result: dict[str, Any], profile: InstagramProfile) -> dict[str, Any]:
        activity = self._clean_choice(
            result.get("event_activity_level") or result.get("event_frequency"),
            {"none", "low", "moderate", "high", "recurring"},
            "low",
        )
        score = self._coerce_score(result.get("sales_fit_score"))
        pain_points = self._clean_list(result.get("possible_pain_points"), 8)
        collaboration_signals = self._clean_list(result.get("collaboration_signals"), 8)

        page_type = str(result.get("page_type") or "").strip().lower()
        if not page_type:
            page_type = "community" if activity in {"moderate", "high", "recurring"} else "unknown"
        if page_type == "irrelevant" and activity in {"moderate", "high", "recurring"}:
            page_type = "event organizer"

        return {
            "handle": str(result.get("handle") or profile.handle or "").strip(),
            "page_type": page_type,
            "audience_type": str(result.get("audience_type") or "unknown").strip(),
            "event_activity_level": activity,
            "sales_fit_score": score,
            "possible_pain_points": pain_points,
            "best_pitch_angle": str(result.get("best_pitch_angle") or "").strip(),
            "recommended_service": str(result.get("recommended_service") or "").strip(),
            "summary": str(result.get("summary") or "").strip(),
            "event_frequency": str(result.get("event_frequency") or activity).strip(),
            "monetization_type": str(result.get("monetization_type") or "unknown").strip(),
            "collaboration_signals": collaboration_signals,
            "business_maturity": str(result.get("business_maturity") or "unknown").strip(),
            "personalized_outreach_hook": str(result.get("personalized_outreach_hook") or "").strip(),
        }

    def _signals(self, profile: InstagramProfile) -> dict[str, Any]:
        texts = [profile.bio, *profile.recent_captions]
        combined = " ".join(texts).lower()
        event_posts = [text for text in texts if self._keyword_hits(text, EVENT_KEYWORDS) and not self._is_noise(text)]
        cta_posts = [text for text in texts if self._keyword_hits(text, CTA_KEYWORDS)]
        monetization_posts = [text for text in texts if self._keyword_hits(text, MONETIZATION_KEYWORDS)]
        collaboration_posts = [text for text in texts if self._keyword_hits(text, COLLABORATION_KEYWORDS)]
        audience_posts = [text for text in texts if self._keyword_hits(text, AUDIENCE_BUILDING_KEYWORDS)]
        hashtags = sorted(set(re.findall(r"#([A-Za-z0-9_]+)", " ".join(texts))))[:20]
        links = [profile.external_link, *[self._extract_link(text) for text in texts]]

        return {
            "combined": combined,
            "event_posts": event_posts,
            "cta_posts": cta_posts,
            "monetization_posts": monetization_posts,
            "collaboration_posts": collaboration_posts,
            "audience_posts": audience_posts,
            "hashtags": hashtags,
            "links": [link for link in links if link],
            "event_count": len(event_posts),
            "cta_count": len(cta_posts),
            "monetization_count": len(monetization_posts),
            "collaboration_count": len(collaboration_posts),
            "audience_count": len(audience_posts),
            "collaboration_signals": self._signal_snippets(collaboration_posts, COLLABORATION_KEYWORDS),
        }

    def _page_type(self, profile: InstagramProfile, signals: dict[str, Any]) -> str:
        text = " ".join([profile.handle, profile.bio, signals["combined"]]).lower()
        scores = {
            page_type: self._keyword_hits(text, keywords)
            for page_type, keywords in PAGE_TYPE_KEYWORDS.items()
        }
        if signals["event_count"] >= 2 or signals["cta_count"] >= 2:
            scores["event organizer"] = scores.get("event organizer", 0) + 3
        page_type, score = max(scores.items(), key=lambda item: item[1])
        if score:
            return page_type
        if signals["event_count"] or signals["audience_count"]:
            return "creator"
        return "unknown"

    def _audience_type(self, profile: InstagramProfile) -> str:
        text = " ".join([profile.bio, *profile.recent_captions]).lower()
        audience_map = {
            "creators": ("creator", "creators", "artist", "artists"),
            "startup founders": ("founder", "startup", "entrepreneur"),
            "students": ("student", "campus", "college", "university"),
            "professionals": ("professional", "leaders", "managers", "teams"),
            "community members": ("community", "members", "club"),
            "marketers": ("marketing", "marketers", "growth"),
        }
        scores = {
            audience: self._keyword_hits(text, keywords)
            for audience, keywords in audience_map.items()
        }
        audience, score = max(scores.items(), key=lambda item: item[1])
        return audience if score else "general audience"

    def _event_activity_level(self, signals: dict[str, Any]) -> str:
        count = signals["event_count"]
        cta_count = signals["cta_count"]
        if count >= 5 or (count >= 3 and cta_count >= 2):
            return "recurring"
        if count >= 3:
            return "high"
        if count >= 1 or cta_count >= 2:
            return "moderate"
        if signals["audience_count"]:
            return "low"
        return "none"

    def _monetization_type(self, signals: dict[str, Any]) -> str:
        text = signals["combined"]
        if self._keyword_hits(text, ("membership", "subscription", "community pass")):
            return "membership"
        if self._keyword_hits(text, ("course", "cohort", "masterclass", "bootcamp")):
            return "courses/workshops"
        if self._keyword_hits(text, ("ticket", "tickets", "paid", "fee", "price")):
            return "ticketed events"
        if self._keyword_hits(text, ("sponsor", "sponsored", "brand deal", "partner")):
            return "sponsorships/collaborations"
        if signals["monetization_count"]:
            return "commercial intent"
        return "not obvious"

    def _pain_points(self, signals: dict[str, Any]) -> list[str]:
        text = signals["combined"]
        pains = [
            pain
            for pain, keywords in PAIN_RULES.items()
            if self._keyword_hits(text, keywords)
        ]
        if signals["event_count"] >= 2 and "attendee coordination" not in pains:
            pains.append("attendee coordination")
        if signals["cta_count"] >= 2 and "manual registrations" not in pains:
            pains.append("manual registrations")
        if signals["monetization_count"] and "payment collection" not in pains:
            pains.append("payment collection")
        return pains[:8]

    def _business_maturity(self, signals: dict[str, Any], monetization_type: str) -> str:
        score = (
            signals["event_count"] * 2
            + signals["cta_count"]
            + signals["monetization_count"] * 2
            + signals["collaboration_count"] * 2
            + len(signals["links"])
        )
        if score >= 12:
            return "scaling"
        if score >= 7 or monetization_type != "not obvious":
            return "monetizing"
        if signals["audience_count"] or signals["event_count"]:
            return "audience-building"
        return "early"

    def _sales_fit_score(
        self,
        signals: dict[str, Any],
        pain_points: list[str],
        business_maturity: str,
    ) -> int:
        score = 20
        score += min(signals["event_count"] * 10, 35)
        score += min(signals["cta_count"] * 6, 18)
        score += min(signals["monetization_count"] * 7, 18)
        score += min(signals["collaboration_count"] * 5, 12)
        score += min(len(pain_points) * 5, 15)
        if business_maturity in {"monetizing", "scaling"}:
            score += 10
        return max(0, min(100, score))

    def _recommended_service(self, pain_points: list[str], activity: str) -> str:
        if "payment collection" in pain_points:
            return "Event registration, payments, and attendee CRM"
        if "manual registrations" in pain_points:
            return "Registration automation and lead capture"
        if "attendee coordination" in pain_points:
            return "Event operations and attendee management"
        if activity in {"high", "recurring"}:
            return "Recurring event operations platform"
        return "Audience-to-event conversion workflow"

    def _pitch_angle(self, pain_points: list[str], monetization_type: str, activity: str) -> str:
        if "manual registrations" in pain_points:
            return "Replace DM/form-based registrations with a cleaner booking flow."
        if "payment collection" in pain_points:
            return "Make paid workshops easier to sell, collect payment for, and manage."
        if activity in {"high", "recurring"}:
            return "Turn recurring events into a repeatable, trackable growth channel."
        if monetization_type != "not obvious":
            return "Improve conversion from audience interest to paid participation."
        return "Help convert engaged followers into organized event or community signups."

    def _outreach_hook(self, profile: InstagramProfile, signals: dict[str, Any], pitch_angle: str) -> str:
        if signals["event_posts"]:
            snippet = self._shorten(signals["event_posts"][0], 110)
            return f"Saw your post around '{snippet}'. {pitch_angle}"
        if profile.bio:
            return f"Noticed your bio focuses on {self._shorten(profile.bio, 90)}. {pitch_angle}"
        return pitch_angle

    def _summary(
        self,
        profile: InstagramProfile,
        signals: dict[str, Any],
        page_type: str,
        activity: str,
    ) -> str:
        cta = f"{signals['cta_count']} CTA signals"
        monetization = f"{signals['monetization_count']} monetization signals"
        article = "an" if page_type[:1].lower() in {"a", "e", "i", "o", "u"} else "a"
        return (
            f"{profile.handle or 'Profile'} appears to be {article} {page_type} page with "
            f"{activity} event activity, {cta}, and {monetization}."
        )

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

    def _is_noise(self, text: str) -> bool:
        lowered = text.lower()
        return self._keyword_hits(lowered, NOISE_KEYWORDS) > 0 and self._keyword_hits(
            lowered,
            CTA_KEYWORDS + EVENT_KEYWORDS,
        ) == 0

    def _signal_snippets(self, posts: list[str], keywords: tuple[str, ...]) -> list[str]:
        snippets = []
        for post in posts:
            if self._keyword_hits(post, keywords):
                snippets.append(self._shorten(post, 140))
            if len(snippets) >= 5:
                break
        return snippets

    def _keyword_hits(self, text: str, keywords: tuple[str, ...]) -> int:
        hits = 0
        for keyword in keywords:
            escaped = re.escape(keyword).replace(r"\ ", r"\s+")
            if re.search(rf"(?<![a-z0-9]){escaped}(?![a-z0-9])", text, flags=re.IGNORECASE):
                hits += 1
        return hits

    def _extract_link(self, text: str) -> str:
        match = re.search(r"https?://\S+", text)
        return match.group(0).rstrip(").,") if match else ""

    def _clean_list(self, value: Any, limit: int) -> list[str]:
        if not isinstance(value, list):
            return []
        output = []
        seen = set()
        for item in value:
            text = re.sub(r"\s+", " ", str(item or "")).strip()
            key = text.lower()
            if text and key not in seen:
                output.append(text[:180])
                seen.add(key)
            if len(output) >= limit:
                break
        return output

    def _clean_choice(self, value: Any, allowed: set[str], default: str) -> str:
        cleaned = str(value or "").strip().lower()
        return cleaned if cleaned in allowed else default

    def _coerce_score(self, value: Any) -> int:
        try:
            return max(0, min(100, int(float(value))))
        except (TypeError, ValueError):
            return 0

    def _shorten(self, value: str, limit: int) -> str:
        value = re.sub(r"\s+", " ", value).strip()
        return value if len(value) <= limit else f"{value[: limit - 3].rstrip()}..."
