# Build Log — TokenCut (Meterline LLM Cost Optimizer)

## Day 1 — 2026-12-15
**Hours worked:** 1.5
**Shipped today:**
- Named the product **TokenCut** (by Meterline) and mapped out the 6-day architecture and MVP scope.
- Scaffolded the Next.js (App Router) + TypeScript + Tailwind CSS project with Vitest and Zod.
- Defined core domain types and Zod schemas in `src/lib/types.ts` covering 6 providers, 6 task types, quality tiers, caching, and batch pricing fields.
- Created public GitHub repo (`TANMAY4806w/tokencut`) and fixed `.github/workflows/ci.yml` to run `npx next typegen` before `tsc --noEmit` so CI runs green on every push to `main`.
**Learned:**
- Running `tsc --noEmit` in a fresh CI container fails on Next.js `LayoutProps` unless `npx next typegen` runs first.
- Keeping the cost engine strictly deterministic (with Zod-validated inputs) from Day 1 prevents AI hallucination from leaking into financial math later.
**Stuck on:**
- Need to verify live per-token, prompt-cache, and batch pricing across all 6 providers before hardcoding the catalog.
**Tomorrow:**
- Research official pricing and build the deterministic cost engine + unit tests.

## Day 2 — 2026-12-16
**Hours worked:** 0
**Shipped today:**
- None (took the day off due to personal schedule; resumed right after midnight on Dec 17).
**Learned:**
- Leaving a 1-day buffer requires keeping the remaining days tightly scoped to hit 5+ distinct commit days.
**Stuck on:**
- Nothing technical; resuming with pricing research and the deterministic cost engine.
**Tomorrow:**
- Verify official pricing across all 6 providers, ship `catalog.ts`, `cost-engine.ts`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, and 8+ passing tests.

## Day 3 — 2026-12-17
**Hours worked:** 2.0
**Shipped today:**
- Verified December 2026 official pricing across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq) and documented every URL in `PRICING_SOURCES.md`.
- Built the 18-model catalog (`src/lib/catalog.ts`) with task-specific quality tiers documented in `MODEL_TIERS.md`.
- Implemented the deterministic cost engine (`src/lib/cost-engine.ts`) with strict sequential, non-double-counting lever order (downgrade -> prompt caching -> batch -> 35% routing -> 20% Meterline committed discount).
- Added 8 unit tests in `src/lib/__tests__/cost-engine.test.ts` (10 total tests) and documented them in `TESTS.md`.
**Learned:**
- Groq's Batch API cannot be stacked with prompt caching, so the engine explicitly disables batch on Groq when prompt caching is active rather than overstating savings.
- Applying caching on the downgraded model instead of the original flagship model prevents inflated savings numbers that engineers immediately distrust.
**Stuck on:**
- Need to schedule 3 real 10–15 minute customer conversations with developers/founders paying for LLM APIs before submission.
**Tomorrow:**
- Build the plain-English LLM intake endpoint, UI, DB/email lead capture, and shareable OG report URL.

## Day 4 — 2026-12-18
**Hours worked:** 0
**Shipped today:**
- None (college/schedule commitments; planned a single focused sprint on Day 5 to complete all remaining MVP features).
**Learned:**
- Batching UI + backend integration into one cohesive sprint avoids half-wired API routes.
**Stuck on:**
- Still need to complete the 3 real customer interviews before final submission.
**Tomorrow:**
- Ship plain-English intake (`/api/intake`), abuse protection ($5/day cap + IP rate limit), full results UI + charts, Neon/Resend lead capture, shareable `/r/[id]` + dynamic OG image, and core engineering/business docs.

## Day 5 — 2026-12-19
**Hours worked:** 4.5
**Shipped today:**
- Built `POST /api/intake` with Gemini/OpenAI JSON extraction, Zod schema validation, 8.5s timeout fallback, IP rate limiting, and a hard **$5/day** UTC spend cap (`src/lib/rate-limit.ts`, `src/lib/intake.ts`), plus 4 unit tests in `src/lib/__tests__/intake.test.ts` (14 total tests).
- Built the full interactive frontend (`src/components/OptimizerApp.tsx`) with `localStorage` persistence, AI-inferred field badges, review-before-calculate gate, lever bar chart, top-3 model comparison table, and honest `<$50/mo` vs `>=$1,000/mo` Meterline CTAs.
- Built `POST /api/reports` with Neon Postgres (`@neondatabase/serverless`) + local JSON fallback, Resend transactional email, privacy-stripped `/r/[id]` public page, and dynamic `1200x630` Open Graph image (`/r/[id]/opengraph-image.tsx`).
- Wrote `PROMPTS.md`, `ARCHITECTURE.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, and `METRICS.md`.
**Learned:**
- Re-running `evaluateWorkload()` server-side inside `POST /api/reports` guarantees a malicious client can't spoof a fake "$50,000/mo savings" OG card.
**Stuck on:**
- Need to deploy to Vercel with Neon + Resend + Gemini keys, run Lighthouse mobile audit, and complete the 3 real customer interviews for `CUSTOMER_CONVERSATIONS.md`.
**Tomorrow:**
- Deploy live URL on Vercel, run Lighthouse mobile check, conduct & document the 3 real customer interviews, and write `RETRO.md`.
