import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, Star } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { getCountryByIso3 } from "@/lib/data/countries";
import { getCompaniesByCountry } from "@/lib/data/companies";
import { getSectorBySlug } from "@/lib/data/sectors";
import { fetchCountryIndicators } from "@/lib/adapters/worldbank";
import { fetchUsMacroIndicators } from "@/lib/adapters/fred";
import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { IndicatorChart } from "@/components/charts/IndicatorChart";
import { EventCard } from "@/components/intel/EventCard";
import { SaveButton } from "@/components/intel/SaveButton";

export function CountryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const country = id ? getCountryByIso3(id) : undefined;

  const { data, loading } = useAsync(
    () =>
      Promise.all([
        country ? fetchCountryIndicators(country.iso2) : Promise.resolve([]),
        country?.iso3 === "USA" ? fetchUsMacroIndicators() : Promise.resolve([]),
        buildEventFeed(),
      ]),
    [country?.iso3]
  );

  if (!country) {
    return (
      <div className="p-4 lg:p-6">
        <Link to="/countries" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-200 mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Countries
        </Link>
        <p className="text-sm text-ink-400">Country not found.</p>
      </div>
    );
  }

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  const [worldBank, usMacro, { events }] = data;
  const companies = getCompaniesByCountry(country.iso3);
  const relatedEvents = events
    .filter((e) => e.classification.countries.some((c) => c.value === country.iso3))
    .slice(0, 8);

  return (
    <div className="p-4 lg:p-6 max-w-5xl">
      <Link to="/countries" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-200 mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to Countries
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl lg:text-3xl text-ink-100">{country.name}</h1>
            {country.isStrategic && <Star className="h-4 w-4 text-signal-amber" fill="currentColor" />}
          </div>
          <p className="mt-1 text-sm text-ink-400">
            {country.region} · {country.subregion} {country.capital ? `· Capital: ${country.capital}` : ""}
          </p>
        </div>
        <SaveButton item={{ id: `country-${country.iso3}`, type: "country", label: country.name }} />
      </div>

      <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-ink-400 font-data">
        <MapPin className="h-3 w-3" /> Approximate centroid [{country.centroid[0]}, {country.centroid[1]}] — for map
        placement only, not a precise geographic claim.
      </p>

      {country.profile && (
        <section className="mt-6 rounded border border-signal-blue/20 bg-signal-blue/5 p-4">
          <h2 className="font-display text-lg text-ink-100 mb-2">Strategic Profile</h2>
          <p className="text-sm text-ink-200 mb-3">{country.profile.summary}</p>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {country.profile.relationships.map((r) => (
              <span key={r} className="rounded border border-base-600 px-2 py-0.5 text-[11px] text-ink-300">
                {r}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {country.profile.sectors.map((s) => {
              const sector = getSectorBySlug(s);
              return (
                <Link
                  key={s}
                  to={`/sectors/${s}`}
                  className="rounded border border-signal-amber/30 bg-signal-amber/10 px-2 py-0.5 text-[11px] text-signal-amber hover:border-signal-amber/60"
                >
                  {sector?.name ?? s}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="font-display text-lg text-ink-100 mb-1">Economic Indicators</h2>
        <p className="text-xs text-ink-400 mb-3">World Bank World Development Indicators{usMacro.length > 0 ? " · FRED (US macro series)" : ""}, most recent available values.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[...worldBank, ...usMacro].map((series) => (
            <IndicatorChart key={series.indicatorCode} series={series} />
          ))}
        </div>
      </section>

      {companies.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-lg text-ink-100 mb-3">Companies Headquartered Here</h2>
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
            No currently tracked events mention {country.name}.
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
