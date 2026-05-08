from __future__ import annotations

import logging
import re
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from html import unescape
from html.parser import HTMLParser

LOGGER = logging.getLogger(__name__)

KEY_PAGE_HINTS = (
    "product",
    "products",
    "solution",
    "solutions",
    "service",
    "services",
    "customers",
    "use-cases",
    "usecases",
    "industries",
    "pricing",
    "about",
)
NOISE_PATH_PARTS = (
    "blog",
    "careers",
    "privacy",
    "terms",
    "login",
    "sign-in",
    "signup",
    "cart",
    "docs",
    "support",
)


@dataclass(slots=True)
class WebsitePage:
    url: str
    title: str = ""
    description: str = ""
    text: str = ""


@dataclass(slots=True)
class WebsiteSnapshot:
    base_url: str
    company_name: str = ""
    description: str = ""
    product_details: str = ""
    target_audience: str = ""
    use_cases: list[str] = field(default_factory=list)
    keywords: list[str] = field(default_factory=list)
    pages: list[WebsitePage] = field(default_factory=list)


class WebsiteCollector:
    """Fetch a company homepage plus likely sales/product pages."""

    def __init__(self, timeout_ms: int = 20000, max_pages: int = 5) -> None:
        self.timeout = timeout_ms / 1000
        self.max_pages = max(1, max_pages)
        self.user_agent = (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
        )

    def collect(self, url: str) -> WebsiteSnapshot:
        base_url = self._normalize_url(url)
        homepage_html = self._fetch(base_url)
        homepage = self._parse_page(base_url, homepage_html)
        page_urls = self._discover_key_pages(base_url, homepage_html)

        pages = [homepage]
        for page_url in page_urls:
            if len(pages) >= self.max_pages:
                break
            try:
                html = self._fetch(page_url)
                pages.append(self._parse_page(page_url, html))
            except (urllib.error.URLError, TimeoutError, ValueError) as exc:
                LOGGER.warning("Skipping %s: %s", page_url, exc)

        combined_text = self._dedupe_sentences(" ".join(page.text for page in pages))
        snapshot = WebsiteSnapshot(
            base_url=base_url,
            company_name=self._company_name(homepage, base_url),
            description=self._best_description(pages, combined_text),
            product_details=self._extract_section(combined_text, ("product", "platform", "service", "solution")),
            target_audience=self._extract_section(combined_text, ("for ", "teams", "customers", "businesses")),
            use_cases=self._extract_use_cases(combined_text),
            keywords=self._extract_keywords(combined_text),
            pages=pages,
        )
        return snapshot

    def _fetch(self, url: str) -> str:
        request = urllib.request.Request(
            url,
            headers={
                "User-Agent": self.user_agent,
                "Accept": "text/html,application/xhtml+xml",
                "Accept-Language": "en-US,en;q=0.9",
            },
        )
        with urllib.request.urlopen(request, timeout=self.timeout) as response:
            content_type = response.headers.get("Content-Type", "")
            if "text/html" not in content_type and "application/xhtml" not in content_type:
                raise ValueError(f"Unsupported content type: {content_type}")
            return response.read().decode("utf-8", errors="replace")

    def _parse_page(self, url: str, html: str) -> WebsitePage:
        parser = _ReadableHTMLParser()
        parser.feed(html)
        title = self._clean_text(parser.title or self._meta(html, "og:title"))
        description = self._clean_text(
            self._meta(html, "description") or self._meta(html, "og:description")
        )
        text = self._clean_text(parser.text)
        return WebsitePage(url=url, title=title, description=description, text=text[:12000])

    def _discover_key_pages(self, base_url: str, html: str) -> list[str]:
        parser = _LinkHTMLParser()
        parser.feed(html)
        parsed_base = urllib.parse.urlparse(base_url)
        seen = {base_url}
        candidates: list[tuple[int, str]] = []

        for href, label in parser.links:
            absolute = urllib.parse.urljoin(base_url, href)
            parsed = urllib.parse.urlparse(absolute)
            if parsed.netloc != parsed_base.netloc or parsed.scheme not in {"http", "https"}:
                continue
            normalized = parsed._replace(fragment="", query="").geturl().rstrip("/")
            path = parsed.path.lower().strip("/")
            if normalized in seen or self._is_noisy_path(path):
                continue
            score = self._page_score(path, label.lower())
            if score > 0:
                candidates.append((score, normalized))
                seen.add(normalized)

        candidates.sort(key=lambda item: item[0], reverse=True)
        return [url for _, url in candidates[: self.max_pages - 1]]

    def _page_score(self, path: str, label: str) -> int:
        score = 0
        for index, hint in enumerate(KEY_PAGE_HINTS):
            if hint in path or hint in label:
                score += 20 - index
        if len(path.split("/")) > 2:
            score -= 5
        return score

    def _is_noisy_path(self, path: str) -> bool:
        return any(part in path for part in NOISE_PATH_PARTS)

    def _normalize_url(self, value: str) -> str:
        value = value.strip()
        if not value.startswith(("http://", "https://")):
            value = f"https://{value}"
        parsed = urllib.parse.urlparse(value)
        if not parsed.netloc:
            raise ValueError(f"Invalid website URL: {value}")
        return parsed._replace(fragment="", query="", path=parsed.path or "/").geturl().rstrip("/")

    def _company_name(self, page: WebsitePage, base_url: str) -> str:
        if page.title:
            name = re.split(r"\s+[|—-]\s+", page.title, maxsplit=1)[0].strip()
            if 2 <= len(name) <= 60:
                return name
        host = urllib.parse.urlparse(base_url).netloc.lower().removeprefix("www.")
        return host.split(".")[0].replace("-", " ").title()

    def _best_description(self, pages: list[WebsitePage], combined_text: str) -> str:
        for page in pages:
            if 40 <= len(page.description) <= 280:
                return page.description
        sentence = re.split(r"(?<=[.!?])\s+", combined_text)[0]
        return sentence[:280]

    def _extract_section(self, text: str, hints: tuple[str, ...]) -> str:
        sentences = re.split(r"(?<=[.!?])\s+", text)
        matches = [
            sentence.strip()
            for sentence in sentences
            if 40 <= len(sentence) <= 260 and any(hint in sentence.lower() for hint in hints)
        ]
        return " ".join(matches[:3])

    def _extract_use_cases(self, text: str) -> list[str]:
        sentences = re.split(r"(?<=[.!?])\s+", text)
        cases = []
        for sentence in sentences:
            lowered = sentence.lower()
            if any(hint in lowered for hint in ("use case", "automate", "manage", "track", "create", "streamline")):
                cleaned = sentence.strip()
                if 30 <= len(cleaned) <= 180 and cleaned not in cases:
                    cases.append(cleaned)
            if len(cases) >= 8:
                break
        return cases

    def _extract_keywords(self, text: str) -> list[str]:
        words = re.findall(r"\b[a-zA-Z][a-zA-Z-]{3,}\b", text.lower())
        stop = {
            "your",
            "with",
            "from",
            "that",
            "this",
            "have",
            "more",
            "about",
            "contact",
            "privacy",
            "terms",
            "cookie",
            "learn",
            "using",
        }
        counts: dict[str, int] = {}
        for word in words:
            if word in stop:
                continue
            counts[word] = counts.get(word, 0) + 1
        return [word for word, _ in sorted(counts.items(), key=lambda item: item[1], reverse=True)[:20]]

    def _meta(self, html: str, name: str) -> str:
        patterns = [
            rf'<meta[^>]+name=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']*)',
            rf'<meta[^>]+property=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']*)',
            rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]+name=["\']{re.escape(name)}["\']',
            rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]+property=["\']{re.escape(name)}["\']',
        ]
        for pattern in patterns:
            match = re.search(pattern, html, flags=re.IGNORECASE)
            if match:
                return unescape(match.group(1))
        return ""

    def _dedupe_sentences(self, text: str) -> str:
        seen = set()
        output = []
        for sentence in re.split(r"(?<=[.!?])\s+", self._clean_text(text)):
            key = sentence.lower()
            if len(sentence) < 20 or key in seen:
                continue
            seen.add(key)
            output.append(sentence)
        return " ".join(output)

    def _clean_text(self, value: str) -> str:
        value = unescape(value or "")
        value = re.sub(r"\s+", " ", value)
        return value.strip()


class _ReadableHTMLParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._skip_depth = 0
        self._in_title = False
        self.title = ""
        self._parts: list[str] = []

    @property
    def text(self) -> str:
        return " ".join(self._parts)

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in {"script", "style", "noscript", "svg"}:
            self._skip_depth += 1
        elif tag == "title":
            self._in_title = True

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style", "noscript", "svg"} and self._skip_depth:
            self._skip_depth -= 1
        elif tag == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        if self._skip_depth:
            return
        cleaned = data.strip()
        if not cleaned:
            return
        if self._in_title:
            self.title += cleaned
        elif len(cleaned) > 1:
            self._parts.append(cleaned)


class _LinkHTMLParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[tuple[str, str]] = []
        self._current_href = ""
        self._current_text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "a":
            return
        attrs_dict = dict(attrs)
        self._current_href = attrs_dict.get("href") or ""
        self._current_text = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "a" and self._current_href:
            self.links.append((self._current_href, " ".join(self._current_text)))
            self._current_href = ""
            self._current_text = []

    def handle_data(self, data: str) -> None:
        if self._current_href and data.strip():
            self._current_text.append(data.strip())
