"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, Satellite } from "lucide-react";
import Link from "next/link";

export function TopSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = q.trim();
    router.push(trimmed ? `/events?q=${encodeURIComponent(trimmed)}` : "/events");
  }

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-base-700 bg-base-950/90 backdrop-blur px-4 py-3 lg:px-6">
      <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
        <Satellite className="h-5 w-5 text-signal-cyan" strokeWidth={1.75} />
      </Link>
      <form onSubmit={onSubmit} className="flex-1 max-w-xl">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="text"
            placeholder="Search events, countries, companies, sectors…"
            className="w-full rounded-md border border-base-600 bg-base-900 py-2 pl-9 pr-3 text-sm text-ink-100 placeholder:text-ink-400 outline-none focus:border-signal-blue focus:ring-1 focus:ring-signal-blue"
          />
        </div>
      </form>
      <div className="hidden sm:block text-[11px] text-ink-400 font-data whitespace-nowrap">
        Public data · no account required
      </div>
    </header>
  );
}
