import { neon } from "@neondatabase/serverless";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import type { OptimizationReport, WorkloadLine } from "./types";

export interface StoredReportRecord {
  id: string;
  createdAt: string;
  email: string;
  companyName?: string;
  role?: string;
  spendBand?: string;
  lines: WorkloadLine[];
  report: OptimizationReport;
}

export interface PublicReportRecord {
  id: string;
  createdAt: string;
  lines: WorkloadLine[];
  report: OptimizationReport;
}

const LOCAL_DB_PATH = path.join(process.cwd(), ".data", "reports.json");

function generateReportId(): string {
  return crypto.randomBytes(6).toString("base64url");
}

async function ensureNeonTable(databaseUrl: string) {
  const sql = neon(databaseUrl);
  await sql`
    CREATE TABLE IF NOT EXISTS tokencut_reports (
      id TEXT PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      email TEXT NOT NULL,
      company_name TEXT,
      role TEXT,
      spend_band TEXT,
      lines JSONB NOT NULL,
      report JSONB NOT NULL
    );
  `;
  return sql;
}

async function readLocalReports(): Promise<Record<string, StoredReportRecord>> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf-8");
    return JSON.parse(raw) as Record<string, StoredReportRecord>;
  } catch {
    return {};
  }
}

async function writeLocalReports(
  data: Record<string, StoredReportRecord>
): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export async function saveReport(input: {
  email: string;
  companyName?: string;
  role?: string;
  spendBand?: string;
  lines: WorkloadLine[];
  report: OptimizationReport;
}): Promise<PublicReportRecord> {
  const id = generateReportId();
  const createdAt = new Date().toISOString();
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    const sql = await ensureNeonTable(databaseUrl);
    await sql`
      INSERT INTO tokencut_reports (
        id, created_at, email, company_name, role, spend_band, lines, report
      ) VALUES (
        ${id},
        ${createdAt},
        ${input.email},
        ${input.companyName ?? null},
        ${input.role ?? null},
        ${input.spendBand ?? null},
        ${JSON.stringify(input.lines)}::jsonb,
        ${JSON.stringify(input.report)}::jsonb
      )
    `;
  } else {
    const all = await readLocalReports();
    all[id] = {
      id,
      createdAt,
      email: input.email,
      companyName: input.companyName,
      role: input.role,
      spendBand: input.spendBand,
      lines: input.lines,
      report: input.report,
    };
    await writeLocalReports(all);
  }

  return {
    id,
    createdAt,
    lines: input.lines,
    report: input.report,
  };
}

/**
 * Fetches a report for public sharing. Strictly strips email, companyName, and role.
 */
export async function getPublicReport(
  id: string
): Promise<PublicReportRecord | null> {
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    const sql = await ensureNeonTable(databaseUrl);
    const rows = (await sql`
      SELECT id, created_at, lines, report
      FROM tokencut_reports
      WHERE id = ${id}
      LIMIT 1
    `) as Array<{
      id: string;
      created_at: string;
      lines: WorkloadLine[];
      report: OptimizationReport;
    }>;

    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      createdAt: new Date(row.created_at).toISOString(),
      lines: row.lines,
      report: row.report,
    };
  }

  const all = await readLocalReports();
  const record = all[id];
  if (!record) return null;

  return {
    id: record.id,
    createdAt: record.createdAt,
    lines: record.lines,
    report: record.report,
  };
}
