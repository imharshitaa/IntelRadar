import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { getSectorBySlug } from "@/lib/data/sectors";
import { getCompaniesBySector } from "@/lib/data/companies";
import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { CATEGORY_LABELS } from "@/lib/intelligence/labels";
import { EventCard } from "@/components/intel/EventCard";
import { SaveButton } from "@/components/intel/SaveButton";

export function SectorDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const sector = slug ? getSectorBySlug(slug) : undefined;
  const { data, loading } = useAsync(() => buildEventFeed(), []);

  if (!sector) {
    return (
      <div className="p-4 lg:p-6">
        <Link to="/sectors" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-200 mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Sectors
        </Link>
        <p className="text-sm text-ink-400">Sector not found.</p>
      </div>
    );
  }

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  const companies = getCompaniesBySector(sector.slug);
  const relatedEvents = data.events
    .filter((e) => e.classification.sectors.some((s) => s.value === sector.slug))
    .slice(0, 10);

  return (
    <div className="p-4 lg:p-6 max-w-5xl">
      <Link to="/sectors" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-200 mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to Sectors
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-2xl lg:text-3xl text-ink-100">{sector.name}</h1>
        <SaveButton item={{ id: `sector-${sector.slug}`, type: "sector", label: sector.name }} />
      </div>
      <p className="mt-2 text-sm text-ink-200 max-w-3xl">{sector.description}</p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {sector.relatedCategories.map((c) => (
          <span key={c} className="rounded border border-signal-blue/30 bg-signal-blue/10 px-1.5 py-0.5 text-[10px] text-signal-blue">
            {CATEGORY_LABELS[c]}
          </span>
        ))}
      </div>

      <div className="mt-4">
        <p className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-1.5">Classification keywords</p>
        <div className="flex flex-wrap gap-1.5">
          {sector.keywords.map((k) => (
            <span key={k} className="rounded border border-base-600 px-1.5 py-0.5 text-[11px] text-ink-300">
              {k}
            </span>
          ))}
        </div>
      </div>

      {companies.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-lg text-ink-100 mb-3">Tracked Companies</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {companies.map((c) => (
              <Link
                key={c.ticker}
                to={`/companies/${c.ticker.toLowerCase()}`}
                className="rounded border border-base-700 bg-base-900/60 p-3 hover:border-signal-blue/40"
              >
                <p className="text-sm text-ink-100">{c.name}</p>
                <p className="mt-0.5 text-[11px] text-ink-400 font-data">{c.ticker} · {c.exchange}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8 mb-10">
        <h2 className="font-display text-lg text-ink-100 mb-3">Related Events</h2>
        {relatedEvents.length === 0 ? (
          <p className="rounded border border-base-700 bg-base-900/60 p-6 text-center text-sm text-ink-400">
            No currently tracked events match the {sector.name} sector.
          </p>
        ) : (
          <div className="space-y-3">
            {relatedEvents.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
