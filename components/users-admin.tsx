"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { fetchAppUsers, setUserRole } from "@/lib/actions/users";
import { useStaffAuth } from "@/components/require-admin";
import { ASSIGNABLE_ROLES, type AssignableRole } from "@/lib/roles";
import type { AppUser } from "@/lib/types/database";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export function UsersAdmin() {
  const { user } = useStaffAuth();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetchAppUsers();
      if (cancelled) return;
      setUsers(res.users);
      setError(res.error ?? null);
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter(
      (item) =>
        item.email?.toLowerCase().includes(term) ||
        item.role?.toLowerCase().includes(term),
    );
  }, [users, search]);

  function updateRole(target: AppUser, nextRole: AssignableRole) {
    if (target.role === nextRole) return;
    if (target.id === user.id && nextRole !== "admin") {
      setError("You cannot remove your own admin role.");
      return;
    }

    setSavingId(target.id);
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const res = await setUserRole(target.id, nextRole);
      if (res.error) {
        setError(res.error);
      } else {
        setUsers((prev) =>
          prev.map((item) =>
            item.id === target.id ? { ...item, role: nextRole } : item,
          ),
        );
        setMessage(`${target.email || target.id} is now ${nextRole}`);
      }
      setSavingId(null);
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          User roles
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Promote people to panelist or admin. Users appear after they sign in
          with Google once. Panelists can review the board and write notes; only
          admins can shortlist, select, or change roles.
        </p>
      </div>

      {error ? (
        <Alert variant="destructive">
          {error}{" "}
          <Link href="/admin/setup/" className="underline">
            If this is an RLS error, apply setup
          </Link>
        </Alert>
      ) : null}
      {message ? (
        <Alert>{message}</Alert>
      ) : null}

      <Card className="border-border/80 bg-card/70">
        <CardContent className="space-y-3 p-5">
          <Label htmlFor="user-search">Search</Label>
          <Input
            id="user-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Email or role…"
            className="bg-black/40"
          />
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading users…
        </div>
      ) : filtered.length === 0 ? (
        <Card className="bg-card/50">
          <CardContent className="p-5 text-sm text-muted-foreground">
            No users found.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <Card key={item.id} className="border-border/80 bg-card/70">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-foreground">
                      {item.email || item.id}
                    </p>
                    {item.id === user.id ? (
                      <Badge variant="warning">you</Badge>
                    ) : null}
                    <Badge
                      variant={
                        item.role === "admin"
                          ? "success"
                          : item.role === "panelist"
                            ? "info"
                            : "outline"
                      }
                    >
                      {item.role || "user"}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor={`role-${item.id}`}>
                    Role for {item.email || item.id}
                  </label>
                  <select
                    id={`role-${item.id}`}
                    value={
                      (ASSIGNABLE_ROLES as readonly string[]).includes(
                        item.role,
                      )
                        ? item.role
                        : "user"
                    }
                    disabled={pending && savingId === item.id}
                    onChange={(e) =>
                      updateRole(item, e.target.value as AssignableRole)
                    }
                    className="h-9 rounded-lg border border-input bg-black/40 px-3 text-sm text-foreground"
                  >
                    <option value="user">user</option>
                    <option value="panelist">panelist</option>
                    <option value="admin">admin</option>
                  </select>
                  {savingId === item.id ? (
                    <span className="text-xs text-muted-foreground">
                      Saving…
                    </span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
