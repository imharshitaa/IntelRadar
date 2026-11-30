import { fetchQuote, MAJOR_INDICES } from "@/lib/adapters/stooq";
import { COMPANIES } from "@/lib/data/companies";
import { MarketsBoard } from "@/components/intel/MarketsBoard";

export const dynamic = "force-dynamic";

export default async function MarketsPage() {
  const indices = await Promise.all(MAJOR_INDICES.map((i) => fetchQuote(i.symbol, i.displayName)));
  return <MarketsBoard indices={indices} companies={COMPANIES} />;
}
