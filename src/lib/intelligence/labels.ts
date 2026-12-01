import type { EventCategory } from "@/lib/types";

// Shared with client components (filters, badges) — kept free of adapter
// imports so it's safe to bundle into the browser.
export const CATEGORY_LABELS: Record<EventCategory, string> = {
  "conflict-military": "Conflict & Military",
  diplomacy: "Diplomacy",
  "elections-politics": "Elections & Politics",
  "trade-sanctions": "Trade & Sanctions",
  energy: "Energy",
  semiconductors: "Semiconductors",
  technology: "Technology",
  "cyber-infrastructure": "Cyber & Infrastructure",
  "banking-finance": "Banking & Finance",
  "monetary-policy": "Monetary Policy",
  "shipping-supply-chains": "Shipping & Supply Chains",
};

export const EVENT_CATEGORIES = Object.keys(CATEGORY_LABELS) as EventCategory[];
