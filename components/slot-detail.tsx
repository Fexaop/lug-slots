"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  fetchSlotWithApplicants,
  type SlotWithMeta,
} from "@/lib/data/interview";
import type { Applicant } from "@/lib/types/database";
import { isSlotOpenNow } from "@/lib/slot-time";
import { ApplicantCard } from "@/components/applicant-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";

export function SlotDetail({ slotId }: { slotId: number }) {
  const [detail, setDetail] = useState<SlotWithMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const data = await fetchSlotWithApplicants(supabase, slotId);
      if (!data) {
        setError("Slot not found.");
        setDetail(null);
      } else {
        setDetail(data);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load slot.");
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [slotId]);

  useEffect(() => {
    void load();
  }, [load]);

  function handleApplicantUpdated(id: number, patch: Partial<Applicant>) {
    setDetail((prev) => {
      if (!prev) return prev;
      const applicants = prev.applicants.map((a) =>
        a.id === id ? { ...a, ...patch } : a,
      );
      return {
        ...prev,
        applicants,
        selected_count: applicants.filter((a) => a.selected).length,
        shortlisted_count: applicants.filter((a) => a.shortlisted).length,
      };
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading slot…
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Alert variant="destructive">{error ?? "Slot not found."}</Alert>
      </div>
    );
  }

  const live = detail.parsed ? isSlotOpenNow(detail.parsed) : false;
  const seatsLeft = Math.max(0, detail.capacity - detail.applicants.length);

  return (
    <div className="space-y-8">
      <BackLink />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {detail.timing}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {detail.dep} · {detail.applicants.length} booked · {seatsLeft} seats
            left · {detail.shortlisted_count} shortlisted ·{" "}
            {detail.selected_count} selected
          </p>
        </div>
        {live ? <Badge variant="success">Open now</Badge> : null}
      </div>

      {detail.applicants.length === 0 ? (
        <Card className="bg-card/70">
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">
              No applicants booked in this slot.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {detail.applicants.map((a) => (
            <ApplicantCard
              key={a.id}
              applicant={a}
              slotLabel={detail.timing}
              onUpdated={handleApplicantUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Interview board
    </Link>
  );
}
