"use client";

import Link from "next/link";
import { Bookmark, Trash2 } from "lucide-react";
import { useSavedItems } from "@/lib/storage/useSavedItems";
import type { SavedItem } from "@/lib/types";

const TYPE_LABELS: Record<SavedItem["type"], string> = {
  event: "Events",
  country: "Countries",
  company: "Companies",
  sector: "Sectors",
  source: "Sources",
};

function hrefFor(item: SavedItem): string | null {
  const rest = item.id.split("-").slice(1).join("-");
  switch (item.type) {
    case "country":
      return `/countries/${rest.toLowerCase()}`;
    case "company":
      return `/companies/${rest.toLowerCase()}`;
    case "sector":
      return `/sectors/${rest}`;
    case "event":
      return `/events/${item.id}`;
    default:
      return item.refUrl ?? null;
  }
}

export default function WatchlistsPage() {
  const { items, remove, byType, hydrated } = useSavedItems();

  const groups = (Object.keys(TYPE_LABELS) as SavedItem["type"][])
    .map((type) => ({ type, items: byType(type) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="p-4 lg:p-6 max-w-3xl">
      <h1 className="font-display text-2xl text-ink-100 mb-1">Watchlists</h1>
      <p className="text-sm text-ink-400 mb-6">
        Items you save across events, countries, sectors, and companies, stored only in this browser&apos;s local
        storage — there is no account, no server-side list, and nothing is shared between devices.
      </p>

      {!hydrated ? (
        <p className="text-sm text-ink-400">Loading…</p>
      ) : items.length === 0 ? (
        <div className="rounded border border-base-700 bg-base-900/60 p-8 text-center">
          <Bookmark className="mx-auto h-6 w-6 text-ink-400 mb-2" strokeWidth={1.5} />
          <p className="text-sm text-ink-300">Nothing saved yet.</p>
          <p className="mt-1 text-xs text-ink-400">
            Use the Save button on any event, country, sector, or company page to add it here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.type}>
              <h2 className="font-display text-sm text-ink-200 mb-2">
                {TYPE_LABELS[g.type]} <span className="text-ink-400">({g.items.length})</span>
              </h2>
              <div className="space-y-1.5">
                {g.items.map((item) => {
                  const href = hrefFor(item);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded border border-base-700 bg-base-900/60 px-3 py-2"
                    >
                      {href ? (
                        <Link href={href} className="text-sm text-ink-200 hover:text-signal-cyan">
                          {item.label}
                        </Link>
                      ) : (
                        <span className="text-sm text-ink-200">{item.label}</span>
                      )}
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] text-ink-400 font-data">
                          {new Date(item.savedAt).toLocaleDateString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => remove(item.id)}
                          aria-label={`Remove ${item.label}`}
                          className="text-ink-400 hover:text-signal-red"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
