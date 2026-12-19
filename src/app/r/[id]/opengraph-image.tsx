import { ImageResponse } from "next/og";
import { getPublicReport } from "@/lib/db";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function fmtUsd(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await getPublicReport(id);

  const monthlySavings = record?.report.totalMonthlySavings ?? 0;
  const annualSavings = record?.report.totalAnnualSavings ?? 0;
  const currentSpend = record?.report.currentMonthlySpend ?? 0;
  const lineCount = record?.lines.length ?? 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #090d16 0%, #111827 60%, #0f2922 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                background: "#10b981",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#022c22",
                fontWeight: 800,
                fontSize: "22px",
              }}
            >
              T
            </div>
            <span style={{ fontSize: "28px", fontWeight: 700 }}>TokenCut</span>
            <span style={{ fontSize: "20px", color: "#94a3b8" }}>by Meterline</span>
          </div>
          <div
            style={{
              fontSize: "18px",
              color: "#34d399",
              border: "1px solid rgba(52, 211, 153, 0.35)",
              padding: "8px 16px",
              borderRadius: "999px",
            }}
          >
            LLM Cost Audit • {lineCount} Workload{lineCount === 1 ? "" : "s"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: "26px", color: "#94a3b8", fontWeight: 500 }}>
            Potential Monthly LLM Savings
          </div>
          <div style={{ fontSize: "86px", fontWeight: 800, color: "#34d399", lineHeight: 1 }}>
            {fmtUsd(monthlySavings)}/mo
          </div>
          <div style={{ fontSize: "30px", color: "#e2e8f0", fontWeight: 600 }}>
            {fmtUsd(annualSavings)} saved per year (down from {fmtUsd(currentSpend)}/mo)
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(148, 163, 184, 0.2)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#94a3b8",
          }}
        >
          <span>Model Downgrade • Prompt Caching • Batch API • Routing • Meterline</span>
          <span style={{ color: "#f8fafc", fontWeight: 600 }}>tokencut.app</span>
        </div>
      </div>
    ),
    size
  );
}
