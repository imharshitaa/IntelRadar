import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Building2, Flag, Factory } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { getCountryByIso3 } from "@/lib/data/countries";
import { getSectorBySlug } from "@/lib/data/sectors";
import { getCompanyByTicker } from "@/lib/data/companies";
import { CategoryBadge } from "@/components/intel/CategoryBadge";
import { ConfidenceBadge } from "@/components/intel/ConfidenceBadge";
import { FreshnessTag } from "@/components/intel/FreshnessTag";
import { SourceList } from "@/components/intel/SourceList";
import { SaveButton } from "@/components/intel/SaveButton";
import { EventCard } from "@/components/intel/EventCard";
import { formatDateTime } from "@/lib/format";

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading } = useAsync(() => buildEventFeed(), []);

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  const event = data.events.find((e) => e.id === id);
  if (!event) {
    return (
      <div className="p-4 lg:p-6">
        <Link to="/events" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-200 mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Global Events
        </Link>
        <p className="text-sm text-ink-400">Event not found among currently tracked stories.</p>
      </div>
    );
  }

  const related = event.relatedEventIds
    .map((rid) => data.events.find((e) => e.id === rid))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));

  return (
    <div className="p-4 lg:p-6 max-w-5xl">
      <Link to="/events" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-200 mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to Global Events
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-2xl lg:text-3xl text-ink-100 max-w-3xl">{event.headline}</h1>
        <SaveButton item={{ id: event.id, type: "event", label: event.headline }} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-ink-400 font-data">
        <span>Published {formatDateTime(event.publishedAt)}</span>
        <span>· Retrieved {formatDateTime(event.retrievedAt)}</span>
        <FreshnessTag freshness={event.facts.source.freshness} note={event.facts.source.note} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {event.classification.categories.map((c) => (
          <CategoryBadge key={c.category} category={c.category} />
        ))}
      </div>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded border border-base-700 bg-base-900/60 p-3">
          <p className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-1">Relevance</p>
          <p className="font-display text-xl text-ink-100">{event.relevance}/100</p>
        </div>
        <div className="rounded border border-base-700 bg-base-900/60 p-3">
          <p className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-1">Confidence</p>
          <ConfidenceBadge score={event.confidence.score} factors={event.confidence.factors} />
        </div>
      </div>

      <section className="mt-8">
        <h2 className="font-display text-lg text-ink-100 mb-1">Facts</h2>
        <p className="text-xs text-ink-400 mb-3">Reported directly by source coverage — unmodified headline text.</p>
        <p className="text-sm text-ink-200 mb-4">{event.summary}</p>
        <SourceList sources={[event.facts.source, ...event.facts.additionalSources]} title="Reporting sources" />
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg text-ink-100 mb-1">Classification</h2>
        <p className="text-xs text-ink-400 mb-3">
          Rule-based keyword and named-entity matching — not a trained AI model. Matched keywords are shown for
          transparency.
        </p>

        <div className="space-y-4">
          {event.classification.countries.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1.5 text-sm text-ink-200 mb-2"><Flag className="h-3.5 w-3.5" /> Countries</h3>
              <div className="flex flex-wrap gap-2">
                {event.classification.countries.map((c) => {
                  const country = getCountryByIso3(c.value);
                  return (
                    <Link
                      key={c.value}
                      to={`/countries/${c.value.toLowerCase()}`}
                      title={`Matched on: ${c.matchedOn.join(", ")}`}
                      className="rounded border border-base-600 px-2 py-1 text-xs text-ink-200 hover:border-signal-blue/40 hover:text-signal-blue"
                    >
                      {country?.name ?? c.value}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {event.classification.sectors.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1.5 text-sm text-ink-200 mb-2"><Factory className="h-3.5 w-3.5" /> Sectors</h3>
              <div className="flex flex-wrap gap-2">
                {event.classification.sectors.map((s) => {
                  const sector = getSectorBySlug(s.value);
                  return (
                    <Link
                      key={s.value}
                      to={`/sectors/${s.value}`}
                      title={`Matched on: ${s.matchedOn.join(", ")}`}
                      className="rounded border border-signal-amber/30 bg-signal-amber/10 px-2 py-1 text-xs text-signal-amber hover:border-signal-amber/60"
                    >
                      {sector?.name ?? s.value}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="mt-8 rounded border border-signal-blue/20 bg-signal-blue/5 p-4">
        <h2 className="font-display text-lg text-ink-100 mb-1">Intelmap Analysis</h2>
        <p className="text-xs text-ink-400 mb-3">
          Templated interpretation generated strictly from the classification above — analytical inference, not a
          verified fact and not investment advice.
        </p>
        <div className="space-y-3 text-sm text-ink-200">
          <p>{event.interpretation.statement}</p>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-1">Strategic importance</p>
            <p>{event.interpretation.strategicImportance}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-ink-400 font-data mb-1">Economic implications</p>
            <p>{event.interpretation.economicImplications}</p>
          </div>
        </div>
      </section>

      {event.companyExposure.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-1.5 font-display text-lg text-ink-100 mb-1">
            <Building2 className="h-4 w-4" /> Company Exposure — Hypotheses
          </h2>
          <p className="text-xs text-ink-400 mb-3">
            Pattern-matched overlap between this event and companies in our reference dataset. These are
            hypotheses for research, not verified financial exposure or analyst coverage.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {event.companyExposure.map((exp) => {
              const company = getCompanyByTicker(exp.companyTicker);
              return (
                <Link
                  key={exp.companyTicker}
                  to={`/companies/${exp.companyTicker.toLowerCase()}`}
                  className="rounded border border-base-700 bg-base-900/60 p-3 hover:border-signal-blue/40"
                >
                  <p className="text-sm text-ink-100">{company?.name ?? exp.companyTicker}</p>
                  <p className="mt-1 text-[11px] text-ink-400">{exp.reason}</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-lg text-ink-100 mb-3">Related Events</h2>
          <div className="space-y-3">
            {related.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8 mb-10 rounded border border-base-700 bg-base-900/40 p-4 text-[11px] text-ink-400 leading-relaxed">
        <strong className="text-ink-300">Methodology:</strong> Intelmap clusters near-duplicate reporting across
        public feeds, then applies rule-based keyword and alias matching to detect countries, sectors, and event
        categories. Relevance and confidence are computed from corroboration count, keyword density, and entity
        breadth, decayed by recency. No large language model or trained classifier is used — every tag can be
        traced back to a literal keyword match, shown above.
      </section>
    </div>
  );
}
