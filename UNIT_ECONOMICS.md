# Unit Economics (`UNIT_ECONOMICS.md`)

## 1. Customer Value (LTV) to Meterline
Assume Meterline targets teams spending at least **$5,000/month** on LLM APIs before optimization:
- **Post-optimization Meterline spend:** ~$3,000/month ($36,000/year) in committed capacity + routed traffic.
- **Meterline net gross margin:** **15%** (blend of committed-use volume spread from providers + routing gateway fee).
- **Annual Gross Profit per Customer:** `$36,000 × 15% = $5,400/year`.
- **Assumed Retention:** 18 months average (1.5 years) -> **LTV = $8,100** per converted customer.

## 2. Customer Acquisition Cost (CAC) by Channel
| Channel | Monthly Cost | Est. Customers / Mo | Implied CAC |
| :--- | :---: | :---: | :---: |
| **Organic / Show HN / X Content** | $300 (founder time/design) | 2 | **$150** |
| **Direct CTO Outbound (LinkedIn/X)** | $400 (time + tools) | 2 | **$200** |
| **Shareable `/r/[id]` OG Loop** | $50 (infra/email) | 1 | **$50** |
| **Blended Tool Infra (Vercel + Neon + LLM)** | $60/mo | 5 total | **$12/customer** |

**Blended CAC:** `($300 + $400 + $50 + $60) / 5 = $162` (or ~$500–$1,200 once sales-assist AE time is included). Even at **$1,000 fully-loaded CAC**, **LTV:CAC = 8.1x**.

## 3. Funnel Conversion Math (Report -> Call -> Paying)
For **1,000 completed TokenCut reports/month**:
- **25% save report (email captured):** `250 leads`
- **20% of leads qualify (`>= $1,000/mo` savings) & book a call:** `50 calls booked`
- **15% of calls close into Meterline committed capacity:** `7.5 -> 7 paying customers/month`
- **Monthly New Gross Profit:** `7 × $450/mo = $3,150/mo` ($37,800 annualized gross profit added *every month*).
- **Break-even:** At $810/mo total tool + outbound cost, **1 paying customer every 6 months** already covers the tool's operating cost.

## 4. Path to $1M ARR in 18 Months
- **Target:** `$1,000,000 ARR` = `$83,333 MRR` (net revenue to Meterline, i.e., 15% take-rate on ~$555k/mo of routed LLM spend).
- **Customers needed:** At `$450/mo` net MRR per customer (`$5,400/yr`), Meterline needs **~185 active customers** (or ~90 customers if average spend is $10k/mo).
- **What must be true for TokenCut to drive this:**
  1. **Traffic scale:** Grow from 1,000 to **3,500+ reports/month** by Month 9 via SEO ("OpenAI vs Claude cost calculator"), open-source pricing JSON, and the `/r/[id]` share loop.
  2. **20%+ call-booking rate on `$1k+/mo` savers:** Requires instant trust in the math (no fake savings, transparent `PRICING_SOURCES.md`).
  3. **Self-serve onboarding for `$500–$2k/mo` teams:** Sales calls alone won't scale to 185 customers cleanly; adding a one-click Meterline gateway key after the report lets mid-market teams convert without a call.
