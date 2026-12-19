import { NextResponse } from "next/server";
import { z } from "zod";
import { extractWorkloadWithLlm } from "@/lib/intake";
import {
  canSpendLlmBudget,
  checkIpRateLimit,
  ESTIMATED_INTAKE_CALL_COST_USD,
  MAX_INTAKE_CHARS,
  recordLlmSpend,
} from "@/lib/rate-limit";

const RequestBodySchema = z.object({
  description: z.string().trim().min(5).max(MAX_INTAKE_CHARS),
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
  const rate = checkIpRateLimit(ip, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        fallbackToManual: true,
        error: `Too many AI intake requests. Please use the manual form or retry in ${rate.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { fallbackToManual: true, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = RequestBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        fallbackToManual: true,
        error: `Description must be between 5 and ${MAX_INTAKE_CHARS} characters.`,
      },
      { status: 400 }
    );
  }

  if (!canSpendLlmBudget(ESTIMATED_INTAKE_CALL_COST_USD)) {
    return NextResponse.json(
      {
        fallbackToManual: true,
        error:
          "Daily AI intake budget ($5/day cap) has been reached. Please use the manual workload form below—all cost math runs locally without AI.",
      },
      { status: 503 }
    );
  }

  try {
    recordLlmSpend(ESTIMATED_INTAKE_CALL_COST_USD);
    const result = await extractWorkloadWithLlm(parsed.data.description);
    return NextResponse.json({
      fallbackToManual: false,
      lines: result.lines,
      providerUsed: result.providerUsed,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "AI intake failed unexpectedly.";
    return NextResponse.json(
      {
        fallbackToManual: true,
        error: `${message} Switched to manual workload entry—you can edit or add lines below.`,
      },
      { status: 200 }
    );
  }
}
