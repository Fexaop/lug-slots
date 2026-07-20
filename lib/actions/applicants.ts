import { createClient } from "@/lib/supabase/client";

export type ApplicantActionState = {
  error?: string;
  success?: string;
};

/** Client-side selection update (RLS enforces panelist). */
export async function setApplicantSelected(
  applicantId: number,
  selected: boolean,
): Promise<ApplicantActionState> {
  const supabase = createClient();

  const { error } = await supabase
    .from("applicants")
    .update({ selected })
    .eq("id", applicantId);

  if (error) {
    return { error: "Failed to update selection." };
  }

  return { success: selected ? "Marked selected." : "Unmarked selected." };
}
