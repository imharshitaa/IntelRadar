"use client";

import { useMemo, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import type { EventCategory, IntelEvent, SourceRecord } from "@/lib/types";
import { CATEGORY_LABELS, EVENT_CATEGORIES } from "@/lib/intelligence/labels";
import { getCountryByIso3 } from "@/lib/data/countries";
import { getSectorBySlug } from "@/lib/data/sectors";
import { EventCard } from "@/components/intel/EventCard";
import { FreshnessTag } from "@/components/intel/FreshnessTag";

type SortMode = "relevance" | "recent";

export function EventsBoard({
  events,
  sources,
  query,
}: {
  events: IntelEvent[];
  sources: SourceRecord[];
  query?: string;
}) {
  const [categories, setCategories] = useState<Set<EventCategory>>(new Set());
  const [countries, setCountries] = useState<Set<string>>(new Set());
  const [sectors, setSectors] = useState<Set<string>>(new Set());
  const [minRelevance, setMinRelevance] = useState(0);
  const [sort, setSort] = useState<SortMode>("relevance");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const countryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of events) {
      for (const c of e.classification.countries) {
        counts.set(c.value, (counts.get(c.value) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);
  }, [events]);

  const sectorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of events) {
      for (const s of e.classification.sectors) {
        counts.set(s.value, (counts.get(s.value) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [events]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<EventCategory, number>();
    for (const e of events) {
      for (const c of e.classification.categories) {
        counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
      }
    }
    return counts;
  }, [events]);

  const filtered = useMemo(() => {
    let result = events.filter((e) => e.relevance >= minRelevance);
    if (categories.size > 0) {
      result = result.filter((e) => e.classification.categories.some((c) => categories.has(c.category)));
    }
    if (countries.size > 0) {
      result = result.filter((e) => e.classification.countries.some((c) => countries.has(c.value)));
    }
    if (sectors.size > 0) {
      result = result.filter((e) => e.classification.sectors.some((s) => sectors.has(s.value)));
    }
    if (sort === "recent") {
      const time = (e: IntelEvent) => (e.publishedAt ? Date.parse(e.publishedAt) : 0);
      result = [...result].sort((a, b) => time(b) - time(a));
    }
    return result;
  }, [events, categories, countries, sectors, minRelevance, sort]);

  function toggle<T>(set: Set<T>, setter: (s: Set<T>) => void, value: T) {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    setter(next);
  }

  const activeFilterCount = categories.size + countries.size + sectors.size + (minRelevance > 0 ? 1 : 0);

  return (
    <div className="p-4 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-2xl text-ink-100">Global Events</h1>
          <p className="mt-1 text-sm text-ink-400">
            {query ? (
              <>Search: <span className="text-ink-200">&ldquo;{query}&rdquo;</span> · </>
            ) : null}
            {filtered.length} of {events.length} tracked stories, clustered from {sources.filter((s) => s.freshness !== "unavailable").length} live source{sources.filter((s) => s.freshness !== "unavailable").length === 1 ? "" : "s"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          className="lg:hidden inline-flex items-center gap-1.5 rounded border border-base-600 px-3 py-1.5 text-sm text-ink-200"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {sources.map((s, i) => (
          <span key={i} className="inline-flex items-center gap-1.5 rounded border border-base-700 bg-base-900/60 px-2 py-1 text-[11px] text-ink-300">
            {s.sourceName}
            <FreshnessTag freshness={s.freshness} note={s.note} />
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        <aside className={`${filtersOpen ? "block" : "hidden"} lg:block space-y-5`}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm text-ink-200">Filters</h2>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCategories(new Set());
                  setCountries(new Set());
                  setSectors(new Set());
                  setMinRelevance(0);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-ink-400 hover:text-signal-red"
              >
                <X className="h-3 w-3" /> Clear
              </button>
            )}
          </div>

          <div>
            <h3 className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-2">Sort</h3>
            <div className="flex gap-2">
              {(["relevance", "recent"] as SortMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSort(m)}
                  className={`rounded border px-2.5 py-1 text-xs ${
                    sort === m ? "border-signal-cyan/40 bg-signal-cyan/10 text-signal-cyan" : "border-base-600 text-ink-300"
                  }`}
                >
                  {m === "relevance" ? "Relevance" : "Most recent"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-2">
              Min. relevance: {minRelevance}
            </h3>
            <input
              type="range"
              min={0}
              max={90}
              step={10}
              value={minRelevance}
              onChange={(e) => setMinRelevance(Number(e.target.value))}
              className="w-full accent-signal-cyan"
            />
          </div>

          <div>
            <h3 className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-2">Category</h3>
            <div className="flex flex-wrap gap-1.5">
              {EVENT_CATEGORIES.filter((c) => (categoryCounts.get(c) ?? 0) > 0).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggle(categories, setCategories, c)}
                  className={`rounded border px-2 py-1 text-[11px] ${
                    categories.has(c)
                      ? "border-signal-blue/40 bg-signal-blue/10 text-signal-blue"
                      : "border-base-600 text-ink-300 hover:border-base-500"
                  }`}
                >
                  {CATEGORY_LABELS[c]} ({categoryCounts.get(c)})
                </button>
              ))}
            </div>
          </div>

          {countryCounts.length > 0 && (
            <div>
              <h3 className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-2">Country</h3>
              <div className="flex flex-wrap gap-1.5">
                {countryCounts.map(([iso3, count]) => (
                  <button
                    key={iso3}
                    type="button"
                    onClick={() => toggle(countries, setCountries, iso3)}
                    className={`rounded border px-2 py-1 text-[11px] ${
                      countries.has(iso3)
                        ? "border-signal-blue/40 bg-signal-blue/10 text-signal-blue"
                        : "border-base-600 text-ink-300 hover:border-base-500"
                    }`}
                  >
                    {getCountryByIso3(iso3)?.name ?? iso3} ({count})
                  </button>
                ))}
              </div>
            </div>
          )}

          {sectorCounts.length > 0 && (
            <div>
              <h3 className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-2">Sector</h3>
              <div className="flex flex-wrap gap-1.5">
                {sectorCounts.map(([slug, count]) => (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => toggle(sectors, setSectors, slug)}
                    className={`rounded border px-2 py-1 text-[11px] ${
                      sectors.has(slug)
                        ? "border-signal-amber/40 bg-signal-amber/10 text-signal-amber"
                        : "border-base-600 text-ink-300 hover:border-base-500"
                    }`}
                  >
                    {getSectorBySlug(slug)?.name ?? slug} ({count})
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <p className="rounded border border-base-700 bg-base-900/60 p-6 text-center text-sm text-ink-400">
              No events match the current filters.
            </p>
          ) : (
            filtered.map((e) => <EventCard key={e.id} event={e} />)
          )}
        </div>
      </div>
    </div>
  );
}
