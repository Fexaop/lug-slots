"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import type { Applicant, Slot } from "@/lib/types/database";
import type { SlotWithMeta } from "@/lib/data/interview";
import {
  dayKeyFromDate,
  formatDayKey,
  isSlotOpenNow,
  isSlotUpcoming,
} from "@/lib/slot-time";
import {
  DEPARTMENTS,
  matchesDepartment,
  type DepartmentFilter,
} from "@/lib/departments";
import { ApplicantCard, slotLabelFor } from "@/components/applicant-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Search,
  CalendarDays,
  Radio,
  UserX,
  LayoutGrid,
  Users,
  CheckCircle2,
  ListChecks,
} from "lucide-react";

type Props = {
  slots: SlotWithMeta[];
  applicants: Applicant[];
  slotById: Record<number, Slot>;
};

/** Board view driven by the top stat buttons (+ default day board). */
type BoardView = "slots" | "booked" | "shortlisted" | "selected" | "no-slot";

function matchesSearch(
  a: Applicant,
  q: string,
  slotById: Record<number, Slot>,
) {
  if (!q) return true;
  const hay = [
    a.name,
    a.email,
    a.regno,
    a.contact,
    a.dep,
    a.slot != null ? slotById[a.slot]?.timing : "",
    a.slot != null ? String(a.slot) : "",
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

export function InterviewBoard({ slots, applicants, slotById }: Props) {
  const [query, setQuery] = useState("");
  const [depFilter, setDepFilter] = useState<DepartmentFilter>("all");
  const [boardView, setBoardView] = useState<BoardView>("slots");
  const [dayFilter, setDayFilter] = useState<string>(() =>
    dayKeyFromDate(new Date()),
  );
  const [now, setNow] = useState(() => new Date());
  const daySectionRef = useRef<HTMLElement | null>(null);
  const [localApplicants, setLocalApplicants] = useState(applicants);

  useEffect(() => {
    setLocalApplicants(applicants);
  }, [applicants]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const today = dayKeyFromDate(new Date());
    if (
      boardView === "slots" &&
      dayFilter === today &&
      daySectionRef.current
    ) {
      daySectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [dayFilter, boardView, slots.length]);

  const q = query.trim().toLowerCase();

  const filteredSlots = useMemo(
    () => slots.filter((s) => matchesDepartment(s.dep, depFilter)),
    [slots, depFilter],
  );

  const filteredApplicants = useMemo(
    () =>
      localApplicants.filter((a) => matchesDepartment(a.dep, depFilter)),
    [localApplicants, depFilter],
  );

  const noSlotApplicants = useMemo(
    () => filteredApplicants.filter((a) => a.slot == null),
    [filteredApplicants],
  );

  const bookedApplicants = useMemo(
    () => filteredApplicants.filter((a) => a.slot != null),
    [filteredApplicants],
  );

  const selectedApplicants = useMemo(
    () => filteredApplicants.filter((a) => a.selected),
    [filteredApplicants],
  );

  const shortlistedApplicants = useMemo(
    () => filteredApplicants.filter((a) => a.shortlisted),
    [filteredApplicants],
  );

  const dayKeys = useMemo(() => {
    const set = new Set<string>();
    for (const s of filteredSlots) {
      if (s.parsed) set.add(s.parsed.dayKey);
      else set.add("unknown");
    }
    return [...set].sort();
  }, [filteredSlots]);

  const todayKey = dayKeyFromDate(now);

  const allDayKeys = useMemo(() => {
    const keys = new Set(dayKeys);
    keys.add(todayKey);
    return [...keys].sort();
  }, [dayKeys, todayKey]);

  const openSlots = useMemo(
    () => filteredSlots.filter((s) => s.parsed && isSlotOpenNow(s.parsed, now)),
    [filteredSlots, now],
  );

  const upcomingToday = useMemo(
    () =>
      filteredSlots.filter(
        (s) =>
          s.parsed &&
          s.parsed.dayKey === todayKey &&
          isSlotUpcoming(s.parsed, now) &&
          !isSlotOpenNow(s.parsed, now),
      ),
    [filteredSlots, now, todayKey],
  );

  const searchPool = useMemo(() => {
    if (boardView === "booked") return bookedApplicants;
    if (boardView === "shortlisted") return shortlistedApplicants;
    if (boardView === "selected") return selectedApplicants;
    if (boardView === "no-slot") return noSlotApplicants;
    return filteredApplicants;
  }, [
    boardView,
    bookedApplicants,
    shortlistedApplicants,
    selectedApplicants,
    noSlotApplicants,
    filteredApplicants,
  ]);

  const searchResults = useMemo(() => {
    if (!q) return [];
    return searchPool.filter((a) => matchesSearch(a, q, slotById));
  }, [searchPool, q, slotById]);

  const slotsForDay = useMemo(() => {
    if (dayFilter === "all") return filteredSlots;
    return filteredSlots.filter((s) =>
      s.parsed ? s.parsed.dayKey === dayFilter : dayFilter === "unknown",
    );
  }, [filteredSlots, dayFilter]);

  function handleApplicantUpdated(id: number, patch: Partial<Applicant>) {
    setLocalApplicants((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    );
  }

  function renderApplicantGrid(list: Applicant[], empty: string) {
    if (list.length === 0) {
      return <EmptyCard>{empty}</EmptyCard>;
    }
    return (
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((a) => (
          <ApplicantCard
            key={a.id}
            applicant={a}
            slotLabel={slotLabelFor(a, slotById)}
            onUpdated={handleApplicantUpdated}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Interview board
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Search applicants or browse slots by department and day. Selected and
          shortlisted are visible to both roles; only admins can change them.
          Both roles can add notes. Timing format: &quot;21 Jul 2026,
          10:00-10:15 PM&quot;.
        </p>
      </div>

      {/* Department filter */}
      <div className="space-y-2">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
          Department
        </Label>
        <div className="flex flex-wrap gap-2">
          <FilterChip
            active={depFilter === "all"}
            onClick={() => setDepFilter("all")}
            label="All"
          />
          {DEPARTMENTS.map((dep) => (
            <FilterChip
              key={dep}
              active={depFilter === dep}
              onClick={() => setDepFilter(dep)}
              label={dep}
            />
          ))}
        </div>
      </div>

      {/* Stat buttons */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatButton
          label="Slots"
          value={filteredSlots.length}
          active={boardView === "slots"}
          icon={<LayoutGrid className="h-4 w-4" />}
          onClick={() => setBoardView("slots")}
        />
        <StatButton
          label="Booked applicants"
          value={bookedApplicants.length}
          active={boardView === "booked"}
          icon={<Users className="h-4 w-4" />}
          onClick={() => setBoardView("booked")}
        />
        <StatButton
          label="Shortlisted"
          value={shortlistedApplicants.length}
          active={boardView === "shortlisted"}
          icon={<ListChecks className="h-4 w-4" />}
          onClick={() => setBoardView("shortlisted")}
        />
        <StatButton
          label="Selected"
          value={selectedApplicants.length}
          active={boardView === "selected"}
          icon={<CheckCircle2 className="h-4 w-4" />}
          onClick={() => setBoardView("selected")}
        />
        <StatButton
          label="No slot"
          value={noSlotApplicants.length}
          active={boardView === "no-slot"}
          icon={<UserX className="h-4 w-4" />}
          onClick={() => setBoardView("no-slot")}
        />
      </div>

      <Card className="border-border/80 bg-card/70 backdrop-blur-sm">
        <CardContent className="space-y-3 p-5">
          <Label htmlFor="search" className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            Search
            {boardView === "booked"
              ? " booked applicants"
              : boardView === "shortlisted"
                ? " shortlisted applicants"
                : boardView === "selected"
                  ? " selected applicants"
                  : boardView === "no-slot"
                    ? " applicants without a slot"
                    : " all applicants"}
          </Label>
          <Input
            id="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, reg number, email, or slot timing…"
            autoComplete="off"
            className="bg-black/40"
          />
          <p className="text-xs text-muted-foreground">
            {searchPool.length} in view
            {depFilter !== "all" ? ` · ${depFilter}` : ""}.
          </p>
        </CardContent>
      </Card>

      {q ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Search results ({searchResults.length})
          </h2>
          {renderApplicantGrid(searchResults, "No matches.")}
        </section>
      ) : boardView === "booked" ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Booked applicants ({bookedApplicants.length})
            {depFilter !== "all" ? ` · ${depFilter}` : ""}
          </h2>
          {renderApplicantGrid(
            bookedApplicants,
            "No booked applicants in this filter.",
          )}
        </section>
      ) : boardView === "shortlisted" ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Shortlisted ({shortlistedApplicants.length})
            {depFilter !== "all" ? ` · ${depFilter}` : ""}
          </h2>
          {renderApplicantGrid(
            shortlistedApplicants,
            "No shortlisted applicants in this filter.",
          )}
        </section>
      ) : boardView === "selected" ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Selected ({selectedApplicants.length})
            {depFilter !== "all" ? ` · ${depFilter}` : ""}
          </h2>
          {renderApplicantGrid(
            selectedApplicants,
            "No selected applicants in this filter.",
          )}
        </section>
      ) : boardView === "no-slot" ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <UserX className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              No slot selected ({noSlotApplicants.length})
            </h2>
            {depFilter !== "all" ? (
              <Badge variant="outline">{depFilter}</Badge>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Applicants who have not booked any interview slot.
          </p>
          {renderApplicantGrid(
            noSlotApplicants,
            "Everyone in this filter has a slot.",
          )}
        </section>
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Radio className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Currently open
              </h2>
              <Badge variant={openSlots.length ? "success" : "outline"}>
                {openSlots.length} live
              </Badge>
            </div>
            {openSlots.length === 0 ? (
              <EmptyCard>
                No slot is live right now
                {upcomingToday[0]
                  ? ` · next today: ${upcomingToday[0].timing}`
                  : ""}
                .
              </EmptyCard>
            ) : (
              <div className="grid gap-3">
                {openSlots.map((slot) => (
                  <SlotRow key={slot.id} slot={slot} live />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Slots by day
                </h2>
              </div>
              <button
                type="button"
                className="text-xs font-medium text-zinc-300 underline-offset-4 hover:underline"
                onClick={() => setDayFilter(todayKey)}
              >
                Jump to today
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <FilterChip
                active={dayFilter === "all"}
                onClick={() => setDayFilter("all")}
                label="All days"
              />
              {allDayKeys.map((key) => (
                <FilterChip
                  key={key}
                  active={dayFilter === key}
                  onClick={() => setDayFilter(key)}
                  label={
                    key === "unknown"
                      ? "Unparsed"
                      : key === todayKey
                        ? `Today · ${formatDayKey(key)}`
                        : formatDayKey(key)
                  }
                  highlight={key === todayKey}
                />
              ))}
            </div>
          </section>

          <section
            ref={daySectionRef}
            className="space-y-3 scroll-mt-20"
            id={`day-${dayFilter}`}
          >
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {dayFilter === "all"
                ? "All slots"
                : dayFilter === todayKey
                  ? `Today · ${formatDayKey(dayFilter)}`
                  : formatDayKey(dayFilter)}{" "}
              ({slotsForDay.length})
              {depFilter !== "all" ? ` · ${depFilter}` : ""}
            </h2>
            {slotsForDay.length === 0 ? (
              <EmptyCard>
                No slots
                {depFilter !== "all" ? ` for ${depFilter}` : ""} on this day.
              </EmptyCard>
            ) : (
              <div className="grid gap-3">
                {slotsForDay.map((slot) => (
                  <SlotRow
                    key={slot.id}
                    slot={slot}
                    live={
                      !!(slot.parsed && isSlotOpenNow(slot.parsed, now))
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function StatButton({
  label,
  value,
  active,
  onClick,
  icon,
}: {
  label: string;
  value: number;
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-xl border p-5 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-zinc-400 bg-zinc-100 text-zinc-950 shadow-md dark:border-zinc-300 dark:bg-zinc-100 dark:text-zinc-950"
          : "border-border/80 bg-card/70 text-foreground backdrop-blur-sm hover:border-zinc-600 hover:bg-card",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p
          className={cn(
            "text-xs font-medium uppercase tracking-wide",
            active ? "text-zinc-600" : "text-muted-foreground",
          )}
        >
          {label}
        </p>
        <span className={cn(active ? "text-zinc-700" : "text-muted-foreground")}>
          {icon}
        </span>
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      <p
        className={cn(
          "mt-1 text-[11px]",
          active ? "text-zinc-600" : "text-muted-foreground",
        )}
      >
        {active ? "Showing this view" : "Click to view"}
      </p>
    </button>
  );
}

function EmptyCard({ children }: { children: ReactNode }) {
  return (
    <Card className="border-border/80 bg-card/50">
      <CardContent className="p-5">
        <p className="text-sm text-muted-foreground">{children}</p>
      </CardContent>
    </Card>
  );
}

function FilterChip({
  label,
  active,
  onClick,
  highlight,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-3 py-1.5 text-xs font-medium transition",
        active
          ? "bg-primary text-primary-foreground shadow-sm"
          : highlight
            ? "border border-zinc-600 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
            : "border border-border bg-black/40 text-muted-foreground hover:border-zinc-600 hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

function SlotRow({ slot, live }: { slot: SlotWithMeta; live?: boolean }) {
  const seatsLeft = Math.max(0, slot.capacity - slot.applicants.length);
  return (
    <Link
      href={`/admin/slots/?id=${slot.id}`}
      className={cn(
        "block rounded-xl border p-5 shadow-sm transition hover:border-zinc-600",
        live
          ? "border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10"
          : "border-border/80 bg-card/70 backdrop-blur-sm hover:bg-card",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">
              {slot.timing}
            </h3>
            <Badge variant="outline">{slot.dep}</Badge>
            {live ? <Badge variant="success">Open now</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {slot.applicants.length} booked · {seatsLeft} seats left ·{" "}
            {slot.shortlisted_count} shortlisted · {slot.selected_count} selected
            {slot.parsed ? ` · ${slot.parsed.timeLabel}` : null}
          </p>
        </div>
        <span className="text-sm font-medium text-zinc-300">
          View applicants →
        </span>
      </div>
    </Link>
  );
}
