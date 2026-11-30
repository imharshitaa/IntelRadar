import { NextRequest, NextResponse } from "next/server";
import { fetchHistory } from "@/lib/adapters/stooq";

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol");
  const name = req.nextUrl.searchParams.get("name") ?? symbol ?? "Unknown";
  if (!symbol) {
    return NextResponse.json({ error: "symbol query param is required" }, { status: 400 });
  }
  const history = await fetchHistory(symbol, name);
  return NextResponse.json({ history });
}
