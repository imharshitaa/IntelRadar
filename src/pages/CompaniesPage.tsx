import { COMPANIES } from "@/lib/data/companies";
import { CompanyDirectory } from "@/components/intel/CompanyDirectory";

export function CompaniesPage() {
  return <CompanyDirectory companies={COMPANIES} />;
}
