import { COUNTRIES } from "@/lib/data/countries";
import { COMPANIES } from "@/lib/data/companies";
import { SECTORS } from "@/lib/data/sectors";
import type { EntityMatch } from "@/lib/types";

// Extra aliases/adjective forms for countries that are frequently referred to
// by something other than their formal name in news text. Countries not
// listed here still match on their plain `name` field.
const COUNTRY_ALIASES: Record<string, string[]> = {
  USA: ["US", "U.S.", "United States", "America", "American", "Washington"],
  GBR: ["UK", "U.K.", "Britain", "British", "London"],
  CHN: ["China", "Chinese", "Beijing"],
  RUS: ["Russia", "Russian", "Moscow", "Kremlin"],
  DEU: ["Germany", "German", "Berlin"],
  FRA: ["France", "French", "Paris"],
  JPN: ["Japan", "Japanese", "Tokyo"],
  IND: ["India", "Indian", "New Delhi"],
  IRN: ["Iran", "Iranian", "Tehran"],
  ISR: ["Israel", "Israeli", "Tel Aviv", "Jerusalem"],
  SAU: ["Saudi Arabia", "Saudi", "Riyadh"],
  TWN: ["Taiwan", "Taiwanese", "Taipei"],
  UKR: ["Ukraine", "Ukrainian", "Kyiv", "Kiev"],
  PRK: ["North Korea", "Pyongyang"],
  KOR: ["South Korea", "Korean", "Seoul"],
  BRA: ["Brazil", "Brazilian", "Brasilia"],
  TUR: ["Turkey", "Turkish", "Ankara", "Erdogan"],
  ARE: ["UAE", "United Arab Emirates", "Abu Dhabi", "Dubai"],
  PAK: ["Pakistan", "Pakistani", "Islamabad"],
  EGY: ["Egypt", "Egyptian", "Cairo"],
  ZAF: ["South Africa", "Pretoria", "Johannesburg"],
  AUS: ["Australia", "Australian", "Canberra"],
  CAN: ["Canada", "Canadian", "Ottawa"],
  MEX: ["Mexico", "Mexican"],
  IDN: ["Indonesia", "Indonesian", "Jakarta"],
  POL: ["Poland", "Polish", "Warsaw"],
};

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function wordBoundaryTest(text: string, phrase: string): boolean {
  if (phrase.length <= 2) {
    // Short tokens (e.g. "US", "UK", "BP") need strict case-sensitive whole-word matching
    // to avoid matching inside ordinary words.
    const re = new RegExp(`(?<![A-Za-z])${escapeRegex(phrase)}(?![A-Za-z])`);
    return re.test(text);
  }
  const re = new RegExp(`(?<![A-Za-z])${escapeRegex(phrase)}(?![A-Za-z])`, "i");
  return re.test(text);
}

export function matchCountries(text: string): EntityMatch[] {
  const matches: EntityMatch[] = [];
  for (const country of COUNTRIES) {
    const aliases = [country.name, ...(COUNTRY_ALIASES[country.iso3] ?? [])];
    const hits = aliases.filter((a) => wordBoundaryTest(text, a));
    if (hits.length > 0) {
      matches.push({ value: country.iso3, matchedOn: hits });
    }
  }
  return matches;
}

export function matchSectors(text: string): EntityMatch[] {
  const matches: EntityMatch[] = [];
  for (const sector of SECTORS) {
    const hits = sector.keywords.filter((k) => wordBoundaryTest(text, k));
    if (hits.length > 0) {
      matches.push({ value: sector.slug, matchedOn: hits });
    }
  }
  return matches;
}

export function matchCompanies(text: string): EntityMatch[] {
  const matches: EntityMatch[] = [];
  for (const company of COMPANIES) {
    const aliases = [company.name, ...company.aliases];
    const hits = aliases.filter((a) => wordBoundaryTest(text, a));
    if (hits.length > 0) {
      matches.push({ value: company.ticker, matchedOn: hits });
    }
  }
  return matches;
}
