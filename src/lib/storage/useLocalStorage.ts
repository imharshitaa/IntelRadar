"use client";

import { useCallback, useEffect, useState } from "react";

// No backend, no database — watchlists, saved events, and research notes all
// live in the browser's localStorage. Works offline, persists across
// refreshes, requires no account.
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(initialValue);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Reads localStorage (an external system) once after mount to sync React
    // state with it — the same server/client render must match on first
    // paint, so this can't be a lazy useState initializer; it has to happen
    // post-mount, which is exactly what this rule normally warns against.
    try {
      const raw = window.localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      // ignore corrupt storage, fall back to initialValue
    }
    setHydrated(true);
  }, [key]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          window.localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          // storage unavailable/full — fail silently, in-memory state still updates
        }
        return resolved;
      });
    },
    [key]
  );

  return [value, update, hydrated] as const;
}
