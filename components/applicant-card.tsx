"use client";

import { useState, useTransition } from "react";
import type { Applicant, Slot } from "@/lib/types/database";
import { setApplicantSelected } from "@/lib/actions/applicants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronDown, ChevronUp, Mail, Phone, Calendar } from "lucide-react";

function formdataPreview(formdata: Applicant["formdata"]) {
  if (!formdata || typeof formdata !== "object" || Array.isArray(formdata)) {
    return null;
  }
  const entries = Object.entries(formdata as Record<string, unknown>).slice(
    0,
    8,
  );
  if (entries.length === 0) return null;
  return entries;
}

export function ApplicantCard({
  applicant,
  slotLabel,
  onUpdated,
}: {
  applicant: Applicant;
  slotLabel?: string | null;
  onUpdated?: (id: number, selected: boolean) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState(!!applicant.selected);
  const fields = formdataPreview(applicant.formdata);

  function toggleSelected() {
    setError(null);
    const next = !selected;
    startTransition(async () => {
      const res = await setApplicantSelected(applicant.id, next);
      if (res.error) {
        setError(res.error);
        return;
      }
      setSelected(next);
      onUpdated?.(applicant.id, next);
    });
  }

  return (
    <Card className="overflow-hidden bg-card/80 backdrop-blur-sm transition hover:border-zinc-700">
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-medium text-foreground">
              {applicant.name}
            </h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {applicant.regno} · {applicant.dep}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {applicant.shortlisted ? (
              <Badge variant="info">Shortlisted</Badge>
            ) : null}
            {selected ? (
              <Badge variant="success">Selected</Badge>
            ) : (
              <Badge variant="outline">Pending</Badge>
            )}
          </div>
        </div>

        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2 text-muted-foreground">
            <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="break-all text-foreground/90">
              {applicant.email}
            </span>
          </div>
          <div className="flex items-start gap-2 text-muted-foreground">
            <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="text-foreground/90">{applicant.contact}</span>
          </div>
          {slotLabel ? (
            <div className="flex items-start gap-2 text-muted-foreground sm:col-span-2">
              <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="text-foreground/90">{slotLabel}</span>
            </div>
          ) : null}
        </div>

        {fields ? (
          <div>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition hover:text-foreground"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? (
                <>
                  Hide form data <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  Show form data <ChevronDown className="h-3 w-3" />
                </>
              )}
            </button>
            {expanded ? (
              <dl className="mt-2 space-y-1.5 rounded-lg border border-border bg-black/50 p-3 text-xs">
                {fields.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-3 gap-2">
                    <dt className="font-medium text-muted-foreground">{k}</dt>
                    <dd className="col-span-2 break-words text-foreground/90">
                      {typeof v === "object" ? JSON.stringify(v) : String(v)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant={selected ? "secondary" : "default"}
            size="sm"
            disabled={pending}
            onClick={toggleSelected}
          >
            {selected ? "Unselect" : "Mark selected"}
          </Button>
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
