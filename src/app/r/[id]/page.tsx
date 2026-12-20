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

  const monthly = Math.round(record.report.totalMonthlySavings).toLocaleString(
    "en-US"
  );
  const annual = Math.round(record.report.totalAnnualSavings).toLocaleString(
    "en-US"
  );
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
        <main className="min-h-screen bg-[#FAFAFA] text-zinc-600 px-4 py-12">
          <div className="mx-auto max-w-4xl text-sm">Loading report...</div>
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
    { name: "Batch Pricing (24h)", value: report.leverTotals.batchSavings },
    { name: "Smart Routing (35%)", value: report.leverTotals.routingSavings },
    {
      name: "Meterline Committed (20%)",
      value: report.leverTotals.meterlineDiscountSavings,
    },
  ];
  const maxLever = Math.max(1, ...levers.map((l) => l.value));

  return (
    <main className="min-h-screen bg-[#FAFAFA] text-zinc-950 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Public Shared Report • Privacy-Stripped
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950">
              TokenCut LLM Cost Audit
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Generated {new Date(record.createdAt).toLocaleDateString("en-US")}{" "}
              • Email &amp; company name removed
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 transition"
          >
            Run Your Own Audit
          </Link>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Current Monthly Spend
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-zinc-900">
              {fmtUsd(report.currentMonthlySpend)}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Optimised Monthly Spend
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-zinc-950">
              {fmtUsd(report.optimisedMonthlySpend)}
            </p>
          </div>
          <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 shadow-2xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
              Annual Savings
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-teal-700">
              {fmtUsd(report.totalAnnualSavings)}
            </p>
            <p className="mt-1 text-xs font-medium tabular-nums text-teal-700/90">
              {fmtUsd(report.totalMonthlySavings)}/month saved
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-zinc-950">
            Savings Breakdown by Lever
          </h2>
          <div className="mt-4 space-y-3">
            {levers.map((lever) => (
              <div key={lever.name} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="font-medium text-zinc-700">
                    {lever.name}
                  </span>
                  <span className="font-semibold tabular-nums text-teal-700">
                    {fmtUsd(lever.value)}/mo
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-teal-600"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((lever.value / maxLever) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-base font-semibold text-zinc-950">
            Workload Line Breakdown ({lines.length})
          </h2>
          {report.lines.map((lineResult, index) => {
            const lineInput = lines[index];
            return (
              <div
                key={lineResult.lineId}
                className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-zinc-950">
                      {lineResult.label}
                    </h3>
                    {lineInput && (
                      <p className="text-xs text-zinc-500">
                        {PROVIDER_LABELS[lineInput.provider]} •{" "}
                        {lineInput.requestsPerMonth.toLocaleString("en-US")}{" "}
                        req/mo • {lineInput.avgInputTokens} in /{" "}
                        {lineInput.avgOutputTokens} out tokens
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums text-teal-700">
                      Save {fmtUsd(lineResult.monthlySavings)}/mo
                    </p>
                    <p className="text-xs tabular-nums text-zinc-500">
                      {fmtUsd(lineResult.currentMonthlyCost)} →{" "}
                      {fmtUsd(lineResult.optimisedMonthlyCost)}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-zinc-600">{lineResult.reason}</p>
              </div>
            );
          })}
        </section>
      </div>
    </main>
  );
}
