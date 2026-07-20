import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";

/**
 * Panelist check via SECURITY DEFINER RPC only.
 *
 * Do NOT SELECT public.users here for auth gates: when RLS is on, that
 * SELECT can fail even for a valid panelist if policies/grants are wrong.
 * is_panelist() reads public.users as the function owner and bypasses RLS.
 *
 * Run supabase/fix_users_rls.sql if this returns false while you are a panelist.
 */
export async function userIsPanelist(
  supabase: SupabaseClient<Database>,
  user: User | null | undefined,
): Promise<boolean> {
  if (!user) return false;

  const { data, error } = await supabase.rpc("is_panelist");

  if (error) {
    console.error("[auth] is_panelist RPC failed:", error.message);
    return false;
  }

  return data === true;
}

/** @deprecated use userIsPanelist */
export async function userIsAdmin(
  supabase: SupabaseClient<Database>,
  user: User | null | undefined,
): Promise<boolean> {
  return userIsPanelist(supabase, user);
}
