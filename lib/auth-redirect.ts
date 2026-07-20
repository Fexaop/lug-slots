import { BASE_PATH, SITE_URL } from "@/lib/config";

/** Safe post-login path: only allow same-app /admin routes. */
export function safeNextPath(next: string | null | undefined): string {
  if (next && next.startsWith("/admin") && !next.startsWith("//")) {
    return next;
  }
  return "/admin";
}

/**
 * Origin for THIS app.
 * Prefer live browser origin (localhost + booking.lugvitc.tech).
 * Fallback: hardcoded SITE_URL.
 */
export function appOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return SITE_URL;
}

/**
 * OAuth callback URL for Google sign-in.
 * Allowlist under Supabase Redirect URLs, e.g.:
 *   https://booking.lugvitc.tech/**
 */
export function authCallbackUrl(next: string = "/admin"): string {
  const base = BASE_PATH.replace(/\/$/, "");
  const url = new URL(`${base}/auth/callback/`, `${appOrigin()}/`);
  url.searchParams.set("next", safeNextPath(next));
  return url.toString();
}
