"use client";

import { useEffect, useMemo, useState } from "react";
import { getModelsByProvider, PROVIDER_LABELS } from "@/lib/catalog";
import { evaluateWorkload } from "@/lib/cost-engine";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type OptimizationReport,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/types";

interface EditableLine extends WorkloadLine {
  inferredFields?: string[];
}

const STORAGE_KEY = "tokencut.workload.v1";

const EXAMPLE_PROMPT =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const DEFAULT_LINES: EditableLine[] = [
  {
    id: "line-default-1",
    label: "Customer Support Bot",
    provider: "openai",
    modelId: "gpt-6-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.65,
    batchableShare: 0,
  },
  {
    id: "line-default-2",
    label: "Nightly Ticket Tagger",
    provider: "openai",
    modelId: "gpt-6-astra",
    requestsPerMonth: 200_000,
    avgInputTokens: 500,
    avgOutputTokens: 60,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.4,
    batchableShare: 1.0,
  },
];

const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat / Assistant",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic_multistep: "Agentic / Multi-step",
};

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

function fmtUsd(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: value > 0 && value < 10 ? 2 : 0,
    maximumFractionDigits: value > 0 && value < 10 ? 2 : 0,
  })}`;
}

export default function OptimizerApp() {
  const [lines, setLines] = useState<EditableLine[]>(DEFAULT_LINES);
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);

  // Plain-English intake state
  const [plainText, setPlainText] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{
    type: "info" | "warning";
    text: string;
  } | null>(null);
  const [pendingReview, setPendingReview] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // Lead capture state
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("$1k–$5k/mo");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedLink, setSavedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as EditableLine[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setLines(parsed);
          }
        }
      } catch {
        // Ignore storage read errors
      } finally {
        setHasLoadedStorage(true);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!hasLoadedStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Ignore storage write errors
    }
  }, [lines, hasLoadedStorage]);

  const report: OptimizationReport | null = useMemo(() => {
    if (!showResults || pendingReview || lines.length === 0) return null;
    try {
      return evaluateWorkload(lines);
    } catch {
      return null;
    }
  }, [lines, showResults, pendingReview]);

  async function handlePlainEnglishParse() {
    if (plainText.trim().length < 5) {
      setIntakeNotice({
        type: "warning",
        text: "Please enter at least a short sentence describing your LLM workload.",
      });
      return;
    }

    setIsParsing(true);
    setIntakeNotice(null);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainText }),
      });
      const data = (await res.json()) as {
        fallbackToManual?: boolean;
        error?: string;
        lines?: EditableLine[];
        providerUsed?: string;
      };

      if (data.fallbackToManual || !data.lines || data.lines.length === 0) {
        setIntakeNotice({
          type: "warning",
          text:
            data.error ??
            "AI intake unavailable—please review or fill the manual workload form below.",
        });
        setPendingReview(false);
        return;
      }

      setLines(data.lines);
      setPendingReview(true);
      setShowResults(false);
      setSavedLink(null);
      setIntakeNotice({
        type: "info",
        text: `Extracted ${data.lines.length} workload line(s) via ${data.providerUsed ?? "AI"}. Review any highlighted AI-inferred fields below, then click "Calculate Savings".`,
      });
    } catch {
      setIntakeNotice({
        type: "warning",
        text: "Network error reaching AI intake. Switched to manual workload form below.",
      });
      setPendingReview(false);
    } finally {
      setIsParsing(false);
    }
  }

  function updateLine(index: number, patch: Partial<EditableLine>) {
    setLines((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const next = { ...item, ...patch };
        if (patch.provider && patch.provider !== item.provider) {
          const models = getModelsByProvider(patch.provider);
          if (models[0]) next.modelId = models[0].id;
        }
        if (item.inferredFields) {
          const editedKeys = Object.keys(patch);
          next.inferredFields = item.inferredFields.filter(
            (f) => !editedKeys.includes(f)
          );
        }
        return next;
      })
    );
    setSavedLink(null);
  }

  function addLine() {
    const newLine: EditableLine = {
      id: `line-${Date.now()}`,
      label: `Workload ${lines.length + 1}`,
      provider: "anthropic",
      modelId: "claude-opus-5.5",
      requestsPerMonth: 25_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 300,
      taskType: "rag_qa",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.2,
    };
    setLines((prev) => [...prev, newLine]);
    setSavedLink(null);
  }

  function removeLine(index: number) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, idx) => idx !== index));
    setSavedLink(null);
  }

  function handleCalculate() {
    setPendingReview(false);
    setShowResults(true);
    setSavedLink(null);
  }

  async function handleSaveReport(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName: companyName || undefined,
          role: role || undefined,
          spendBand,
          lines: lines.map((line) => ({
            id: line.id,
            label: line.label,
            provider: line.provider,
            modelId: line.modelId,
            requestsPerMonth: line.requestsPerMonth,
            avgInputTokens: line.avgInputTokens,
            avgOutputTokens: line.avgOutputTokens,
            taskType: line.taskType,
            qualityRequirement: line.qualityRequirement,
            repeatedPrefixShare: line.repeatedPrefixShare,
            batchableShare: line.batchableShare,
          })),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        publicPath?: string;
        publicUrl?: string;
      };
      if (!res.ok || !data.publicPath) {
        setSaveError(data.error ?? "Could not save report. Please try again.");
        return;
      }
      const absolute = `${window.location.origin}${data.publicPath}`;
      setSavedLink(absolute);
    } catch {
      setSaveError("Network error while saving report.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCopyLink() {
    if (!savedLink) return;
    try {
      await navigator.clipboard.writeText(savedLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  const leverBars = report
    ? [
        { label: "Model Downgrade", value: report.leverTotals.downgradeSavings },
        { label: "Prompt Caching", value: report.leverTotals.cachingSavings },
        { label: "Batch Pricing (24h)", value: report.leverTotals.batchSavings },
        { label: "Smart Routing (35%)", value: report.leverTotals.routingSavings },
        {
          label: "Meterline Committed (20%)",
          value: report.leverTotals.meterlineDiscountSavings,
        },
      ]
    : [];
  const maxBar = Math.max(1, ...leverBars.map((b) => b.value));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-extrabold text-slate-950">
              T
            </div>
            <span className="text-lg font-bold tracking-tight text-white">
              TokenCut
            </span>
            <span className="rounded-full border border-slate-700 px-2 py-0.5 text-xs text-slate-300">
              by Meterline
            </span>
          </div>
          <span className="text-xs text-slate-400">
            No login required • 100% deterministic math
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-10">
        {/* Hero */}
        <section className="space-y-3 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Stop Overpaying for Frontier LLM APIs
          </h1>
          <p className="mx-auto max-w-2xl text-base text-slate-300 sm:text-lg">
            Describe your LLM workload in plain English or fill the form below.
            See exact monthly savings from model downgrades, prompt caching,
            batch pricing, and routing in seconds.
          </p>
        </section>

        {/* Plain-English AI Intake */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-white">
                1. Describe Your Workload (Optional AI Intake)
              </h2>
              <p className="text-sm text-slate-400">
                AI only extracts fields for your review—all cost calculations
                run deterministically in TypeScript.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlainText(EXAMPLE_PROMPT)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition"
            >
              Load example
            </button>
          </div>

          <label htmlFor="plain-english-input" className="sr-only">
            Describe your LLM workload in plain English
          </label>
          <textarea
            id="plain-english-input"
            rows={3}
            maxLength={1500}
            value={plainText}
            onChange={(e) => setPlainText(e.target.value)}
            placeholder={EXAMPLE_PROMPT}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              {plainText.length}/1500 characters
            </span>
            <button
              type="button"
              disabled={isParsing}
              onClick={handlePlainEnglishParse}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition"
            >
              {isParsing ? "Extracting fields..." : "Extract Workload Fields"}
            </button>
          </div>

          {intakeNotice && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-sm ${
                intakeNotice.type === "warning"
                  ? "border-amber-500/40 bg-amber-950/30 text-amber-200"
                  : "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
              }`}
            >
              {intakeNotice.text}
            </div>
          )}
        </section>

        {/* Manual / Review Workload Form */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">
                2. Review &amp; Edit Workload Lines ({lines.length})
              </h2>
              <p className="text-sm text-slate-400">
                Changes auto-save in your browser across page reloads.
              </p>
            </div>
            <button
              type="button"
              onClick={addLine}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition"
            >
              + Add Workload Line
            </button>
          </div>

          <div className="space-y-4">
            {lines.map((line, index) => {
              const providerModels = getModelsByProvider(line.provider);
              const isInferred = (field: string) =>
                line.inferredFields?.includes(field) ?? false;

              return (
                <div
                  key={line.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div className="flex-1 min-w-[200px]">
                      <label
                        htmlFor={`label-${line.id}`}
                        className="block text-xs font-medium text-slate-400"
                      >
                        Workload Name
                      </label>
                      <input
                        id={`label-${line.id}`}
                        type="text"
                        value={line.label}
                        onChange={(e) =>
                          updateLine(index, { label: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm font-medium text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-950/40 transition"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label
                        htmlFor={`provider-${line.id}`}
                        className="block text-xs font-medium text-slate-300"
                      >
                        Current Provider
                      </label>
                      <select
                        id={`provider-${line.id}`}
                        value={line.provider}
                        onChange={(e) =>
                          updateLine(index, {
                            provider: e.target.value as ProviderId,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                      >
                        {PROVIDERS.map((p) => (
                          <option key={p} value={p}>
                            {PROVIDER_LABELS[p]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`model-${line.id}`}
                        className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                      >
                        <span>Current Model</span>
                        {isInferred("modelId") && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            AI-inferred
                          </span>
                        )}
                      </label>
                      <select
                        id={`model-${line.id}`}
                        value={line.modelId}
                        onChange={(e) =>
                          updateLine(index, { modelId: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                      >
                        {providerModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (${m.pricing.inputPer1M}/${m.pricing.outputPer1M})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`task-${line.id}`}
                        className="block text-xs font-medium text-slate-300"
                      >
                        Task Type
                      </label>
                      <select
                        id={`task-${line.id}`}
                        value={line.taskType}
                        onChange={(e) =>
                          updateLine(index, {
                            taskType: e.target.value as TaskType,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                      >
                        {TASK_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {TASK_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`quality-${line.id}`}
                        className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                      >
                        <span>Quality Requirement</span>
                        {isInferred("qualityRequirement") && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            AI-inferred
                          </span>
                        )}
                      </label>
                      <select
                        id={`quality-${line.id}`}
                        value={line.qualityRequirement}
                        onChange={(e) =>
                          updateLine(index, {
                            qualityRequirement: e.target.value as QualityRequirement,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                      >
                        {QUALITY_REQUIREMENTS.map((q) => (
                          <option key={q} value={q}>
                            {QUALITY_LABELS[q]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <div>
                      <label
                        htmlFor={`req-${line.id}`}
                        className="block text-xs font-medium text-slate-300"
                      >
                        Requests / Month
                      </label>
                      <input
                        id={`req-${line.id}`}
                        type="number"
                        min={1}
                        value={line.requestsPerMonth}
                        onChange={(e) =>
                          updateLine(index, {
                            requestsPerMonth: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`in-${line.id}`}
                        className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                      >
                        <span>Avg Input Tokens</span>
                        {isInferred("avgInputTokens") && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            AI-inferred
                          </span>
                        )}
                      </label>
                      <input
                        id={`in-${line.id}`}
                        type="number"
                        min={1}
                        value={line.avgInputTokens}
                        onChange={(e) =>
                          updateLine(index, {
                            avgInputTokens: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`out-${line.id}`}
                        className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                      >
                        <span>Avg Output Tokens</span>
                        {isInferred("avgOutputTokens") && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            AI-inferred
                          </span>
                        )}
                      </label>
                      <input
                        id={`out-${line.id}`}
                        type="number"
                        min={1}
                        value={line.avgOutputTokens}
                        onChange={(e) =>
                          updateLine(index, {
                            avgOutputTokens: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prefix-${line.id}`}
                        className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                      >
                        <span>Repeated Prefix ({Math.round(line.repeatedPrefixShare * 100)}%)</span>
                        {isInferred("repeatedPrefixShare") && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            AI-inferred
                          </span>
                        )}
                      </label>
                      <input
                        id={`prefix-${line.id}`}
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(line.repeatedPrefixShare * 100)}
                        onChange={(e) =>
                          updateLine(index, {
                            repeatedPrefixShare: Number(e.target.value) / 100,
                          })
                        }
                        className="mt-3 w-full accent-emerald-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`batch-${line.id}`}
                        className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                      >
                        <span>24h Batchable ({Math.round(line.batchableShare * 100)}%)</span>
                        {isInferred("batchableShare") && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            AI-inferred
                          </span>
                        )}
                      </label>
                      <input
                        id={`batch-${line.id}`}
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(line.batchableShare * 100)}
                        onChange={(e) =>
                          updateLine(index, {
                            batchableShare: Number(e.target.value) / 100,
                          })
                        }
                        className="mt-3 w-full accent-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleCalculate}
              className="rounded-xl bg-emerald-500 px-6 py-3 text-base font-bold text-slate-950 hover:bg-emerald-400 transition shadow-lg shadow-emerald-500/20"
            >
              {pendingReview
                ? "Confirm Fields & Calculate Savings"
                : "Calculate My Savings"}
            </button>
          </div>
        </section>

        {/* Results Section */}
        {report && (
          <section
            aria-label="Cost Optimization Results"
            className="space-y-8 border-t border-slate-800 pt-10"
          >
            {/* Headline Numbers */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Current Monthly Spend
                </p>
                <p className="mt-2 text-4xl font-extrabold text-slate-200">
                  {fmtUsd(report.currentMonthlySpend)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Optimised Monthly Spend
                </p>
                <p className="mt-2 text-4xl font-extrabold text-white">
                  {fmtUsd(report.optimisedMonthlySpend)}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/30 p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Potential Annual Savings
                </p>
                <p className="mt-2 text-4xl font-extrabold text-emerald-400">
                  {fmtUsd(report.totalAnnualSavings)}
                </p>
                <p className="mt-1 text-sm font-medium text-emerald-300/90">
                  {fmtUsd(report.totalMonthlySavings)} saved / month
                </p>
              </div>
            </div>

            {/* Tiered Honest CTA Banner */}
            {report.savingsTier === "high_meterline" && (
              <div className="rounded-2xl border border-emerald-500/50 bg-gradient-to-r from-emerald-950/60 to-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    High-Savings Workload Detected ({fmtUsd(report.totalMonthlySavings)}/mo)
                  </p>
                  <h3 className="text-xl font-bold text-white">
                    Capture the full {fmtUsd(report.totalAnnualSavings)}/yr with Meterline
                  </h3>
                  <p className="text-sm text-slate-300">
                    Meterline combines a zero-code routing gateway with flat 20%
                    committed-use capacity discounts across all 6 providers.
                    Save your report below to unlock a 15-minute architecture call.
                  </p>
                </div>
                <a
                  href="#save-report"
                  className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 transition"
                >
                  Book Meterline Call
                </a>
              </div>
            )}

            {report.savingsTier === "already_efficient" && (
              <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-6 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Honest Audit • Already Lean
                </p>
                <h3 className="text-lg font-bold text-white">
                  Your current stack is already well-optimized (under $50/mo in extra savings)
                </h3>
                <p className="text-sm text-slate-300">
                  We won&apos;t invent fake savings. Leave your email below if
                  you want a one-time alert whenever OpenAI, Anthropic, Google,
                  or Groq drops prices for your stack.
                </p>
              </div>
            )}

            {/* Lever Chart */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Savings by Optimization Lever (Sequential, No Double-Counting)
                </h3>
                <p className="text-xs text-slate-400">
                  Order: Downgrade → Prompt Caching (on new model) → Batch → 35% Routing → Meterline 20% Committed Capacity
                </p>
              </div>
              <div className="space-y-3">
                {leverBars.map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-200">{bar.label}</span>
                      <span className="font-semibold text-emerald-400">
                        {fmtUsd(bar.value)}/mo
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((bar.value / maxBar) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Per-Line Breakdown + Top 3 Model Options */}
            <div className="space-y-5">
              <h3 className="text-lg font-semibold text-white">
                Per-Line Breakdown &amp; Top 3 Model Options
              </h3>
              {report.lines.map((lineRes) => (
                <div
                  key={lineRes.lineId}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-base font-bold text-white">
                        {lineRes.label}
                      </h4>
                      <p className="text-sm text-slate-300 mt-0.5">
                        {lineRes.reason}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-bold text-emerald-400">
                        Save {fmtUsd(lineRes.monthlySavings)}/mo
                      </p>
                      <p className="text-xs text-slate-400">
                        {fmtUsd(lineRes.currentMonthlyCost)} →{" "}
                        {fmtUsd(lineRes.optimisedMonthlyCost)}
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                          <th className="py-2 pr-4">Model</th>
                          <th className="py-2 pr-4">Quality Tier</th>
                          <th className="py-2 pr-4">Base Monthly Cost</th>
                          <th className="py-2">Trade-off</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {lineRes.topOptions.map((opt) => (
                          <tr key={opt.modelId}>
                            <td className="py-2.5 pr-4 font-medium text-white">
                              {opt.modelName}
                              {opt.modelId === lineRes.recommendedModelId && (
                                <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                  Recommended
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-300">
                              Tier {opt.qualityTier}
                            </td>
                            <td className="py-2.5 pr-4 font-semibold text-slate-200">
                              {fmtUsd(opt.monthlyCost)}
                            </td>
                            <td className="py-2.5 text-slate-400">
                              {opt.tradeoff}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {/* Lead Capture / Save & Share */}
            <div
              id="save-report"
              className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4"
            >
              <div>
                <h3 className="text-lg font-semibold text-white">
                  {report.savingsTier === "already_efficient"
                    ? "Get Notified When Prices Drop for Your Stack"
                    : "Save & Share This Report"}
                </h3>
                <p className="text-sm text-slate-400">
                  We&apos;ll email your report link and generate a public URL
                  with your email and company name stripped out.
                </p>
              </div>

              <form onSubmit={handleSaveReport} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="lead-email"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Email Address *
                  </label>
                  <input
                    id="lead-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="founder@company.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lead-company"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Company Name (Optional, stripped from public link)
                  </label>
                  <input
                    id="lead-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme AI"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lead-role"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Role (Optional)
                  </label>
                  <input
                    id="lead-role"
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="CTO / Lead Engineer"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lead-spend"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Monthly LLM Spend Band (Optional)
                  </label>
                  <select
                    id="lead-spend"
                    value={spendBand}
                    onChange={(e) => setSpendBand(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  >
                    <option value="<$500/mo">&lt;$500/mo</option>
                    <option value="$500–$1k/mo">$500–$1k/mo</option>
                    <option value="$1k–$5k/mo">$1k–$5k/mo</option>
                    <option value="$5k–$25k/mo">$5k–$25k/mo</option>
                    <option value="$25k+/mo">$25k+/mo</option>
                  </select>
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition"
                  >
                    {isSaving ? "Saving Report..." : "Email & Generate Shareable Link"}
                  </button>
                  {saveError && (
                    <span className="text-sm text-rose-400">{saveError}</span>
                  )}
                </div>
              </form>

              {savedLink && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-emerald-300">
                      Public Shareable URL Ready (email &amp; company stripped)
                    </p>
                    <a
                      href={savedLink}
                      className="text-sm font-medium text-white underline break-all"
                    >
                      {savedLink}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/40 transition"
                  >
                    {copied ? "Copied!" : "Copy Link"}
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
