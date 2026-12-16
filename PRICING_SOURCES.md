# Pricing Sources

Every token, cache, and batch price in `src/lib/catalog.ts` is traced to official provider documentation checked on **2026-12-17**.

## OpenAI
- `gpt-6-astra`: input $10.00 / output $50.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- `gpt-6.1-sol`: input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- `gpt-6-luna`: input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- Prompt caching: 30-minute TTL write 1.25x base input ($12.50 / $2.50 / $0.125), cached read $1.00 / $0.10 / $0.01 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- Batch API: 50% discount on standard token rates for 24h async jobs — https://openai.com/api/pricing/ — checked 2026-12-17

## Anthropic
- `claude-opus-5.5`: input $4.00 / output $20.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-17
- `claude-sonnet-5.5`: input $2.00 / output $10.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-17
- `claude-haiku-5.5`: input $0.10 / output $0.50 per 1M tokens (<=100K prompt tier) — https://claude.com/pricing — checked 2026-12-17
- Prompt caching: 5-minute TTL write 1.25x base input ($5.00 / $2.50 / $0.125), cache read $0.20 / $0.10 / $0.01 per 1M tokens — https://claude.com/pricing — checked 2026-12-17
- Batch API: 50% discount on standard input/output rates — https://claude.com/pricing — checked 2026-12-17

## Google (Gemini)
- `gemini-4-carbon`: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- `gemini-4-hydrogen`: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- `gemini-3.8-flash`: input $0.75 / output $3.75 per 1M tokens (introductory rate through 2026-12-31) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Context caching: cache read ~10% of base input ($0.40 / $0.15 / $0.075 per 1M tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Batch API: 50% discount on standard interactive rates — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17

## Mistral AI
- `mistral-large-4`: input $1.36 / output $4.18 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- `mistral-large-3`: input $0.50 / output $1.50 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- `mistral-small-4`: input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- Prompt caching: cache read $0.14 (Large 4) / $0.015 (Small 4) per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17

## DeepSeek
- `deepseek-v4-pro` (Peak UTC): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- `deepseek-flash` (Peak UTC): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- `deepseek-flash-offpeak` (Off-Peak UTC): input $0.15 / output $0.60 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Prompt caching: cache hit $0.044 (V4 Pro peak) / $0.006 (Flash peak) / $0.003 (Flash off-peak) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17

## Groq (Hosted Open-Weight)
- `qwen-3.8-27b-groq`: input $0.80 / output $4.00 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
- `gpt-oss-120b-groq`: input $0.15 / output $0.60 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
- `gpt-oss-20b-groq`: input $0.075 / output $0.30 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
- Prompt caching: cache read 50% of input on GPT-OSS models ($0.075 / $0.0375) — https://groq.com/pricing — checked 2026-12-17
- Batch API: 50% discount on token rates (non-stackable with prompt caching on Groq; our engine models this conservatively) — https://groq.com/pricing — checked 2026-12-17
