import type { Freshness } from "@/lib/types";

const STYLES: Record<Freshness, string> = {
  live: "bg-signal-green/10 text-signal-green border-signal-green/30",
  cached: "bg-signal-blue/10 text-signal-blue border-signal-blue/30",
  stale: "bg-signal-amber/10 text-signal-amber border-signal-amber/30",
  unavailable: "bg-signal-red/10 text-signal-red border-signal-red/30",
};

const LABELS: Record<Freshness, string> = {
  live: "Live",
  cached: "Cached",
  stale: "Stale",
  unavailable: "Unavailable",
};

export function FreshnessTag({ freshness, note }: { freshness: Freshness; note?: string }) {
  return (
    <span
      title={note}
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-data uppercase tracking-wide ${STYLES[freshness]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {LABELS[freshness]}
    </span>
  );
}
