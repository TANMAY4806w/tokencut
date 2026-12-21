# TokenCut (by Meterline)

Free LLM Cost Optimizer that turns a plain-English or manual workload description into an actionable monthly and annual savings breakdown across 6 model providers. Built as a zero-login workload audit and lead-generation asset for engineering teams and founders.

- **GitHub Repo:** https://github.com/TANMAY4806w/tokencut
- **Live Deployed URL:** https://tokencut-nine.vercel.app/
- **Demo Video:** [Watch on YouTube](https://youtu.be/23re7QwG-oY) ([MP4 in repo](docs/demo/tokencut-demo.mp4))

## Screenshots

![Plain-English AI Intake & Hero](docs/screenshots/01-intake.png)
![Headline Savings & Meterline Call Banner](docs/screenshots/02-results-headline.png)
![Optimization Lever Breakdown Chart](docs/screenshots/03-lever-chart.png)
![Per-Line Breakdown & Top 3 Model Options](docs/screenshots/04-top3-options.png)

## Quick Start

### 1. Install & Run Locally
```bash
npm install
npm run dev
```

### 2. Environment Variables
Create `.env.local` (never commit secrets):
```env
# Optional: enables Plain-English AI Intake (falls back cleanly to manual form if omitted)
GROQ_API_KEY=
GEMINI_API_KEY=
OPENROUTER_API_KEY=
OPENAI_API_KEY=

# Optional: Neon Postgres connection string (falls back to local .data/reports.json in dev)
DATABASE_URL=

# Optional: Resend API key for transactional report emails (logs preview in console if omitted)
RESEND_API_KEY=
RESEND_FROM_EMAIL=TokenCut <onboarding@resend.dev>

# Optional: Canonical origin for email links
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Verify
```bash
npm run lint
npx next typegen
npm run typecheck
npm test
```

### 4. Deploy
Push to `main` and import into **Vercel** with the environment variables above configured in Project Settings.

## Decisions (5 Key Trade-offs)
1. **Strict Sequential Lever Order vs. Multiplicative Stacking:** We apply `Downgrade -> Caching (on target model) -> Batch -> 35% Routing -> 20% Meterline` sequentially so savings never exceed 100% or double-count caching on a model you're replacing.
2. **LLM Used Only for Intake Extraction:** Zero financial math touches the LLM. An 8.5s timeout, Zod schema validation, and a hard `$5/day` cap ensure AI failures fall back gracefully to the manual form.
3. **Review-Before-Calculate Gate:** AI-extracted fields are highlighted with `AI-inferred` badges and require user confirmation before computing dollars, preventing silent wrong assumptions on token counts.
4. **In-Memory Rate Limiter + `$5/day` Cap (for MVP):** Avoided adding Redis on Day 5 to keep deployment simple; documented the exact Upstash Redis migration path in `ARCHITECTURE.md` for 10k reports/day.
5. **Neon Serverless + Local JSON Fallback:** Using `@neondatabase/serverless` in production with a zero-config `.data/reports.json` fallback locally lets anyone clone and test the full save/share flow immediately without provisioning a database first.
