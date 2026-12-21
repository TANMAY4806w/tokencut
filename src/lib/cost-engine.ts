import { getModelById, MODEL_CATALOG } from "./catalog";
import type {
  LeverBreakdown,
  LineCostResult,
  ModelOptionComparison,
  ModelSpec,
  OptimizationReport,
  QualityRequirement,
  WorkloadLine,
} from "./types";

export const CACHE_HIT_RATE = 0.95;
export const GOOD_ENOUGH_ROUTE_SHARE = 0.35;
export const METERLINE_COMMITTED_DISCOUNT = 0.2;

export function getRequiredTier(req: QualityRequirement): 1 | 2 | 3 {
  if (req === "must_stay_frontier") return 3;
  if (req === "good_enough") return 2;
  return 1;
}

export function calcBaseMonthlyCost(
  line: Pick<WorkloadLine, "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens">,
  model: ModelSpec
): number {
  const inputM = (line.requestsPerMonth * line.avgInputTokens) / 1_000_000;
  const outputM = (line.requestsPerMonth * line.avgOutputTokens) / 1_000_000;
  return inputM * model.pricing.inputPer1M + outputM * model.pricing.outputPer1M;
}

function calcEffectiveUnitCost(line: WorkloadLine, model: ModelSpec): number {
  return calcBaseMonthlyCost(line, model);
}

function buildTradeoffNote(
  candidate: ModelSpec,
  current: ModelSpec,
  line: WorkloadLine
): string {
  const tier = candidate.taskQuality[line.taskType];
  const tierLabel = tier === 3 ? "Frontier" : tier === 2 ? "Mid-tier" : "Small";
  const detail = candidate.notes ? ` ${candidate.notes}` : "";
  if (candidate.id === current.id) {
    return `${tierLabel} quality (your current baseline model).`;
  }
  if (tier === 3) {
    return `${tierLabel} quality parity for ${line.taskType.replace("_", " ")} at lower rates.${detail}`;
  }
  if (tier === 2) {
    return `${tierLabel} quality; minor nuance trade-off on edge cases.${detail}`;
  }
  return `${tierLabel} model; best for high-volume extraction/routing.${detail}`;
}

/**
 * Evaluates a single workload line using strict sequential, non-double-counting levers:
 * 1. Model Downgrade (cheapest model meeting qualityRequirement)
 * 2. Prompt Caching (applied to the recommended model, never the replaced model)
 * 3. Batch Pricing (applied to post-caching cost)
 * 4. Routing Split (35% to cheapest small model when qualityRequirement === "good_enough")
 * 5. Meterline Committed Capacity (flat 20% off remaining list-price spend)
 */
export function evaluateWorkloadLine(line: WorkloadLine): LineCostResult {
  const currentModel = getModelById(line.modelId);
  if (!currentModel) {
    throw new Error(`Unknown modelId: ${line.modelId}`);
  }

  const currentMonthlyCost = calcBaseMonthlyCost(line, currentModel);
  const requiredTier = getRequiredTier(line.qualityRequirement);

  const eligibleModels = MODEL_CATALOG.filter(
    (m) => m.taskQuality[line.taskType] >= requiredTier
  ).sort((a, b) => calcEffectiveUnitCost(line, a) - calcEffectiveUnitCost(line, b));

  const cheapestEligible = eligibleModels[0] ?? currentModel;
  const targetModel =
    calcBaseMonthlyCost(line, cheapestEligible) < currentMonthlyCost
      ? cheapestEligible
      : currentModel;

  // 1. Model Downgrade
  const afterDowngradeCost = calcBaseMonthlyCost(line, targetModel);
  const downgradeSavings = Math.max(0, currentMonthlyCost - afterDowngradeCost);

  // 2. Prompt Caching (on targetModel)
  let cachingSavings = 0;
  if (line.repeatedPrefixShare > 0 && targetModel.pricing.cacheReadPer1M !== null) {
    const cachedInputM =
      (line.requestsPerMonth * line.avgInputTokens * line.repeatedPrefixShare) /
      1_000_000;
    const normalPrefixCost = cachedInputM * targetModel.pricing.inputPer1M;
    const writePrice =
      targetModel.pricing.cacheWritePer1M ?? targetModel.pricing.inputPer1M;
    const cachedPrefixCost =
      cachedInputM *
      (CACHE_HIT_RATE * targetModel.pricing.cacheReadPer1M +
        (1 - CACHE_HIT_RATE) * writePrice);
    cachingSavings = Math.max(0, normalPrefixCost - cachedPrefixCost);
  }
  const afterCachingCost = Math.max(0, afterDowngradeCost - cachingSavings);

  // 3. Batch Pricing (on post-caching cost; Groq batch does not stack with caching)
  let batchSavings = 0;
  const groqCacheConflict = targetModel.provider === "groq" && cachingSavings > 0;
  if (
    line.batchableShare > 0 &&
    targetModel.pricing.batchDiscountRatio !== null &&
    !groqCacheConflict
  ) {
    batchSavings =
      afterCachingCost * line.batchableShare * targetModel.pricing.batchDiscountRatio;
  }
  const afterBatchCost = Math.max(0, afterCachingCost - batchSavings);

  // 4. Routing Split (only for good_enough; must_stay_frontier stays 100% frontier)
  let routingSavings = 0;
  if (line.qualityRequirement === "good_enough") {
    const cheapestSmall = [...MODEL_CATALOG].sort(
      (a, b) => calcBaseMonthlyCost(line, a) - calcBaseMonthlyCost(line, b)
    )[0];
    if (cheapestSmall && cheapestSmall.id !== targetModel.id) {
      const smallBaseCost = calcBaseMonthlyCost(line, cheapestSmall);
      const smallBatchMultiplier =
        line.batchableShare > 0 && cheapestSmall.pricing.batchDiscountRatio !== null
          ? 1 - line.batchableShare * cheapestSmall.pricing.batchDiscountRatio
          : 1;
      const smallEffectiveCost = smallBaseCost * smallBatchMultiplier;
      if (smallEffectiveCost < afterBatchCost) {
        routingSavings =
          (afterBatchCost - smallEffectiveCost) * GOOD_ENOUGH_ROUTE_SHARE;
      }
    }
  }
  const afterRoutingCost = Math.max(0, afterBatchCost - routingSavings);

  // 5. Meterline Committed Capacity (flat 20% off list)
  const meterlineDiscountSavings = afterRoutingCost * METERLINE_COMMITTED_DISCOUNT;
  const optimisedMonthlyCost = Math.max(
    0,
    afterRoutingCost - meterlineDiscountSavings
  );
  const monthlySavings = Math.max(0, currentMonthlyCost - optimisedMonthlyCost);

  const topOptions: ModelOptionComparison[] = eligibleModels
    .slice(0, 3)
    .map((m) => ({
      modelId: m.id,
      modelName: m.name,
      provider: m.provider,
      qualityTier: m.taskQuality[line.taskType],
      monthlyCost: calcBaseMonthlyCost(line, m),
      tradeoff: buildTradeoffNote(m, currentModel, line),
    }));

  const reason =
    targetModel.id === currentModel.id
      ? `${currentModel.name} is already optimal for your quality tier; savings come from caching, batching, or Meterline capacity.`
      : `Switch from ${currentModel.name} to ${targetModel.name} (Tier ${targetModel.taskQuality[line.taskType]} for ${line.taskType.replace("_", " ")}) to cut base token spend without violating your quality requirement.`;

  return {
    lineId: line.id,
    label: line.label,
    currentModelId: currentModel.id,
    currentMonthlyCost,
    optimisedMonthlyCost,
    monthlySavings,
    recommendedModelId: targetModel.id,
    recommendedModelName: targetModel.name,
    reason,
    levers: {
      downgradeSavings,
      cachingSavings,
      batchSavings,
      routingSavings,
      meterlineDiscountSavings,
    },
    topOptions,
  };
}

export function evaluateWorkload(lines: WorkloadLine[]): OptimizationReport {
  const results = lines.map(evaluateWorkloadLine);

  const currentMonthlySpend = results.reduce(
    (sum, r) => sum + r.currentMonthlyCost,
    0
  );
  const optimisedMonthlySpend = results.reduce(
    (sum, r) => sum + r.optimisedMonthlyCost,
    0
  );
  const totalMonthlySavings = Math.max(
    0,
    currentMonthlySpend - optimisedMonthlySpend
  );
  const totalAnnualSavings = totalMonthlySavings * 12;

  const leverTotals: LeverBreakdown = results.reduce(
    (acc, r) => ({
      downgradeSavings: acc.downgradeSavings + r.levers.downgradeSavings,
      cachingSavings: acc.cachingSavings + r.levers.cachingSavings,
      batchSavings: acc.batchSavings + r.levers.batchSavings,
      routingSavings: acc.routingSavings + r.levers.routingSavings,
      meterlineDiscountSavings:
        acc.meterlineDiscountSavings + r.levers.meterlineDiscountSavings,
    }),
    {
      downgradeSavings: 0,
      cachingSavings: 0,
      batchSavings: 0,
      routingSavings: 0,
      meterlineDiscountSavings: 0,
    }
  );

  const savingsTier: OptimizationReport["savingsTier"] =
    totalMonthlySavings >= 1000
      ? "high_meterline"
      : totalMonthlySavings < 50
        ? "already_efficient"
        : "standard";

  return {
    currentMonthlySpend,
    optimisedMonthlySpend,
    totalMonthlySavings,
    totalAnnualSavings,
    savingsTier,
    leverTotals,
    lines: results,
  };
}
