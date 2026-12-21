# Architecture — TokenCut (by Meterline)

## System Diagram

```mermaid
flowchart TD
    U[Visitor Browser] -->|1. Plain English| API_IN[POST /api/intake]
    API_IN -->|Rate Limit + $5/day Cap| LLM[Groq / Gemini / OpenRouter / OpenAI]
    LLM -->|JSON + Zod Validation| API_IN
    API_IN -->|Inferred Fields for Review| U
    U -->|2. Manual / Reviewed Lines| ENG[Deterministic Cost Engine]
    ENG -->|Results + Lever Chart| U
    U -->|3. Email + Optional Info| API_REP[POST /api/reports]
    API_REP -->|Re-compute & Store| DB[(Neon Postgres / Local Fallback)]
    API_REP -->|Transactional Email| RESEND[Resend API]
    API_REP -->|Return /r/:id| U
    SHARE[Social / X / Slack] -->|Fetch Preview| OG[/r/:id/opengraph-image]
```

## Data Flow (Plain-English Input to Final Report)
1. **Intake (Optional AI):** User types a plain-English description (max 1,500 chars) and clicks **Extract Workload Fields**. `POST /api/intake` checks IP rate limits (10 req/min) and the hard **$5/day** UTC spend cap, calls the configured LLM provider (Groq Llama 3.3 70B → Gemini 2.5 Flash → OpenRouter → OpenAI) with `temperature: 0.1`, and validates the JSON against `IntakeResponseSchema` (Zod).
2. **Review & Edit Gate:** Extracted lines are rendered in the form with **AI-inferred** badges on estimated fields. Nothing is calculated until the user reviews/edits and clicks **Calculate My Savings**. If AI fails, times out (8.5s abort), or is disabled, the UI falls back to the manual form with a clear banner.
3. **Deterministic Cost Engine:** Runs pure TypeScript (`evaluateWorkload` in `src/lib/cost-engine.ts`) sequentially:
   `Model Downgrade -> Prompt Caching (on target model) -> Batch Pricing -> 35% Routing (good_enough only) -> 20% Meterline Committed Discount`.
4. **Lead Capture & Public Share:** `POST /api/reports` re-computes the report server-side, stores the lead + report in Neon Postgres (`tokencut_reports`), emails the link via Resend, and returns `/r/[id]`. The public route strips `email`, `companyName`, and `role`, and renders a dynamic `1200x630` PNG Open Graph image via `next/og`.

## Why This Stack
- **Next.js (App Router) + TypeScript:** Single deployable unit for SSR public share pages (`/r/[id]`), dynamic `next/og` image generation, and serverless API routes with end-to-end Zod + TypeScript types.
- **Tailwind CSS:** Zero runtime CSS-in-JS overhead, fast mobile Lighthouse scores, and no prebuilt dashboard templates.
- **Neon Postgres (`@neondatabase/serverless`) + Resend:** Serverless-native HTTP drivers that avoid connection-pool exhaustion on Vercel, with a local `.data/reports.json` fallback for zero-config local testing.

## Bounding LLM Cost & Latency
- **8.5s `AbortController` timeout** on `/api/intake` so hung upstream calls fall back cleanly to manual entry.
- **1,500-character input cap** + **10 req/min per-IP rate limit**.
- **Hard $5.00/day UTC spend cap** tracked in `src/lib/rate-limit.ts` (~$0.002/call conservative estimate = max 2,500 AI calls/day). When hit, `/api/intake` returns HTTP 503 with `fallbackToManual: true`.

## Scaling to 10,000 Reports / Day
1. **Shared Rate-Limit & Spend State:** Move `ipBuckets` and `dailySpend` from in-memory Maps to **Upstash Redis** (`INCR` + `EXPIRE`) so limits hold across serverless instances.
2. **Async Email Queue:** Offload Resend calls to a background queue (e.g., Upstash QStash / Inngest) so `/api/reports` responds in `<80ms`.
3. **Edge Caching for Public Reports:** Cache `/r/[id]` and `/r/[id]/opengraph-image` with `Cache-Control: public, s-maxage=86400` since saved reports are immutable snapshots.
4. **Pricing Snapshot Versioning:** Store `catalogVersion` on each saved report so future pricing updates never silently alter historical shared URLs.
