import { useAsync } from "@/lib/useAsync";
import { fetchQuote, MAJOR_INDICES } from "@/lib/adapters/stooq";
import { COMPANIES } from "@/lib/data/companies";
import { MarketsBoard } from "@/components/intel/MarketsBoard";

export function MarketsPage() {
  const { data, loading } = useAsync(
    () => Promise.all(MAJOR_INDICES.map((i) => fetchQuote(i.symbol, i.displayName))),
    []
  );

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  return <MarketsBoard indices={data} companies={COMPANIES} />;
}
