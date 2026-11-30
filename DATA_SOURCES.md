# Data Sources

Intelmap uses only public, keyless endpoints. No API key, token, or account is required for
any feature. Every value shown in the UI carries a `FreshnessTag` (`live` / `cached` /
`stale` / `unavailable`) so you always know whether a given number was just fetched, served
from the short-lived in-process cache, or could not be retrieved at all.

## Live sources

| Source | Endpoint | Used for | Notes |
|---|---|---|---|
| **GDELT Project — DOC 2.0 API** | `https://api.gdeltproject.org/api/v2/doc/doc` | Global event feed | Free, keyless, JSON. Enforces an informal ~1 request/5s rate limit; Intelmap issues one broad cross-category query and classifies results locally rather than one query per category, to minimize calls. Returns HTTP 429 if rate-limited — handled as a clean "unavailable" source, not a crash. |
| **BBC News — World RSS** | `https://feeds.bbci.co.uk/news/world/rss.xml` | Global event feed | Standard public RSS 2.0. |
| **Al Jazeera — All RSS** | `https://www.aljazeera.com/xml/rss/all.xml` | Global event feed | Standard public RSS 2.0. |
| **The Guardian — World RSS** | `https://www.theguardian.com/world/rss` | Global event feed | Standard public RSS 2.0. Its `<description>` CDATA uses enough named HTML entities to exceed `fast-xml-parser`'s default entity-expansion cap (1000); Intelmap raises that cap to 20,000 (`lib/adapters/rss.ts`) since only title/link/pubDate are read. |
| **UN News — All RSS** | `https://news.un.org/feed/subscribe/en/news/all/rss.xml` | Global event feed | Standard public RSS 2.0. |
| **World Bank — World Development Indicators API v2** | `https://api.worldbank.org/v2/country/{iso2}/indicator/{code}` | Country economic indicators (GDP, GDP growth, inflation, unemployment, trade % of GDP, population) | Free, keyless, JSON. Covers every country in the static reference dataset. |
| **FRED (Federal Reserve Economic Data) — public CSV chart export** | `https://fred.stlouisfed.org/graph/fredgraph.csv?id={SERIES}` | US-only macro series (Fed funds rate, CPI, unemployment, 10-year Treasury yield) | This is the keyless chart-export CSV endpoint, **not** the official FRED REST API (which requires a key). Used read-only, one series per request. Only called on the United States country page. |
| **Stooq — daily-close CSV export** | `https://stooq.com/q/d/l/?s={symbol}&i=d` | Market indices and company share prices (quote + 180-day history) | Unofficial, undocumented endpoint; Stooq's own site describes this data as intended for personal/research use. Delayed daily close only — never real-time, never intraday. Every quote and chart is labeled "via Stooq" with a link to the official exchange or the company's investor-relations page as a fallback. |
| **world-atlas** (`countries-110m.json`, bundled via npm, served from `/public/world-110m.json`) | n/a (local static file) | Base world map geometry for `/map` | Public-domain-equivalent, permissive ISC-style license (Michael Bostock / `world-atlas`, built from Natural Earth data). Bundled locally — no runtime CDN call, no key. |

## Static / curated reference data (not live feeds)

These are authored once as data files and are **not** treated as live sources — they are
geographic/entity reference data, and are labeled as such in the UI wherever used:

- `data/countries.json` — ISO2/ISO3 codes, name, region/subregion, capital, an approximate
  centroid `[lon, lat]`, and (for ~25 strategically significant countries) a curated profile
  (summary, key relationships, related sectors). **REST Countries was evaluated and rejected**:
  the public `restcountries.com` endpoint is deprecated and now redirects to a keyed
  `api.restcountries.com` v5 API requiring a Bearer token, which would violate the
  no-API-key constraint. A self-authored static dataset is used instead — this also means
  country metadata never depends on network availability.
- `data/sectors.ts` — 8 fixed sectors (semiconductors, energy, banking & finance, technology,
  shipping & supply chains, defense/conflict-adjacent industry, cyber/infrastructure,
  agriculture/commodities-adjacent as applicable) with descriptions and the keyword rule sets
  the classifier uses to tag events.
- `data/companies.json` — ~45 curated, well-known public companies (name, ticker, exchange,
  country, sector, aliases used for text matching, a best-effort Stooq symbol or `null` if no
  reliable keyless mapping exists, and an official investor-relations URL). This is a bounded,
  hand-curated list, not an open "search any ticker" engine — there is no reliable keyless
  fundamentals/company-search API that covers arbitrary public companies.

## Map marker positions

Markers on `/map` are placed at each referenced country's **approximate centroid** from
`data/countries.json` — a single representative point for the whole country, not a precise
event location. GDELT/RSS articles do not reliably carry sub-national geocoding, and Intelmap
never invents coordinates. Every map-adjacent page repeats this disclaimer explicitly.

## Company-exposure hypotheses

`companyExposure` on an event is a rule-based hypothesis (keyword mention of the company/alias,
sector overlap with the event's classified sector, or country overlap with the event's
classified countries) — labeled "Hypotheses" everywhere it's shown. It is never presented as
verified financial exposure, analyst coverage, or investment advice.

## Known limitations

- **GDELT rate limiting**: GDELT enforces an informal per-IP rate limit; under sustained
  development/demo traffic (or from shared cloud egress IPs) it can return HTTP 429 or time
  out. The RSS feeds (BBC/Al Jazeera/Guardian/UN News) do not share this limit and keep the
  event feed populated when GDELT is throttled — this is graceful degradation by design, not
  a bug.
- **Stooq is unofficial**: it can return HTTP 403/blocked responses from some network
  environments (observed from this project's own sandbox), has no published SLA, and the
  vendor describes the data as personal/research-use. When it fails, every affected quote or
  chart shows an explicit "Unavailable" tag plus a link to the official exchange or the
  company's IR page — prices are never fabricated or carried over silently.
- **Daily granularity only** for all market data — there is no keyless real-time or intraday
  source that is robust enough to rely on.
- **Company and sector coverage is bounded** (~45 companies, 8 sectors) by design — see above.
- **In-memory cache only**: the TTL cache (`lib/adapters/cache.ts`) lives in server process
  memory, not a database. It resets on server restart and is not shared across multiple
  server instances — acceptable for a single-process zero-config deployment, but worth noting
  for anyone scaling this horizontally.
