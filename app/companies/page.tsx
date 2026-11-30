import { COMPANIES } from "@/lib/data/companies";
import { CompanyDirectory } from "@/components/intel/CompanyDirectory";

export default function CompaniesPage() {
  return <CompanyDirectory companies={COMPANIES} />;
}
