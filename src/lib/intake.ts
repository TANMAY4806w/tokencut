import { z } from "zod";
import { getModelById, getModelsByProvider, MODEL_CATALOG } from "./catalog";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type WorkloadLine,
} from "./types";

export const INTAKE_SYSTEM_PROMPT = `You are a structured workload extraction assistant for TokenCut, an LLM cost optimizer.
Convert the user's plain-English description of their LLM usage into a JSON object matching this exact schema:
{
  "lines": [
    {
      "label": "short name for this workload",
      "provider": "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "groq",
      "modelId": "exact model id from catalog",
      "requestsPerMonth": integer >= 1,
      "avgInputTokens": integer >= 1,
      "avgOutputTokens": integer >= 1,
      "taskType": "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multistep",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works",
      "repeatedPrefixShare": number between 0 and 1,
      "batchableShare": number between 0 and 1,
      "inferredFields": array of field names you had to estimate because the user did not state them explicitly
    }
  ]
}

Available catalog modelIds:
- openai: gpt-6-astra (flagship), gpt-6.1-sol (mid), gpt-6-luna (small)
- anthropic: claude-opus-5.5 (flagship), claude-sonnet-5.5 (mid), claude-haiku-5.5 (small)
- google: gemini-4-carbon (flagship), gemini-4-hydrogen (mid), gemini-3.8-flash (small)
- mistral: mistral-large-4 (flagship), mistral-large-3 (mid), mistral-small-4 (small)
- deepseek: deepseek-v4-pro (flagship), deepseek-flash (mid), deepseek-flash-offpeak (small)
- groq: qwen-3.8-27b-groq (flagship), gpt-oss-120b-groq (mid), gpt-oss-20b-groq (small)

Rules:
1. Return ONLY valid JSON (no markdown fences, no commentary).
2. If the user says "GPT-4-class" or "flagship OpenAI", map to "gpt-6-astra". If they say "Claude Sonnet", map to "claude-sonnet-5.5".
3. If token counts are omitted, estimate sensible defaults (e.g., chat: 1200 input / 350 output; classification: 500 input / 50 output; summarisation: 2500 input / 300 output) and include "avgInputTokens", "avgOutputTokens" in "inferredFields".
4. If qualityRequirement is omitted, default to "good_enough" and include "qualityRequirement" in "inferredFields".
5. If "nightly", "batch", or "async" is mentioned, set batchableShare to 1.0 (or 0.8) and note if inferred.
6. If "long system prompt" or "shared context" is mentioned, set repeatedPrefixShare to 0.65 and include "repeatedPrefixShare" in "inferredFields".`;

export const IntakeLineSchema = z.object({
  label: z.string().min(1).max(120),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(2_000_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  inferredFields: z.array(z.string()).default([]),
});

export const IntakeResponseSchema = z.object({
  lines: z.array(IntakeLineSchema).min(1).max(10),
});

export interface ExtractedWorkloadLine extends WorkloadLine {
  inferredFields: string[];
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function resolveCatalogModel(
  provider: (typeof PROVIDERS)[number],
  modelId: string
): { modelId: string; wasNormalized: boolean } {
  const exact = getModelById(modelId);
  if (exact) {
    return { modelId: exact.id, wasNormalized: false };
  }

  const lower = modelId.toLowerCase();
  const byName = MODEL_CATALOG.find(
    (m) => m.name.toLowerCase() === lower || m.id.toLowerCase() === lower
  );
  if (byName) {
    return { modelId: byName.id, wasNormalized: true };
  }

  const providerModels = getModelsByProvider(provider);
  const smallHint = /mini|nano|haiku|flash|small|lite|8b|20b/i.test(lower);
  const midHint = /sonnet|mid|hydrogen|120b|large-3/i.test(lower);
  const matchedTier = smallHint
    ? providerModels.find((m) => m.tier === "small")
    : midHint
      ? providerModels.find((m) => m.tier === "mid")
      : undefined;
  const fallback = matchedTier ?? providerModels[0] ?? MODEL_CATALOG[0];
  return { modelId: fallback.id, wasNormalized: true };
}

/**
 * Parses and validates raw LLM text output into typed WorkloadLine[] with inferredFields.
 * Throws a descriptive error if JSON is invalid or fails Zod schema validation.
 */
export function parseIntakeResponse(rawText: string): ExtractedWorkloadLine[] {
  const cleaned = stripJsonFences(rawText);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new Error("LLM returned malformed JSON.");
  }

  const validated = IntakeResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error(
      `LLM output failed schema validation: ${validated.error.issues[0]?.message ?? "invalid structure"}`
    );
  }

  return validated.data.lines.map((item, idx) => {
    const resolved = resolveCatalogModel(item.provider, item.modelId);
    const inferred = new Set(item.inferredFields);
    if (resolved.wasNormalized) {
      inferred.add("modelId");
    }

    return {
      id: `line-${Date.now()}-${idx + 1}`,
      label: item.label,
      provider: item.provider,
      modelId: resolved.modelId,
      requestsPerMonth: item.requestsPerMonth,
      avgInputTokens: item.avgInputTokens,
      avgOutputTokens: item.avgOutputTokens,
      taskType: item.taskType,
      qualityRequirement: item.qualityRequirement,
      repeatedPrefixShare: item.repeatedPrefixShare,
      batchableShare: item.batchableShare,
      inferredFields: Array.from(inferred),
    };
  });
}

export async function extractWorkloadWithLlm(
  userPrompt: string
): Promise<{ lines: ExtractedWorkloadLine[]; providerUsed: string }> {
  const groqKey = process.env.GROQ_API_KEY;
  const openrouterKey = process.env.OPENROUTER_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (!groqKey && !openrouterKey && !geminiKey && !openaiKey) {
    throw new Error("AI intake is disabled (no server LLM API key configured).");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_500);

  try {
    if (groqKey) {
      try {
        const res = await fetch(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${groqKey}`,
            },
            signal: controller.signal,
            body: JSON.stringify({
              model: "llama-3.3-70b-versatile",
              temperature: 0.1,
              response_format: { type: "json_object" },
              messages: [
                { role: "system", content: INTAKE_SYSTEM_PROMPT },
                { role: "user", content: userPrompt },
              ],
            }),
          }
        );

        if (res.ok) {
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const text = data.choices?.[0]?.message?.content;
          if (text) {
            return { lines: parseIntakeResponse(text), providerUsed: "groq" };
          }
        }
      } catch {
        // Fall through to next configured provider
      }
    }

    if (geminiKey) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `${INTAKE_SYSTEM_PROMPT}\n\nUser workload description:\n${userPrompt}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
            },
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return { lines: parseIntakeResponse(text), providerUsed: "gemini" };
          }
        }
      } catch {
        // Fall through to next configured provider
      }
    }

    if (openrouterKey) {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openrouterKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: "openai/gpt-4o-mini",
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: INTAKE_SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          return {
            lines: parseIntakeResponse(text),
            providerUsed: "openrouter",
          };
        }
      }
    }

    if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: INTAKE_SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(`OpenAI API returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        throw new Error("OpenAI returned an empty response.");
      }
      return { lines: parseIntakeResponse(text), providerUsed: "openai" };
    }

    throw new Error("All configured AI intake providers failed.");
  } finally {
    clearTimeout(timeout);
  }
}
