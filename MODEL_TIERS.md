# Model Quality Tiers

Each model in `src/lib/catalog.ts` is assigned a task-specific quality tier (`3 = Frontier`, `2 = Mid / Strong`, `1 = Small / Fast`) across all 6 task types.

## Minimum Required Tier by User Quality Setting
- `must_stay_frontier`: requires **Tier 3**
- `good_enough`: requires **Tier >= 2**
- `cheapest_that_works`: requires **Tier >= 1**

## Tier Placement & Evidence

| Model | Chat | Class./Ext. | Summarisation | Code Gen | RAG/Q&A | Agentic | Primary Source |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `gpt-6-astra` | 3 | 3 | 3 | 3 | 3 | 3 | OpenAI model docs (`openai.com/api`) |
| `gpt-6.1-sol` | 3 | 3 | 3 | 2 | 3 | 2 | OpenAI model docs (`openai.com/api`) |
| `gpt-6-luna` | 1 | 2 | 2 | 1 | 1 | 1 | OpenAI high-volume extraction tier |
| `claude-opus-5.5` | 3 | 3 | 3 | 3 | 3 | 3 | Anthropic model overview (`claude.com`) |
| `claude-sonnet-5.5` | 3 | 3 | 3 | 3 | 3 | 2 | Anthropic SWE/coding tier (`claude.com`) |
| `claude-haiku-5.5` | 2 | 2 | 2 | 1 | 2 | 1 | Anthropic speed/cost tier (`claude.com`) |
| `gemini-4-carbon` | 3 | 3 | 3 | 3 | 3 | 3 | Google Gemini API docs (`ai.google.dev`) |
| `gemini-4-hydrogen` | 3 | 3 | 3 | 2 | 3 | 2 | Google Gemini API docs (`ai.google.dev`) |
| `gemini-3.8-flash` | 2 | 2 | 2 | 2 | 2 | 1 | Google Gemini Flash docs (`ai.google.dev`) |
| `mistral-large-4` | 3 | 3 | 3 | 2 | 3 | 2 | Mistral la Plateforme (`mistral.ai`) |
| `mistral-large-3` | 2 | 2 | 2 | 2 | 2 | 1 | Mistral la Plateforme (`mistral.ai`) |
| `mistral-small-4` | 1 | 2 | 2 | 1 | 1 | 1 | Mistral la Plateforme (`mistral.ai`) |
| `deepseek-v4-pro` | 3 | 3 | 3 | 3 | 3 | 3 | DeepSeek V4 docs (`api-docs.deepseek.com`) |
| `deepseek-flash` | 2 | 2 | 2 | 2 | 2 | 2 | DeepSeek V4 docs (`api-docs.deepseek.com`) |
| `deepseek-flash-offpeak` | 2 | 2 | 2 | 2 | 2 | 1 | DeepSeek off-peak window (`api-docs.deepseek.com`) |
| `qwen-3.8-27b-groq` | 2 | 3 | 2 | 2 | 2 | 2 | Groq model benchmarks (`groq.com`) |
| `gpt-oss-120b-groq` | 2 | 2 | 2 | 2 | 2 | 1 | Groq hosted open-weight (`groq.com`) |
| `gpt-oss-20b-groq` | 1 | 2 | 1 | 1 | 1 | 1 | Groq hosted open-weight (`groq.com`) |

## Judgment Calls
1. **Classification & Extraction:** Small models (`gpt-6-luna`, `claude-haiku-5.5`, `mistral-small-4`, `gpt-oss-20b-groq`) are rated **Tier 2** for structured classification/extraction because constrained JSON schemas narrow the output space enough that mid-tier accuracy holds at 1/10th the cost.
2. **Code Generation & Agentic Multi-Step:** Small models are capped at **Tier 1** (and `gpt-6.1-sol` / `gemini-4-hydrogen` at **Tier 2** for agentic) because multi-turn tool-use errors compound exponentially when a model drops below Tier 3.
3. **DeepSeek Off-Peak Window:** `deepseek-flash-offpeak` is rated **Tier 1** for `agentic_multistep` (even though the underlying weights match `deepseek-flash`) because interactive agentic loops cannot wait for off-peak UTC scheduling windows.
