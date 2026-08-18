"use client";

import { useState, useTransition } from "react";
import type { Applicant, Slot } from "@/lib/types/database";
import {
  setApplicantSelected,
  setApplicantShortlisted,
} from "@/lib/actions/applicants";
import { FormDataPanel, normalizeFormdata } from "@/lib/formdata";
import { ApplicantNotes } from "@/components/applicant-notes";
import { useStaffAuthOptional } from "@/components/require-admin";
import { canUpdateSelection } from "@/lib/roles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronDown, ChevronUp, Mail, Phone, Calendar } from "lucide-react";

function formatWhen(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ApplicantCard({
  applicant,
  slotLabel,
  onUpdated,
}: {
  applicant: Applicant;
  slotLabel?: string | null;
  onUpdated?: (id: number, patch: Partial<Applicant>) => void;
}) {
  const auth = useStaffAuthOptional();
  const canSelect = canUpdateSelection(auth?.role);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [local, setLocal] = useState(applicant);
  const hasFormdata = !!normalizeFormdata(local.formdata);

  function applyPatch(patch: Partial<Applicant>) {
    setLocal((prev) => ({ ...prev, ...patch }));
    onUpdated?.(local.id, patch);
  }

  function toggleSelected() {
    setError(null);
    const next = !local.selected;
    startTransition(async () => {
      const res = await setApplicantSelected(local.id, next);
      if (res.error) {
        setError(res.error);
        return;
      }
      applyPatch(
        res.applicant ?? {
          selected: next,
          selected_by: next ? (auth?.user.id ?? null) : null,
          selected_by_email: next ? (auth?.user.email ?? null) : null,
          selected_at: next ? new Date().toISOString() : null,
        },
      );
    });
  }

  function toggleShortlisted() {
    setError(null);
    const next = !local.shortlisted;
    startTransition(async () => {
      const res = await setApplicantShortlisted(local.id, next);
      if (res.error) {
        setError(res.error);
        return;
      }
      applyPatch(
        res.applicant ?? {
          shortlisted: next,
          shortlisted_by: next ? (auth?.user.id ?? null) : null,
          shortlisted_by_email: next ? (auth?.user.email ?? null) : null,
          shortlisted_at: next ? new Date().toISOString() : null,
        },
      );
    });
  }

  return (
    <Card className="overflow-hidden bg-card/80 backdrop-blur-sm transition hover:border-zinc-700">
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-medium text-foreground">
              {local.name}
            </h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {local.regno} · {local.dep}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {local.shortlisted ? (
              <Badge variant="info">Shortlisted</Badge>
            ) : null}
            {local.selected ? (
              <Badge variant="success">Selected</Badge>
            ) : (
              <Badge variant="outline">Pending</Badge>
            )}
          </div>
        </div>

        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2 text-muted-foreground">
            <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="break-all text-foreground/90">{local.email}</span>
          </div>
          <div className="flex items-start gap-2 text-muted-foreground">
            <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="text-foreground/90">{local.contact}</span>
          </div>
          {slotLabel ? (
            <div className="flex items-start gap-2 text-muted-foreground sm:col-span-2">
              <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="text-foreground/90">{slotLabel}</span>
            </div>
          ) : null}
        </div>

        {(local.shortlisted_by_email || local.selected_by_email) && (
          <div className="space-y-0.5 text-[11px] text-muted-foreground">
            {local.shortlisted && local.shortlisted_by_email ? (
              <p>
                Shortlisted by {local.shortlisted_by_email}
                {local.shortlisted_at
                  ? ` · ${formatWhen(local.shortlisted_at)}`
                  : ""}
              </p>
            ) : null}
            {local.selected && local.selected_by_email ? (
              <p>
                Selected by {local.selected_by_email}
                {local.selected_at ? ` · ${formatWhen(local.selected_at)}` : ""}
              </p>
            ) : null}
          </div>
        )}

        {hasFormdata ? (
          <div>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition hover:text-foreground"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? (
                <>
                  Hide details <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  Show details <ChevronDown className="h-3 w-3" />
                </>
              )}
            </button>
            {expanded ? <FormDataPanel formdata={local.formdata} /> : null}
          </div>
        ) : null}

        {canSelect ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant={local.shortlisted ? "secondary" : "outline"}
              size="sm"
              disabled={pending}
              onClick={toggleShortlisted}
            >
              {local.shortlisted ? "Unshortlist" : "Shortlist"}
            </Button>
            <Button
              type="button"
              variant={local.selected ? "secondary" : "default"}
              size="sm"
              disabled={pending}
              onClick={toggleSelected}
            >
              {local.selected ? "Unselect" : "Mark selected"}
            </Button>
          </div>
        ) : (
          <p className="border-t border-border pt-3 text-xs text-muted-foreground">
            Selected and shortlisted are visible here. Only admins can change
            them.
          </p>
        )}

        <div className="space-y-2 border-t border-border pt-3">
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition hover:text-foreground"
            onClick={() => setNotesOpen((v) => !v)}
          >
            {notesOpen ? (
              <>
                Hide notes <ChevronUp className="h-3 w-3" />
              </>
            ) : (
              <>
                Notes <ChevronDown className="h-3 w-3" />
              </>
            )}
          </button>
          {notesOpen ? <ApplicantNotes applicantId={local.id} /> : null}
        </div>

        {error ? <p className="text-xs text-red-400">{error}</p> : null}
      </CardContent>
    </Card>
  );
}

export function slotLabelFor(
  applicant: Applicant,
  slotById: Record<number, Slot>,
): string | null {
  if (applicant.slot == null) return "No slot";
  const s = slotById[applicant.slot];
  return s ? s.timing : `Slot #${applicant.slot}`;
}
