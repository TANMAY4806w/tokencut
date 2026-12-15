# Build Log — TokenCut (Meterline LLM Cost Optimizer)

## Day 1 — 2026-12-15
**Hours worked:** 1.5
**Shipped today:**
- Named the product **TokenCut** (by Meterline) and mapped out the 6-day architecture and MVP scope.
- Scaffolded the Next.js (App Router) + TypeScript + Tailwind CSS project with Vitest and Zod.
- Defined core domain types and Zod validation schemas in `src/lib/types.ts` covering 6 providers, 6 task types, quality tiers, caching, and batch pricing fields.
- Added `.github/workflows/ci.yml` to run ESLint, `tsc --noEmit`, and Vitest on every push to `main`.
**Learned:**
- Keeping the cost engine strictly deterministic (with Zod-validated inputs) from Day 1 prevents AI hallucination from leaking into financial math later.
- Committing CI and schema tests on Day 1 gives immediate feedback for every feature added over Days 2–6.
**Stuck on:**
- Need to verify live per-token, prompt-cache, and batch pricing across all 6 providers (OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq/Together) before hardcoding the catalog.
**Tomorrow:**
- Research and document official pricing in `PRICING_SOURCES.md` and quality benchmarks in `MODEL_TIERS.md`.
- Implement the deterministic cost engine (with non-double-counting lever order) and write 6+ unit tests.
