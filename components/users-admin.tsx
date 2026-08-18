"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  assignStaffEmail,
  fetchAppUsers,
  fetchStaffEmails,
  removeStaffEmail,
  setUserRole,
} from "@/lib/actions/users";
import { useStaffAuth } from "@/components/require-admin";
import { ASSIGNABLE_ROLES, type AssignableRole, type StaffRole } from "@/lib/roles";
import type { AppUser, StaffEmail } from "@/lib/types/database";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

type Listed = {
  key: string;
  email: string;
  role: string;
  userId?: string;
  signedIn: boolean;
};

export function UsersAdmin() {
  const { user } = useStaffAuth();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [staffEmails, setStaffEmails] = useState<StaffEmail[]>([]);
  const [search, setSearch] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<StaffRole>("panelist");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function load() {
    const [usersRes, staffRes] = await Promise.all([
      fetchAppUsers(),
      fetchStaffEmails(),
    ]);
    setUsers(usersRes.users);
    setStaffEmails(staffRes.emails);
    setError(usersRes.error ?? staffRes.error ?? null);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const listed = useMemo(() => {
    const byEmail = new Map<string, Listed>();

    for (const item of users) {
      const email = (item.email ?? "").trim().toLowerCase();
      const key = email || item.id;
      byEmail.set(key, {
        key,
        email: item.email || item.id,
        role: item.role || "user",
        userId: item.id,
        signedIn: true,
      });
    }

    for (const item of staffEmails) {
      const email = item.email.trim().toLowerCase();
      const existing = byEmail.get(email);
      if (existing) {
        existing.role = item.role;
        continue;
      }
      byEmail.set(email, {
        key: email,
        email,
        role: item.role,
        signedIn: false,
      });
    }

    const rows = [...byEmail.values()];
    const term = search.trim().toLowerCase();
    if (!term) return rows.sort((a, b) => a.email.localeCompare(b.email));
    return rows
      .filter(
        (item) =>
          item.email.toLowerCase().includes(term) ||
          item.role.toLowerCase().includes(term),
      )
      .sort((a, b) => a.email.localeCompare(b.email));
  }, [users, staffEmails, search]);

  function addEmail() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const res = await assignStaffEmail(newEmail, newRole);
      if (res.error) {
        setError(res.error);
        return;
      }
      setMessage(
        `${newEmail.trim().toLowerCase()} will be ${newRole} on first sign-in.`,
      );
      setNewEmail("");
      await load();
    });
  }

  function updateRole(target: Listed, nextRole: AssignableRole) {
    if (target.role === nextRole) return;
    if (target.userId === user.id && nextRole !== "admin") {
      setError("You cannot remove your own admin role.");
      return;
    }

    setSavingId(target.key);
    setMessage(null);
    setError(null);
    startTransition(async () => {
      if (target.userId) {
        const res = await setUserRole(target.userId, nextRole, target.email);
        if (res.error) {
          setError(res.error);
          setSavingId(null);
          return;
        }
      } else if (isStaffRoleLike(nextRole)) {
        const res = await assignStaffEmail(target.email, nextRole);
        if (res.error) {
          setError(res.error);
          setSavingId(null);
          return;
        }
      } else {
        const res = await removeStaffEmail(target.email);
        if (res.error) {
          setError(res.error);
          setSavingId(null);
          return;
        }
      }
      setMessage(`${target.email} is now ${nextRole}`);
      setSavingId(null);
      await load();
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          User roles
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Add an email as admin or panelist before they sign in. When they
          sign in with that Google account, they get the role immediately.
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
      {message ? <Alert>{message}</Alert> : null}

      <Card className="border-border/80 bg-card/70">
        <CardContent className="space-y-3 p-5">
          <Label>Grant access by email</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="name@gmail.com"
              className="bg-black/40"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as StaffRole)}
              className="h-10 rounded-lg border border-input bg-black/40 px-3 text-sm text-foreground"
            >
              <option value="panelist">panelist</option>
              <option value="admin">admin</option>
            </select>
            <Button
              type="button"
              disabled={pending || !newEmail.trim()}
              onClick={addEmail}
            >
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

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
      ) : listed.length === 0 ? (
        <Card className="bg-card/50">
          <CardContent className="p-5 text-sm text-muted-foreground">
            No users or pre-assigned emails yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {listed.map((item) => (
            <Card key={item.key} className="border-border/80 bg-card/70">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-foreground">{item.email}</p>
                    {item.userId === user.id ? (
                      <Badge variant="warning">you</Badge>
                    ) : null}
                    {!item.signedIn ? (
                      <Badge variant="outline">not signed in yet</Badge>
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
                  <label className="sr-only" htmlFor={`role-${item.key}`}>
                    Role for {item.email}
                  </label>
                  <select
                    id={`role-${item.key}`}
                    value={
                      (ASSIGNABLE_ROLES as readonly string[]).includes(
                        item.role,
                      )
                        ? item.role
                        : "user"
                    }
                    disabled={pending && savingId === item.key}
                    onChange={(e) =>
                      updateRole(item, e.target.value as AssignableRole)
                    }
                    className="h-9 rounded-lg border border-input bg-black/40 px-3 text-sm text-foreground"
                  >
                    <option value="user">user</option>
                    <option value="panelist">panelist</option>
                    <option value="admin">admin</option>
                  </select>
                  {savingId === item.key ? (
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

function isStaffRoleLike(role: AssignableRole): role is StaffRole {
  return role === "admin" || role === "panelist";
}
