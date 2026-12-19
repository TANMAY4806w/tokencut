# Metrics (`METRICS.md`)

## North Star Metric
**Qualified High-Savings Reports Saved per Week** (reports saved with email where `totalMonthlySavings >= $1,000/month`).
- **Why:** TokenCut is a lead-generation tool used a few times a year by any given team—**Daily Active Users (DAU) is the wrong metric**. A single saved report from a team overspending by $1,000+/month is a direct, high-intent pipeline signal for Meterline's committed-capacity sales team.

## 3 Input Metrics That Drive It
1. **Workload Completion Rate:** `% of landing visitors who reach the Results view` (measures whether plain-English intake + manual fallback removes friction).
2. **Email Capture Rate on Results:** `% of users viewing results who submit their email to save/share the report` (measures trust in the deterministic math and value of the shareable link).
3. **Share-to-Visit Multiplier:** `New sessions arriving via /r/[id] links ÷ total saved reports` (measures whether the dynamic OG card and privacy-stripped public link actually drive organic referrals).

## What We'd Instrument First
1. **`intake_submitted` & `intake_fallback_triggered`**: Tracks how often users use plain-English AI intake vs. hitting errors/rate-limits/manual fallback.
2. **`report_calculated`**: Captures `currentMonthlySpend`, `totalMonthlySavings`, and `savingsTier` (`high_meterline` | `standard` | `already_efficient`) without storing PII.
3. **`lead_saved` & `public_report_viewed`**: Connects saved reports to `/r/[id]` referrals and Meterline call-booking clicks.

## What Number Would Make Us Change Direction
- **If Email Capture Rate on `$1,000+/mo` savings reports is `< 8%` after 200+ calculations:** Users either don't trust the math (so we should show an interactive formula breakdown and live spot-check comparison) or don't value a saved PDF/link enough to trade their email (so we should gate the "Top 3 Model Migration Code Snippets" behind email instead).
- **If `intake_fallback_triggered` exceeds `15%`:** The LLM prompt or schema validation is too brittle and needs tightening before scaling traffic.
