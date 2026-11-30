import { COUNTRIES } from "@/lib/data/countries";
import { CountryDirectory } from "@/components/intel/CountryDirectory";

export default function CountriesPage() {
  return <CountryDirectory countries={COUNTRIES} />;
}
