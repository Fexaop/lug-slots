/** Exact department names used in slots.dep / applicants.dep */
export const DEPARTMENTS = ["tech", "management", "media"] as const;

export type Department = (typeof DEPARTMENTS)[number];

export type DepartmentFilter = "all" | Department;

export function normalizeDep(dep: string | null | undefined): string {
  return (dep ?? "").trim().toLowerCase();
}

export function matchesDepartment(
  dep: string | null | undefined,
  filter: DepartmentFilter,
): boolean {
  if (filter === "all") return true;
  return normalizeDep(dep) === filter;
}

export function departmentLabel(dep: DepartmentFilter): string {
  if (dep === "all") return "All";
  return dep;
}
