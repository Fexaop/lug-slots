import type { SupabaseClient } from "@supabase/supabase-js";
import {
  APPLICANT_COLUMNS,
  type Applicant,
  type Database,
  type Slot,
} from "@/lib/types/database";
import {
  compareSlotStart,
  parseSlotTiming,
  type ParsedSlotTiming,
} from "@/lib/slot-time";

const APPLICANT_COLUMNS_LEGACY =
  "id, created_at, name, email, regno, contact, dep, formdata, selected, shortlisted, slot";

export type SlotWithMeta = Slot & {
  parsed: ParsedSlotTiming | null;
  applicants: Applicant[];
  selected_count: number;
  shortlisted_count: number;
};

export type InterviewBoardData = {
  slots: SlotWithMeta[];
  /** All applicants (including no slot) for global search */
  applicants: Applicant[];
  slotById: Record<number, Slot>;
};

type Client = SupabaseClient<Database>;

async function selectApplicants(supabase: Client, slotId?: number) {
  const query = supabase
    .from("applicants")
    .select(APPLICANT_COLUMNS)
    .order("id", { ascending: true });
  const scoped = slotId == null ? query : query.eq("slot", slotId);
  const first = await scoped;
  if (!first.error) return first;

  const missingColumns =
    /column|does not exist|schema cache/i.test(first.error.message);
  if (!missingColumns) return first;

  const fallback = supabase
    .from("applicants")
    .select(APPLICANT_COLUMNS_LEGACY)
    .order("id", { ascending: true });
  return slotId == null ? fallback : fallback.eq("slot", slotId);
}

function withAttributionDefaults(rows: Applicant[] | null): Applicant[] {
  return (rows ?? []).map((row) => ({
    ...row,
    shortlisted_by: row.shortlisted_by ?? null,
    shortlisted_by_email: row.shortlisted_by_email ?? null,
    shortlisted_at: row.shortlisted_at ?? null,
    selected_by: row.selected_by ?? null,
    selected_by_email: row.selected_by_email ?? null,
    selected_at: row.selected_at ?? null,
  }));
}

/** Fetch every applicant + every slot once for the interview board. */
export async function fetchInterviewBoard(
  supabase: Client,
): Promise<InterviewBoardData> {
  const [slotsRes, applicantsRes] = await Promise.all([
    supabase.from("slots").select("id, dep, timing, capacity"),
    selectApplicants(supabase),
  ]);

  if (slotsRes.error) throw new Error(slotsRes.error.message);
  if (applicantsRes.error) throw new Error(applicantsRes.error.message);

  const applicants = withAttributionDefaults(
    (applicantsRes.data ?? []) as Applicant[],
  );
  const rawSlots = slotsRes.data ?? [];

  const bySlot = new Map<number, Applicant[]>();
  for (const a of applicants) {
    if (a.slot == null) continue;
    const list = bySlot.get(a.slot) ?? [];
    list.push(a);
    bySlot.set(a.slot, list);
  }

  const slots: SlotWithMeta[] = rawSlots
    .map((slot) => {
      const list = bySlot.get(slot.id) ?? [];
      return {
        ...slot,
        parsed: parseSlotTiming(slot.timing),
        applicants: list,
        selected_count: list.filter((a) => a.selected).length,
        shortlisted_count: list.filter((a) => a.shortlisted).length,
      };
    })
    .sort((a, b) => compareSlotStart(a.parsed, b.parsed));

  const slotById: Record<number, Slot> = {};
  for (const s of rawSlots) slotById[s.id] = s;

  return { slots, applicants, slotById };
}

export async function fetchSlotWithApplicants(
  supabase: Client,
  slotId: number,
): Promise<SlotWithMeta | null> {
  const { data: slot, error: slotError } = await supabase
    .from("slots")
    .select("id, dep, timing, capacity")
    .eq("id", slotId)
    .maybeSingle();

  if (slotError || !slot) return null;

  const { data: applicants, error: appError } = await selectApplicants(
    supabase,
    slotId,
  );

  if (appError) throw new Error(appError.message);

  const list = withAttributionDefaults((applicants ?? []) as Applicant[]);
  return {
    ...slot,
    parsed: parseSlotTiming(slot.timing),
    applicants: list,
    selected_count: list.filter((a) => a.selected).length,
    shortlisted_count: list.filter((a) => a.shortlisted).length,
  };
}
