"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { safeNextPath } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase/client";
import { getStaffRole } from "@/lib/admin-role";
import { ensureOwnUserRow } from "@/lib/actions/users";
import { Loader2 } from "lucide-react";

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));
  const error = searchParams.get("error");
  const message = searchParams.get("message");
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user && (await getStaffRole(supabase, user))) {
        if (!cancelled) router.replace(next.endsWith("/") ? next : `${next}/`);
        return;
      }
      if (user) await ensureOwnUserRow();
      if (!cancelled) setChecking(false);
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, [router, next]);

  let banner: string | null = null;
  if (error === "unauthorized") {
    banner =
      "Signed in, but this account is not admin or panelist. Ask an admin to promote you from Users, or run pnpm db:setup --admin your@email.";
  } else if (error === "config") {
    banner =
      "Supabase client failed to initialize. Check lib/config.ts constants.";
  } else if (error === "auth") {
    banner = message
      ? `Sign-in failed: ${message}`
      : "Sign-in failed. Try Google again.";
  }

  if (checking) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            LUG
          </p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
            Interview Admin
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with Google. Admin or panelist access required.
          </p>
        </div>

        {banner ? <Alert variant="destructive">{banner}</Alert> : null}

        <Card className="border-border/80 bg-card/80 shadow-2xl shadow-black/50 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Welcome back</CardTitle>
            <CardDescription>
              Use your Google account to continue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm next={next} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center py-24">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <LoginInner />
    </Suspense>
  );
}
