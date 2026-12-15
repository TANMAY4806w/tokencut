import { describe, expect, it } from "vitest";
import { WorkloadLineSchema } from "../types";

describe("WorkloadLineSchema", () => {
  it("accepts a valid workload line", () => {
    const parsed = WorkloadLineSchema.safeParse({
      id: "line-1",
      label: "Support bot",
      provider: "openai",
      modelId: "gpt-4o",
      requestsPerMonth: 40000,
      avgInputTokens: 1200,
      avgOutputTokens: 350,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.6,
      batchableShare: 0,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects out-of-range repeatedPrefixShare", () => {
    const parsed = WorkloadLineSchema.safeParse({
      id: "line-2",
      label: "Nightly tagger",
      provider: "openai",
      modelId: "gpt-4o",
      requestsPerMonth: 200000,
      avgInputTokens: 500,
      avgOutputTokens: 50,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 1.5,
      batchableShare: 1,
    });

    expect(parsed.success).toBe(false);
  });
});
