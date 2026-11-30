"use client";

import { useLocalStorage } from "@/lib/storage/useLocalStorage";
import type { ResearchNote } from "@/lib/types";

const KEY = "intelmap:research-notes";

function genId() {
  return `note-${Math.random().toString(36).slice(2, 10)}`;
}

export function useResearchNotes() {
  const [notes, setNotes, hydrated] = useLocalStorage<ResearchNote[]>(KEY, []);

  const create = (title: string, body: string, linkedEventIds: string[] = []) => {
    const now = new Date().toISOString();
    const note: ResearchNote = { id: genId(), title, body, linkedEventIds, createdAt: now, updatedAt: now };
    setNotes((prev) => [note, ...prev]);
    return note;
  };

  const update = (id: string, patch: Partial<Pick<ResearchNote, "title" | "body" | "linkedEventIds">>) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n))
    );
  };

  const remove = (id: string) => setNotes((prev) => prev.filter((n) => n.id !== id));

  return { notes, create, update, remove, hydrated };
}
