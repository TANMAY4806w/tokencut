# Go-To-Market Plan (`GTM.md`)

## Exact Target User
**VP of Engineering, CTO, or Staff Infrastructure Engineer at a Seed to Series B SaaS/AI startup (10–60 employees)** spending **$2,000–$30,000/month** on OpenAI or Anthropic APIs. Not hobbyists or solo indie hackers spending $15/month.

## The Trigger Moment
Two events trigger the search:
1. **Finance / Board Review:** The monthly cloud + AI bill spikes 40% after a feature launch, and the CFO/CEO asks *"Why is our OpenAI bill $9k/month?"*
2. **New Model Launch:** A cheaper mid-tier or Flash model launches, and the engineering lead searches *"GPT-6 vs Sonnet vs Flash cost calculator"* or *"how to cut OpenAI API costs without hurting quality"* because nobody has time to build a spreadsheet.

## Where They Spend Time Online
- **Newsletters:** *The Pragmatic Engineer*, *Latent Space*, *TLDR AI*, *Ben's Bites*.
- **Communities & Discords:** *Latent Space Discord*, *Hacker News* (Show HN), *r/LocalLLaMA* & *r/LLMDevs*, *AI Engineer* Slack/Discord.
- **X (Twitter) Lists:** AI infra engineers, Vercel/Supabase/LangChain builders, and FinOps founders.

## First 100 Users in 30 Days ($0 Paid Budget)
1. **Days 1–7 — "Benchmark Roast" Posts (Target: 35 users):** Publish a tear-down post on Hacker News & X showing 3 real anonymized workloads (support bot, nightly tagger, RAG pipeline) and how much money teams burn by skipping prompt caching + model routing, linking directly to TokenCut.
2. **Days 8–15 — Direct Founder/Eng-Lead Audits (Target: 30 users):** DM 40 Seed/Series A CTOs on LinkedIn/X who recently posted about shipping an AI feature. Offer a 60-second custom TokenCut link pre-filled with their public use case.
3. **Days 16–25 — Open-Source Pricing Repo + Show HN (Target: 25 users):** Open-source TokenCut's verified `PRICING_SOURCES.md` + `MODEL_TIERS.md` JSON feed as a standalone GitHub repo/gist and cross-link from `r/LLMDevs` and *Latent Space* Discord.
4. **Days 26–30 — Shareable OG Loop (Target: 10+ users):** Every saved report generates a `/r/[id]` card showing exact `$X,XXX/yr` saved; encourage users to drop their anonymized card in internal Slack `#eng-infra` or X threads.

## One Distribution Channel Only Meterline Could Use
**"Bring Your Own Invoice" Onboarding via Meterline's Routing Gateway Docs:** Meterline already sits in front of production LLM traffic and sells committed-use capacity. Embedding TokenCut inside Meterline's SDK/proxy error and billing alerts (*"You spent $4,200 on Opus for classification—run TokenCut on your last 7 days of logs"*) gives Meterline zero-CAC access to qualified, high-spend buyers at the exact moment they feel billing pain.

## What Good Week-1 Numbers Look Like
- **300+ unique visitors** from Launch / Show HN / X
- **120+ completed calculations** (40% visitor-to-calculation rate)
- **30+ saved reports / emails** (25% calculation-to-lead rate)
- **8+ high-savings leads (`>= $1,000/mo` potential savings)** requesting a Meterline call
