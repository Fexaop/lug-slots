"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { SlotDetail } from "@/components/slot-detail";
import { Alert } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import Link from "next/link";

function SlotPageInner() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const slotId = idParam ? Number(idParam) : NaN;

  if (!Number.isInteger(slotId) || slotId < 1) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Interview board
        </Link>
        <Alert variant="destructive">
          Missing or invalid slot id. Open a slot from the board.
        </Alert>
      </div>
    );
  }

  return <SlotDetail slotId={slotId} />;
}

export default function SlotPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
      }
    >
      <SlotPageInner />
    </Suspense>
  );
}
