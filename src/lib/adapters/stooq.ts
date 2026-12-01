import { cached, TTL } from "@/lib/adapters/cache";
import type { MarketHistory, MarketQuote, SourceRecord } from "@/lib/types";

// Stooq's CSV download endpoint is unofficial and undocumented — there is no
// fully keyless, no-rate-limit way to get even delayed daily-close prices
// without one. Its own download page describes the data as intended for
// personal use; we use it strictly read-only, server-proxied, cached, and
// every value is labeled with its source and "delayed daily close" — never
// presented as real-time. If the endpoint is blocked/rate-limited/changed,
// callers get an explicit "unavailable" envelope, never a fabricated price.
const STOOQ_BASE = "https://stooq.com/q/d/l/";

interface Row {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function parseCsv(csv: string): Row[] {
  const trimmed = csv.trim();
  if (!trimmed || trimmed === "N/D" || trimmed.startsWith("<")) return [];
  const lines = trimmed.split("\n");
  if (lines.length < 2) return [];
  const rows: Row[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",");
    if (cols.length < 6) continue;
    const [date, open, high, low, close, volume] = cols;
    const closeNum = Number(close);
    if (!date || Number.isNaN(closeNum)) continue;
    rows.push({
      date,
      open: Number(open),
      high: Number(high),
      low: Number(low),
      close: closeNum,
      volume: Number(volume),
    });
  }
  return rows;
}

async function fetchRows(symbol: string): Promise<Row[]> {
  const url = `${STOOQ_BASE}?s=${encodeURIComponent(symbol)}&i=d`;
  const { value } = await cached(`stooq:${symbol}`, TTL.MARKET_HISTORY, async () => {
    const res = await fetch(url, {
      headers: { "User-Agent": "Intelmap/1.0 (open research project)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Stooq responded ${res.status}`);
    const csv = await res.text();
    const rows = parseCsv(csv);
    if (rows.length === 0) throw new Error("Stooq returned no parseable rows (symbol may be delisted, rate-limited, or unmapped)");
    return rows;
  });
  return value;
}

function sourceRecord(symbol: string, freshness: SourceRecord["freshness"], note?: string): SourceRecord {
  return {
    sourceName: "Stooq — daily close (delayed, unofficial keyless CSV export)",
    sourceUrl: `${STOOQ_BASE}?s=${encodeURIComponent(symbol)}&i=d`,
    publishedAt: null,
    retrievedAt: new Date().toISOString(),
    dataType: "market-quote",
    freshness,
    note,
  };
}

export async function fetchQuote(symbol: string, displayName: string): Promise<MarketQuote> {
  try {
    const rows = await fetchRows(symbol);
    const last = rows[rows.length - 1];
    const prev = rows.length > 1 ? rows[rows.length - 2] : undefined;
    const changePct = prev ? ((last.close - prev.close) / prev.close) * 100 : null;
    return {
      symbol,
      displayName,
      date: last.date,
      close: last.close,
      previousClose: prev ? prev.close : null,
      changePct,
      currency: "native",
      source: sourceRecord(symbol, "live"),
    };
  } catch (err) {
    return {
      symbol,
      displayName,
      date: null,
      close: null,
      previousClose: null,
      changePct: null,
      currency: "native",
      source: sourceRecord(symbol, "unavailable", err instanceof Error ? err.message : "Stooq request failed"),
    };
  }
}

export async function fetchHistory(symbol: string, displayName: string): Promise<MarketHistory> {
  try {
    const rows = await fetchRows(symbol);
    return {
      symbol,
      displayName,
      points: rows.slice(-180).map((r) => ({ date: r.date, close: r.close })),
      source: sourceRecord(symbol, "live"),
    };
  } catch (err) {
    return {
      symbol,
      displayName,
      points: [],
      source: sourceRecord(symbol, "unavailable", err instanceof Error ? err.message : "Stooq request failed"),
    };
  }
}

export const MAJOR_INDICES: { symbol: string; displayName: string }[] = [
  { symbol: "^spx", displayName: "S&P 500" },
  { symbol: "^dji", displayName: "Dow Jones Industrial Average" },
  { symbol: "^ndq", displayName: "Nasdaq Composite" },
  { symbol: "^ftse", displayName: "FTSE 100" },
  { symbol: "^dax", displayName: "DAX" },
  { symbol: "^n225", displayName: "Nikkei 225" },
  { symbol: "^shc", displayName: "Shanghai Composite" },
];
