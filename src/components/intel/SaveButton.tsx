"use client";

import { Bookmark } from "lucide-react";
import { useSavedItems } from "@/lib/storage/useSavedItems";
import type { SavedItem } from "@/lib/types";

export function SaveButton({ item, className = "" }: { item: Omit<SavedItem, "savedAt">; className?: string }) {
  const { isSaved, toggle, hydrated } = useSavedItems();
  const saved = hydrated && isSaved(item.id);

  return (
    <button
      type="button"
      onClick={() => toggle(item)}
      aria-pressed={saved}
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] transition-colors ${
        saved
          ? "border-signal-cyan/40 bg-signal-cyan/10 text-signal-cyan"
          : "border-base-600 text-ink-300 hover:border-signal-cyan/40 hover:text-signal-cyan"
      } ${className}`}
    >
      <Bookmark className="h-3.5 w-3.5" fill={saved ? "currentColor" : "none"} strokeWidth={1.75} />
      {saved ? "Saved" : "Save"}
    </button>
  );
}
