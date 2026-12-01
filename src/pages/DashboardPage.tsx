import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { fetchQuote, MAJOR_INDICES } from "@/lib/adapters/stooq";
import { getCountryByIso3, STRATEGIC_COUNTRIES } from "@/lib/data/countries";
import { CATEGORY_LABELS } from "@/lib/intelligence/labels";
import { EventCard } from "@/components/intel/EventCard";
import { FreshnessTag } from "@/components/intel/FreshnessTag";
import { formatDateTime } from "@/lib/format";

export function DashboardPage() {
  const { data, loading } = useAsync(
    () =>
      Promise.all([
        buildEventFeed(),
        Promise.all(MAJOR_INDICES.slice(0, 5).map((i) => fetchQuote(i.symbol, i.displayName))),
      ]),
    []
  );

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  const [{ events, sources }, quotes] = data;

  const highRelevance = events.filter((e) => e.relevance >= 70);
  const countrySet = new Set(events.flatMap((e) => e.classification.countries.map((c) => c.value)));
  const sectorSet = new Set(events.flatMap((e) => e.classification.sectors.map((s) => s.value)));

  const categoryCounts = new Map<string, number>();
  for (const e of events) {
    for (const c of e.classification.categories) {
      categoryCounts.set(c.category, (categoryCounts.get(c.category) ?? 0) + 1);
    }
  }
  const topCategories = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);

  const countryCounts = new Map<string, number>();
  for (const e of events) {
    for (const c of e.classification.countries) {
      countryCounts.set(c.value, (countryCounts.get(c.value) ?? 0) + 1);
    }
  }
  const topCountries = [...countryCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  const briefing = events.slice(0, 6);

  return (
    <div className="p-4 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display text-2xl text-ink-100">Global Command Center</h1>
          <p className="mt-1 text-sm text-ink-400">As of {formatDateTime(new Date().toISOString())}</p>
        </div>
        <Link to="/briefings" className="text-sm text-signal-blue hover:text-signal-cyan">
          View daily briefing →
        </Link>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {sources.map((s, i) => (
          <span key={i} className="inline-flex items-center gap-1.5 rounded border border-base-700 bg-base-900/60 px-2 py-1 text-[11px] text-ink-300">
            {s.sourceName}
            <FreshnessTag freshness={s.freshness} note={s.note} />
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          { label: "Tracked stories", value: events.length },
          { label: "High relevance (≥70)", value: highRelevance.length },
          { label: "Countries active", value: countrySet.size },
          { label: "Sectors active", value: sectorSet.size },
        ].map((m) => (
          <div key={m.label} className="rounded border border-base-700 bg-base-900/60 p-3">
            <p className="font-display text-2xl text-ink-100">{m.value}</p>
            <p className="text-[11px] uppercase tracking-wide text-ink-400 font-data">{m.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg text-ink-100">Priority Briefing</h2>
            <Link to="/events" className="text-xs text-signal-blue hover:text-signal-cyan">
              All events →
            </Link>
          </div>
          {briefing.length === 0 ? (
            <p className="rounded border border-base-700 bg-base-900/60 p-6 text-center text-sm text-ink-400">
              No events currently tracked — public sources may be temporarily unreachable. Check the source status
              above.
            </p>
          ) : (
            <div className="space-y-3">
              {briefing.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <div>
            <h2 className="font-display text-sm text-ink-200 mb-2">Category Breakdown</h2>
            <div className="space-y-1.5">
              {topCategories.map(([cat, count]) => (
                <div key={cat} className="flex items-center gap-2 text-xs">
                  <div className="flex-1 h-1.5 rounded-full bg-base-800 overflow-hidden">
                    <div
                      className="h-full bg-signal-blue"
                      style={{ width: `${Math.min(100, (count / (topCategories[0]?.[1] || 1)) * 100)}%` }}
                    />
                  </div>
                  <span className="w-40 shrink-0 text-ink-300">{CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS]}</span>
                  <span className="text-ink-400 font-data">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="font-display text-sm text-ink-200 mb-2">Countries in the News</h2>
            <div className="flex flex-wrap gap-1.5">
              {topCountries.map(([iso3, count]) => (
                <Link
                  key={iso3}
                  to={`/countries/${iso3.toLowerCase()}`}
                  className="rounded border border-base-600 px-2 py-1 text-[11px] text-ink-300 hover:border-signal-blue/40 hover:text-signal-blue"
                >
                  {getCountryByIso3(iso3)?.name ?? iso3} ({count})
                </Link>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-sm text-ink-200">Markets Snapshot</h2>
              <Link to="/markets" className="text-[11px] text-signal-blue hover:text-signal-cyan">
                Full markets →
              </Link>
            </div>
            <div className="space-y-1.5">
              {quotes.map((q) => {
                const up = (q.changePct ?? 0) > 0;
                const down = (q.changePct ?? 0) < 0;
                return (
                  <div key={q.symbol} className="flex items-center justify-between rounded border border-base-700 bg-base-900/60 px-2.5 py-1.5 text-xs">
                    <span className="text-ink-200">{q.displayName}</span>
                    {q.close === null ? (
                      <FreshnessTag freshness="unavailable" note={q.source.note} />
                    ) : (
                      <span className={`font-data inline-flex items-center gap-1 ${up ? "text-signal-green" : down ? "text-signal-red" : "text-ink-300"}`}>
                        {up ? <ArrowUpRight className="h-3 w-3" /> : down ? <ArrowDownRight className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                        {q.changePct !== null ? `${q.changePct.toFixed(2)}%` : "—"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] text-ink-400">Delayed daily close via Stooq. Not investment advice.</p>
          </div>

          <div>
            <h2 className="font-display text-sm text-ink-200 mb-2">Strategic Countries</h2>
            <div className="flex flex-wrap gap-1.5">
              {STRATEGIC_COUNTRIES.slice(0, 10).map((c) => (
                <Link
                  key={c.iso3}
                  to={`/countries/${c.iso3.toLowerCase()}`}
                  className="rounded border border-base-600 px-2 py-1 text-[11px] text-ink-300 hover:border-signal-blue/40 hover:text-signal-blue"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
