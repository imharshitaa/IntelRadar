# Architecture

## Stack

Vite + React 19 + TypeScript (strict) + react-router-dom (`HashRouter`) + Tailwind CSS v4 +
Recharts + react-simple-maps. No backend server, no database, no auth, no environment
variables. The entire app is a static bundle served from `dist/` — every page is a client
component, and all data fetching (intelligence feed, indicators, market quotes) happens
directly in the browser. All user persistence (watchlists, research notes) lives in
`localStorage` via `src/lib/storage/useLocalStorage.ts`.

## Layout

```
index.html                      Vite entry point — Google Fonts links, mounts #root
src/
  main.tsx                       renders <App /> inside <HashRouter>
  App.tsx                        root layout (sidebar/top search/mobile nav) + <Routes> table
  pages/
    DashboardPage.tsx            Global Command Center
    EventsPage.tsx               Global Events board (filters, search via useSearchParams)
    EventDetailPage.tsx          Event Intelligence detail (useParams)
    MapPage.tsx                  Interactive Global Map
    CountriesPage.tsx            country directory (static, no fetch)
    CountryDetailPage.tsx        Country Intelligence (generic, data-driven by iso3)
    SectorsPage.tsx               sector directory (static, no fetch)
    SectorDetailPage.tsx          Sector Intelligence
    CompaniesPage.tsx             company directory (static, no fetch)
    CompanyDetailPage.tsx         Company Intelligence (by ticker)
    MarketsPage.tsx                Market Intelligence
    WatchlistsPage.tsx             localStorage-backed saved items
    ResearchPage.tsx               localStorage-backed notes workspace
    BriefingsPage.tsx              Daily Briefing, generated from the current event feed

  lib/
    useAsync.ts           generic {data, loading, error} hook — every page that used to be a
                           Next.js async Server Component now fetches client-side through this
    adapters/              one module per external source (gdelt, rss, worldbank, fred, stooq),
                           each returning a common SourceRecord envelope with explicit freshness.
                           Called directly from the browser — no proxy, no server hop.
    adapters/cache.ts       shared in-memory TTL cache used by every adapter
    intelligence/
      pipeline.ts           orchestrates raw articles -> classification -> interpretation ->
                            company exposure -> dedupe -> scoring -> IntelEvent
      labels.ts              category label constants
    data/                   static reference datasets: countries, sectors, companies
    storage/                localStorage-backed hooks (useSavedItems, useResearchNotes, useLocalStorage)
    types.ts                shared domain types

  components/
    layout/                 Sidebar, MobileNav, TopSearch (react-router-dom Link/useNavigate)
    intel/                  EventCard, CategoryBadge, SaveButton, FreshnessTag, MarketQuoteCard,
                            CountryDirectory, CompanyDirectory, EventsBoard, MarketsBoard
    charts/                 IndicatorChart, PriceChart (Recharts)
    map/                    WorldMap (react-simple-maps; geography URL resolved via
                            import.meta.env.BASE_URL so it works under the /intelradar/ subpath)

public/
  world-110m.json           bundled world map geometry, served as a static asset
```

### Why generic `:id`/`:slug` routes

Countries, sectors, and companies are config-driven (static JSON/TS tables), not one file per
entity. Every country in `lib/data/countries.ts` automatically gets a profile page; ~25
strategically-relevant countries get curated context (summary, relationships, related
sectors) layered on top of the same template. Sectors (8, fixed) and companies (~45, curated)
follow the same pattern.

## Data flow for a page load

1. A page component (e.g. `src/pages/EventsPage.tsx`) calls `buildEventFeed()` through the
   `useAsync` hook on mount — there is no server to run this ahead of render, so it happens
   client-side with an explicit `loading` state instead.
2. `buildEventFeed()` calls the GDELT and RSS adapters in parallel, merges their raw articles,
   and feeds them through the intelligence pipeline (classification, interpretation, company
   exposure, dedupe, scoring).
3. Each adapter independently wraps its `fetch()` in a try/catch; on failure — including a
   browser CORS rejection — it returns a `SourceRecord` with `freshness: "unavailable"` and a
   human-readable `note`, never a thrown error that would take down the page. The pipeline runs
   on whatever sources succeeded.
4. The resulting `{ events, sources }` is handed to the page for rendering, with per-source
   freshness chips shown via `FreshnessTag`.

There is no API layer and no proxy: every adapter fetches its source directly from the
visitor's browser. Sources that send permissive CORS headers (GDELT, World Bank) work live from
any origin, including a GitHub Pages subpath. Sources that don't (RSS feeds, Stooq, FRED's CSV
endpoint) will have their `fetch()` call rejected by the browser when the site is hosted
cross-origin from them — this is caught by the adapter's existing try/catch and surfaces as a
normal "Unavailable" freshness state, the same UI used for any other source outage. See
`DATA_SOURCES.md` for which sources fall into which bucket.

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
`live` / `cached` / `stale` / `unavailable` state consistently everywhere it appears. This
contract is what makes the no-proxy GitHub Pages deployment honest: CORS-blocked sources simply
report themselves as unavailable rather than silently vanishing or crashing a page.

## Design system

Tailwind v4 theme tokens (`src/globals.css`, `@theme inline`): deep navy/charcoal backgrounds
(`--color-base-*`), muted text tones (`--color-ink-*`), and a restrained signal palette
(`--color-signal-{cyan,blue,amber,red,green}`) used consistently for accents, links, and status
states. `font-display` (serif) for headlines, `font-data` (mono) for numbers/timestamps/tickers.
Layout is dense and information-forward (terminal-like), not a card-grid marketing site.
