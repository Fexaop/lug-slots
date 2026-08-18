/**
 * Public app constants (anon key is safe in the browser).
 * Protect data with Supabase RLS + staff roles — not by hiding this.
 * After changing these for a new project, run `pnpm db:setup`.
 */
export const SUPABASE_URL = "https://udursxosurnyowssacft.supabase.co";

export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkdXJzeG9zdXJueW93c3NhY2Z0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwNDQxMTQsImV4cCI6MjEwMjYyMDExNH0.IqmDqaJOG_xuqJ3jRlzeBvCpf6prchx1IIsvA37q_u8";

/** Production origin for this admin app */
export const SITE_URL = "https://booking.lugvitc.tech";

/** Path prefix for project Pages (empty for custom domain root). */
export const BASE_PATH = "";

export type AppConfig = {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SITE_URL: string;
  BASE_PATH: string;
};

export function getConfig(): AppConfig {
  return {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    SITE_URL,
    BASE_PATH,
  };
}
