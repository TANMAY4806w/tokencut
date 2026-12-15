# TokenCut (by Meterline)

Free LLM Cost Optimizer that turns a plain-English or manual workload description into an actionable monthly and annual savings breakdown across 6+ model providers. Built as a lead-generation and workload-audit tool for engineering teams and founders.

## Status (Day 1 — 2026-12-15)
- [x] Project scaffolded (Next.js App Router, TypeScript, Tailwind CSS, Zod, Vitest)
- [x] Core domain types & Zod schemas (`src/lib/types.ts`)
- [x] GitHub Actions CI (`lint`, `typecheck`, `test`)
- [ ] Official pricing & benchmark sources (`PRICING_SOURCES.md`, `MODEL_TIERS.md`)
- [ ] Deterministic cost engine
- [ ] Plain-English LLM intake + manual fallback
- [ ] Results dashboard, lead capture, shareable public URL & dynamic OG image

## Quick Start

```bash
npm install
npm run dev
```

## Verification

```bash
npm run lint
npm run typecheck
npm test
```
