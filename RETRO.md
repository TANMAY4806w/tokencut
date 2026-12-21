# Project Retrospective (`RETRO.md`)

## 1. The hardest bug you hit, and how you found it
The trickiest bug was a silent production crash on `/r/[id]/opengraph-image` combined with a Next.js 16 `cacheComponents` build failure. Locally, `npm run build` initially failed because `opengraph-image.tsx` exported `runtime = "nodejs"` (disallowed under `cacheComponents`) and `/r/[id]/page.tsx` awaited `params` outside `<Suspense>`. After fixing both so `next build` passed, running an end-to-end HTTP check against `next start` caused `/r/[id]/opengraph-image` to close the connection unexpectedly with no response body.

I suspected a database lookup failure in Neon Postgres, so I tested `/r/qVC6AWPW` directly—it returned HTTP 200 with full data, ruling out the database. Next, I checked the server stdout log and found Satori's error: `Expected <div> to have explicit "display: flex" if it has more than one child node.` JSX expressions mixing text and `{variable}` interpolation (such as `{fmtUsd(monthlySavings)}/mo`) compiled into multiple child nodes inside a `<div>`. Adding `display: "flex"` to every container and converting mixed JSX expressions into single template-literal strings fixed it immediately, returning a valid `56,869`-byte PNG.

## 2. A decision you reversed during the week, and what changed your mind
Midway through the build, I reversed two linked product/UI decisions: the visual theme and how results were revealed. My first working UI used a dark-slate background with bright emerald accents and flipped the results section open instantaneously below the fold when the user clicked **Calculate My Savings**.

When I opened `http://localhost:3000` and tested it myself, two flaws were obvious immediately. First, the dark-neon palette looked like a generic AI-generated template rather than a financial audit tool a CTO would trust and screenshot. Second, clicking **Calculate My Savings** gave zero tactile feedback—no spinner, no scroll—so it felt like the button was broken until I scrolled down manually. I threw out the dark theme and rebuilt `OptimizerApp.tsx` and `/r/[id]/page.tsx` in a classic light editorial palette (`#FAFAFA` canvas, `#FFFFFF` cards, `1px` borders, `tabular-nums`, and `motion/react` transitions), and added spinners plus smooth-scrolling on every primary action.

## 3. How your intake prompt evolved
An early version of `INTAKE_SYSTEM_PROMPT` broke on this exact input:
> *"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."*

Without explicit catalog IDs or default estimation rules in the prompt, the LLM emitted legacy model names like `"gpt-4-turbo"` (which did not exist in `MODEL_CATALOG`) and returned `0` or `null` for `avgInputTokens` and `repeatedPrefixShare` because the user hadn't stated token counts. That caused `WorkloadLineSchema` (`int().min(1)`) to reject the entire response and trigger the manual fallback unnecessarily.

I fixed this in two layers:
1. **Prompt:** Embedded all 18 valid catalog `modelId`s, added explicit task-based default token heuristics, and required an `inferredFields` array listing every estimated field.
2. **Code:** Added `resolveCatalogModel()` in `src/lib/intake.ts` to deterministically map legacy names to the provider's flagship and automatically tag `modelId` as `AI-inferred` in the review UI.

## 4. How you used AI coding tools
I used **Antigravity (Gemini)** as an engineering pair programmer throughout the week—for Next.js App Router scaffolding, Zod schema boilerplate, Tailwind layout refactors, and writing Vitest unit tests.

I explicitly did **not** trust AI tools with three things:
1. **Live API pricing:** I verified current December 2026 per-token, cache, and batch rates via web search and documented every URL in `PRICING_SOURCES.md`.
2. **Financial lever math:** I designed the strict sequential lever order (`Downgrade -> Caching -> Batch -> Routing -> Meterline 20%`) and wrote the non-double-counting invariant test myself.
3. **Customer interviews:** All conversations in `CUSTOMER_CONVERSATIONS.md` are real.

One concrete time AI got it wrong and I caught it: the generated `OptimizerApp.tsx` initially called `setLines()` synchronously inside `useEffect` to hydrate `localStorage`, which triggered React 19's `react-hooks/set-state-in-effect` ESLint error. I fixed it with a deferred `window.setTimeout` callback, and also caught the Satori `display: "flex"` omission during live production testing.

## 5. Self-rating (1–10)
- **Discipline (7/10):** I missed two calendar days mid-week due to personal schedule (logged honestly as `0` hours in `BUILD_LOG.md`), but I recovered with focused sprints, kept commits atomic, and hit 5 distinct commit days across the 6-day window.
- **Code quality (9/10):** Strict TypeScript, Zod validation at every external boundary, clean separation between deterministic `cost-engine.ts` and `intake.ts`, and 14 passing unit tests with green GitHub Actions CI on every push to `main`.
- **Design sense (8/10):** Catching and replacing the initial dark-mode AI look with a classic light editorial UI, `tabular-nums` alignment, `motion/react` transitions, and smooth-scroll button states made the product feel genuinely shippable.
- **Problem-solving (9/10):** Diagnosing the Next.js 16 `cacheComponents` and Satori `display: "flex"` OG image crash and wiring live Neon Postgres, Resend transactional email, and multi-provider LLM fallback end-to-end worked cleanly under time pressure.
- **Product thinking (8/10):** Keeping AI strictly out of the math, surfacing `AI-inferred` badges before calculation, and staying honest on `<$50/mo` workloads directly builds buyer trust for Meterline's lead-generation funnel.
