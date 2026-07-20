import type { SupabaseClient } from "@supabase/supabase-js";
import type { Applicant, Database, Slot } from "@/lib/types/database";
import {
  compareSlotStart,
  parseSlotTiming,
  type ParsedSlotTiming,
} from "@/lib/slot-time";

export type SlotWithMeta = Slot & {
  parsed: ParsedSlotTiming | null;
  applicants: Applicant[];
  selected_count: number;
};

export type InterviewBoardData = {
  slots: SlotWithMeta[];
  /** All applicants (including no slot) for global search */
  applicants: Applicant[];
  slotById: Record<number, Slot>;
};

type Client = SupabaseClient<Database>;

/** Fetch every applicant + every slot once for the interview board. */
export async function fetchInterviewBoard(
  supabase: Client,
): Promise<InterviewBoardData> {
  const [slotsRes, applicantsRes] = await Promise.all([
    supabase.from("slots").select("id, dep, timing, capacity"),
    supabase
      .from("applicants")
      .select(
        "id, created_at, name, email, regno, contact, dep, formdata, selected, shortlisted, slot",
      )
      .order("id", { ascending: true }),
  ]);

  if (slotsRes.error) throw new Error(slotsRes.error.message);
  if (applicantsRes.error) throw new Error(applicantsRes.error.message);

  const applicants = applicantsRes.data ?? [];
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

  const { data: applicants, error: appError } = await supabase
    .from("applicants")
    .select(
      "id, created_at, name, email, regno, contact, dep, formdata, selected, shortlisted, slot",
    )
    .eq("slot", slotId)
    .order("id", { ascending: true });

  if (appError) throw new Error(appError.message);

  const list = applicants ?? [];
  return {
    ...slot,
    parsed: parseSlotTiming(slot.timing),
    applicants: list,
    selected_count: list.filter((a) => a.selected).length,
  };
}
