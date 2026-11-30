import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { MarketQuote } from "@/lib/types";
import { FreshnessTag } from "@/components/intel/FreshnessTag";

export function MarketQuoteCard({ quote }: { quote: MarketQuote }) {
  const up = (quote.changePct ?? 0) > 0;
  const down = (quote.changePct ?? 0) < 0;

  return (
    <div className="rounded border border-base-700 bg-base-900/60 p-3">
      <div className="flex items-center justify-between mb-1">
        <p className="text-sm text-ink-200">{quote.displayName}</p>
        <FreshnessTag freshness={quote.source.freshness} note={quote.source.note} />
      </div>
      {quote.close === null ? (
        <p className="text-xs text-ink-400">
          Quote unavailable. {quote.source.note ?? "See official exchange or investor relations page."}
        </p>
      ) : (
        <div className="flex items-baseline gap-2">
          <span className="font-data text-xl text-ink-100">{quote.close.toLocaleString()}</span>
          <span className={`inline-flex items-center gap-0.5 text-sm font-data ${up ? "text-signal-green" : down ? "text-signal-red" : "text-ink-300"}`}>
            {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : down ? <ArrowDownRight className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
            {quote.changePct !== null ? `${quote.changePct.toFixed(2)}%` : "—"}
          </span>
        </div>
      )}
      <p className="mt-1 text-[10px] text-ink-400">
        {quote.date ? `Delayed daily close, ${quote.date}` : "Delayed daily close"} via Stooq. Not investment advice.
      </p>
    </div>
  );
}
