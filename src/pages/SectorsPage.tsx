import { Link } from "react-router-dom";
import { SECTORS } from "@/lib/data/sectors";
import { getCompaniesBySector } from "@/lib/data/companies";
import { CATEGORY_LABELS } from "@/lib/intelligence/labels";

export function SectorsPage() {
  return (
    <div className="p-4 lg:p-6">
      <h1 className="font-display text-2xl text-ink-100 mb-1">Sector Intelligence</h1>
      <p className="text-sm text-ink-400 mb-5">
        Eight sectors tracked for geopolitical and economic exposure, via keyword-based classification.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SECTORS.map((s) => (
          <Link
            key={s.slug}
            to={`/sectors/${s.slug}`}
            className="rounded border border-base-700 bg-base-900/60 p-4 hover:border-signal-blue/40 hover:bg-base-850"
          >
            <h2 className="font-display text-lg text-ink-100">{s.name}</h2>
            <p className="mt-1 text-sm text-ink-300 line-clamp-3">{s.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {s.relatedCategories.map((c) => (
                <span key={c} className="rounded border border-signal-blue/30 bg-signal-blue/10 px-1.5 py-0.5 text-[10px] text-signal-blue">
                  {CATEGORY_LABELS[c]}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-ink-400 font-data">{getCompaniesBySector(s.slug).length} tracked companies</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
