import type { SectorRef } from "@/lib/types";

export const SECTORS: SectorRef[] = [
  {
    slug: "energy",
    name: "Energy",
    description:
      "Oil, gas, LNG, refining, pipelines, and the broader energy supply chain — a sector where geopolitical shocks (sanctions, conflict, OPEC+ decisions) translate quickly into price and supply effects.",
    keywords: [
      "oil", "crude", "opec", "lng", "natural gas", "pipeline", "refinery", "barrel",
      "petroleum", "gasoline", "diesel", "energy security", "gas exports", "oil exports",
      "renewable", "nuclear power", "coal",
    ],
    relatedCategories: ["energy", "trade-sanctions", "conflict-military"],
  },
  {
    slug: "defence",
    name: "Defence",
    description:
      "Military hardware, aerospace-defence primes, and defence procurement — directly responsive to conflict, alliance posture, and defence-budget decisions.",
    keywords: [
      "defense", "defence", "military", "arms", "weapons", "missile", "fighter jet",
      "drone", "arms deal", "arms sales", "nato", "army", "navy", "air force",
      "procurement", "munitions",
    ],
    relatedCategories: ["conflict-military", "diplomacy", "trade-sanctions"],
  },
  {
    slug: "semiconductors",
    name: "Semiconductors",
    description:
      "Chip design, fabrication, and equipment — a sector at the center of US-China tech competition, export controls, and Taiwan Strait risk.",
    keywords: [
      "semiconductor", "chip", "chips", "foundry", "wafer", "lithography", "euv",
      "export controls", "chip ban", "fab", "silicon", "integrated circuit",
      "chip manufacturing", "tsmc",
    ],
    relatedCategories: ["semiconductors", "trade-sanctions", "technology"],
  },
  {
    slug: "technology",
    name: "Technology",
    description:
      "Software, internet platforms, cloud, and consumer electronics — shaped by data regulation, antitrust action, and cross-border tech restrictions.",
    keywords: [
      "technology", "tech company", "software", "artificial intelligence", "ai model",
      "cloud computing", "data privacy", "antitrust", "regulation", "app store",
      "social media platform", "big tech",
    ],
    relatedCategories: ["technology", "cyber-infrastructure", "trade-sanctions"],
  },
  {
    slug: "banking",
    name: "Banking & Finance",
    description:
      "Commercial and investment banks, payments, and financial infrastructure — exposed to monetary policy shifts, sanctions regimes, and sovereign risk.",
    keywords: [
      "bank", "banking", "lender", "financial institution", "credit", "interest rate",
      "central bank", "swift", "sanctions", "capital markets", "sovereign debt",
      "currency reserves", "default",
    ],
    relatedCategories: ["banking-finance", "monetary-policy", "trade-sanctions"],
  },
  {
    slug: "shipping",
    name: "Shipping & Supply Chains",
    description:
      "Container shipping, ports, and logistics — the physical layer of global trade, vulnerable to chokepoint disruption (Red Sea, Strait of Hormuz, Panama Canal).",
    keywords: [
      "shipping", "container", "port", "ports", "strait", "canal", "red sea",
      "suez", "hormuz", "freight", "supply chain", "logistics", "tanker",
      "cargo vessel", "maritime",
    ],
    relatedCategories: ["shipping-supply-chains", "conflict-military", "trade-sanctions"],
  },
  {
    slug: "agriculture",
    name: "Agriculture",
    description:
      "Grain, fertilizer, and food-supply chains — a sector where war and export bans (notably involving Black Sea grain) have outsized humanitarian and price effects.",
    keywords: [
      "agriculture", "grain", "wheat", "fertilizer", "food security", "export ban",
      "crop", "harvest", "farm subsidies", "food prices", "corn", "soybean",
    ],
    relatedCategories: ["trade-sanctions", "conflict-military", "shipping-supply-chains"],
  },
  {
    slug: "pharmaceuticals",
    name: "Pharmaceuticals",
    description:
      "Drugmakers and biotech — shaped by regulatory approval regimes, patent disputes, and public-health emergencies.",
    keywords: [
      "pharmaceutical", "drugmaker", "vaccine", "biotech", "clinical trial",
      "fda approval", "drug pricing", "patent", "generic drug", "public health emergency",
    ],
    relatedCategories: ["banking-finance", "trade-sanctions"],
  },
];

export function getSectorBySlug(slug: string): SectorRef | undefined {
  return SECTORS.find((s) => s.slug === slug);
}
