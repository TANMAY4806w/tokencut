import { beforeEach, describe, expect, it } from "vitest";
import { parseIntakeResponse } from "../intake";
import {
  __resetRateLimitersForTest,
  canSpendLlmBudget,
  checkIpRateLimit,
  DAILY_LLM_SPEND_CAP_USD,
  recordLlmSpend,
} from "../rate-limit";

describe("intake validation & abuse protection", () => {
  beforeEach(() => {
    __resetRateLimitersForTest();
  });

  it("parses valid structured LLM JSON (including markdown code fences)", () => {
    const raw = `\`\`\`json
    {
      "lines": [
        {
          "label": "Support Bot",
          "provider": "openai",
          "modelId": "gpt-6-astra",
          "requestsPerMonth": 40000,
          "avgInputTokens": 1200,
          "avgOutputTokens": 350,
          "taskType": "chat",
          "qualityRequirement": "good_enough",
          "repeatedPrefixShare": 0.65,
          "batchableShare": 0,
          "inferredFields": ["avgInputTokens", "avgOutputTokens"]
        }
      ]
    }
    \`\`\``;

    const lines = parseIntakeResponse(raw);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.modelId).toBe("gpt-6-astra");
    expect(lines[0]?.inferredFields).toContain("avgInputTokens");
  });

  it("normalizes unknown modelId to provider flagship and flags modelId as inferred", () => {
    const raw = JSON.stringify({
      lines: [
        {
          label: "Legacy GPT-4 Bot",
          provider: "openai",
          modelId: "gpt-4-turbo",
          requestsPerMonth: 10000,
          avgInputTokens: 1000,
          avgOutputTokens: 300,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.4,
          batchableShare: 0,
          inferredFields: [],
        },
      ],
    });

    const lines = parseIntakeResponse(raw);
    expect(lines[0]?.modelId).toBe("gpt-6-astra");
    expect(lines[0]?.inferredFields).toContain("modelId");
  });

  it("rejects malformed JSON and schema-violating LLM output", () => {
    expect(() => parseIntakeResponse("{bad json")).toThrow(/malformed JSON/i);
    expect(() =>
      parseIntakeResponse(
        JSON.stringify({
          lines: [
            {
              label: "Broken",
              provider: "openai",
              modelId: "gpt-6-astra",
              requestsPerMonth: -5,
              avgInputTokens: 100,
              avgOutputTokens: 50,
              taskType: "chat",
              qualityRequirement: "good_enough",
              repeatedPrefixShare: 0.2,
              batchableShare: 0,
            },
          ],
        })
      )
    ).toThrow(/schema validation/i);
  });

  it("enforces hard $5/day LLM spend cap and per-IP rate limits", () => {
    expect(canSpendLlmBudget(1.0, "2026-12-19")).toBe(true);
    recordLlmSpend(DAILY_LLM_SPEND_CAP_USD, "2026-12-19");
    expect(canSpendLlmBudget(0.001, "2026-12-19")).toBe(false);

    for (let i = 0; i < 10; i++) {
      expect(checkIpRateLimit("1.2.3.4", 10, 60_000, 1000).allowed).toBe(true);
    }
    expect(checkIpRateLimit("1.2.3.4", 10, 60_000, 1000).allowed).toBe(false);
  });
});
