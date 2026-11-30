import { NextResponse } from "next/server";
import { fetchCountryIndicators } from "@/lib/adapters/worldbank";
import { fetchUsMacroIndicators } from "@/lib/adapters/fred";
import { getCountryByIso2, getCountryByIso3 } from "@/lib/data/countries";

export async function GET(_req: Request, { params }: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await params;
  const country = getCountryByIso3(countryCode) ?? getCountryByIso2(countryCode);
  if (!country) {
    return NextResponse.json({ error: "Unknown country code" }, { status: 404 });
  }

  const worldBank = await fetchCountryIndicators(country.iso2);
  const usMacro = country.iso3 === "USA" ? await fetchUsMacroIndicators() : [];

  return NextResponse.json({ country, worldBank, usMacro });
}
