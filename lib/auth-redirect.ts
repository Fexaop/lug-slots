import { BASE_PATH, SITE_URL } from "@/lib/config";

/** Safe post-login path: only allow same-app /admin routes. */
export function safeNextPath(next: string | null | undefined): string {
  if (next && next.startsWith("/admin") && !next.startsWith("//")) {
    return next;
  }
  return "/admin";
}

/**
 * Origin used for OAuth redirectTo.
 * Always use SITE_URL (booking.lugvitc.tech) in production so Supabase
 * never falls back to the shared project Site URL (join.lugvitc.tech).
 * Localhost uses the current origin for dev.
 */
export function appOrigin(): string {
  if (typeof window !== "undefined") {
    const { hostname, origin } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return origin;
    }
  }
  return SITE_URL;
}

/**
 * Exact Google OAuth callback URL sent as redirectTo.
 * This URL (or a matching wildcard) MUST be in Supabase Redirect URLs.
 */
export function authCallbackUrl(next: string = "/admin"): string {
  const base = BASE_PATH.replace(/\/$/, "");
  // trailingSlash: true — land on /auth/callback/ so Next does not
  // redirect and drop ?code= before we can exchange it.
  const url = new URL(`${base}/auth/callback/`, `${appOrigin()}/`);
  url.searchParams.set("next", safeNextPath(next));
  return url.toString();
}
