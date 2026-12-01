import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { getCompanyByTicker, getCompaniesBySector } from "@/lib/data/companies";
import { getCountryByIso3 } from "@/lib/data/countries";
import { getSectorBySlug } from "@/lib/data/sectors";
import { fetchQuote } from "@/lib/adapters/stooq";
import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { MarketQuoteCard } from "@/components/intel/MarketQuoteCard";
import { EventCard } from "@/components/intel/EventCard";
import { SaveButton } from "@/components/intel/SaveButton";
import type { MarketQuote } from "@/lib/types";

export function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const company = id ? getCompanyByTicker(id) : undefined;

  const { data, loading } = useAsync(
    () =>
      Promise.all([
        company?.stooqSymbol
          ? fetchQuote(company.stooqSymbol, company.name)
          : Promise.resolve<MarketQuote>({
              symbol: "",
              displayName: company?.name ?? "",
              date: null,
              close: null,
              previousClose: null,
              changePct: null,
              currency: "native",
              source: {
                sourceName: "Stooq — daily close",
                sourceUrl: company?.irUrl ?? "",
                publishedAt: null,
                retrievedAt: new Date().toISOString(),
                dataType: "market-quote",
                freshness: "unavailable",
                note: "Not publicly listed, or no reliable keyless ticker mapping exists.",
              },
            }),
        buildEventFeed(),
      ]),
    [company?.ticker]
  );

  if (!company) {
    return (
      <div className="p-4 lg:p-6">
        <Link to="/companies" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-200 mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Companies
        </Link>
        <p className="text-sm text-ink-400">Company not found.</p>
      </div>
    );
  }

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  const [quote, { events }] = data;
  const sector = getSectorBySlug(company.sector);
  const country = getCountryByIso3(company.country);
  const exposureEvents = events
    .filter((e) => e.companyExposure.some((exp) => exp.companyTicker === company.ticker))
    .slice(0, 8);
  const peers = getCompaniesBySector(company.sector).filter((c) => c.ticker !== company.ticker).slice(0, 6);

  return (
    <div className="p-4 lg:p-6 max-w-5xl">
      <Link to="/companies" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-200 mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to Companies
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl text-ink-100">{company.name}</h1>
          <p className="mt-1 text-sm text-ink-400 font-data">
            {company.ticker} · {company.exchange} · {country?.name ?? company.country}
          </p>
        </div>
        <SaveButton item={{ id: `company-${company.ticker}`, type: "company", label: company.name }} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {sector && (
          <Link
            to={`/sectors/${sector.slug}`}
            className="rounded border border-signal-amber/30 bg-signal-amber/10 px-2 py-0.5 text-[11px] text-signal-amber hover:border-signal-amber/60"
          >
            {sector.name}
          </Link>
        )}
        <a
          href={company.irUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex items-center gap-1 rounded border border-base-600 px-2 py-0.5 text-[11px] text-ink-300 hover:border-signal-blue/40 hover:text-signal-blue"
        >
          Investor relations <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <p className="mt-4 text-sm text-ink-200 max-w-3xl">{company.description}</p>

      <section className="mt-6 max-w-sm">
        <MarketQuoteCard quote={quote} />
      </section>

      {peers.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-lg text-ink-100 mb-3">Sector Peers</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {peers.map((c) => (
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
        <h2 className="font-display text-lg text-ink-100 mb-1">Event Exposure — Hypotheses</h2>
        <p className="text-xs text-ink-400 mb-3">
          Events pattern-matched to this company by name mention, sector overlap, or country overlap. These are
          research hypotheses, not verified financial exposure or confirmed analyst coverage.
        </p>
        {exposureEvents.length === 0 ? (
          <p className="rounded border border-base-700 bg-base-900/60 p-6 text-center text-sm text-ink-400">
            No currently tracked events are pattern-matched to {company.name}.
          </p>
        ) : (
          <div className="space-y-3">
            {exposureEvents.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
