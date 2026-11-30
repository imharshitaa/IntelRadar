"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { CompanyRef } from "@/lib/types";
import { SECTORS } from "@/lib/data/sectors";
import { getCountryByIso3 } from "@/lib/data/countries";

export function CompanyDirectory({ companies }: { companies: CompanyRef[] }) {
  const [q, setQ] = useState("");
  const [sector, setSector] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const lower = q.trim().toLowerCase();
    return companies
      .filter((c) => (sector ? c.sector === sector : true))
      .filter((c) =>
        lower
          ? c.name.toLowerCase().includes(lower) ||
            c.ticker.toLowerCase().includes(lower) ||
            c.aliases.some((a) => a.toLowerCase().includes(lower))
          : true
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [companies, q, sector]);

  return (
    <div className="p-4 lg:p-6">
      <h1 className="font-display text-2xl text-ink-100 mb-1">Company Intelligence</h1>
      <p className="text-sm text-ink-400 mb-4">
        {companies.length} curated, publicly traded (or notable) companies across 8 tracked sectors.
      </p>

      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search companies, tickers…"
            className="rounded border border-base-600 bg-base-900 py-1.5 pl-8 pr-3 text-sm text-ink-100 placeholder:text-ink-400 outline-none focus:border-signal-blue"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSector(null)}
            className={`rounded border px-2.5 py-1 text-xs ${!sector ? "border-signal-blue/40 bg-signal-blue/10 text-signal-blue" : "border-base-600 text-ink-300"}`}
          >
            All sectors
          </button>
          {SECTORS.map((s) => (
            <button
              key={s.slug}
              type="button"
              onClick={() => setSector(s.slug)}
              className={`rounded border px-2.5 py-1 text-xs ${sector === s.slug ? "border-signal-blue/40 bg-signal-blue/10 text-signal-blue" : "border-base-600 text-ink-300"}`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {filtered.map((c) => (
          <Link
            key={c.ticker}
            href={`/companies/${c.ticker.toLowerCase()}`}
            className="rounded border border-base-700 bg-base-900/60 p-3 hover:border-signal-blue/40 hover:bg-base-850"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-ink-100">{c.name}</p>
              <span className="shrink-0 font-data text-[11px] text-ink-400">{c.ticker}</span>
            </div>
            <p className="mt-1 text-[11px] text-ink-400">
              {getCountryByIso3(c.country)?.name ?? c.country} · {c.exchange}
            </p>
          </Link>
        ))}
      </div>
      {filtered.length === 0 && (
        <p className="mt-6 text-center text-sm text-ink-400">No companies match that search.</p>
      )}
    </div>
  );
}
