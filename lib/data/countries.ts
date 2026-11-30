import rawCountries from "@/data/countries.json";
import type { CountryRef } from "@/lib/types";

export const COUNTRIES = rawCountries as CountryRef[];

const byIso2 = new Map(COUNTRIES.map((c) => [c.iso2.toUpperCase(), c]));
const byIso3 = new Map(COUNTRIES.map((c) => [c.iso3.toUpperCase(), c]));
const byName = new Map(COUNTRIES.map((c) => [c.name.toLowerCase(), c]));

export function getCountryByIso2(iso2: string): CountryRef | undefined {
  return byIso2.get(iso2.toUpperCase());
}

export function getCountryByIso3(iso3: string): CountryRef | undefined {
  return byIso3.get(iso3.toUpperCase());
}

export function getCountryByName(name: string): CountryRef | undefined {
  return byName.get(name.toLowerCase());
}

export const STRATEGIC_COUNTRIES = COUNTRIES.filter((c) => c.isStrategic);
