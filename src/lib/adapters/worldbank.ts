import { cached, TTL } from "@/lib/adapters/cache";
import type { IndicatorSeries, SourceRecord } from "@/lib/types";

interface WbMeta {
  indicator: { id: string; value: string };
  country: { id: string; value: string };
  date: string;
  value: number | null;
  unit: string;
}

const INDICATORS: { code: string; label: string; unit: string }[] = [
  { code: "NY.GDP.MKTP.CD", label: "GDP (current US$)", unit: "USD" },
  { code: "NY.GDP.MKTP.KD.ZG", label: "GDP growth (annual %)", unit: "%" },
  { code: "FP.CPI.TOTL.ZG", label: "Inflation, consumer prices (annual %)", unit: "%" },
  { code: "SL.UEM.TOTL.ZS", label: "Unemployment (% of labor force)", unit: "%" },
  { code: "NE.TRD.GNFS.ZS", label: "Trade (% of GDP)", unit: "%" },
  { code: "SP.POP.TOTL", label: "Population, total", unit: "people" },
];

async function fetchOneIndicator(
  iso2: string,
  indicator: { code: string; label: string; unit: string }
): Promise<IndicatorSeries> {
  const endpoint = `https://api.worldbank.org/v2/country/${iso2}/indicator/${indicator.code}?format=json&per_page=25&mrv=15`;
  const sourceBase: Omit<SourceRecord, "freshness" | "retrievedAt" | "note"> = {
    sourceName: "World Bank — World Development Indicators",
    sourceUrl: endpoint,
    publishedAt: null,
    dataType: "economic-indicator",
  };

  try {
    const { value, wasCached } = await cached(
      `wb:${iso2}:${indicator.code}`,
      TTL.INDICATORS,
      async () => {
        const res = await fetch(endpoint, { signal: AbortSignal.timeout(10_000) });
        if (!res.ok) throw new Error(`World Bank responded ${res.status}`);
        const json = (await res.json()) as [unknown, WbMeta[] | null];
        const rows = json?.[1] ?? [];
        const points = rows
          .filter((r) => r.value !== null)
          .map((r) => ({ date: r.date, value: r.value as number }))
          .reverse();
        return points;
      }
    );

    return {
      indicatorCode: indicator.code,
      indicatorName: indicator.label,
      unit: indicator.unit,
      points: value,
      source: {
        ...sourceBase,
        retrievedAt: new Date().toISOString(),
        freshness: value.length === 0 ? "unavailable" : wasCached ? "cached" : "live",
        note: value.length === 0 ? "No data points returned for this country/indicator" : undefined,
      },
    };
  } catch (err) {
    return {
      indicatorCode: indicator.code,
      indicatorName: indicator.label,
      unit: indicator.unit,
      points: [],
      source: {
        ...sourceBase,
        retrievedAt: new Date().toISOString(),
        freshness: "unavailable",
        note: err instanceof Error ? err.message : "World Bank request failed",
      },
    };
  }
}

export async function fetchCountryIndicators(iso2: string): Promise<IndicatorSeries[]> {
  return Promise.all(INDICATORS.map((ind) => fetchOneIndicator(iso2, ind)));
}
