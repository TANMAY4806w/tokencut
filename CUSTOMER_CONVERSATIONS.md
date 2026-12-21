# Customer Conversations (`CUSTOMER_CONVERSATIONS.md`)

## 1. Dhruv (AI Developer — American Hairline, Mid-Sized D2C / Clinic Brand)
- **Role & Company Stage:** AI Developer building internal production AI tools (WhatsApp bots, order parsing, interview tools) for a mid-sized D2C/clinic brand.
- **Approximate Monthly LLM Spend:** `$50–$150/month` (via OpenRouter routing Gemini Flash / Flash Lite, GPT-4o-mini, LLaMA 3.1 8B, and Qwen VL).
- **Direct Quotes:**
  1. *"Using big frontier models for everything got expensive fast, so we moved structured extraction (like WhatsApp order parsing) to smaller models like LLaMA 3.1 8B and Flash Lite with a fallback chain."*
  2. *"We didn't use 24h batching since our bots and interview tools were real-time, and prompt caching helped mainly for long, repeated system prompts."*
  3. *"Hard to trust the model swap recommendations when all 3 cheaper options show the exact same copy-pasted trade-off line with no quality/benchmark context, and 'Smart Routing (35%)' isn't explained anywhere."*
  4. *"There's no footer, privacy note, or context on what 'Meterline' is, so I'd hesitate to drop my email just for a share link."*
- **Most Surprising Thing:** That 95%+ of the modeled savings came purely from model tier downgrades—once a team drops to a smaller model, prompt caching and batching barely move the needle in comparison.
- **What It Changed in TokenCut:**
  1. Updated `buildTradeoffNote()` in `src/lib/cost-engine.ts` to include each model's unique `notes` so the Top 3 comparison table never repeats identical copy-pasted trade-off lines.
  2. Added explicit `per 1M` unit labels to model dropdown pricing, clarified **Smart Routing (35% easy traffic to small model)** in the lever chart subtitle, and added a footer explaining **Meterline** and our privacy policy before the email gate.

## 2. Rajat (Indie Developer — Research GPT & Job Hunter)
- **Role & Company Stage:** Independent developer building a personal Research GPT / Job Hunter tool (high-input text reading and key-data extraction).
- **Approximate Monthly LLM Spend:** `~$20/month` on `gemini-3.8-flash` (no context caching).
- **Direct Quotes:**
  1. *"I spend around $20 a month for personal use on gemini-3.8-flash."*
  2. *"No context caching—I just want to read lots of text and from it just fetch important data."*
  3. *"For personal use I don't set up caching; I just pass the text in and pull out the key fields."*
- **Most Surprising Thing:** Even on heavy-reading workflows, solo developers on Flash-tier models skip context caching entirely because `$20/month` feels small enough not to optimize manually.
- **What It Changed in TokenCut:** Reinforced why TokenCut's honest `<$50/mo` ("Already Lean") tier is critical—forcing fake savings on a `$20/mo` Flash user would immediately destroy credibility.

## 3. Vaishnavi (SDE — Nipralo Technologies, HR System)
- **Role & Company Stage:** Software Development Engineer (SDE) at Nipralo Technologies, building an AI-powered HR platform.
- **Approximate Monthly LLM Spend:** Routed via OpenRouter (Claude and other models) plus Whisper for speech-to-text; does not track exact per-model spend separately.
- **Direct Quotes:**
  1. *"We use LLMs in our HR system for resume screening, interview question generation and suggestions, audio-to-text transcription, and audio summarization."*
  2. *"We route models through OpenRouter—including Claude and other models—and use Whisper for transcription."*
  3. *"I don't track exact per-model costs separately since everything runs through OpenRouter."*
- **Most Surprising Thing:** A single B2B HR product runs four distinct AI pipelines (screening, Q-generation, transcription, and audio summarization) under one unified OpenRouter bill without per-workflow cost visibility.
- **What It Changed in TokenCut:** Validated TokenCut's **multi-line workload architecture** (allowing one audit to separate resume screening from summarization/Q-gen) and flagged OpenRouter + speech-to-text (Whisper) as a high-value roadmap addition.
