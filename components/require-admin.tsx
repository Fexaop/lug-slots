"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { userIsPanelist } from "@/lib/admin-role";
import { Loader2 } from "lucide-react";

type State =
  | { status: "loading" }
  | { status: "ready"; user: User }
  | { status: "denied" };

/**
 * Client-side panelist gate (static export / GitHub Pages compatible).
 */
export function RequireAdmin({ children }: { children: (user: User) => ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    async function check() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (!user) {
        router.replace("/login/");
        return;
      }

      if (!(await userIsPanelist(supabase, user))) {
        await supabase.auth.signOut();
        if (!cancelled) {
          router.replace("/login/?error=unauthorized");
        }
        return;
      }

      if (!cancelled) setState({ status: "ready", user });
    }

    void check();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void check();
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [router]);

  if (state.status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Checking access…
        </div>
      </div>
    );
  }

  if (state.status !== "ready") return null;

  return <>{children(state.user)}</>;
}
