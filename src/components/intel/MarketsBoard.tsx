"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import type { CompanyRef, MarketHistory, MarketQuote } from "@/lib/types";
import { MarketQuoteCard } from "@/components/intel/MarketQuoteCard";
import { PriceChart } from "@/components/charts/PriceChart";

export function MarketsBoard({ indices, companies }: { indices: MarketQuote[]; companies: CompanyRef[] }) {
  const listed = companies.filter((c) => c.stooqSymbol);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<CompanyRef | null>(null);
  const [history, setHistory] = useState<MarketHistory | null>(null);
  const [quote, setQuote] = useState<MarketQuote | null>(null);
  const [loading, setLoading] = useState(false);

  const filtered = q.trim()
    ? listed.filter(
        (c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.ticker.toLowerCase().includes(q.toLowerCase())
      )
    : listed.slice(0, 8);

  async function selectCompany(c: CompanyRef) {
    setSelected(c);
    setLoading(true);
    setHistory(null);
    setQuote(null);
    try {
      const [hRes, qRes] = await Promise.all([
        fetch(`/api/markets/history?symbol=${encodeURIComponent(c.stooqSymbol!)}&name=${encodeURIComponent(c.name)}`),
        fetch(`/api/markets/quote?symbol=${encodeURIComponent(c.stooqSymbol!)}&name=${encodeURIComponent(c.name)}`),
      ]);
      const hJson = await hRes.json();
      const qJson = await qRes.json();
      setHistory(hJson.history);
      setQuote(qJson.quotes?.[0] ?? null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-4 lg:p-6">
      <h1 className="font-display text-2xl text-ink-100 mb-1">Market Intelligence</h1>
      <p className="text-sm text-ink-400 mb-5">
        Delayed daily-close prices via Stooq&apos;s public CSV export. No real-time data, no brokerage integration —
        for research orientation only, not investment advice.
      </p>

      <section className="mb-8">
        <h2 className="font-display text-sm text-ink-200 mb-2">Major Indices</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {indices.map((q) => (
            <MarketQuoteCard key={q.symbol} quote={q} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-sm text-ink-200 mb-2">Company Lookup</h2>
        <div className="relative max-w-sm mb-3">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search tracked companies…"
            className="w-full rounded border border-base-600 bg-base-900 py-1.5 pl-8 pr-3 text-sm text-ink-100 placeholder:text-ink-400 outline-none focus:border-signal-blue"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4">
          <div className="flex flex-wrap lg:flex-col gap-1.5">
            {filtered.map((c) => (
              <button
                key={c.ticker}
                type="button"
                onClick={() => selectCompany(c)}
                className={`text-left rounded border px-2.5 py-1.5 text-xs ${
                  selected?.ticker === c.ticker
                    ? "border-signal-blue/40 bg-signal-blue/10 text-signal-blue"
                    : "border-base-600 text-ink-300 hover:border-base-500"
                }`}
              >
                {c.name} <span className="font-data text-ink-400">({c.ticker})</span>
              </button>
            ))}
            {filtered.length === 0 && <p className="text-xs text-ink-400">No matching tracked companies.</p>}
          </div>

          <div>
            {!selected && (
              <p className="rounded border border-base-700 bg-base-900/60 p-6 text-center text-sm text-ink-400">
                Select a company to view its delayed price history.
              </p>
            )}
            {selected && loading && (
              <p className="rounded border border-base-700 bg-base-900/60 p-6 text-center text-sm text-ink-400">
                Loading {selected.name}…
              </p>
            )}
            {selected && !loading && quote && (
              <div className="space-y-3">
                <MarketQuoteCard quote={quote} />
                {history && <PriceChart history={history} />}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
