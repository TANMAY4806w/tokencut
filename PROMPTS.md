# LLM Prompts & Schema (`PROMPTS.md`)

TokenCut uses an LLM in **exactly one place**: `POST /api/intake` (`src/lib/intake.ts`), to convert a visitor's plain-English workload description into structured JSON for review. **Zero cost math is ever performed by the LLM.**

## System Prompt

```text
You are a structured workload extraction assistant for TokenCut, an LLM cost optimizer.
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
...
```

## Output Schema (`IntakeResponseSchema`)
Validated with Zod in `src/lib/intake.ts`:
- `lines`: 1–10 items
- `provider`: enum of the 6 supported providers
- `taskType`: enum of the 6 supported task types
- `qualityRequirement`: `"must_stay_frontier" | "good_enough" | "cheapest_that_works"`
- `repeatedPrefixShare` & `batchableShare`: clamped `[0, 1]`
- `inferredFields`: `string[]` surfaced as **"Inferred by AI"** badges in the UI so users review and edit before calculating.

## Why It Was Written This Way
1. **Closed catalog IDs in the prompt:** Listing the exact 18 `modelId`s prevents the LLM from inventing legacy names like `gpt-4-0613`, and `resolveCatalogModel()` deterministically maps any legacy name it still emits while flagging `modelId` as inferred.
2. **`inferredFields` array:** Forces the model to self-report which numbers were guessed (e.g., token counts when a user only says "40k chats a month"), building user trust before they see savings.
3. **Low temperature (`0.1`) + `responseMimeType: "application/json"`:** Minimizes formatting drift and markdown-fence wrapping.

## What We Tried That Didn't Work
- **Early attempt without explicit default token heuristics:** When users wrote *"40k chats a month, long system prompt"* without token counts, the model either returned `null` (failing Zod `int().min(1)`) or `0` for `avgInputTokens`. Adding explicit task-based default heuristics + `inferredFields` solved both issues cleanly.
- **Letting the LLM return free-form model names:** Caused mismatches against `MODEL_CATALOG` until we added both the catalog table in the prompt and `resolveCatalogModel()` in TypeScript.
