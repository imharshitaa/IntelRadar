import { XMLParser } from "fast-xml-parser";
import { cached, TTL } from "@/lib/adapters/cache";
import type { SourceRecord } from "@/lib/types";
import type { RawArticle } from "@/lib/adapters/gdelt";

interface FeedConfig {
  name: string;
  url: string;
  domain: string;
}

// Standard public RSS 2.0 feeds from credible news organizations. No key,
// no registration — these are the same feeds any RSS reader subscribes to.
const FEEDS: FeedConfig[] = [
  { name: "BBC News — World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", domain: "bbc.com" },
  { name: "Al Jazeera — All", url: "https://www.aljazeera.com/xml/rss/all.xml", domain: "aljazeera.com" },
  { name: "The Guardian — World", url: "https://www.theguardian.com/world/rss", domain: "theguardian.com" },
  { name: "UN News — All", url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml", domain: "news.un.org" },
];

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  // Some feeds (e.g. The Guardian) pack enough named entities into <description>
  // CDATA to exceed fast-xml-parser's default DoS-protection cap of 1000 — we only
  // read title/link/pubDate, so it's safe to raise the ceiling well above that.
  processEntities: { enabled: true, maxTotalExpansions: 20_000 },
});

function articleId(url: string): string {
  let hash = 0;
  for (let i = 0; i < url.length; i++) hash = (hash * 31 + url.charCodeAt(i)) | 0;
  return `rss-${Math.abs(hash).toString(36)}`;
}

function parsePubDate(pubDate: unknown): string | null {
  if (typeof pubDate !== "string") return null;
  const d = new Date(pubDate);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

async function fetchOneFeed(feed: FeedConfig): Promise<{ articles: RawArticle[]; source: SourceRecord }> {
  const sourceBase: Omit<SourceRecord, "freshness" | "retrievedAt" | "note"> = {
    sourceName: feed.name,
    sourceUrl: feed.url,
    publishedAt: null,
    dataType: "news-article",
  };

  try {
    const { value, wasCached } = await cached(`rss:${feed.url}`, TTL.EVENTS, async () => {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "Intelmap/1.0 (open research project; +no-key public RSS reader)" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`${feed.name} responded ${res.status}`);
      const xml = await res.text();
      const parsed = parser.parse(xml);
      const items: unknown[] =
        parsed?.rss?.channel?.item ?? parsed?.feed?.entry ?? [];
      const list = Array.isArray(items) ? items : [items];

      const articles: RawArticle[] = list
        .map((raw): RawArticle | null => {
          const item = raw as Record<string, unknown>;
          const link =
            typeof item.link === "string"
              ? item.link
              : (item.link as { "@_href"?: string } | undefined)?.["@_href"];
          const title = typeof item.title === "string" ? item.title : undefined;
          if (!link || !title) return null;
          return {
            id: articleId(link),
            title: title.trim(),
            url: link,
            domain: feed.domain,
            sourceCountry: null,
            language: "english",
            publishedAt: parsePubDate(item.pubDate ?? item.published ?? item.updated),
            feedOrigin: "rss",
            feedName: feed.name,
          };
        })
        .filter((a): a is RawArticle => a !== null);
      return articles;
    });

    return {
      articles: value,
      source: {
        ...sourceBase,
        retrievedAt: new Date().toISOString(),
        freshness: wasCached ? "cached" : "live",
      },
    };
  } catch (err) {
    return {
      articles: [],
      source: {
        ...sourceBase,
        retrievedAt: new Date().toISOString(),
        freshness: "unavailable",
        note: err instanceof Error ? err.message : `${feed.name} request failed`,
      },
    };
  }
}

export async function fetchAllRssFeeds(): Promise<{ articles: RawArticle[]; sources: SourceRecord[] }> {
  const results = await Promise.all(FEEDS.map(fetchOneFeed));
  return {
    articles: results.flatMap((r) => r.articles),
    sources: results.map((r) => r.source),
  };
}
