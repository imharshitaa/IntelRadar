import { Routes, Route, Navigate } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";
import { TopSearch } from "@/components/layout/TopSearch";
import { DashboardPage } from "@/pages/DashboardPage";
import { EventsPage } from "@/pages/EventsPage";
import { EventDetailPage } from "@/pages/EventDetailPage";
import { MapPage } from "@/pages/MapPage";
import { CountriesPage } from "@/pages/CountriesPage";
import { CountryDetailPage } from "@/pages/CountryDetailPage";
import { SectorsPage } from "@/pages/SectorsPage";
import { SectorDetailPage } from "@/pages/SectorDetailPage";
import { CompaniesPage } from "@/pages/CompaniesPage";
import { CompanyDetailPage } from "@/pages/CompanyDetailPage";
import { MarketsPage } from "@/pages/MarketsPage";
import { WatchlistsPage } from "@/pages/WatchlistsPage";
import { ResearchPage } from "@/pages/ResearchPage";
import { BriefingsPage } from "@/pages/BriefingsPage";

export default function App() {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopSearch />
        <main className="flex-1 min-w-0 pb-16 lg:pb-0">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:id" element={<EventDetailPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/countries" element={<CountriesPage />} />
            <Route path="/countries/:id" element={<CountryDetailPage />} />
            <Route path="/sectors" element={<SectorsPage />} />
            <Route path="/sectors/:slug" element={<SectorDetailPage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/companies/:id" element={<CompanyDetailPage />} />
            <Route path="/markets" element={<MarketsPage />} />
            <Route path="/watchlists" element={<WatchlistsPage />} />
            <Route path="/research" element={<ResearchPage />} />
            <Route path="/briefings" element={<BriefingsPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
