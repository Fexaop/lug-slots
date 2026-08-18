import { createClient } from "@/lib/supabase/client";
import type { Applicant } from "@/lib/types/database";

export type ApplicantActionState = {
  error?: string;
  success?: string;
  applicant?: Applicant;
};

function formatDbError(error: { message: string; code?: string }): string {
  if (
    /only admins can update selection or shortlist/i.test(error.message) ||
    error.code === "42501"
  ) {
    return "Only admins can change selected or shortlisted.";
  }
  return error.message || "Failed to update applicant.";
}

async function actor() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return {
    supabase,
    id: user?.id ?? null,
    email: user?.email ?? null,
  };
}

/** Admin-only. RLS + protect_selection_columns enforce this. */
export async function setApplicantSelected(
  applicantId: number,
  selected: boolean,
): Promise<ApplicantActionState> {
  const { supabase, id, email } = await actor();
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("applicants")
    .update({
      selected,
      selected_by: selected ? id : null,
      selected_by_email: selected ? email : null,
      selected_at: selected ? now : null,
    })
    .eq("id", applicantId)
    .select(
      "id, created_at, name, email, regno, contact, dep, formdata, selected, shortlisted, slot, shortlisted_by, shortlisted_by_email, shortlisted_at, selected_by, selected_by_email, selected_at",
    )
    .maybeSingle();

  if (error) {
    return { error: formatDbError(error) };
  }

  return {
    success: selected ? "Marked selected." : "Unmarked selected.",
    applicant: data ?? undefined,
  };
}

/** Admin-only. RLS + protect_selection_columns enforce this. */
export async function setApplicantShortlisted(
  applicantId: number,
  shortlisted: boolean,
): Promise<ApplicantActionState> {
  const { supabase, id, email } = await actor();
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("applicants")
    .update({
      shortlisted,
      shortlisted_by: shortlisted ? id : null,
      shortlisted_by_email: shortlisted ? email : null,
      shortlisted_at: shortlisted ? now : null,
    })
    .eq("id", applicantId)
    .select(
      "id, created_at, name, email, regno, contact, dep, formdata, selected, shortlisted, slot, shortlisted_by, shortlisted_by_email, shortlisted_at, selected_by, selected_by_email, selected_at",
    )
    .maybeSingle();

  if (error) {
    return { error: formatDbError(error) };
  }

  return {
    success: shortlisted ? "Marked shortlisted." : "Unmarked shortlisted.",
    applicant: data ?? undefined,
  };
}
