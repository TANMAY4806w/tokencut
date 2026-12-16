import { describe, expect, it } from "vitest";
import { getModelById } from "../catalog";
import {
  calcBaseMonthlyCost,
  evaluateWorkload,
  evaluateWorkloadLine,
} from "../cost-engine";
import type { WorkloadLine } from "../types";

const baseSupportLine: WorkloadLine = {
  id: "support-bot",
  label: "Customer Support Bot",
  provider: "openai",
  modelId: "gpt-6-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 400,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixShare: 0.6,
  batchableShare: 0.0,
};

describe("cost-engine", () => {
  it("computes exact base monthly cost from published per-token rates", () => {
    const astra = getModelById("gpt-6-astra")!;
    // 40,000 * 1,500 = 60M input tokens ($10/1M = $600)
    // 40,000 * 400 = 16M output tokens ($50/1M = $800)
    const cost = calcBaseMonthlyCost(baseSupportLine, astra);
    expect(cost).toBeCloseTo(1400, 6);
  });

  it("never double-counts levers: sum of sequential levers equals total savings", () => {
    const nightlyTagger: WorkloadLine = {
      id: "nightly-tagger",
      label: "Nightly Ticket Tagger",
      provider: "openai",
      modelId: "gpt-6-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 800,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.5,
      batchableShare: 1.0,
    };

    const result = evaluateWorkloadLine(nightlyTagger);
    const leverSum =
      result.levers.downgradeSavings +
      result.levers.cachingSavings +
      result.levers.batchSavings +
      result.levers.routingSavings +
      result.levers.meterlineDiscountSavings;

    expect(result.recommendedModelId).not.toBe("gpt-6-astra");
    expect(leverSum).toBeCloseTo(result.monthlySavings, 6);
    expect(result.optimisedMonthlyCost).toBeCloseTo(
      result.currentMonthlyCost - leverSum,
      6
    );
    // Caching savings must be bounded by the downgraded model's cost, not the old $10/1M cost
    expect(result.levers.cachingSavings).toBeLessThan(
      result.currentMonthlyCost - result.levers.downgradeSavings
    );
  });

  it("respects must_stay_frontier by keeping Tier 3 models and disabling small-model routing", () => {
    const frontierLine: WorkloadLine = {
      ...baseSupportLine,
      taskType: "code_generation",
      qualityRequirement: "must_stay_frontier",
    };

    const result = evaluateWorkloadLine(frontierLine);
    const recommended = getModelById(result.recommendedModelId)!;

    expect(recommended.taskQuality.code_generation).toBe(3);
    expect(result.levers.routingSavings).toBe(0);
  });

  it("applies 35% routing split when qualityRequirement is good_enough", () => {
    const result = evaluateWorkloadLine(baseSupportLine);
    expect(result.levers.routingSavings).toBeGreaterThan(0);
    expect(result.topOptions.length).toBeLessThanOrEqual(3);
  });

  it("enforces Groq non-stacking rule between prompt caching and batch API", () => {
    const groqLine: WorkloadLine = {
      id: "groq-line",
      label: "Groq Classifier",
      provider: "groq",
      modelId: "gpt-oss-120b-groq",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.7,
      batchableShare: 1.0,
    };

    const result = evaluateWorkloadLine(groqLine);
    expect(result.recommendedModelId).toBe("gpt-oss-20b-groq");
    expect(result.levers.cachingSavings).toBeGreaterThan(0);
    expect(result.levers.batchSavings).toBe(0);
  });

  it("flags high_meterline tier when total monthly savings >= $1,000", () => {
    const report = evaluateWorkload([baseSupportLine]);
    expect(report.totalMonthlySavings).toBeGreaterThanOrEqual(1000);
    expect(report.totalAnnualSavings).toBeCloseTo(
      report.totalMonthlySavings * 12,
      6
    );
    expect(report.savingsTier).toBe("high_meterline");
  });

  it("flags already_efficient tier honestly when monthly savings < $50", () => {
    const leanLine: WorkloadLine = {
      id: "lean-line",
      label: "Small Internal Cron",
      provider: "groq",
      modelId: "gpt-oss-20b-groq",
      requestsPerMonth: 10_000,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    };

    const report = evaluateWorkload([leanLine]);
    expect(report.totalMonthlySavings).toBeLessThan(50);
    expect(report.savingsTier).toBe("already_efficient");
  });

  it("throws a clear error when given an unknown modelId", () => {
    expect(() =>
      evaluateWorkloadLine({ ...baseSupportLine, modelId: "non-existent-model" })
    ).toThrow(/Unknown modelId/);
  });
});
