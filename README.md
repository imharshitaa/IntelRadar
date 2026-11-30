# Intelmap

A zero-configuration geopolitical & financial intelligence terminal. No login, no API keys,
no environment variables, no database — it runs entirely on public, keyless data sources plus
a small set of hand-curated reference datasets (countries, sectors, companies).

## Running it

```
npm install
npm run dev
```

Then open `http://localhost:3000`. That's it — no `.env` file, no signup, no setup wizard.

`npm run build && npm run start` runs the same app in production mode.

## What it does

- **Global Events** (`/events`) — a live, deduplicated feed merged from GDELT and four major
  news RSS feeds, run through a rule-based classifier (country/sector/category tagging),
  filterable by category, country, sector, and minimum relevance.
- **Event Intelligence** (`/events/[id]`) — per-event detail that keeps source-reported facts,
  rule-based classification (with the literal matched keywords shown), templated analytical
  interpretation, and company-exposure hypotheses in clearly separate, labeled sections — never
  merged into one freeform blob.
- **Global Command Center** (`/dashboard`) — the day's priority briefing, category/country
  breakdowns, and a markets snapshot in one view.
- **Interactive Global Map** (`/map`) — countries referenced in current events, sized by story
  count and colored by average relevance, placed at approximate country centroids (never
  invented precise coordinates).
- **Country / Sector / Company Intelligence** (`/countries`, `/sectors`, `/companies` and their
  detail pages) — economic indicators (World Bank, plus FRED for the US), related events, and
  (for companies) delayed market data via Stooq.
- **Market Intelligence** (`/markets`) — major index quotes and a searchable company lookup
  with delayed daily-close price history.
- **Watchlists** (`/watchlists`) and **Research Workspace** (`/research`) — save events,
  countries, sectors, and companies, and keep free-form notes, all stored in your browser's
  `localStorage` only. There's no account and nothing syncs between devices.
- **Daily Briefing** (`/briefings`) — a dated summary generated live from the currently
  collected events (top stories, lead themes), not a static pre-written digest.

## On data honesty

Every piece of data on the site is labeled with where it came from and how fresh it is
(`Live` / `Cached` / `Stale` / `Unavailable`). If a source fails — rate-limited, blocked,
down — the affected section shows an explicit unavailable state instead of silently failing
or making something up, and the rest of the page keeps working from whatever sources did
succeed. See [`DATA_SOURCES.md`](./DATA_SOURCES.md) for the exact endpoints used, what's live
vs. static/curated, and known limitations (GDELT rate limits, Stooq being an unofficial
endpoint, bounded company/sector coverage, map markers being centroids not precise locations).

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the module layout, the adapter pattern, and how
the rule-based intelligence pipeline is structured.

## Stack

Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS v4 · Recharts · react-simple-maps
· lucide-react. No backend services beyond the Next.js server itself.
