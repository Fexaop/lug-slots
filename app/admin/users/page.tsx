"use client";

import { UsersAdmin } from "@/components/users-admin";
import { useStaffAuth } from "@/components/require-admin";
import { Alert } from "@/components/ui/alert";

export default function UsersPage() {
  const { role } = useStaffAuth();

  if (role !== "admin") {
    return (
      <Alert variant="destructive">
        Only admins can change user roles. Panelists can still view selected,
        shortlisted, and notes on the board.
      </Alert>
    );
  }

  return <UsersAdmin />;
}
