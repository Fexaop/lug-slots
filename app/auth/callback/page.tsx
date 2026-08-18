"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getStaffRole } from "@/lib/admin-role";
import { ensureOwnUserRow } from "@/lib/actions/users";
import { safeNextPath } from "@/lib/auth-redirect";
import { Loader2 } from "lucide-react";

/**
 * Client OAuth callback for static export / GitHub Pages.
 * Exchanges ?code= for a session, then gates staff access.
 */
function CallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState("Completing sign-in…");

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const code = searchParams.get("code");
      const next = safeNextPath(searchParams.get("next"));
      const nextPath = next.endsWith("/") ? next : `${next}/`;
      const supabase = createClient();

      if (code) {
        setStatus("Exchanging auth code…");
        const { data: existing } = await supabase.auth.getSession();
        if (!existing.session) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            if (!cancelled) {
              router.replace(
                `/login/?error=auth&message=${encodeURIComponent(error.message)}`,
              );
            }
            return;
          }
        }
      } else {
        // Already have session? or hash-based flow
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          if (!cancelled) {
            router.replace(
              `/login/?error=auth&message=${encodeURIComponent("Missing auth code")}`,
            );
          }
          return;
        }
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        if (!cancelled) router.replace("/login/?error=auth");
        return;
      }

      setStatus("Verifying staff access…");
      await ensureOwnUserRow();
      if (!(await getStaffRole(supabase, user))) {
        await supabase.auth.signOut();
        if (!cancelled) router.replace("/login/?error=unauthorized");
        return;
      }

      if (!cancelled) router.replace(nextPath);
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-24">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{status}</p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center py-24">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <CallbackInner />
    </Suspense>
  );
}
