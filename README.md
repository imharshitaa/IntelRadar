# Intelmap

A zero-configuration geopolitical & financial intelligence terminal. No login, no API keys,
no environment variables, no backend server, no database — it runs entirely in the browser as
a static site, built on public keyless data sources plus a small set of hand-curated reference
datasets (countries, sectors, companies).

It is built to be deployed on **GitHub Pages** at a project subpath
(`https://YOUR-USERNAME.github.io/intelradar/`), with zero server-side requirements.

## Local development

```
npm install
npm run dev
```

Opens at `http://localhost:5173`. No `.env` file, no signup, no setup wizard.

## Production build

```
npm run build
npm run preview
```

`npm run build` outputs a fully static site to `dist/`, built with the `/intelradar/` base path
baked into every asset URL and route. `npm run preview` serves that build locally so you can
verify it before deploying.

## Deploying to GitHub Pages

This repo ships a ready-to-use GitHub Actions workflow at `.github/workflows/deploy.yml`. To
deploy your own fork/copy:

1. Push this repository to GitHub under the name `intelradar` (or update `base` in
   `vite.config.ts` to match whatever repo name you use).
2. In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow installs dependencies, runs `npm run build`, and deploys the
   `dist/` directory via `actions/upload-pages-artifact` + `actions/deploy-pages` — no manual
   steps, no secrets, no API keys required.
4. The site will be live at `https://YOUR-USERNAME.github.io/intelradar/`.

Routing uses `HashRouter` (URLs look like `.../#/dashboard`) specifically because GitHub Pages
has no server-side rewrite rules — this lets every route, including direct navigation and
page refresh on a deep link, resolve correctly without a 404 workaround.

## What it does

- **Global Events** (`/events`) — a live, deduplicated feed merged from GDELT and four major
  news RSS feeds, run through a rule-based classifier (country/sector/category tagging),
  filterable by category, country, sector, and minimum relevance.
- **Event Intelligence** (`/events/:id`) — per-event detail that keeps source-reported facts,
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
unreachable, or blocked by the browser's CORS policy — the affected section shows an explicit
unavailable state instead of silently failing or making something up, and the rest of the page
keeps working from whatever sources did succeed. See [`DATA_SOURCES.md`](./DATA_SOURCES.md) for
the exact endpoints used, what's live vs. static/curated, and known limitations — including
which sources are directly fetchable from a static site under browser CORS rules and which
gracefully degrade to "Unavailable" there.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the module layout, the adapter pattern, and how
the rule-based intelligence pipeline is structured.

## Stack

Vite · React 19 · TypeScript (strict) · react-router-dom (`HashRouter`) · Tailwind CSS v4 ·
Recharts · react-simple-maps · lucide-react. Everything — routing, data fetching, the
intelligence pipeline, and rendering — runs client-side in the browser. There is no backend
server, no API routes, and no database; the app is pure static files once built.
