import type { ArticleCluster } from "@/lib/intelligence/dedupe";
import type { CategoryMatch, EntityMatch } from "@/lib/types";

export interface ScoreResult {
  relevance: number; // 0-100, used for sorting/filtering the feed
  confidence: number; // 0-100, how much classification evidence backs this event
  factors: string[];
}

function recencyDecay(publishedAt: string | null): number {
  if (!publishedAt) return 0.5;
  const ageHours = (Date.now() - Date.parse(publishedAt)) / 36e5;
  if (Number.isNaN(ageHours)) return 0.5;
  if (ageHours <= 6) return 1;
  if (ageHours <= 24) return 0.85;
  if (ageHours <= 48) return 0.65;
  return 0.4;
}

export function scoreEvent(
  cluster: ArticleCluster,
  countries: EntityMatch[],
  sectors: EntityMatch[],
  categories: CategoryMatch[]
): ScoreResult {
  const corroboration = Math.min(cluster.members.length, 5); // cap diminishing returns
  const keywordDensity = categories.reduce((sum, c) => sum + c.score, 0);
  const entityBreadth = countries.length + sectors.length;
  const decay = recencyDecay(cluster.primary.publishedAt);

  const factors: string[] = [];
  factors.push(`${cluster.members.length} source${cluster.members.length === 1 ? "" : "s"} reporting this story`);
  factors.push(`${categories.length} event-category keyword match${categories.length === 1 ? "" : "es"}`);
  factors.push(`${countries.length} countr${countries.length === 1 ? "y" : "ies"} named`);
  factors.push(`${sectors.length} sector${sectors.length === 1 ? "" : "s"} matched`);

  const rawRelevance =
    corroboration * 10 + keywordDensity * 6 + entityBreadth * 4;
  const relevance = Math.round(Math.min(100, rawRelevance * decay));

  const rawConfidence = Math.min(100, (keywordDensity * 8 + entityBreadth * 5 + corroboration * 6));
  const confidence = Math.round(rawConfidence);

  return { relevance, confidence, factors };
}
