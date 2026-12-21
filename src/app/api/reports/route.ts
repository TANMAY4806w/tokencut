import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateWorkload } from "@/lib/cost-engine";
import { saveReport } from "@/lib/db";
import { sendReportEmail } from "@/lib/email";
import { checkIpRateLimit } from "@/lib/rate-limit";
import { WorkloadLineSchema } from "@/lib/types";

const SaveReportBodySchema = z.object({
  email: z.string().trim().email("Please enter a valid work or personal email."),
  companyName: z.string().trim().max(100).optional(),
  role: z.string().trim().max(80).optional(),
  spendBand: z.string().trim().max(60).optional(),
  lines: z.array(WorkloadLineSchema).min(1).max(12),
});

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = checkIpRateLimit(`lead:${ip}`, 6, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many save attempts. Please retry in ${rate.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = SaveReportBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid submission." },
      { status: 400 }
    );
  }

  // Re-compute report deterministically on the server
  const report = evaluateWorkload(parsed.data.lines);

  const saved = await saveReport({
    email: parsed.data.email,
    companyName: parsed.data.companyName,
    role: parsed.data.role,
    spendBand: parsed.data.spendBand,
    lines: parsed.data.lines,
    report,
  });

  const origin =
    req.headers.get("origin") ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "https://tokencut-nine.vercel.app";
  const publicUrl = `${origin}/r/${saved.id}`;

  let emailStatus: { sent: boolean; provider: string } = {
    sent: false,
    provider: "skipped",
  };
  try {
    emailStatus = await sendReportEmail({
      to: parsed.data.email,
      reportUrl: publicUrl,
      monthlySavings: report.totalMonthlySavings,
      annualSavings: report.totalAnnualSavings,
    });
  } catch (err) {
    console.error("Failed to send report email:", err);
  }

  return NextResponse.json({
    id: saved.id,
    publicPath: `/r/${saved.id}`,
    publicUrl,
    emailSent: emailStatus.sent,
    emailProvider: emailStatus.provider,
  });
}
