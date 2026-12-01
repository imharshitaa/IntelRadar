import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { getCountryByIso3 } from "@/lib/data/countries";
import { WorldMap, type MapCountryPoint } from "@/components/map/WorldMap";

export function MapPage() {
  const { data, loading } = useAsync(() => buildEventFeed(), []);

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  const byCountry = new Map<string, { count: number; relevanceSum: number }>();
  for (const e of data.events) {
    for (const c of e.classification.countries) {
      const entry = byCountry.get(c.value) ?? { count: 0, relevanceSum: 0 };
      entry.count += 1;
      entry.relevanceSum += e.relevance;
      byCountry.set(c.value, entry);
    }
  }

  const points: MapCountryPoint[] = [...byCountry.entries()]
    .map(([iso3, { count, relevanceSum }]) => {
      const country = getCountryByIso3(iso3);
      if (!country) return null;
      return {
        iso3,
        name: country.name,
        centroid: country.centroid,
        count,
        avgRelevance: relevanceSum / count,
      };
    })
    .filter((p): p is MapCountryPoint => Boolean(p))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="p-4 lg:p-6">
      <h1 className="font-display text-2xl text-ink-100 mb-1">Interactive Global Map</h1>
      <p className="text-sm text-ink-400 mb-1 max-w-2xl">
        Markers show countries referenced in currently tracked events, sized by story count and colored by average
        relevance. Marker positions are country-level centroids for orientation only — they are not, and should
        never be read as, precise event locations.
      </p>
      <p className="inline-flex items-center gap-1.5 text-[11px] text-ink-400 font-data mb-4">
        <MapPin className="h-3 w-3" /> {points.length} countries with active coverage
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
        <WorldMap points={points} />

        <aside className="space-y-4">
          <div>
            <h2 className="font-display text-sm text-ink-200 mb-2">Legend</h2>
            <div className="space-y-1.5 text-xs text-ink-300">
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#e0636b]" /> High avg. relevance (≥65)</div>
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#e0a239]" /> Moderate (35–64)</div>
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#4f8bf0]" /> Lower (&lt;35)</div>
              <p className="text-ink-400 pt-1">Marker size scales with number of tracked stories.</p>
            </div>
          </div>

          <div>
            <h2 className="font-display text-sm text-ink-200 mb-2">Most Active Countries</h2>
            <div className="space-y-1">
              {points.slice(0, 15).map((p) => (
                <Link
                  key={p.iso3}
                  to={`/countries/${p.iso3.toLowerCase()}`}
                  className="flex items-center justify-between rounded px-2 py-1.5 text-xs text-ink-300 hover:bg-base-800 hover:text-ink-100"
                >
                  <span>{p.name}</span>
                  <span className="font-data text-ink-400">{p.count}</span>
                </Link>
              ))}
              {points.length === 0 && <p className="text-xs text-ink-400">No active country coverage right now.</p>}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
