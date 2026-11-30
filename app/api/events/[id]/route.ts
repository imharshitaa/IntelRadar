import { NextResponse } from "next/server";
import { buildEventFeed } from "@/lib/intelligence/pipeline";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { events, sources } = await buildEventFeed();
  const event = events.find((e) => e.id === id);
  if (!event) {
    return NextResponse.json({ error: "Event not found in current feed window" }, { status: 404 });
  }
  const related = event.relatedEventIds
    .map((rid) => events.find((e) => e.id === rid))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));
  return NextResponse.json({ event, related, sources });
}
