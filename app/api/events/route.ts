import { NextRequest, NextResponse } from "next/server";
import { buildEventFeed } from "@/lib/intelligence/pipeline";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? undefined;
  const result = await buildEventFeed(q);
  return NextResponse.json(result);
}
