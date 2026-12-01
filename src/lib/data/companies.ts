import rawCompanies from "@/data/companies.json";
import type { CompanyRef } from "@/lib/types";

export const COMPANIES = rawCompanies as CompanyRef[];

const byTicker = new Map(COMPANIES.map((c) => [c.ticker.toUpperCase(), c]));

export function getCompanyByTicker(ticker: string): CompanyRef | undefined {
  return byTicker.get(ticker.toUpperCase());
}

export function getCompaniesBySector(sectorSlug: string): CompanyRef[] {
  return COMPANIES.filter((c) => c.sector === sectorSlug);
}

export function getCompaniesByCountry(iso3: string): CompanyRef[] {
  return COMPANIES.filter((c) => c.country.toUpperCase() === iso3.toUpperCase());
}
