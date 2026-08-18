/**
 * Public app constants (anon key is safe in the browser).
 * Protect data with Supabase RLS + staff roles — not by hiding this.
 * After changing these for a new project, run `pnpm db:setup`.
 */
export const SUPABASE_URL = "https://thvwhbunursjkjbmzvsj.supabase.co";

export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRodndoYnVudXJzamtqYm16dnNqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwOTExNDgsImV4cCI6MjA5OTY2NzE0OH0.JmQks59kF0rH_vOQbVj2egaRN-XQLQwj5FZeeyrR3eg";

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
