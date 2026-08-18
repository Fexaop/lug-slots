import { createClient } from "@/lib/supabase/client";

export type SchemaStatus = {
  notesTable: boolean;
  attributionColumns: boolean;
  usersReadable: boolean;
  staffEmailsTable: boolean;
  staffRpc: boolean;
  adminRpc: boolean;
  message: string | null;
};

export async function checkSchemaStatus(): Promise<SchemaStatus> {
  const supabase = createClient();

  const [
    notesRes,
    attrRes,
    usersRes,
    staffEmailsRes,
    staffRes,
    adminRes,
  ] = await Promise.all([
    supabase.from("applicant_notes").select("id").limit(1),
    supabase
      .from("applicants")
      .select("shortlisted_by_email, selected_by_email")
      .limit(1),
    supabase.from("users").select("id").limit(1),
    supabase.from("staff_emails").select("email").limit(1),
    supabase.rpc("is_staff"),
    supabase.rpc("is_admin"),
  ]);

  const notesTable =
    !notesRes.error ||
    !/could not find the table|schema cache/i.test(notesRes.error.message);
  const attributionColumns = !attrRes.error;
  const usersReadable = !usersRes.error;
  const staffEmailsTable =
    !staffEmailsRes.error ||
    !/could not find the table|schema cache/i.test(
      staffEmailsRes.error.message,
    );
  const staffRpc = !staffRes.error;
  const adminRpc = !adminRes.error;

  let message: string | null = null;
  if (
    !notesTable ||
    !attributionColumns ||
    !usersReadable ||
    !staffEmailsTable ||
    !staffRpc ||
    !adminRpc
  ) {
    message =
      "Database setup is incomplete. Run pnpm db:setup (or paste supabase/schema.sql) so notes, roles, and RLS are applied.";
  }

  return {
    notesTable,
    attributionColumns,
    usersReadable,
    staffEmailsTable,
    staffRpc,
    adminRpc,
    message,
  };
}
