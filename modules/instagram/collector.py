from __future__ import annotations

import asyncio
import json
import logging
import re
import urllib.request
from dataclasses import dataclass, field
from html import unescape
from typing import Any
from urllib.parse import urlparse

LOGGER = logging.getLogger(__name__)


@dataclass(slots=True)
class InstagramProfile:
    source_url: str
    handle: str = ""
    bio: str = ""
    followers: str = ""
    external_link: str = ""
    recent_captions: list[str] = field(default_factory=list)
    raw_text: str = ""


class InstagramCollector:
    """Collect public Instagram profile metadata.

    Playwright is used when installed. A lightweight urllib fallback keeps this
    module reusable in environments where browsers are unavailable.
    """

    def __init__(
        self,
        timeout_ms: int = 30000,
        max_posts: int = 10,
        headless: bool = True,
        user_agent: str | None = None,
    ) -> None:
        self.timeout_ms = timeout_ms
        self.max_posts = max(1, max_posts)
        self.headless = headless
        self.user_agent = user_agent or (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
        )

    def collect(self, profile_url: str) -> InstagramProfile:
        normalized_url = self._normalize_url(profile_url)
        try:
            return asyncio.run(self._collect_with_playwright(normalized_url))
        except ImportError:
            LOGGER.warning("Playwright is not installed. Falling back to HTTP collection.")
        except Exception as exc:
            LOGGER.warning("Playwright collection failed for %s: %s", normalized_url, exc)

        return self._collect_with_http(normalized_url)

    async def _collect_with_playwright(self, profile_url: str) -> InstagramProfile:
        from playwright.async_api import async_playwright

        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=self.headless)
            page = await browser.new_page(user_agent=self.user_agent)
            page.set_default_timeout(self.timeout_ms)
            try:
                await page.goto(profile_url, wait_until="domcontentloaded")
                await page.wait_for_timeout(2500)
                html = await page.content()
                body_text = await page.locator("body").inner_text(timeout=5000)
                links = await page.locator("a").evaluate_all(
                    "(els) => els.map((a) => a.href).filter(Boolean)"
                )
            finally:
                await browser.close()

        profile = self._parse_html(profile_url, html)
        profile.raw_text = self._clean_text(body_text)
        if not profile.external_link:
            profile.external_link = self._pick_external_link(links)
        return profile

    def _collect_with_http(self, profile_url: str) -> InstagramProfile:
        request = urllib.request.Request(
            profile_url,
            headers={
                "User-Agent": self.user_agent,
                "Accept-Language": "en-US,en;q=0.9",
            },
        )
        with urllib.request.urlopen(request, timeout=self.timeout_ms / 1000) as response:
            html = response.read().decode("utf-8", errors="replace")
        return self._parse_html(profile_url, html)

    def _parse_html(self, profile_url: str, html: str) -> InstagramProfile:
        description = self._extract_meta(html, "description")
        og_title = self._extract_meta(html, "og:title")
        profile = InstagramProfile(
            source_url=profile_url,
            handle=self._extract_handle(profile_url, og_title),
            bio=self._extract_bio(description),
            followers=self._extract_followers(description),
            external_link=self._extract_external_link(html),
            recent_captions=self._extract_captions(html),
            raw_text=self._clean_text(self._strip_tags(html)),
        )
        return profile

    def _extract_meta(self, html: str, name: str) -> str:
        patterns = [
            rf'<meta[^>]+property=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']*)',
            rf'<meta[^>]+name=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']*)',
            rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]+property=["\']{re.escape(name)}["\']',
            rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]+name=["\']{re.escape(name)}["\']',
        ]
        for pattern in patterns:
            match = re.search(pattern, html, flags=re.IGNORECASE)
            if match:
                return self._clean_text(unescape(match.group(1)))
        return ""

    def _extract_handle(self, profile_url: str, og_title: str) -> str:
        match = re.search(r"\(@([A-Za-z0-9._]+)\)", og_title)
        if match:
            return match.group(1)

        parsed = urlparse(profile_url)
        parts = [part for part in parsed.path.split("/") if part]
        return parts[0].lstrip("@") if parts else ""

    def _extract_followers(self, description: str) -> str:
        match = re.search(r"([\d,.]+[KMB]?)\s+Followers", description, flags=re.IGNORECASE)
        return match.group(1) if match else ""

    def _extract_bio(self, description: str) -> str:
        if not description:
            return ""
        # Instagram descriptions commonly start with counts, then a dash, then bio text.
        parts = re.split(r"\s+-\s+", description, maxsplit=1)
        bio = parts[1] if len(parts) == 2 else description
        return self._clean_text(bio.strip(" \""))

    def _extract_external_link(self, html: str) -> str:
        candidates = re.findall(r"https?://(?:l\.instagram\.com/\?u=)?([^\"'\\\s<>]+)", html)
        decoded: list[str] = []
        for candidate in candidates:
            candidate = unescape(candidate)
            if "instagram.com" in candidate or "cdninstagram.com" in candidate:
                continue
            decoded.append(candidate)
        return self._pick_external_link(decoded)

    def _pick_external_link(self, links: list[str]) -> str:
        ignored_hosts = {"instagram.com", "www.instagram.com", "help.instagram.com"}
        for link in links:
            parsed = urlparse(link)
            if parsed.scheme in {"http", "https"} and parsed.netloc.lower() not in ignored_hosts:
                return link
        return ""

    def _extract_captions(self, html: str) -> list[str]:
        captions: list[str] = []
        for match in re.finditer(r'"edge_media_to_caption"\s*:\s*\{"edges"\s*:\s*(\[[^\]]*\])', html):
            try:
                edges = json.loads(match.group(1))
            except json.JSONDecodeError:
                continue
            for edge in edges:
                text = edge.get("node", {}).get("text", "")
                if text:
                    captions.append(text)

        # Newer Instagram payloads often inline caption text under string fields.
        for match in re.finditer(r'"caption"\s*:\s*\{[^{}]*"text"\s*:\s*"((?:\\"|[^"])*)"', html):
            captions.append(match.group(1).encode("utf-8").decode("unicode_escape", errors="ignore"))

        cleaned = []
        seen = set()
        for caption in captions:
            value = self._clean_text(caption)
            if len(value) < 8:
                continue
            key = value.lower()
            if key not in seen:
                cleaned.append(value)
                seen.add(key)
            if len(cleaned) >= self.max_posts:
                break
        return cleaned

    def _normalize_url(self, value: str) -> str:
        value = value.strip()
        if not value.startswith(("http://", "https://")):
            value = f"https://www.instagram.com/{value.lstrip('@')}"
        parsed = urlparse(value)
        if "instagram.com" not in parsed.netloc:
            raise ValueError(f"Expected an Instagram profile URL, got: {value}")
        parts = [part for part in parsed.path.split("/") if part]
        if not parts:
            raise ValueError(f"Instagram profile URL is missing a handle: {value}")
        return f"https://www.instagram.com/{parts[0].lstrip('@')}/"

    def _strip_tags(self, html: str) -> str:
        return re.sub(r"<[^>]+>", " ", html)

    def _clean_text(self, value: Any) -> str:
        value = unescape(str(value or ""))
        value = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), value)
        value = re.sub(r"\s+", " ", value)
        return value.strip()
