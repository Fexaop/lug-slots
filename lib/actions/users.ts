import { createClient } from "@/lib/supabase/client";
import type { AssignableRole } from "@/lib/roles";
import type { AppUser } from "@/lib/types/database";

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

export async function setUserRole(
  userId: string,
  role: AssignableRole,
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

  return { user: data ?? undefined };
}

/** Ensure the signed-in person has a public.users row so an admin can promote them. */
export async function ensureOwnUserRow(): Promise<void> {
  const supabase = createClient();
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
