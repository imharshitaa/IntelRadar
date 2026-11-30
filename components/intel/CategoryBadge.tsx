import type { EventCategory } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/intelligence/labels";

export function CategoryBadge({ category }: { category: EventCategory }) {
  return (
    <span className="inline-flex items-center rounded border border-signal-blue/30 bg-signal-blue/10 px-1.5 py-0.5 text-[10px] font-data uppercase tracking-wide text-signal-blue">
      {CATEGORY_LABELS[category]}
    </span>
  );
}
