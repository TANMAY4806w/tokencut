# Automated Tests

Run all tests locally with:

```bash
npm test
```

## Test Inventory (14 tests across 3 files)

### 1. `src/lib/__tests__/smoke.test.ts` (2 tests)
- Validates `WorkloadLineSchema` accepts well-formed multi-line workload payloads.
- Verifies `WorkloadLineSchema` rejects out-of-range ratios (`repeatedPrefixShare > 1`).

### 2. `src/lib/__tests__/cost-engine.test.ts` (8 tests)
1. **Base monthly cost accuracy:** Verifies exact per-million input/output token math against published rates.
2. **No double-counting invariant:** Proves `downgradeSavings + cachingSavings + batchSavings + routingSavings + meterlineDiscountSavings === currentMonthlyCost - optimisedMonthlyCost`, and confirms caching is computed on the downgraded model rather than the replaced flagship.
3. **Quality gate (`must_stay_frontier`):** Confirms only Tier 3 models are recommended and `routingSavings` stays `0`.
4. **Routing split (`good_enough`):** Verifies 35% routing savings and top-3 alternative comparison output.
5. **Provider-specific constraint (Groq):** Verifies Groq's non-stackable prompt caching + batch rule (`batchSavings === 0` when caching is active).
6. **High-savings lead tier (`high_meterline`):** Confirms workloads saving `>= $1,000/month` trigger the Meterline tier and `12x` annual savings calculation.
7. **Low-savings honesty (`already_efficient`):** Confirms already-optimized small workloads (`< $50/month` savings) are flagged honestly without inventing savings.
8. **Invalid model guard:** Verifies an explicit error is thrown for unknown `modelId` values.

### 3. `src/lib/__tests__/intake.test.ts` (4 tests)
1. **Valid structured LLM JSON:** Confirms `parseIntakeResponse()` strips markdown fences and validates against `IntakeResponseSchema`.
2. **Model normalization + inferred tracking:** Confirms legacy/unknown model IDs normalize to the provider's flagship and append `"modelId"` to `inferredFields`.
3. **Malformed & schema-invalid rejection:** Confirms malformed JSON and negative token/request counts throw descriptive errors (triggering manual fallback).
4. **Abuse protection:** Verifies the hard `$5.00/day` UTC LLM spend cap and per-IP rate limiter (`10 req/min`) block excess traffic.
