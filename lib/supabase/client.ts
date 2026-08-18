import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/config";

type BrowserClient = ReturnType<typeof createSupabaseClient<Database>>;

let browserClient: BrowserClient | null = null;

/**
 * Browser Supabase client for the static export.
 *
 * Do not use @supabase/ssr cookie storage here: there is no server, and
 * cookie PKCE often fails after Google returns (especially on /login/ →
 * /auth/callback/ with trailingSlash). localStorage keeps the verifier.
 */
export function createClient(): BrowserClient {
  if (typeof window === "undefined") {
    return createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        flowType: "pkce",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  if (browserClient) return browserClient;

  browserClient = createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storage: window.localStorage,
    },
  });

  return browserClient;
}
