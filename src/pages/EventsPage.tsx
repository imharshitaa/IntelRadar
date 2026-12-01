import { useSearchParams } from "react-router-dom";
import { useAsync } from "@/lib/useAsync";
import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { EventsBoard } from "@/components/intel/EventsBoard";

export function EventsPage() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get("q") ?? undefined;

  const { data, loading } = useAsync(() => buildEventFeed(q), [q]);

  if (loading || !data) {
    return <div className="p-4 lg:p-6 text-sm text-ink-400">Loading…</div>;
  }

  return <EventsBoard events={data.events} sources={data.sources} query={q} />;
}
