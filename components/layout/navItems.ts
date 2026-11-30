import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Radio,
  Globe2,
  Flag,
  Factory,
  Building2,
  LineChart,
  Bookmark,
  FolderSearch,
  FileText,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Command Center", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/events", label: "Global Events", shortLabel: "Events", icon: Radio },
  { href: "/map", label: "Global Map", shortLabel: "Map", icon: Globe2 },
  { href: "/countries", label: "Countries", shortLabel: "Countries", icon: Flag },
  { href: "/sectors", label: "Sectors", shortLabel: "Sectors", icon: Factory },
  { href: "/companies", label: "Companies", shortLabel: "Companies", icon: Building2 },
  { href: "/markets", label: "Markets", shortLabel: "Markets", icon: LineChart },
  { href: "/watchlists", label: "Watchlists", shortLabel: "Watch", icon: Bookmark },
  { href: "/research", label: "Research", shortLabel: "Research", icon: FolderSearch },
  { href: "/briefings", label: "Daily Briefing", shortLabel: "Briefing", icon: FileText },
];
