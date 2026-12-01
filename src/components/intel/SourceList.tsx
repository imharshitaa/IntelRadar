import { ExternalLink } from "lucide-react";
import type { SourceRecord } from "@/lib/types";
import { FreshnessTag } from "@/components/intel/FreshnessTag";

function formatTime(iso: string | null) {
  if (!iso) return "unknown time";
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export function SourceList({ sources, title = "Sources" }: { sources: SourceRecord[]; title?: string }) {
  if (sources.length === 0) {
    return <p className="text-sm text-ink-400">No sources available.</p>;
  }
  return (
    <div>
      {title && <h3 className="font-display text-sm text-ink-200 mb-2">{title}</h3>}
      <ul className="space-y-2">
        {sources.map((s, i) => (
          <li key={`${s.sourceUrl}-${i}`} className="rounded border border-base-700 bg-base-850 p-2.5">
            <div className="flex items-start justify-between gap-2">
              <a
                href={s.sourceUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-sm text-signal-blue hover:text-signal-cyan inline-flex items-start gap-1.5"
              >
                {s.sourceName}
                <ExternalLink className="h-3 w-3 mt-0.5 shrink-0" />
              </a>
              <FreshnessTag freshness={s.freshness} note={s.note} />
            </div>
            <p className="mt-1 text-[11px] text-ink-400 font-data">
              Published {formatTime(s.publishedAt)} · Retrieved {formatTime(s.retrievedAt)}
            </p>
            {s.note && <p className="mt-1 text-[11px] text-signal-amber">{s.note}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
