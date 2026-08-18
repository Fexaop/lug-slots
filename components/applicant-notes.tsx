"use client";

import { useEffect, useState, useTransition } from "react";
import {
  addApplicantNote,
  deleteApplicantNote,
  fetchApplicantNotes,
  updateApplicantNote,
} from "@/lib/actions/notes";
import { useStaffAuthOptional } from "@/components/require-admin";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ApplicantNote } from "@/lib/types/database";
import { Loader2, Pencil, Trash2 } from "lucide-react";

function formatWhen(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ApplicantNotes({ applicantId }: { applicantId: number }) {
  const auth = useStaffAuthOptional();
  const [notes, setNotes] = useState<ApplicantNote[]>([]);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const res = await fetchApplicantNotes(applicantId);
      if (cancelled) return;
      setNotes(res.notes);
      setError(res.error ?? null);
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [applicantId]);

  function addNote() {
    setError(null);
    startTransition(async () => {
      const res = await addApplicantNote(applicantId, draft);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.note) setNotes((prev) => [...prev, res.note!]);
      setDraft("");
    });
  }

  function saveEdit(noteId: number) {
    setError(null);
    startTransition(async () => {
      const res = await updateApplicantNote(noteId, editDraft);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.note) {
        setNotes((prev) =>
          prev.map((n) => (n.id === noteId ? res.note! : n)),
        );
      }
      setEditingId(null);
    });
  }

  function remove(noteId: number) {
    setError(null);
    startTransition(async () => {
      const res = await deleteApplicantNote(noteId);
      if (res.error) {
        setError(res.error);
        return;
      }
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    });
  }

  return (
    <div className="space-y-3">
      {loading ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          Loading notes…
        </p>
      ) : notes.length === 0 ? (
        <p className="text-xs text-muted-foreground">No notes yet.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((note) => {
            const own = auth?.user.id === note.author_id;
            const canDelete = own || auth?.role === "admin";
            const editing = editingId === note.id;
            return (
              <li
                key={note.id}
                className="rounded-md border border-border/80 bg-black/40 p-2.5"
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    {note.author_email || "Unknown"} ·{" "}
                    {formatWhen(note.created_at)}
                  </p>
                  <div className="flex gap-1">
                    {own ? (
                      <button
                        type="button"
                        className="rounded p-1 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setEditingId(editing ? null : note.id);
                          setEditDraft(note.content);
                        }}
                        aria-label="Edit note"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        className="rounded p-1 text-muted-foreground hover:text-red-400"
                        disabled={pending}
                        onClick={() => remove(note.id)}
                        aria-label="Delete note"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                </div>
                {editing ? (
                  <div className="space-y-2">
                    <Textarea
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="bg-black/40"
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending}
                        onClick={() => saveEdit(note.id)}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap text-sm text-foreground/90">
                    {note.content}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="space-y-2">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a note (visible to admin and panelists)…"
          className="bg-black/40"
        />
        <Button
          type="button"
          size="sm"
          disabled={pending || !draft.trim()}
          onClick={addNote}
        >
          Add note
        </Button>
      </div>
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
    </div>
  );
}
