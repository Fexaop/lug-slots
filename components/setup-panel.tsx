"use client";

import { useEffect, useState } from "react";
import { checkSchemaStatus, type SchemaStatus } from "@/lib/schema-status";
import { useStaffAuth } from "@/components/require-admin";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

function StatusLine({
  ok,
  label,
  detail,
}: {
  ok?: boolean;
  label: string;
  detail?: string | null;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-2 last:border-0">
      <div>
        <p className="text-sm text-foreground">{label}</p>
        {detail ? (
          <p className="text-xs text-muted-foreground">{detail}</p>
        ) : null}
      </div>
      <span className={ok ? "text-emerald-400" : "text-amber-400"}>
        {ok ? "Ready" : "Needs setup"}
      </span>
    </div>
  );
}

export function SetupPanel() {
  const { user } = useStaffAuth();
  const [status, setStatus] = useState<SchemaStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const next = await checkSchemaStatus();
      if (!cancelled) {
        setStatus(next);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const command = `pnpm db:setup --admin ${user.email || "you@example.com"}`;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          How to use
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          This board shares the same Supabase project as{" "}
          <a
            href="https://github.com/lugvitc/recruitments"
            className="text-sky-400 underline decoration-sky-400/40 underline-offset-2 hover:text-sky-300"
            target="_blank"
            rel="noreferrer"
          >
            lugvitc/recruitments
          </a>
          . Applicants apply and book slots there. Staff use this site for
          interviews, notes, shortlist, and select.
        </p>
      </div>

      <Card className="border-border/80 bg-card/70">
        <CardContent className="space-y-3 p-5 text-sm text-muted-foreground">
          <h2 className="text-sm font-semibold text-foreground">Steps</h2>
          <p>
            Full write-up:{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
              docs/SETUP.md
            </code>{" "}
            in this repo.
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Install and run locally:{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
                pnpm install
              </code>{" "}
              then{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
                pnpm dev
              </code>
              .
            </li>
            <li>
              Apply schema + RLS once (never drops recruitments tables):
              <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-black/50 p-3 text-xs text-foreground">
                {`# .env
DATABASE_URL=postgresql://postgres:PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres

${command}`}
              </pre>
              Or paste{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
                supabase/schema.sql
              </code>{" "}
              into the Supabase SQL editor.
            </li>
            <li>Sign in here with Google (same project as recruitments).</li>
            <li>
              An admin opens <strong className="text-foreground">Users</strong>{" "}
              and adds emails as <em>panelist</em> or <em>admin</em> — they do
              not need to have signed in yet.
            </li>
            <li>
              Both roles open the board, see selected/shortlisted, and write
              notes. Only admins can shortlist or select.
            </li>
            <li>
              Applicants keep using recruitments to apply, read their own
              application, and book a slot via{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
                bookslot
              </code>
              .
            </li>
          </ol>
        </CardContent>
      </Card>

      <Card className="border-border/80 bg-card/70">
        <CardContent className="space-y-2 p-5">
          <h2 className="text-sm font-semibold text-foreground">
            Current status
          </h2>
          {loading || !status ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking…
            </p>
          ) : (
            <>
              {status.message ? (
                <Alert variant="destructive">{status.message}</Alert>
              ) : (
                <Alert>Schema looks ready.</Alert>
              )}
              <StatusLine
                ok={status.staffRpc && status.adminRpc}
                label="Role helpers (is_staff / is_admin)"
              />
              <StatusLine ok={status.usersReadable} label="Users policies" />
              <StatusLine
                ok={status.attributionColumns}
                label="Who shortlisted / who selected columns"
              />
              <StatusLine ok={status.notesTable} label="Notes table" />
              <StatusLine
                ok={status.staffEmailsTable}
                label="Pre-assigned staff emails"
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
