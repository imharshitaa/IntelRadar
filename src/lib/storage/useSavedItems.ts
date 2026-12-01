"use client";

import { useLocalStorage } from "@/lib/storage/useLocalStorage";
import type { SavedItem } from "@/lib/types";

const KEY = "intelmap:saved-items";

export function useSavedItems() {
  const [items, setItems, hydrated] = useLocalStorage<SavedItem[]>(KEY, []);

  const isSaved = (id: string) => items.some((i) => i.id === id);

  const toggle = (item: Omit<SavedItem, "savedAt">) => {
    setItems((prev) => {
      if (prev.some((i) => i.id === item.id)) {
        return prev.filter((i) => i.id !== item.id);
      }
      return [{ ...item, savedAt: new Date().toISOString() }, ...prev];
    });
  };

  const remove = (id: string) => setItems((prev) => prev.filter((i) => i.id !== id));

  const byType = (type: SavedItem["type"]) => items.filter((i) => i.type === type);

  return { items, isSaved, toggle, remove, byType, hydrated };
}
