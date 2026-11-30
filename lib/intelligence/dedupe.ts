import type { RawArticle } from "@/lib/adapters/gdelt";

const STOPWORDS = new Set([
  "the", "a", "an", "of", "in", "on", "at", "to", "for", "and", "or", "is",
  "are", "was", "were", "with", "by", "as", "from", "its", "it", "after",
  "over", "amid", "says", "said", "new", "latest",
]);

function tokenize(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2 && !STOPWORDS.has(t))
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const t of a) if (b.has(t)) intersection++;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface ArticleCluster {
  primary: RawArticle;
  members: RawArticle[]; // includes primary at index 0
}

const SIMILARITY_THRESHOLD = 0.45;

export function clusterArticles(articles: RawArticle[]): ArticleCluster[] {
  const tokensById = new Map(articles.map((a) => [a.id, tokenize(a.title)]));
  const assigned = new Set<string>();
  const clusters: ArticleCluster[] = [];

  // Sort oldest-first so the "primary" article of a cluster tends to be the
  // earliest report, with later re-reports attached as additional sources.
  const sorted = [...articles].sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : Infinity;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : Infinity;
    return ta - tb;
  });

  for (const article of sorted) {
    if (assigned.has(article.id)) continue;
    const members: RawArticle[] = [article];
    assigned.add(article.id);
    const baseTokens = tokensById.get(article.id)!;

    for (const other of sorted) {
      if (assigned.has(other.id)) continue;
      const sim = jaccard(baseTokens, tokensById.get(other.id)!);
      if (sim >= SIMILARITY_THRESHOLD) {
        members.push(other);
        assigned.add(other.id);
      }
    }

    clusters.push({ primary: article, members });
  }

  return clusters;
}
