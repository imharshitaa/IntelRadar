"use client";

import { useState } from "react";
import Link from "next/link";
import { NotebookPen, Trash2, Plus } from "lucide-react";
import { useResearchNotes } from "@/lib/storage/useResearchNotes";
import { useSavedItems } from "@/lib/storage/useSavedItems";

export default function ResearchPage() {
  const { notes, create, update, remove, hydrated } = useResearchNotes();
  const { byType } = useSavedItems();
  const savedEvents = byType("event");

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  function startEdit(id: string, t: string, b: string) {
    setEditingId(id);
    setTitle(t);
    setBody(b);
  }

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setBody("");
  }

  function submit() {
    if (!title.trim()) return;
    if (editingId) {
      update(editingId, { title, body });
    } else {
      create(title, body);
    }
    resetForm();
  }

  return (
    <div className="p-4 lg:p-6 max-w-3xl">
      <h1 className="font-display text-2xl text-ink-100 mb-1">Research Workspace</h1>
      <p className="text-sm text-ink-400 mb-6">
        Free-form notes saved only in this browser&apos;s local storage — useful for tracking your own analysis
        alongside saved events. Nothing here is sent to a server or shared.
      </p>

      <div className="rounded border border-base-700 bg-base-900/60 p-4 mb-8">
        <h2 className="font-display text-sm text-ink-200 mb-3">{editingId ? "Edit note" : "New note"}</h2>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="mb-2 w-full rounded border border-base-600 bg-base-900 px-3 py-1.5 text-sm text-ink-100 placeholder:text-ink-400 outline-none focus:border-signal-blue"
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Notes…"
          rows={4}
          className="mb-3 w-full resize-y rounded border border-base-600 bg-base-900 px-3 py-1.5 text-sm text-ink-100 placeholder:text-ink-400 outline-none focus:border-signal-blue"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={submit}
            className="inline-flex items-center gap-1.5 rounded border border-signal-blue/40 bg-signal-blue/10 px-3 py-1.5 text-xs text-signal-blue hover:border-signal-blue/70"
          >
            <Plus className="h-3.5 w-3.5" /> {editingId ? "Save changes" : "Add note"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded border border-base-600 px-3 py-1.5 text-xs text-ink-300 hover:border-base-500"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      <section className="mb-8">
        <h2 className="font-display text-sm text-ink-200 mb-2">Saved Events ({savedEvents.length})</h2>
        {savedEvents.length === 0 ? (
          <p className="text-xs text-ink-400">No events saved yet — use the Save button on any event page.</p>
        ) : (
          <div className="space-y-1">
            {savedEvents.map((e) => (
              <Link
                key={e.id}
                href={`/events/${e.id}`}
                className="block rounded border border-base-700 bg-base-900/60 px-3 py-1.5 text-xs text-ink-300 hover:border-signal-blue/40 hover:text-ink-100"
              >
                {e.label}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-display text-sm text-ink-200 mb-2">Notes ({notes.length})</h2>
        {!hydrated ? (
          <p className="text-sm text-ink-400">Loading…</p>
        ) : notes.length === 0 ? (
          <div className="rounded border border-base-700 bg-base-900/60 p-8 text-center">
            <NotebookPen className="mx-auto h-6 w-6 text-ink-400 mb-2" strokeWidth={1.5} />
            <p className="text-sm text-ink-300">No notes yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {notes.map((n) => (
              <div key={n.id} className="rounded border border-base-700 bg-base-900/60 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-ink-100">{n.title}</p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(n.id, n.title, n.body)}
                      className="text-[11px] text-ink-400 hover:text-signal-cyan"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(n.id)}
                      aria-label={`Delete ${n.title}`}
                      className="text-ink-400 hover:text-signal-red"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {n.body && <p className="mt-1 whitespace-pre-wrap text-xs text-ink-300">{n.body}</p>}
                <p className="mt-2 text-[10px] text-ink-400 font-data">
                  Updated {new Date(n.updatedAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
