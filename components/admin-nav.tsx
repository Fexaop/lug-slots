"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { logout } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useStaffAuthOptional } from "@/components/require-admin";
import { canManageUsers } from "@/lib/roles";
import { cn } from "@/lib/utils";

export function AdminNav({ email }: { email: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const auth = useStaffAuthOptional();
  const [pending, setPending] = useState(false);
  const admin = canManageUsers(auth?.role);

  async function onSignOut() {
    setPending(true);
    await logout();
    router.replace("/login/");
    router.refresh();
  }

  const links = [
    { href: "/admin/", label: "Board", match: (p: string) => p === "/admin/" || p === "/admin" },
    ...(admin
      ? [
          {
            href: "/admin/users/",
            label: "Users",
            match: (p: string) => p.startsWith("/admin/users"),
          },
        ]
      : []),
    {
      href: "/admin/setup/",
      label: "How to use",
      match: (p: string) => p.startsWith("/admin/setup"),
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-black/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/admin/"
            className="text-sm font-semibold tracking-tight text-foreground"
          >
            LUG Interview Admin
          </Link>
          <nav className="flex items-center gap-3 text-sm text-muted-foreground sm:gap-4">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "transition hover:text-foreground",
                  link.match(pathname) && "text-foreground",
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {auth?.role ? (
            <Badge variant={auth.role === "admin" ? "success" : "info"}>
              {auth.role}
            </Badge>
          ) : null}
          <span className="hidden max-w-[220px] truncate text-xs text-muted-foreground sm:inline">
            {email}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => void onSignOut()}
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </div>
    </header>
  );
}
