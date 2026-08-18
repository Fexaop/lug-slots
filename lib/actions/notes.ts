import { createClient } from "@/lib/supabase/client";
import type { ApplicantNote } from "@/lib/types/database";

export type NoteActionState = {
  error?: string;
  note?: ApplicantNote;
};

export async function fetchApplicantNotes(
  applicantId: number,
): Promise<{ notes: ApplicantNote[]; error?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("applicant_notes")
    .select(
      "id, applicant_id, author_id, author_email, content, created_at, updated_at",
    )
    .eq("applicant_id", applicantId)
    .order("created_at", { ascending: true });

  if (error) {
    return {
      notes: [],
      error:
        /could not find the table|schema cache/i.test(error.message)
          ? "Notes table is missing. An admin should run database setup."
          : "Failed to load notes.",
    };
  }

  return { notes: data ?? [] };
}

export async function addApplicantNote(
  applicantId: number,
  content: string,
): Promise<NoteActionState> {
  const text = content.trim();
  if (!text) return { error: "Note cannot be empty." };

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  const { data, error } = await supabase
    .from("applicant_notes")
    .insert({
      applicant_id: applicantId,
      author_id: user.id,
      author_email: user.email ?? null,
      content: text,
    })
    .select(
      "id, applicant_id, author_id, author_email, content, created_at, updated_at",
    )
    .single();

  if (error) {
    return {
      error:
        /could not find the table|schema cache/i.test(error.message)
          ? "Notes table is missing. An admin should run database setup."
          : "Failed to add note.",
    };
  }

  return { note: data };
}

export async function updateApplicantNote(
  noteId: number,
  content: string,
): Promise<NoteActionState> {
  const text = content.trim();
  if (!text) return { error: "Note cannot be empty." };

  const supabase = createClient();
  const { data, error } = await supabase
    .from("applicant_notes")
    .update({ content: text, updated_at: new Date().toISOString() })
    .eq("id", noteId)
    .select(
      "id, applicant_id, author_id, author_email, content, created_at, updated_at",
    )
    .single();

  if (error) {
    return { error: "Failed to update note." };
  }

  return { note: data };
}

export async function deleteApplicantNote(
  noteId: number,
): Promise<{ error?: string }> {
  const supabase = createClient();
  const { error } = await supabase
    .from("applicant_notes")
    .delete()
    .eq("id", noteId);

  if (error) {
    return { error: "Failed to delete note." };
  }

  return {};
}
