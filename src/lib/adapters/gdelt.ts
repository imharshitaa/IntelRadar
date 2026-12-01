import { cached, TTL } from "@/lib/adapters/cache";
import type { SourceRecord } from "@/lib/types";

export interface RawArticle {
  id: string;
  title: string;
  url: string;
  domain: string;
  sourceCountry: string | null;
  language: string | null;
  publishedAt: string | null;
  feedOrigin: "gdelt" | "rss";
  feedName: string;
}

interface GdeltArticle {
  url?: string;
  url_mobile?: string;
  title?: string;
  seendate?: string; // e.g. "20261201T120000Z"
  domain?: string;
  language?: string;
  sourcecountry?: string;
}

interface GdeltResponse {
  articles?: GdeltArticle[];
}

const GDELT_ENDPOINT = "https://api.gdeltproject.org/api/v2/doc/doc";

// Broad, deliberately cross-category query: Intelmap pulls one wide feed and
// lets the local rule-based classifier (lib/intelligence) sort articles into
// categories/countries/sectors, rather than issuing a separate GDELT request
// per category (GDELT enforces ~1 request/5s, so minimizing call count matters).
const DEFAULT_QUERY =
  '(sanctions OR tariff OR "trade war" OR military OR conflict OR invasion OR ' +
  'ceasefire OR diplomatic OR summit OR election OR coup OR "central bank" OR ' +
  '"interest rate" OR inflation OR semiconductor OR "chip export" OR cyberattack OR ' +
  'pipeline OR opec OR "supply chain" OR shipping OR "red sea" OR sanctions OR ' +
  '"arms deal" OR nuclear) sourcelang:english';

function parseGdeltDate(seendate: string | undefined): string | null {
  if (!seendate) return null;
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(seendate);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}Z`;
}

function articleId(url: string): string {
  // Stable, URL-safe id derived from the source URL.
  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    hash = (hash * 31 + url.charCodeAt(i)) | 0;
  }
  return `gdelt-${Math.abs(hash).toString(36)}`;
}

export async function fetchGdeltArticles(
  extraQuery?: string
): Promise<{ articles: RawArticle[]; source: SourceRecord }> {
  const query = extraQuery ? `${DEFAULT_QUERY} ${extraQuery}` : DEFAULT_QUERY;
  const cacheKey = `gdelt:${query}`;

  const sourceBase = {
    sourceName: "GDELT Project — DOC 2.0 API",
    sourceUrl: `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(
      query
    )}&mode=artlist&format=json`,
    dataType: "news-article" as const,
  };

  try {
    const { value, wasCached } = await cached(cacheKey, TTL.EVENTS, async () => {
      const url = new URL(GDELT_ENDPOINT);
      url.searchParams.set("query", query);
      url.searchParams.set("mode", "artlist");
      url.searchParams.set("format", "json");
      url.searchParams.set("maxrecords", "250");
      url.searchParams.set("timespan", "2d");
      url.searchParams.set("sort", "datedesc");

      const res = await fetch(url.toString(), {
        headers: { "User-Agent": "Intelmap/1.0 (open research project)" },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) throw new Error(`GDELT responded ${res.status}`);
      const text = await res.text();
      let parsed: GdeltResponse;
      try {
        parsed = JSON.parse(text);
      } catch {
        // GDELT returns HTTP 200 with a plain-text error body on malformed queries/rate limit.
        throw new Error(`GDELT returned non-JSON: ${text.slice(0, 120)}`);
      }
      const articles: RawArticle[] = (parsed.articles ?? [])
        .filter((a) => a.url && a.title)
        .map((a) => ({
          id: articleId(a.url!),
          title: a.title!.trim(),
          url: a.url!,
          domain: a.domain ?? new URL(a.url!).hostname,
          sourceCountry: a.sourcecountry ?? null,
          language: a.language ?? null,
          publishedAt: parseGdeltDate(a.seendate),
          feedOrigin: "gdelt" as const,
          feedName: "GDELT DOC 2.0",
        }));
      return articles;
    });

    return {
      articles: value,
      source: {
        ...sourceBase,
        publishedAt: null,
        retrievedAt: new Date().toISOString(),
        freshness: wasCached ? "cached" : "live",
      },
    };
  } catch (err) {
    return {
      articles: [],
      source: {
        ...sourceBase,
        publishedAt: null,
        retrievedAt: new Date().toISOString(),
        freshness: "unavailable",
        note: err instanceof Error ? err.message : "GDELT request failed",
      },
    };
  }
}
