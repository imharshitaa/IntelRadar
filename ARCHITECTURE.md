# Architecture

## Stack

Next.js 16 (App Router) + TypeScript (strict) + Tailwind CSS v4 + Recharts + react-simple-maps.
No database, no auth, no environment variables. All user persistence (watchlists, research
notes) lives in `localStorage` via `lib/storage/useLocalStorage.ts`.

## Layout

```
app/
  layout.tsx                    root shell — sidebar nav (desktop) / bottom nav (mobile), top search
  page.tsx                      redirects to /dashboard
  dashboard/page.tsx            Global Command Center
  events/page.tsx               Global Events board (filters, search)
  events/[id]/page.tsx          Event Intelligence detail
  map/page.tsx                  Interactive Global Map
  countries/page.tsx            country directory
  countries/[id]/page.tsx       Country Intelligence (generic, data-driven by iso3)
  sectors/page.tsx              sector directory
  sectors/[slug]/page.tsx       Sector Intelligence
  companies/page.tsx            company directory
  companies/[id]/page.tsx       Company Intelligence (by ticker)
  markets/page.tsx              Market Intelligence
  watchlists/page.tsx           localStorage-backed saved items
  research/page.tsx             localStorage-backed notes workspace
  briefings/page.tsx            Daily Briefing, generated from the current event feed
  api/
    events/route.ts             merged GDELT+RSS feed run through the intelligence pipeline
    events/[id]/route.ts        single event + related events
    indicators/[countryCode]/route.ts   World Bank (+ FRED for US) indicators
    markets/quote/route.ts      Stooq quote proxy
    markets/history/route.ts    Stooq history proxy

lib/
  adapters/            one module per external source (gdelt, rss, worldbank, fred, stooq),
                        each returning a common SourceRecord envelope with explicit freshness
  adapters/cache.ts     shared in-memory TTL cache used by every adapter
  intelligence/
    pipeline.ts         orchestrates raw articles -> classification -> interpretation ->
                        company exposure -> dedupe -> scoring -> IntelEvent
    labels.ts           category label constants (kept separate from pipeline.ts so client
                        components can import labels without pulling in server-only adapters)
  data/                 static reference datasets: countries, sectors, companies
  storage/              localStorage-backed hooks (useSavedItems, useResearchNotes, useLocalStorage)
  types.ts              shared domain types

components/
  layout/                sidebar, mobile nav, search
  intel/                 EventCard, CategoryBadge, SaveButton, FreshnessTag, MarketQuoteCard,
                         CountryDirectory, CompanyDirectory, EventsBoard, MarketsBoard
  charts/                IndicatorChart, PriceChart (Recharts)
  map/                   WorldMap (react-simple-maps)
```

### Why generic `[id]`/`[slug]` routes

Countries, sectors, and companies are config-driven (static JSON/TS tables), not one file per
entity. Every country in `data/countries.json` automatically gets a profile page; ~25
strategically-relevant countries get curated context (summary, relationships, related
sectors) layered on top of the same template. Sectors (8, fixed) and companies (~45, curated)
follow the same pattern.

## Data flow for a page load

1. A server component (e.g. `app/events/page.tsx`) calls `buildEventFeed()` directly — not via
   a self-fetch to its own API route, which would add a pointless network hop during SSR.
2. `buildEventFeed()` calls the GDELT and RSS adapters in parallel, merges their raw articles,
   and feeds them through the intelligence pipeline (classification, interpretation, company
   exposure, dedupe, scoring).
3. Each adapter independently wraps its fetch in a try/catch; on failure it returns a
   `SourceRecord` with `freshness: "unavailable"` and a human-readable `note`, never a thrown
   error that would take down the page. The pipeline runs on whatever sources succeeded.
4. The resulting `{ events, sources }` is passed to a client component for interactive
   filtering (`EventsBoard`) or rendered directly for static detail views.
5. `app/api/*` route handlers exist for the same data (used by client-side fetches, e.g.
   `MarketsBoard`'s on-demand company lookup) and share the exact same adapter/pipeline code.

## The rule-based intelligence engine

Deliberately not ML — every step is a transparent, inspectable rule, and the UI keeps each
layer visually and structurally distinct on `IntelEvent` (see `lib/types.ts`):

- **`facts`** — the source's own headline, URL, and timestamps, unmodified.
- **`classification`** — countries/sectors/categories detected via keyword and alias matching,
  with the literal matched keywords retained in `matchedOn` and surfaced in the UI (e.g. as a
  tooltip) so a reader can audit why a tag was applied.
- **`interpretation`** — a templated sentence built from the classification output (which
  countries, sectors, categories matched and why it's considered strategically or
  economically relevant). Never a freely generated narrative.
- **`companyExposure`** — explicitly labeled "Hypotheses": a company is linked to an event only
  via keyword mention, sector overlap, or country overlap, and the reason/basis is shown
  alongside it.
- **`confidence` / `relevance`** — numeric scores with a `factors` array explaining what fed
  into them (source corroboration count, recency, classification match strength).

A "Methodology" section is included on every event detail page describing this plainly.

## Freshness & graceful degradation

Every adapter and every market-data call site follows the same contract: return a value *or*
return an explicit "unavailable" envelope — never throw past the adapter boundary, never
fabricate a plausible-looking value. `components/intel/FreshnessTag.tsx` renders the resulting
`live` / `cached` / `stale` / `unavailable` state consistently everywhere it appears. This is
why, for example, an unlisted company's page shows a clean "not publicly listed" quote card
instead of a failed fetch or a blank space.

## Design system

Tailwind v4 theme tokens (`app/globals.css`, `@theme inline`): deep navy/charcoal backgrounds
(`--color-base-*`), muted text tones (`--color-ink-*`), and a restrained signal palette
(`--color-signal-{cyan,blue,amber,red,green}`) used consistently for accents, links, and status
states. `font-display` (serif) for headlines, `font-data` (mono) for numbers/timestamps/tickers.
Layout is dense and information-forward (terminal-like), not a card-grid marketing site.
