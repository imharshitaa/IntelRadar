// Shared domain types for Intelmap.
// These types encode a hard product rule: source-reported facts, rule-based
// classification, and analytical interpretation are kept as distinct fields,
// never merged into one freeform blob. The UI renders them differently so a
// reader always knows which parts are quoted, which are pattern-matched, and
// which are Intelmap's own inference.

export type Freshness = "live" | "cached" | "stale" | "unavailable";

export type DataType =
  | "news-article"
  | "event-index"
  | "economic-indicator"
  | "market-quote"
  | "market-history"
  | "reference-dataset";

export interface SourceRecord {
  sourceName: string;
  sourceUrl: string;
  publishedAt: string | null; // ISO 8601, null if the source didn't supply one
  retrievedAt: string; // ISO 8601, when Intelmap fetched it
  dataType: DataType;
  freshness: Freshness;
  note?: string; // human-readable caveat, e.g. "Stooq CSV endpoint returned no data"
}

export type EventCategory =
  | "conflict-military"
  | "diplomacy"
  | "elections-politics"
  | "trade-sanctions"
  | "energy"
  | "semiconductors"
  | "technology"
  | "cyber-infrastructure"
  | "banking-finance"
  | "monetary-policy"
  | "shipping-supply-chains";

export interface EntityMatch {
  value: string; // canonical entity id/name
  matchedOn: string[]; // the literal keyword(s)/alias(es) found in the text
}

export interface CategoryMatch {
  category: EventCategory;
  score: number;
  matchedOn: string[];
}

export interface CompanyExposureHypothesis {
  companyTicker: string;
  reason: string; // e.g. "sector overlap (energy) + country overlap (Russia)"
  basis: ("sector-overlap" | "country-overlap" | "keyword-mention")[];
}

export interface IntelEvent {
  id: string;
  headline: string;
  summary: string; // trimmed source snippet/description, not a generated narrative
  facts: {
    source: SourceRecord;
    additionalSources: SourceRecord[]; // other feeds reporting the same clustered story
  };
  classification: {
    countries: EntityMatch[];
    sectors: EntityMatch[];
    categories: CategoryMatch[];
  };
  interpretation: {
    statement: string; // templated, evidence-anchored sentence built from classification
    strategicImportance: string;
    economicImplications: string;
  };
  companyExposure: CompanyExposureHypothesis[];
  confidence: {
    score: number; // 0-100
    factors: string[];
  };
  relevance: number; // 0-100, drives default feed ordering and the relevance filter
  relatedEventIds: string[];
  isDuplicateClusterOf?: string;
  publishedAt: string | null;
  retrievedAt: string;
}

export interface CountryRef {
  iso2: string;
  iso3: string;
  name: string;
  region: string;
  subregion: string;
  capital: string | null;
  centroid: [number, number]; // [lon, lat], approximate — see DATA_SOURCES.md
  isStrategic: boolean; // true = has curated profile copy below
  profile?: {
    summary: string;
    relationships: string[];
    sectors: string[]; // sector slugs
  };
}

export interface SectorRef {
  slug: string;
  name: string;
  description: string;
  keywords: string[];
  relatedCategories: EventCategory[];
}

export interface CompanyRef {
  ticker: string;
  exchange: string;
  stooqSymbol: string | null; // null if no reasonable keyless quote mapping exists
  name: string;
  country: string; // iso3
  sector: string; // sector slug
  aliases: string[];
  irUrl: string;
  description: string;
}

export interface IndicatorSeries {
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  points: { date: string; value: number }[];
  source: SourceRecord;
}

export interface MarketQuote {
  symbol: string;
  displayName: string;
  date: string | null;
  close: number | null;
  previousClose: number | null;
  changePct: number | null;
  currency: string;
  source: SourceRecord;
}

export interface MarketHistoryPoint {
  date: string;
  close: number;
}

export interface MarketHistory {
  symbol: string;
  displayName: string;
  points: MarketHistoryPoint[];
  source: SourceRecord;
}

export interface SavedItem {
  id: string;
  type: "event" | "country" | "company" | "sector" | "source";
  label: string;
  savedAt: string;
  refUrl?: string;
}

export interface ResearchNote {
  id: string;
  title: string;
  body: string;
  linkedEventIds: string[];
  createdAt: string;
  updatedAt: string;
}
