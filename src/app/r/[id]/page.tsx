import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PROVIDER_LABELS } from "@/lib/catalog";
import { getPublicReport } from "@/lib/db";

function fmtUsd(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: value < 10 ? 2 : 0,
    maximumFractionDigits: value < 10 ? 2 : 0,
  })}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const record = await getPublicReport(id);
  if (!record) {
    return { title: "Report Not Found — TokenCut" };
  }

  const monthly = Math.round(record.report.totalMonthlySavings).toLocaleString("en-US");
  const annual = Math.round(record.report.totalAnnualSavings).toLocaleString("en-US");
  const title = `Save $${monthly}/mo ($${annual}/yr) on LLM APIs — TokenCut Audit`;
  const description = `Public LLM cost optimization report across ${record.lines.length} workload(s). Email and company details are stripped.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-950 text-slate-300 px-4 py-10">
          <div className="mx-auto max-w-4xl">Loading report...</div>
        </main>
      }
    >
      <PublicReportContent params={params} />
    </Suspense>
  );
}

async function PublicReportContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await getPublicReport(id);

  if (!record) {
    notFound();
  }

  const { report, lines } = record;
  const levers = [
    { name: "Model Downgrade", value: report.leverTotals.downgradeSavings },
    { name: "Prompt Caching", value: report.leverTotals.cachingSavings },
    { name: "Batch Pricing", value: report.leverTotals.batchSavings },
    { name: "Smart Routing (35%)", value: report.leverTotals.routingSavings },
    {
      name: "Meterline Committed (20%)",
      value: report.leverTotals.meterlineDiscountSavings,
    },
  ];
  const maxLever = Math.max(1, ...levers.map((l) => l.value));

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              Public Shared Report • Privacy-Stripped
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">
              TokenCut LLM Cost Audit
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Generated {new Date(record.createdAt).toLocaleDateString("en-US")} • Email &amp; company name removed
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            Run Your Own Audit
          </Link>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Current Monthly Spend
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-200">
              {fmtUsd(report.currentMonthlySpend)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Optimised Monthly Spend
            </p>
            <p className="mt-2 text-3xl font-bold text-white">
              {fmtUsd(report.optimisedMonthlySpend)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-5">
            <p className="text-xs uppercase tracking-wider text-emerald-300">
              Annual Savings
            </p>
            <p className="mt-2 text-3xl font-bold text-emerald-400">
              {fmtUsd(report.totalAnnualSavings)}
            </p>
            <p className="mt-1 text-xs text-emerald-300/80">
              {fmtUsd(report.totalMonthlySavings)}/month saved
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="text-lg font-semibold text-white">
            Savings Breakdown by Lever
          </h2>
          <div className="mt-4 space-y-3">
            {levers.map((lever) => (
              <div key={lever.name} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-300">{lever.name}</span>
                  <span className="font-semibold text-emerald-400">
                    {fmtUsd(lever.value)}/mo
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{
                      width: `${Math.min(100, Math.round((lever.value / maxLever) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-white">
            Workload Line Breakdown ({lines.length})
          </h2>
          {report.lines.map((lineResult, index) => {
            const lineInput = lines[index];
            return (
              <div
                key={lineResult.lineId}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-white">
                      {lineResult.label}
                    </h3>
                    {lineInput && (
                      <p className="text-xs text-slate-400">
                        {PROVIDER_LABELS[lineInput.provider]} •{" "}
                        {lineInput.requestsPerMonth.toLocaleString("en-US")}{" "}
                        req/mo • {lineInput.avgInputTokens} in /{" "}
                        {lineInput.avgOutputTokens} out tokens
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-emerald-400">
                      Save {fmtUsd(lineResult.monthlySavings)}/mo
                    </p>
                    <p className="text-xs text-slate-400">
                      {fmtUsd(lineResult.currentMonthlyCost)} →{" "}
                      {fmtUsd(lineResult.optimisedMonthlyCost)}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-slate-300">{lineResult.reason}</p>
              </div>
            );
          })}
        </section>
      </div>
    </main>
  );
}
