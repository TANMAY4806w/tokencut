# Landing Copy (`LANDING_COPY.md`)

## Hero Headline (7 words)
**Stop Overpaying for Frontier LLM APIs**

## Subheadline (24 words)
Describe your LLM workload in plain English or fill the form. See exact monthly savings from downgrades, caching, batching, and routing in seconds.

## Primary CTA Copy
**Calculate My Savings**

## Social Proof Block *(Mocked — labeled as mocked per assignment rules)*
> **[MOCKED FOR PROTOTYPE]**
> *"We were sending 180k support classifications/month to a frontier model. TokenCut showed us a $2,400/mo leak in 20 seconds."* — **Engineering Lead, Series A SaaS (Mocked)**
> *"Turning on prompt caching + 24h batching cut our nightly eval bill by 68%."* — **Founding Engineer, DevTools Startup (Mocked)**

## FAQ (5 Real Questions)

1. **Is my data stored?**
   No, unless you explicitly click "Email & Generate Shareable Link" at the end. Your workload inputs stay in your browser (`localStorage`). If you save a report, we store your email privately and strip your email and company name from the public `/r/[id]` URL.

2. **How accurate is this?**
   Every calculation uses deterministic TypeScript math against published per-million token, cache, and batch rates documented in `PRICING_SOURCES.md`. We apply levers sequentially (downgrade -> caching -> batch -> routing -> Meterline 20%) so savings are never double-counted.

3. **Why did you ask me to review AI-extracted fields first?**
   When you describe a workload in plain English, token counts and prefix ratios are estimates. We highlight every AI-inferred field so you can correct it before any dollar figure is computed.

4. **What if my stack is already cheap?**
   If your potential savings are under $50/month, TokenCut tells you honestly instead of inventing fake savings, and offers a one-time alert if provider prices drop for your stack.

5. **How does Meterline save an extra 20%?**
   Meterline aggregates committed-use API capacity across providers and routes easy requests to smaller models automatically, passing a flat 20% committed discount on top of list prices.
