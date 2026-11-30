import { buildEventFeed } from "@/lib/intelligence/pipeline";
import { EventsBoard } from "@/components/intel/EventsBoard";

export const dynamic = "force-dynamic";

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const { events, sources } = await buildEventFeed(q);

  return <EventsBoard events={events} sources={sources} query={q} />;
}
