"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Satellite } from "lucide-react";
import { NAV_ITEMS } from "@/components/layout/navItems";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-base-700 bg-base-900/60 h-screen sticky top-0">
      <div className="px-5 py-5 border-b border-base-700">
        <Link href="/dashboard" className="flex items-center gap-2 group">
          <Satellite className="h-5 w-5 text-signal-cyan" strokeWidth={1.75} />
          <span className="font-display text-lg tracking-tight text-ink-100">Intelmap</span>
        </Link>
        <p className="mt-1 text-[11px] text-ink-400 font-data uppercase tracking-wider">
          Open Intelligence Terminal
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto scrollbar-thin py-3">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`mx-2 mb-0.5 flex items-center gap-3 rounded px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-signal-blue-dim/50 text-ink-100 border-l-2 border-signal-cyan pl-[10px]"
                  : "text-ink-300 hover:bg-base-800 hover:text-ink-100 border-l-2 border-transparent"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-base-700 px-4 py-3">
        <p className="text-[11px] leading-snug text-ink-400">
          Rule-based intelligence from public sources. No login. No API keys. Not investment advice.
        </p>
      </div>
    </aside>
  );
}
