/**
 * Apply additive schema + RLS to the configured Supabase project.
 * Never drops existing tables. Shared-project safe.
 *
 * Usage:
 *   pnpm db:setup
 *   pnpm db:setup --admin you@example.com
 *
 * Credentials (first match wins):
 *   DATABASE_URL
 *   SUPABASE_DB_URL
 *   SUPABASE_DB_PASSWORD + SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { SUPABASE_URL } from "../lib/config";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return;
  const text = readFileSync(filePath, "utf8");
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile(resolve(root, ".env.local"));
loadEnvFile(resolve(root, ".env"));

function argValue(flag: string): string | null {
  const index = process.argv.indexOf(flag);
  if (index === -1) return null;
  return process.argv[index + 1] || null;
}

function projectRefFromUrl(supabaseUrl?: string | null): string | null {
  if (!supabaseUrl) return null;
  try {
    return new URL(supabaseUrl).host.split(".")[0] || null;
  } catch {
    return null;
  }
}

function resolveDatabaseUrl(): string | null {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;

  const password = process.env.SUPABASE_DB_PASSWORD;
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    SUPABASE_URL;
  const ref = projectRefFromUrl(supabaseUrl);
  if (password && ref) {
    return `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`;
  }
  return null;
}

const resolvedDatabaseUrl = resolveDatabaseUrl();
const schemaPath = resolve(root, "supabase/schema.sql");
const bootstrapAdminEmail =
  argValue("--admin") || process.env.BOOTSTRAP_ADMIN_EMAIL || null;

if (!existsSync(schemaPath)) {
  console.error("Missing supabase/schema.sql");
  process.exit(1);
}

if (!resolvedDatabaseUrl) {
  console.error(`No database connection string found.

Add one of these to .env:

  DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres
  SUPABASE_DB_PASSWORD=your-database-password

Then re-run:

  pnpm db:setup --admin you@example.com

Or paste supabase/schema.sql into the Supabase SQL editor (additive, will not drop tables).
`);
  process.exit(1);
}

const databaseUrl = resolvedDatabaseUrl;

async function applySql(
  url: string,
  sql: string,
  adminEmail: string | null,
): Promise<{ promoted: string | null; missingUser: string | null }> {
  const pg = await import("pg");
  const Client = pg.default?.Client ?? pg.Client;
  const client = new Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);

    let promoted: string | null = null;
    let missingUser: string | null = null;
    if (adminEmail) {
      await client.query(
        `INSERT INTO public.staff_emails (email, role)
         VALUES (lower(trim($1)), 'admin')
         ON CONFLICT (email) DO UPDATE SET role = 'admin'`,
        [adminEmail],
      );
      const result = await client.query<{ email: string | null }>(
        `UPDATE public.users
         SET role = 'admin'
         WHERE lower(trim(email)) = lower(trim($1))
         RETURNING email`,
        [adminEmail],
      );
      if (result.rowCount && result.rowCount > 0) {
        promoted = result.rows[0].email ?? adminEmail;
      } else {
        missingUser = adminEmail;
      }
    }

    await client.query("COMMIT");
    return { promoted, missingUser };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

async function main() {
  const sql = readFileSync(schemaPath, "utf8");
  console.log("Applying supabase/schema.sql (additive, no drops)…");
  const { promoted, missingUser } = await applySql(
    databaseUrl,
    sql,
    bootstrapAdminEmail,
  );

  if (promoted) {
    console.log(`Promoted ${promoted} to admin`);
  } else if (missingUser) {
    console.log(
      `Pre-assigned admin for ${missingUser}. They get the role on first sign-in (no need to re-run setup).`,
    );
  }

  const prisma = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });

  try {

    const [users, notes, applicants, slots] = await Promise.all([
      prisma.user.count(),
      prisma.applicantNote.count(),
      prisma.applicant.count(),
      prisma.slot.count(),
    ]);

    console.log("Schema and RLS applied. Existing tables were not dropped.");
    console.log(
      `Verified via Prisma: ${users} users, ${applicants} applicants, ${slots} slots, ${notes} notes`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error("Failed to apply schema:", message);
  process.exit(1);
});
