import { useAsync } from "@/lib/useAsync";
import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { CATEGORY_LABELS } from "@/lib/intelligence/labels";
import { EventCard } from "@/components/intel/EventCard";
import { FreshnessTag } from "@/components/intel/FreshnessTag";

export function BriefingsPage() {
  const { data, loading } = useAsync(() => buildEventFeed(), []);

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  const { events, sources } = data;

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const topEvents = [...events].sort((a, b) => b.relevance - a.relevance).slice(0, 12);
  const highConfidence = topEvents.filter((e) => e.confidence.score >= 60);

  const categoryCounts = new Map<string, number>();
  for (const e of events) {
    for (const c of e.classification.categories) {
      categoryCounts.set(c.category, (categoryCounts.get(c.category) ?? 0) + 1);
    }
  }
  const leadCategories = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

  return (
    <div className="p-4 lg:p-6 max-w-3xl">
      <h1 className="font-display text-2xl text-ink-100 mb-1">Daily Briefing</h1>
      <p className="text-sm text-ink-400 mb-1">{today}</p>
      <p className="text-xs text-ink-400 mb-5">
        Generated from the {events.length} events currently collected across active sources — not a static
        pre-written summary. Refresh the page to regenerate against the latest fetch.
      </p>

      <div className="mb-6 flex flex-wrap gap-2">
        {sources.map((s) => (
          <span key={s.sourceName} className="inline-flex items-center gap-1.5 rounded border border-base-700 bg-base-900/60 px-2 py-1 text-[11px] text-ink-300">
            {s.sourceName}
            <FreshnessTag freshness={s.freshness} note={s.note} />
          </span>
        ))}
      </div>

      {leadCategories.length > 0 && (
        <section className="mb-6 rounded border border-base-700 bg-base-900/60 p-4">
          <h2 className="font-display text-sm text-ink-200 mb-2">Today&apos;s Lead Themes</h2>
          <ul className="space-y-1 text-sm text-ink-300">
            {leadCategories.map(([cat, count]) => (
              <li key={cat}>
                <span className="text-ink-100">{CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS]}</span>{" "}
                <span className="text-ink-400">— {count} tracked stor{count === 1 ? "y" : "ies"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-sm text-ink-200">Top Stories</h2>
          <span className="text-[11px] text-ink-400">
            {highConfidence.length} of {topEvents.length} rated high-confidence
          </span>
        </div>
        {topEvents.length === 0 ? (
          <p className="rounded border border-base-700 bg-base-900/60 p-6 text-center text-sm text-ink-400">
            No events are currently available from any source. Try again shortly.
          </p>
        ) : (
          <div className="space-y-3">
            {topEvents.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
