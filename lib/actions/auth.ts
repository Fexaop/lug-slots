import { createClient } from "@/lib/supabase/client";

/** Client-side sign out. */
export async function logout() {
  const supabase = createClient();
  await supabase.auth.signOut();
}
