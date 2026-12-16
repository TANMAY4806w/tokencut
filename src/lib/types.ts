import { z } from "zod";

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;

export type ProviderId = (typeof PROVIDERS)[number];

export const MODEL_TIERS = ["flagship", "mid", "small"] as const;
export type ModelTier = (typeof MODEL_TIERS)[number];

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export interface ModelPricing {
  /** USD per 1M input tokens */
  inputPer1M: number;
  /** USD per 1M output tokens */
  outputPer1M: number;
  /** USD per 1M tokens for cache write (optional if provider has no explicit write fee) */
  cacheWritePer1M?: number;
  /** USD per 1M tokens for cache read (null if prompt caching is unsupported) */
  cacheReadPer1M: number | null;
  /** Discount multiplier for 24h batch API (e.g. 0.5 means 50% off; null if unsupported) */
  batchDiscountRatio: number | null;
}

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  name: string;
  tier: ModelTier;
  pricing: ModelPricing;
  /** Quality tier per task type: 3 = frontier, 2 = mid/strong, 1 = small/fast */
  taskQuality: Record<TaskType, 1 | 2 | 3>;
  notes?: string;
}

export const WorkloadLineSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(2_000_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  /** Share of input tokens that is a repeated prefix (0 to 1) */
  repeatedPrefixShare: z.number().min(0).max(1),
  /** Share of requests that can wait up to 24 hours for batch pricing (0 to 1) */
  batchableShare: z.number().min(0).max(1),
});

export type WorkloadLine = z.infer<typeof WorkloadLineSchema>;

export interface LeverBreakdown {
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  meterlineDiscountSavings: number;
}

export interface ModelOptionComparison {
  modelId: string;
  modelName: string;
  provider: ProviderId;
  qualityTier: 1 | 2 | 3;
  monthlyCost: number;
  tradeoff: string;
}

export interface LineCostResult {
  lineId: string;
  label: string;
  currentModelId: string;
  currentMonthlyCost: number;
  optimisedMonthlyCost: number;
  monthlySavings: number;
  recommendedModelId: string;
  recommendedModelName: string;
  reason: string;
  levers: LeverBreakdown;
  topOptions: ModelOptionComparison[];
}

export interface OptimizationReport {
  currentMonthlySpend: number;
  optimisedMonthlySpend: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsTier: "high_meterline" | "standard" | "already_efficient";
  leverTotals: LeverBreakdown;
  lines: LineCostResult[];
}
