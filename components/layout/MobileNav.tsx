"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/components/layout/navItems";

const MOBILE_ITEMS = NAV_ITEMS.filter((i) =>
  ["/dashboard", "/events", "/map", "/markets", "/watchlists"].includes(i.href)
);

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-base-700 bg-base-900/95 backdrop-blur">
      <ul className="grid grid-cols-5">
        {MOBILE_ITEMS.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] ${
                  active ? "text-signal-cyan" : "text-ink-400"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} />
                {item.shortLabel}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
