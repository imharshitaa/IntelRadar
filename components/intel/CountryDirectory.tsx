"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Star } from "lucide-react";
import type { CountryRef } from "@/lib/types";

export function CountryDirectory({ countries }: { countries: CountryRef[] }) {
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<string | null>(null);

  const regions = useMemo(
    () => [...new Set(countries.map((c) => c.region))].sort(),
    [countries]
  );

  const filtered = useMemo(() => {
    const lower = q.trim().toLowerCase();
    return countries
      .filter((c) => (region ? c.region === region : true))
      .filter((c) => (lower ? c.name.toLowerCase().includes(lower) : true))
      .sort((a, b) => Number(b.isStrategic) - Number(a.isStrategic) || a.name.localeCompare(b.name));
  }, [countries, q, region]);

  return (
    <div className="p-4 lg:p-6">
      <h1 className="font-display text-2xl text-ink-100 mb-1">Country Intelligence</h1>
      <p className="text-sm text-ink-400 mb-4">
        {countries.length} countries · {countries.filter((c) => c.isStrategic).length} with curated strategic
        profiles
      </p>

      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search countries…"
            className="rounded border border-base-600 bg-base-900 py-1.5 pl-8 pr-3 text-sm text-ink-100 placeholder:text-ink-400 outline-none focus:border-signal-blue"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setRegion(null)}
            className={`rounded border px-2.5 py-1 text-xs ${!region ? "border-signal-blue/40 bg-signal-blue/10 text-signal-blue" : "border-base-600 text-ink-300"}`}
          >
            All regions
          </button>
          {regions.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`rounded border px-2.5 py-1 text-xs ${region === r ? "border-signal-blue/40 bg-signal-blue/10 text-signal-blue" : "border-base-600 text-ink-300"}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {filtered.map((c) => (
          <Link
            key={c.iso3}
            href={`/countries/${c.iso3.toLowerCase()}`}
            className="rounded border border-base-700 bg-base-900/60 p-3 hover:border-signal-blue/40 hover:bg-base-850"
          >
            <div className="flex items-start justify-between gap-1">
              <p className="text-sm text-ink-100">{c.name}</p>
              {c.isStrategic && <Star className="h-3.5 w-3.5 text-signal-amber shrink-0" fill="currentColor" />}
            </div>
            <p className="mt-0.5 text-[11px] text-ink-400">{c.subregion}</p>
          </Link>
        ))}
      </div>
      {filtered.length === 0 && (
        <p className="mt-6 text-center text-sm text-ink-400">No countries match that search.</p>
      )}
    </div>
  );
}
