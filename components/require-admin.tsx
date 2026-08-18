"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { getStaffRole } from "@/lib/admin-role";
import { ensureOwnUserRow } from "@/lib/actions/users";
import type { StaffRole } from "@/lib/roles";
import { Loader2 } from "lucide-react";

export type StaffAuth = {
  user: User;
  role: StaffRole;
};

const StaffAuthContext = createContext<StaffAuth | null>(null);

export function useStaffAuth(): StaffAuth {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error("useStaffAuth must be used within RequireAdmin");
  }
  return ctx;
}

export function useStaffAuthOptional(): StaffAuth | null {
  return useContext(StaffAuthContext);
}

type State =
  | { status: "loading" }
  | { status: "ready"; auth: StaffAuth }
  | { status: "denied" };

/**
 * Client-side staff gate (static export / GitHub Pages compatible).
 * Admins and panelists may enter. Selection/shortlist stays admin-only.
 */
export function RequireAdmin({
  children,
  requireAdmin = false,
}: {
  children: (auth: StaffAuth) => ReactNode;
  requireAdmin?: boolean;
}) {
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

      const role = await getStaffRole(supabase, user);
      if (!role || (requireAdmin && role !== "admin")) {
        if (!role) {
          await ensureOwnUserRow();
          await supabase.auth.signOut();
        }
        if (!cancelled) {
          router.replace(
            role
              ? "/admin/?error=admin-only"
              : "/login/?error=unauthorized",
          );
        }
        return;
      }

      if (!cancelled) setState({ status: "ready", auth: { user, role } });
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
  }, [router, requireAdmin]);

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

  return (
    <StaffAuthContext.Provider value={state.auth}>
      {children(state.auth)}
    </StaffAuthContext.Provider>
  );
}
