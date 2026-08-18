import { createClient } from "@/lib/supabase/client";
import { isStaffRole, type AssignableRole, type StaffRole } from "@/lib/roles";
import type { AppUser, StaffEmail } from "@/lib/types/database";

export async function fetchAppUsers(): Promise<{
  users: AppUser[];
  error?: string;
}> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, email, role, created_at")
    .order("email");

  if (error) {
    return { users: [], error: error.message };
  }

  return { users: data ?? [] };
}

export async function fetchStaffEmails(): Promise<{
  emails: StaffEmail[];
  error?: string;
}> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("staff_emails")
    .select("email, role, created_at, created_by")
    .order("email");

  if (error) {
    return {
      emails: [],
      error: /could not find the table|schema cache/i.test(error.message)
        ? "staff_emails table is missing. Run pnpm db:setup."
        : error.message,
    };
  }

  return { emails: data ?? [] };
}

async function syncStaffEmail(
  email: string | null | undefined,
  role: AssignableRole,
) {
  if (!email) return;
  const supabase = createClient();
  const normalized = email.trim().toLowerCase();
  if (isStaffRole(role)) {
    await supabase.from("staff_emails").upsert(
      { email: normalized, role },
      { onConflict: "email" },
    );
  } else {
    await supabase.from("staff_emails").delete().eq("email", normalized);
  }
}

export async function setUserRole(
  userId: string,
  role: AssignableRole,
  email?: string | null,
): Promise<{ error?: string; user?: AppUser }> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("users")
    .update({ role })
    .eq("id", userId)
    .select("id, email, role, created_at")
    .maybeSingle();

  if (error) {
    if (/only admins can change user roles/i.test(error.message)) {
      return { error: "Only admins can change user roles." };
    }
    return { error: error.message };
  }

  await syncStaffEmail(email ?? data?.email, role);
  return { user: data ?? undefined };
}

export async function assignStaffEmail(
  email: string,
  role: StaffRole,
): Promise<{ error?: string; entry?: StaffEmail }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) {
    return { error: "Enter a valid email." };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("staff_emails")
    .upsert(
      {
        email: normalized,
        role,
        created_by: user?.id ?? null,
      },
      { onConflict: "email" },
    )
    .select("email, role, created_at, created_by")
    .single();

  if (error) {
    return { error: error.message };
  }

  await supabase
    .from("users")
    .update({ role })
    .ilike("email", normalized);

  return { entry: data };
}

export async function removeStaffEmail(
  email: string,
): Promise<{ error?: string }> {
  const supabase = createClient();
  const normalized = email.trim().toLowerCase();
  const { error } = await supabase
    .from("staff_emails")
    .delete()
    .eq("email", normalized);

  if (error) {
    return { error: error.message };
  }

  await supabase
    .from("users")
    .update({ role: "user" })
    .ilike("email", normalized);

  return {};
}

/** Apply a pre-assigned staff_emails role, then ensure a public.users row. */
export async function ensureOwnUserRow(): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc("claim_staff_role");
  if (!error) return;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("users").insert({
    id: user.id,
    email: user.email ?? null,
    role: "user",
  });
}
