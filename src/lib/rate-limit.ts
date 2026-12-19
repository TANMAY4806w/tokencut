export const MAX_INTAKE_CHARS = 1_500;
export const DAILY_LLM_SPEND_CAP_USD = 5.0;
export const ESTIMATED_INTAKE_CALL_COST_USD = 0.002; // Conservative per-call upper bound for Gemini Flash / GPT-6 Luna

interface WindowBucket {
  count: number;
  resetAt: number;
}

const ipBuckets = new Map<string, WindowBucket>();
const dailySpend = new Map<string, number>();

export function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Sliding/fixed-window per-IP rate limiter (in-memory per server instance).
 * Returns { allowed, remaining, retryAfterSeconds }.
 */
export function checkIpRateLimit(
  ip: string,
  limit = 10,
  windowMs = 60_000,
  nowMs = Date.now()
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const key = ip || "unknown";
  const current = ipBuckets.get(key);

  if (!current || nowMs >= current.resetAt) {
    ipBuckets.set(key, { count: 1, resetAt: nowMs + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  if (current.count >= limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((current.resetAt - nowMs) / 1000)
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds: 0,
  };
}

export function getDailyLlmSpendUsd(dayKey = getUtcDayKey()): number {
  return dailySpend.get(dayKey) ?? 0;
}

export function canSpendLlmBudget(
  estimatedCostUsd = ESTIMATED_INTAKE_CALL_COST_USD,
  dayKey = getUtcDayKey()
): boolean {
  return getDailyLlmSpendUsd(dayKey) + estimatedCostUsd <= DAILY_LLM_SPEND_CAP_USD;
}

export function recordLlmSpend(
  costUsd = ESTIMATED_INTAKE_CALL_COST_USD,
  dayKey = getUtcDayKey()
): number {
  const next = getDailyLlmSpendUsd(dayKey) + costUsd;
  dailySpend.set(dayKey, next);
  return next;
}

/** Test helper to reset in-memory limiters between unit tests. */
export function __resetRateLimitersForTest(): void {
  ipBuckets.clear();
  dailySpend.clear();
}
