"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  fetchInterviewBoard,
  type InterviewBoardData,
} from "@/lib/data/interview";
import { InterviewBoard } from "@/components/interview-board";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { checkSchemaStatus } from "@/lib/schema-status";
import Link from "next/link";

export function AdminDashboard() {
  const [data, setData] = useState<InterviewBoardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [schemaMessage, setSchemaMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const supabase = createClient();
        const [board, schema] = await Promise.all([
          fetchInterviewBoard(supabase),
          checkSchemaStatus(),
        ]);
        if (!cancelled) {
          setData(board);
          setSchemaMessage(schema.message);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load data");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading board…
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="bg-card/70">
        <CardContent className="space-y-3 p-5">
          <Alert variant="destructive">{error ?? "Failed to load data"}</Alert>
          <p className="text-sm text-muted-foreground">
            Check RLS: staff need SELECT on{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
              applicants
            </code>{" "}
            and{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">slots</code>
            .
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {schemaMessage ? (
        <Alert variant="destructive">
          {schemaMessage}{" "}
          <Link href="/admin/setup/" className="underline">
            Open setup
          </Link>
        </Alert>
      ) : null}
      <InterviewBoard
        slots={data.slots}
        applicants={data.applicants}
        slotById={data.slotById}
      />
    </div>
  );
}
