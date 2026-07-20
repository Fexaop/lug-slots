/** Safe post-login path: only allow same-app /admin routes. */
export function safeNextPath(next: string | null | undefined): string {
  if (next && next.startsWith("/admin") && !next.startsWith("//")) {
    return next;
  }
  return "/admin";
}

/**
 * Origin for THIS app only.
 * Set NEXT_PUBLIC_SITE_URL for production (e.g. GitHub Pages URL).
 * Site URL in Supabase can stay join.lugvitc.tech for the other app —
 * this admin app must be listed under Redirect URLs.
 */
export function appOrigin(): string {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  return "http://localhost:3000";
}

/**
 * OAuth callback URL for Google sign-in.
 * With static export / GitHub Pages this is a client page, not a route handler.
 */
export function authCallbackUrl(next: string = "/admin"): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") ?? "";
  const url = new URL(`${base}/auth/callback/`, `${appOrigin()}/`);
  url.searchParams.set("next", safeNextPath(next));
  return url.toString();
}
