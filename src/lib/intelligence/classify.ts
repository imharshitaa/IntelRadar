import type { CategoryMatch, EventCategory } from "@/lib/types";

const CATEGORY_KEYWORDS: Record<EventCategory, string[]> = {
  "conflict-military": [
    "war", "invasion", "military strike", "airstrike", "troops", "offensive",
    "ceasefire", "battle", "insurgent", "militia", "shelling", "missile attack",
    "armed forces", "combat", "front line",
  ],
  diplomacy: [
    "summit", "diplomatic", "foreign minister", "bilateral talks", "negotiation",
    "embassy", "treaty", "accord", "united nations", "peace talks", "envoy",
  ],
  "elections-politics": [
    "election", "vote", "ballot", "parliament", "prime minister", "president",
    "coup", "referendum", "cabinet", "political crisis", "no-confidence",
  ],
  "trade-sanctions": [
    "sanction", "tariff", "trade war", "export ban", "embargo", "trade deal",
    "export controls", "import duty", "blacklist", "trade agreement",
  ],
  energy: [
    "oil", "opec", "lng", "gas pipeline", "crude", "energy prices", "refinery",
    "barrel", "petroleum", "gas exports",
  ],
  semiconductors: [
    "semiconductor", "chip export", "chip ban", "foundry", "lithography",
    "chip manufacturing", "wafer",
  ],
  technology: [
    "artificial intelligence", "tech regulation", "antitrust", "data privacy",
    "cloud computing", "app ban", "platform regulation",
  ],
  "cyber-infrastructure": [
    "cyberattack", "hacking", "ransomware", "data breach", "critical infrastructure",
    "power grid attack", "cyber espionage",
  ],
  "banking-finance": [
    "bank", "default", "debt crisis", "credit rating", "sovereign debt",
    "financial institution", "bailout", "swift",
  ],
  "monetary-policy": [
    "interest rate", "central bank", "federal reserve", "inflation", "rate hike",
    "rate cut", "monetary policy", "quantitative easing",
  ],
  "shipping-supply-chains": [
    "shipping", "container", "port congestion", "supply chain", "red sea",
    "strait of hormuz", "suez canal", "freight rates", "tanker",
  ],
};

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function classifyCategories(text: string): CategoryMatch[] {
  const lower = text.toLowerCase();
  const matches: CategoryMatch[] = [];
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as [
    EventCategory,
    string[]
  ][]) {
    const hits = keywords.filter((k) => {
      const re = new RegExp(`(?<![a-z])${escapeRegex(k.toLowerCase())}(?![a-z])`);
      return re.test(lower);
    });
    if (hits.length > 0) {
      matches.push({ category, score: hits.length, matchedOn: hits });
    }
  }
  return matches.sort((a, b) => b.score - a.score);
}
