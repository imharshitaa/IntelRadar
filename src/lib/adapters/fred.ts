import { cached, TTL } from "@/lib/adapters/cache";
import type { IndicatorSeries, SourceRecord } from "@/lib/types";

// FRED's official REST API requires an API key. Its public chart-export CSV
// endpoint (fredgraph.csv) does not — it's the same mechanism that powers the
// charts on fred.stlouisfed.org and is used here read-only, single series at a
// time (combining daily+monthly series in one call switches the response to a
// zip file, which we deliberately avoid for simplicity/robustness).
const FRED_SERIES: { code: string; label: string; unit: string }[] = [
  { code: "FEDFUNDS", label: "Federal Funds Effective Rate", unit: "%" },
  { code: "CPIAUCSL", label: "Consumer Price Index (All Urban Consumers)", unit: "index" },
  { code: "UNRATE", label: "US Unemployment Rate", unit: "%" },
  { code: "DGS10", label: "10-Year Treasury Yield", unit: "%" },
];

function parseFredCsv(csv: string): { date: string; value: number }[] {
  const lines = csv.trim().split("\n");
  const points: { date: string; value: number }[] = [];
  for (let i = 1; i < lines.length; i++) {
    const [date, raw] = lines[i].split(",");
    if (!date || raw === undefined) continue;
    const value = Number(raw);
    if (Number.isNaN(value)) continue; // FRED uses "." for missing observations
    points.push({ date, value });
  }
  return points.slice(-36); // keep the series readable on a small chart
}

async function fetchOneSeries(series: {
  code: string;
  label: string;
  unit: string;
}): Promise<IndicatorSeries> {
  const endpoint = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${series.code}`;
  const sourceBase: Omit<SourceRecord, "freshness" | "retrievedAt" | "note"> = {
    sourceName: "FRED (Federal Reserve Economic Data) — public CSV export",
    sourceUrl: endpoint,
    publishedAt: null,
    dataType: "economic-indicator",
  };

  try {
    const { value, wasCached } = await cached(`fred:${series.code}`, TTL.INDICATORS, async () => {
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`FRED responded ${res.status}`);
      const csv = await res.text();
      return parseFredCsv(csv);
    });

    return {
      indicatorCode: series.code,
      indicatorName: series.label,
      unit: series.unit,
      points: value,
      source: {
        ...sourceBase,
        retrievedAt: new Date().toISOString(),
        freshness: value.length === 0 ? "unavailable" : wasCached ? "cached" : "live",
      },
    };
  } catch (err) {
    return {
      indicatorCode: series.code,
      indicatorName: series.label,
      unit: series.unit,
      points: [],
      source: {
        ...sourceBase,
        retrievedAt: new Date().toISOString(),
        freshness: "unavailable",
        note: err instanceof Error ? err.message : "FRED request failed",
      },
    };
  }
}

// FRED covers US macro series only — only called for the "USA" country page.
export async function fetchUsMacroIndicators(): Promise<IndicatorSeries[]> {
  return Promise.all(FRED_SERIES.map(fetchOneSeries));
}
