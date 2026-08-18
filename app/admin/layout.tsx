"use client";

import { RequireAdmin } from "@/components/require-admin";
import { AdminNav } from "@/components/admin-nav";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequireAdmin>
      {({ user }) => (
        <div className="flex min-h-full flex-1 flex-col">
          <AdminNav email={user.email ?? "staff"} />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            {children}
          </main>
        </div>
      )}
    </RequireAdmin>
  );
}
