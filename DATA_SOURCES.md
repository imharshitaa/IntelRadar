# Data Sources

Intelmap uses only public, keyless endpoints. No API key, token, or account is required for
any feature. Every value shown in the UI carries a `FreshnessTag` (`live` / `cached` /
`stale` / `unavailable`) so you always know whether a given number was just fetched, served
from the short-lived in-process cache, or could not be retrieved at all.

Because Intelmap is a static site with no backend proxy, every adapter fetches its source
**directly from the visitor's browser**. Whether a source can actually be reached from a
GitHub Pages deployment therefore depends on whether that source sends permissive CORS
(`Access-Control-Allow-Origin`) headers — see the "Live from the browser" column below.

## Sources

| Source | Endpoint | Used for | Live from the browser (GitHub Pages)? | Notes |
|---|---|---|---|---|
| **GDELT Project — DOC 2.0 API** | `https://api.gdeltproject.org/api/v2/doc/doc` | Global event feed | ✅ Yes — sends `Access-Control-Allow-Origin: *` | Free, keyless, JSON. Enforces an informal ~1 request/5s rate limit; Intelmap issues one broad cross-category query and classifies results locally rather than one query per category, to minimize calls. Returns HTTP 429 if rate-limited — handled as a clean "unavailable" source, not a crash. |
| **World Bank — World Development Indicators API v2** | `https://api.worldbank.org/v2/country/{iso2}/indicator/{code}` | Country economic indicators (GDP, GDP growth, inflation, unemployment, trade % of GDP, population) | ✅ Yes — sends `Access-Control-Allow-Origin: *` | Free, keyless, JSON. Covers every country in the static reference dataset. |
| **BBC News — World RSS** | `https://feeds.bbci.co.uk/news/world/rss.xml` | Global event feed | ⚠️ No — no CORS header | Standard public RSS 2.0, fully reachable from Node/server contexts or `curl`, but the browser blocks the response under GitHub Pages since the feed sends no `Access-Control-Allow-Origin`. Degrades to "Unavailable" there; GDELT keeps the event feed populated. |
| **Al Jazeera — All RSS** | `https://www.aljazeera.com/xml/rss/all.xml` | Global event feed | ⚠️ No — no CORS header | Same as above. |
| **The Guardian — World RSS** | `https://www.theguardian.com/world/rss` | Global event feed | ⚠️ No — no CORS header | Same as above. Its `<description>` CDATA uses enough named HTML entities to exceed `fast-xml-parser`'s default entity-expansion cap (1000); Intelmap raises that cap to 20,000 (`lib/adapters/rss.ts`) since only title/link/pubDate are read — relevant if this adapter is ever run server-side instead. |
| **UN News — All RSS** | `https://news.un.org/feed/subscribe/en/news/all/rss.xml` | Global event feed | ⚠️ No — no CORS header | Same as above. |
| **FRED (Federal Reserve Economic Data) — public CSV chart export** | `https://fred.stlouisfed.org/graph/fredgraph.csv?id={SERIES}` | US-only macro series (Fed funds rate, CPI, unemployment, 10-year Treasury yield) | ⚠️ No — no CORS header | This is the keyless chart-export CSV endpoint, **not** the official FRED REST API (which requires a key). Only called on the United States country page; degrades to "Unavailable" under GitHub Pages, while World Bank indicators on the same page remain live. |
| **Stooq — daily-close CSV export** | `https://stooq.com/q/d/l/?s={symbol}&i=d` | Market indices and company share prices (quote + 180-day history) | ⚠️ No — no CORS header | Unofficial, undocumented endpoint; Stooq's own site describes this data as intended for personal/research use. Degrades to "Unavailable" under GitHub Pages — every quote/chart falls back to a link to the official exchange or the company's investor-relations page instead of a fabricated price. |
| **world-atlas** (`countries-110m.json`, bundled via npm, served from `/public/world-110m.json`) | n/a (local static file) | Base world map geometry for `/map` | ✅ Yes — same-origin static asset | Public-domain-equivalent, permissive ISC-style license (Michael Bostock / `world-atlas`, built from Natural Earth data). Bundled locally and resolved via `import.meta.env.BASE_URL` so it works under the `/intelradar/` subpath — no runtime CDN call, no key. |

### Why no CORS proxy is used

An earlier design considered routing the CORS-blocked sources (RSS, Stooq, FRED) through a
public third-party CORS proxy. Every keyless, no-signup proxy option was tested and found
unsuitable: one returned Cloudflare 522 errors for these specific upstreams, another now
requires a paid API key (disqualifying it outright under this project's no-API-key
constraint), and the one that technically worked couldn't reliably handle CSV responses or was
blocked by one of the target domains. Rather than depend on a third-party relay with no SLA,
Intelmap relies entirely on the graceful-degradation contract every adapter already implements:
a blocked fetch becomes an honest "Unavailable" state, exactly like any other source outage.
This is simpler, has no external dependency risk, and is consistent with the app's design
philosophy of never silently hiding a data gap.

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

- **RSS, Stooq, and FRED are expected to show "Unavailable" when deployed to GitHub Pages**,
  because none of the three send CORS headers and the site has no backend to proxy through.
  This is a disclosed, by-design limitation of a zero-backend static deployment, not a bug —
  GDELT and World Bank remain fully live and keep the event feed and country indicators
  populated. Running the same adapters from a Node.js server (no browser CORS enforcement)
  would make all five sources live; that's a deliberate tradeoff against this project's
  "no backend server" requirement.
- **GDELT rate limiting**: GDELT enforces an informal per-IP rate limit; under sustained
  traffic (or from shared network egress IPs) it can return HTTP 429 or time out. Handled as a
  clean "unavailable" source, not a crash.
- **Daily granularity only** for all market data — there is no keyless real-time or intraday
  source that is robust enough to rely on, and it's unreachable from GitHub Pages besides (see
  above).
- **Company and sector coverage is bounded** (~45 companies, 8 sectors) by design — see above.
- **In-memory cache only**: the TTL cache (`lib/adapters/cache.ts`) lives in the browser tab's
  memory for the duration of the session. It resets on page reload and is not shared across
  tabs or devices — expected behavior for a static, serverless deployment.
