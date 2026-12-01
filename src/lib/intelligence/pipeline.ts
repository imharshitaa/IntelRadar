import { fetchGdeltArticles } from "@/lib/adapters/gdelt";
import { fetchAllRssFeeds } from "@/lib/adapters/rss";
import { clusterArticles } from "@/lib/intelligence/dedupe";
import { matchCountries, matchSectors } from "@/lib/intelligence/entities";
import { classifyCategories } from "@/lib/intelligence/classify";
import { scoreEvent } from "@/lib/intelligence/score";
import { getSectorBySlug } from "@/lib/data/sectors";
import { getCountryByIso3 } from "@/lib/data/countries";
import { COMPANIES } from "@/lib/data/companies";
import { CATEGORY_LABELS } from "@/lib/intelligence/labels";
import type {
  CategoryMatch,
  CompanyExposureHypothesis,
  EntityMatch,
  EventCategory,
  IntelEvent,
  SourceRecord,
} from "@/lib/types";

const STRATEGIC_NOTES: Partial<Record<EventCategory, string>> = {
  "conflict-military":
    "Classified as conflict/military: carries elevated weight for escalation risk, humanitarian impact, and potential market volatility.",
  diplomacy:
    "Classified as diplomacy: signals possible shifts in alliances, negotiation posture, or bilateral/multilateral relations.",
  "elections-politics":
    "Classified as elections/politics: may affect policy direction, regulatory continuity, or government stability.",
  "trade-sanctions":
    "Classified as trade/sanctions: directly relevant to cross-border commerce, compliance exposure, and affected-sector pricing.",
  energy: "Classified as energy: relevant to global energy pricing and supply security.",
  semiconductors:
    "Classified as semiconductors: sits inside the US-China technology competition and global chip supply chain.",
  technology: "Classified as technology: may affect platform regulation, competition, or cross-border data/tech flows.",
  "cyber-infrastructure":
    "Classified as cyber/infrastructure: relevant to operational risk for critical systems and digital infrastructure.",
  "banking-finance": "Classified as banking/finance: relevant to credit conditions, institutional stability, or sovereign risk.",
  "monetary-policy": "Classified as monetary policy: relevant to interest-rate expectations and broader financial conditions.",
  "shipping-supply-chains":
    "Classified as shipping/supply chains: relevant to global trade flow, freight costs, and chokepoint risk.",
};

function buildCompanyExposure(
  countries: EntityMatch[],
  sectors: EntityMatch[],
  text: string
): CompanyExposureHypothesis[] {
  const countrySet = new Set(countries.map((c) => c.value));
  const sectorSet = new Set(sectors.map((s) => s.value));
  const results: CompanyExposureHypothesis[] = [];

  for (const company of COMPANIES) {
    const basis: CompanyExposureHypothesis["basis"] = [];
    const sectorOverlap = sectorSet.has(company.sector);
    const countryOverlap = countrySet.has(company.country);
    const mentioned = [company.name, ...company.aliases].some((a) =>
      new RegExp(`(?<![A-Za-z])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`, "i").test(text)
    );

    if (mentioned) basis.push("keyword-mention");
    if (sectorOverlap) basis.push("sector-overlap");
    if (countryOverlap) basis.push("country-overlap");

    if (basis.length === 0) continue;
    // Require at least two signals unless the company is named outright, to
    // keep "hypothesis" noise down (sector-only overlap with no country match
    // and no mention is too weak to surface).
    if (!mentioned && basis.length < 2) continue;

    const reasonParts: string[] = [];
    if (mentioned) reasonParts.push("company named directly in coverage");
    if (sectorOverlap) reasonParts.push(`sector overlap (${company.sector})`);
    if (countryOverlap) reasonParts.push(`country overlap (${company.country})`);

    results.push({
      companyTicker: company.ticker,
      reason: reasonParts.join(" + "),
      basis,
    });
  }

  return results
    .sort((a, b) => b.basis.length - a.basis.length)
    .slice(0, 6);
}

function buildInterpretation(
  countries: EntityMatch[],
  sectors: EntityMatch[],
  categories: CategoryMatch[]
): { statement: string; strategicImportance: string; economicImplications: string } {
  const countryNames = countries
    .map((c) => getCountryByIso3(c.value)?.name)
    .filter((n): n is string => Boolean(n));
  const sectorNames = sectors
    .map((s) => getSectorBySlug(s.value)?.name)
    .filter((n): n is string => Boolean(n));
  const categoryLabels = categories.map((c) => CATEGORY_LABELS[c.category]);

  const statementParts: string[] = [];
  if (categoryLabels.length > 0) {
    statementParts.push(
      `Tagged ${categoryLabels.join(", ")} based on rule-based keyword matching.`
    );
  } else {
    statementParts.push("No event-category keyword rule matched this story with confidence.");
  }
  if (countryNames.length > 0) {
    statementParts.push(`Named-entity matching found references to ${countryNames.join(", ")}.`);
  }
  if (sectorNames.length > 0) {
    statementParts.push(`Keyword overlap links this to the ${sectorNames.join(", ")} sector(s).`);
  }

  const strategicImportance =
    categories
      .slice(0, 2)
      .map((c) => STRATEGIC_NOTES[c.category])
      .filter(Boolean)
      .join(" ") ||
    "No specific strategic-category pattern matched; treat as a general development pending further corroboration.";

  const economicImplications =
    sectorNames.length > 0
      ? `Sector-level classification (${sectorNames.join(", ")}) suggests potential relevance to pricing, supply contracts, or regulatory exposure in those sectors — see Company Exposure below for specific hypotheses, which are pattern-matched, not verified financial disclosures.`
      : "No sector keyword match was strong enough to infer specific economic implications from this headline alone.";

  return { statement: statementParts.join(" "), strategicImportance, economicImplications };
}

export interface BuildEventsResult {
  events: IntelEvent[];
  sources: SourceRecord[];
}

export async function buildEventFeed(searchQuery?: string): Promise<BuildEventsResult> {
  const [gdelt, rss] = await Promise.all([
    fetchGdeltArticles(searchQuery ? `"${searchQuery}"` : undefined),
    fetchAllRssFeeds(),
  ]);

  let articles = [...gdelt.articles, ...rss.articles];
  if (searchQuery && rss.articles.length > 0) {
    // GDELT applies the search server-side; RSS feeds are unfiltered, so filter client-side here.
    const q = searchQuery.toLowerCase();
    articles = articles.filter(
      (a) => a.feedOrigin === "gdelt" || a.title.toLowerCase().includes(q)
    );
  }

  const clusters = clusterArticles(articles);
  const retrievedAt = new Date().toISOString();

  const events: IntelEvent[] = clusters.map((cluster) => {
    const textForMatching = cluster.members.map((m) => m.title).join(" . ");
    const countries = matchCountries(textForMatching);
    const sectors = matchSectors(textForMatching);
    const categories = classifyCategories(textForMatching);
    const companyExposure = buildCompanyExposure(countries, sectors, textForMatching);
    const { relevance, confidence, factors } = scoreEvent(cluster, countries, sectors, categories);
    const interpretation = buildInterpretation(countries, sectors, categories);

    const primarySource: SourceRecord = {
      sourceName: cluster.primary.feedName,
      sourceUrl: cluster.primary.url,
      publishedAt: cluster.primary.publishedAt,
      retrievedAt,
      dataType: "news-article",
      freshness: "live",
    };

    const additionalSources: SourceRecord[] = cluster.members.slice(1).map((m) => ({
      sourceName: m.feedName,
      sourceUrl: m.url,
      publishedAt: m.publishedAt,
      retrievedAt,
      dataType: "news-article",
      freshness: "live",
    }));

    return {
      id: cluster.primary.id,
      headline: cluster.primary.title,
      summary: cluster.primary.title,
      facts: { source: primarySource, additionalSources },
      classification: { countries, sectors, categories },
      interpretation,
      companyExposure,
      confidence: { score: confidence, factors },
      relevance,
      relatedEventIds: [],
      publishedAt: cluster.primary.publishedAt,
      retrievedAt,
    };
  });

  // Populate relatedEventIds: other events sharing >=1 country or category, ranked by relevance.
  for (const event of events) {
    const myCountries = new Set(event.classification.countries.map((c) => c.value));
    const myCategories = new Set(event.classification.categories.map((c) => c.category));
    event.relatedEventIds = events
      .filter((other) => {
        if (other.id === event.id) return false;
        const sharesCountry = other.classification.countries.some((c) => myCountries.has(c.value));
        const sharesCategory = other.classification.categories.some((c) => myCategories.has(c.category));
        return sharesCountry || sharesCategory;
      })
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, 4)
      .map((e) => e.id);
  }

  events.sort((a, b) => b.relevance - a.relevance);

  const sources = [gdelt.source, ...rss.sources];
  return { events, sources };
}
