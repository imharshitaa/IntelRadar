import { NextRequest, NextResponse } from "next/server";
import { fetchQuote, MAJOR_INDICES } from "@/lib/adapters/stooq";

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol");
  const name = req.nextUrl.searchParams.get("name") ?? symbol ?? "Unknown";

  if (symbol) {
    const quote = await fetchQuote(symbol, name);
    return NextResponse.json({ quotes: [quote] });
  }

  const quotes = await Promise.all(
    MAJOR_INDICES.map((idx) => fetchQuote(idx.symbol, idx.displayName))
  );
  return NextResponse.json({ quotes });
}
