import { Link } from "react-router-dom";
import type { IntelEvent } from "@/lib/types";
import { getCountryByIso3 } from "@/lib/data/countries";
import { getSectorBySlug } from "@/lib/data/sectors";
import { CategoryBadge } from "@/components/intel/CategoryBadge";
import { FreshnessTag } from "@/components/intel/FreshnessTag";
import { relativeTime } from "@/lib/format";

export function EventCard({ event }: { event: IntelEvent }) {
  const corroboration = 1 + event.facts.additionalSources.length;
  return (
    <Link
      to={`/events/${event.id}`}
      className="block rounded border border-base-700 bg-base-900/60 p-4 transition-colors hover:border-signal-blue/40 hover:bg-base-850"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-[15px] leading-snug text-ink-100">{event.headline}</h3>
        <span className="shrink-0 font-data text-[11px] text-ink-400">{relativeTime(event.publishedAt)}</span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {event.classification.categories.slice(0, 3).map((c) => (
          <CategoryBadge key={c.category} category={c.category} />
        ))}
        {event.classification.countries.slice(0, 4).map((c) => {
          const country = getCountryByIso3(c.value);
          return (
            <span
              key={c.value}
              className="rounded border border-base-600 px-1.5 py-0.5 text-[10px] text-ink-300"
            >
              {country?.name ?? c.value}
            </span>
          );
        })}
        {event.classification.sectors.slice(0, 2).map((s) => {
          const sector = getSectorBySlug(s.value);
          return (
            <span
              key={s.value}
              className="rounded border border-signal-amber/30 bg-signal-amber/10 px-1.5 py-0.5 text-[10px] text-signal-amber"
            >
              {sector?.name ?? s.value}
            </span>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-ink-400 font-data">
        <span>
          Relevance {event.relevance} · Confidence {event.confidence.score} · {corroboration} source
          {corroboration === 1 ? "" : "s"}
        </span>
        <FreshnessTag freshness={event.facts.source.freshness} note={event.facts.source.note} />
      </div>
    </Link>
  );
}
