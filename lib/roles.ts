export const STAFF_ROLES = ["admin", "panelist"] as const;
export const ASSIGNABLE_ROLES = ["user", "panelist", "admin"] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export function isStaffRole(role?: string | null): role is StaffRole {
  return role === "admin" || role === "panelist";
}

export function isAdminRole(role?: string | null): boolean {
  return role === "admin";
}

export function canUpdateSelection(role?: string | null): boolean {
  return role === "admin";
}

export function canManageUsers(role?: string | null): boolean {
  return role === "admin";
}

export function canWriteNotes(role?: string | null): boolean {
  return isStaffRole(role);
}
