import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import { isStaffRole, type StaffRole } from "@/lib/roles";

type Client = SupabaseClient<Database>;

/**
 * Resolve staff role via SECURITY DEFINER RPCs.
 *
 * Do NOT SELECT public.users here for auth gates: when RLS is on, that
 * SELECT can fail even for a valid staff user if policies/grants are wrong.
 */
export async function getStaffRole(
  supabase: Client,
  user: User | null | undefined,
): Promise<StaffRole | null> {
  if (!user) return null;

  const { data: role, error: roleError } =
    await supabase.rpc("current_user_role");
  if (!roleError && isStaffRole(role)) return role;

  const { data: admin, error: adminError } = await supabase.rpc("is_admin");
  if (!adminError && admin === true) return "admin";

  const { data: staff, error: staffError } = await supabase.rpc("is_staff");
  if (!staffError && staff === true) return "panelist";

  // Own row (works with older users_select_own even before new RPCs exist)
  const { data: row } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (isStaffRole(row?.role)) return row.role;

  // Old projects that only have is_panelist()
  const { data: panelist, error: panelistError } =
    await supabase.rpc("is_panelist");
  if (!panelistError && panelist === true) return "panelist";

  if (roleError) {
    console.error("[auth] current_user_role RPC failed:", roleError.message);
  }
  return null;
}

export async function userIsStaff(
  supabase: Client,
  user: User | null | undefined,
): Promise<boolean> {
  return (await getStaffRole(supabase, user)) != null;
}

/** @deprecated use getStaffRole / userIsStaff */
export async function userIsPanelist(
  supabase: Client,
  user: User | null | undefined,
): Promise<boolean> {
  return userIsStaff(supabase, user);
}

/** @deprecated use getStaffRole */
export async function userIsAdmin(
  supabase: Client,
  user: User | null | undefined,
): Promise<boolean> {
  return (await getStaffRole(supabase, user)) === "admin";
}
