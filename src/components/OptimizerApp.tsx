"use client";

import {
  ArrowRight,
  BarChart3,
  Check,
  Copy,
  Layers,
  Mail,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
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
  const [exampleLoaded, setExampleLoaded] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{
    type: "info" | "warning";
    text: string;
  } | null>(null);
  const [pendingReview, setPendingReview] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [justAddedLine, setJustAddedLine] = useState(false);
  const plainInputRef = useRef<HTMLTextAreaElement | null>(null);
  const workloadSectionRef = useRef<HTMLElement | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);
  const saveReportRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const savedBoxRef = useRef<HTMLDivElement | null>(null);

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
      window.setTimeout(() => {
        workloadSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 120);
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

  function handleLoadExample() {
    setPlainText(EXAMPLE_PROMPT);
    setExampleLoaded(true);
    plainInputRef.current?.focus();
    window.setTimeout(() => setExampleLoaded(false), 1600);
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
    setJustAddedLine(true);
    window.setTimeout(() => setJustAddedLine(false), 1500);
  }

  function removeLine(index: number) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, idx) => idx !== index));
    setSavedLink(null);
  }

  function handleCalculate() {
    setIsCalculating(true);
    setPendingReview(false);
    setSavedLink(null);
    window.setTimeout(() => {
      setShowResults(true);
      setIsCalculating(false);
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 60);
    }, 360);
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
      };
      if (!res.ok || !data.publicPath) {
        setSaveError(data.error ?? "Could not save report. Please try again.");
        return;
      }
      setSavedLink(`${window.location.origin}${data.publicPath}`);
      window.setTimeout(() => {
        savedBoxRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 100);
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
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 selection:bg-teal-100 selection:text-teal-950">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-950 text-xs font-bold tracking-tight text-white shadow-sm">
              TC
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-950">
              TokenCut
            </span>
            <span className="hidden rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 sm:inline-block">
              by Meterline
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
              No login required
            </span>
            <span className="hidden text-zinc-300 sm:inline">|</span>
            <span className="hidden sm:inline">6 Providers • Deterministic Math</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 sm:py-14">
        {/* Editorial Hero */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="max-w-3xl space-y-4"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
            LLM Spend Audit • December 2026 Pricing
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.08]">
            Stop overpaying for frontier LLM APIs.
          </h1>
          <p className="text-base leading-relaxed text-zinc-600 sm:text-lg">
            Describe your production workloads in plain English or enter them
            below. See exact monthly and annual savings from model downgrades,
            prompt caching, batching, and routing—with zero double-counting.
          </p>
        </motion.section>

        {/* Step 1: Plain-English Intake */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06, ease: "easeOut" }}
          className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-700">
                  1
                </span>
                <h2 className="text-base font-semibold text-zinc-950">
                  Describe Your Workload
                </h2>
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                  Optional AI Intake
                </span>
              </div>
              <p className="text-sm text-zinc-500">
                AI only pre-fills structured fields for your review. All cost
                math runs deterministically in TypeScript.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLoadExample}
              className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 transition"
            >
              {exampleLoaded ? "Example Loaded ✓" : "Load example"}
            </button>
          </div>

          <label htmlFor="plain-english-input" className="sr-only">
            Describe your LLM workload in plain English
          </label>
          <textarea
            ref={plainInputRef}
            id="plain-english-input"
            rows={3}
            maxLength={1500}
            value={plainText}
            onChange={(e) => setPlainText(e.target.value)}
            placeholder={EXAMPLE_PROMPT}
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none transition"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs tabular-nums text-zinc-400">
              {plainText.length} / 1,500 characters
            </span>
            <button
              type="button"
              disabled={isParsing}
              onClick={handlePlainEnglishParse}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 transition shadow-sm"
            >
              {isParsing ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-400 border-t-white" />
              ) : (
                <Sparkles className="h-4 w-4 text-teal-400" />
              )}
              {isParsing ? "Extracting fields..." : "Extract Workload Fields"}
            </button>
          </div>

          <AnimatePresence>
            {intakeNotice && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                role="status"
                className={`rounded-xl border px-4 py-3 text-sm ${
                  intakeNotice.type === "warning"
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-teal-200 bg-teal-50 text-teal-900"
                }`}
              >
                {intakeNotice.text}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>

        {/* Step 2: Workload Lines */}
        <section ref={workloadSectionRef} className="scroll-mt-20 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-zinc-200/80 text-[11px] font-semibold text-zinc-800">
                  2
                </span>
                <h2 className="text-base font-semibold text-zinc-950">
                  Review &amp; Edit Workload Lines ({lines.length})
                </h2>
              </div>
              <p className="text-sm text-zinc-500">
                Persisted automatically in your browser across page reloads.
              </p>
            </div>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 transition shadow-2xs"
            >
              {justAddedLine ? (
                <Check className="h-4 w-4 text-teal-700" />
              ) : (
                <Plus className="h-4 w-4 text-zinc-500" />
              )}
              {justAddedLine ? "Line Added" : "Add Workload Line"}
            </button>
          </div>

          <div className="space-y-4">
            <AnimatePresence initial={false}>
              {lines.map((line, index) => {
                const providerModels = getModelsByProvider(line.provider);
                const isInferred = (field: string) =>
                  line.inferredFields?.includes(field) ?? false;

                return (
                  <motion.div
                    key={line.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3.5">
                      <div className="flex-1 min-w-[200px]">
                        <label
                          htmlFor={`label-${line.id}`}
                          className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400"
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
                          className="mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-1.5 text-sm font-medium text-zinc-950 focus:border-zinc-900 focus:bg-white focus:outline-none"
                        />
                      </div>
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(index)}
                          aria-label={`Remove ${line.label}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label
                          htmlFor={`provider-${line.id}`}
                          className="block text-xs font-medium text-zinc-700"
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
                          className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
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
                          className="flex items-center gap-1.5 text-xs font-medium text-zinc-700"
                        >
                          <span>Current Model</span>
                          {isInferred("modelId") && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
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
                          className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
                        >
                          {providerModels.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} (${m.pricing.inputPer1M}/$
                              {m.pricing.outputPer1M} per 1M)
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`task-${line.id}`}
                          className="block text-xs font-medium text-zinc-700"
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
                          className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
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
                          className="flex items-center gap-1.5 text-xs font-medium text-zinc-700"
                        >
                          <span>Quality Bar</span>
                          {isInferred("qualityRequirement") && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                              AI-inferred
                            </span>
                          )}
                        </label>
                        <select
                          id={`quality-${line.id}`}
                          value={line.qualityRequirement}
                          onChange={(e) =>
                            updateLine(index, {
                              qualityRequirement: e.target
                                .value as QualityRequirement,
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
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
                          className="block text-xs font-medium text-zinc-700"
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
                              requestsPerMonth: Math.max(
                                1,
                                Number(e.target.value) || 1
                              ),
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm tabular-nums text-zinc-900 focus:border-zinc-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`in-${line.id}`}
                          className="flex items-center gap-1.5 text-xs font-medium text-zinc-700"
                        >
                          <span>Avg Input Tokens</span>
                          {isInferred("avgInputTokens") && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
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
                              avgInputTokens: Math.max(
                                1,
                                Number(e.target.value) || 1
                              ),
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm tabular-nums text-zinc-900 focus:border-zinc-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`out-${line.id}`}
                          className="flex items-center gap-1.5 text-xs font-medium text-zinc-700"
                        >
                          <span>Avg Output Tokens</span>
                          {isInferred("avgOutputTokens") && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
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
                              avgOutputTokens: Math.max(
                                1,
                                Number(e.target.value) || 1
                              ),
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm tabular-nums text-zinc-900 focus:border-zinc-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`prefix-${line.id}`}
                          className="flex items-center justify-between text-xs font-medium text-zinc-700"
                        >
                          <span>Repeated Prefix</span>
                          <span className="tabular-nums font-semibold text-zinc-950">
                            {Math.round(line.repeatedPrefixShare * 100)}%
                          </span>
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
                          className="mt-3.5 w-full accent-zinc-900"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`batch-${line.id}`}
                          className="flex items-center justify-between text-xs font-medium text-zinc-700"
                        >
                          <span>24h Batchable</span>
                          <span className="tabular-nums font-semibold text-zinc-950">
                            {Math.round(line.batchableShare * 100)}%
                          </span>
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
                          className="mt-3.5 w-full accent-zinc-900"
                        />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={isCalculating}
              onClick={handleCalculate}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 transition shadow-sm"
            >
              {isCalculating ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-400 border-t-white" />
                  <span>Auditing Workloads...</span>
                </>
              ) : (
                <>
                  <span>
                    {pendingReview
                      ? "Confirm Fields & Calculate Savings"
                      : "Calculate My Savings"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </section>

        {/* Results Section */}
        <AnimatePresence>
          {report && (
            <motion.section
              ref={resultsRef}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              aria-label="Cost Optimization Results"
              className="scroll-mt-20 space-y-8 border-t border-zinc-200 pt-10"
            >
              {/* Headline Metrics */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
                  <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Current Monthly Spend
                  </p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-zinc-900 sm:text-4xl">
                    {fmtUsd(report.currentMonthlySpend)}
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
                  <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Optimised Monthly Spend
                  </p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-zinc-950 sm:text-4xl">
                    {fmtUsd(report.optimisedMonthlySpend)}
                  </p>
                </div>
                <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-6 shadow-2xs">
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
                    Potential Annual Savings
                  </p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-teal-700 sm:text-4xl">
                    {fmtUsd(report.totalAnnualSavings)}
                  </p>
                  <p className="mt-1 text-sm font-medium tabular-nums text-teal-700/90">
                    {fmtUsd(report.totalMonthlySavings)} saved / month
                  </p>
                </div>
              </div>

              {/* Tiered CTA Banner */}
              {report.savingsTier === "high_meterline" && (
                <div className="rounded-2xl border border-zinc-900 bg-zinc-950 p-6 text-white flex flex-wrap items-center justify-between gap-4 shadow-md">
                  <div className="space-y-1 max-w-2xl">
                    <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
                      High-Savings Workload ({fmtUsd(report.totalMonthlySavings)}
                      /mo)
                    </p>
                    <h3 className="text-lg font-semibold sm:text-xl">
                      Capture the full {fmtUsd(report.totalAnnualSavings)}/yr
                      with Meterline
                    </h3>
                    <p className="text-sm text-zinc-300">
                      Meterline combines a drop-in routing gateway with a flat
                      20% committed-use discount across all 6 providers. Save
                      your report below to book a 15-minute architecture call.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      saveReportRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                      window.setTimeout(() => emailInputRef.current?.focus(), 350);
                    }}
                    className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-100 transition"
                  >
                    Book Meterline Call
                  </button>
                </div>
              )}

              {report.savingsTier === "already_efficient" && (
                <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Honest Audit • Already Lean
                  </p>
                  <h3 className="text-base font-semibold text-zinc-950">
                    Your stack is already well-optimized (under $50/mo in extra
                    savings)
                  </h3>
                  <p className="text-sm text-zinc-600">
                    We won&apos;t invent fake savings. Leave your email below if
                    you want a one-time alert when providers drop prices for
                    your models.
                  </p>
                </div>
              )}

              {/* Lever Chart */}
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-950">
                      <BarChart3 className="h-4 w-4 text-teal-700" />
                      Savings by Optimization Lever
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Applied sequentially (Downgrade → Caching → Batch →
                      Smart Routing [35% easy traffic to small model] →
                      Meterline 20%) so savings are never double-counted.
                    </p>
                  </div>
                </div>
                <div className="space-y-3.5">
                  {leverBars.map((bar, i) => {
                    const pct = Math.min(
                      100,
                      Math.round((bar.value / maxBar) * 100)
                    );
                    return (
                      <div key={bar.label} className="space-y-1.5">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium text-zinc-700">
                            {bar.label}
                          </span>
                          <span className="font-semibold tabular-nums text-teal-700">
                            {fmtUsd(bar.value)}/mo
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{
                              duration: 0.45,
                              delay: i * 0.05,
                              ease: "easeOut",
                            }}
                            className="h-full rounded-full bg-teal-600"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Per-Line Breakdown & Top 3 Options */}
              <div className="space-y-4">
                <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-950">
                  <Layers className="h-4 w-4 text-zinc-600" />
                  Per-Line Breakdown &amp; Top 3 Model Options
                </h3>
                {report.lines.map((lineRes) => (
                  <div
                    key={lineRes.lineId}
                    className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="max-w-2xl">
                        <h4 className="text-base font-semibold text-zinc-950">
                          {lineRes.label}
                        </h4>
                        <p className="mt-1 text-sm text-zinc-600">
                          {lineRes.reason}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-semibold tabular-nums text-teal-700">
                          Save {fmtUsd(lineRes.monthlySavings)}/mo
                        </p>
                        <p className="text-xs tabular-nums text-zinc-500">
                          {fmtUsd(lineRes.currentMonthlyCost)} →{" "}
                          {fmtUsd(lineRes.optimisedMonthlyCost)}
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            <th className="py-2 pr-4">Model</th>
                            <th className="py-2 pr-4">Quality Tier</th>
                            <th className="py-2 pr-4">Base Monthly Cost</th>
                            <th className="py-2">Trade-off</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {lineRes.topOptions.map((opt) => (
                            <tr key={opt.modelId}>
                              <td className="py-2.5 pr-4 font-medium text-zinc-900">
                                {opt.modelName}
                                {opt.modelId === lineRes.recommendedModelId && (
                                  <span className="ml-2 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 border border-teal-200">
                                    Recommended
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pr-4 text-zinc-600">
                                Tier {opt.qualityTier}
                              </td>
                              <td className="py-2.5 pr-4 font-semibold tabular-nums text-zinc-900">
                                {fmtUsd(opt.monthlyCost)}
                              </td>
                              <td className="py-2.5 text-zinc-500">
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

              {/* Lead Capture */}
              <div
                ref={saveReportRef}
                id="save-report"
                className="scroll-mt-20 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs space-y-4"
              >
                <div>
                  <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-950">
                    <Mail className="h-4 w-4 text-zinc-600" />
                    {report.savingsTier === "already_efficient"
                      ? "Get Notified When Prices Drop for Your Stack"
                      : "Save & Share This Report"}
                  </h3>
                  <p className="mt-1 text-sm text-zinc-500">
                    We&apos;ll email your report link and create a public URL
                    with your email and company name stripped out.
                  </p>
                </div>

                <form
                  onSubmit={handleSaveReport}
                  className="grid gap-4 sm:grid-cols-2"
                >
                  <div>
                    <label
                      htmlFor="lead-email"
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Email Address *
                    </label>
                    <input
                      ref={emailInputRef}
                      id="lead-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="founder@company.com"
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-950 focus:border-zinc-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-company"
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Company Name (Optional, stripped from public link)
                    </label>
                    <input
                      id="lead-company"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme AI"
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-950 focus:border-zinc-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-role"
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Role (Optional)
                    </label>
                    <input
                      id="lead-role"
                      type="text"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="CTO / Lead Engineer"
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-950 focus:border-zinc-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-spend"
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Monthly LLM Spend Band (Optional)
                    </label>
                    <select
                      id="lead-spend"
                      value={spendBand}
                      onChange={(e) => setSpendBand(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-950 focus:border-zinc-900 focus:bg-white focus:outline-none"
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
                      className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 transition"
                    >
                      {isSaving && (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-400 border-t-white" />
                      )}
                      {isSaving
                        ? "Saving Report..."
                        : "Email & Generate Shareable Link"}
                    </button>
                    {saveError && (
                      <span className="text-sm text-rose-600">{saveError}</span>
                    )}
                  </div>
                </form>

                {savedLink && (
                  <div
                    ref={savedBoxRef}
                    className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-teal-800">
                        Public Shareable URL Ready (email &amp; company
                        stripped)
                      </p>
                      <a
                        href={savedLink}
                        className="text-sm font-medium text-zinc-950 underline break-all"
                      >
                        {savedLink}
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 transition"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Link
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-6 mt-12">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-zinc-500 sm:px-6">
          <p>
            <strong className="font-semibold text-zinc-800">TokenCut</strong> by{" "}
            <strong className="font-semibold text-zinc-800">Meterline</strong>{" "}
            (committed-use LLM API capacity &amp; routing gateway).
          </p>
          <p>
            Privacy: Workloads stay in your browser unless you save; email &amp;
            company name are stripped from public{" "}
            <code className="font-mono text-zinc-700">/r/[id]</code> links.
          </p>
        </div>
      </footer>
    </div>
  );
}
