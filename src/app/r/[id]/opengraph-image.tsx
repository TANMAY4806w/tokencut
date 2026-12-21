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
          background: "#FAFAFA",
          color: "#09090B",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "8px",
                background: "#09090B",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: "18px",
              }}
            >
              TC
            </div>
            <span style={{ fontSize: "26px", fontWeight: 700 }}>TokenCut</span>
            <span style={{ fontSize: "18px", color: "#52525B" }}>
              by Meterline
            </span>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "18px",
              color: "#0F766E",
              background: "#F0FDFA",
              border: "1px solid #99F6E4",
              padding: "8px 18px",
              borderRadius: "999px",
            }}
          >
            {`LLM Cost Audit • ${lineCount} Workload${lineCount === 1 ? "" : "s"}`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", fontSize: "24px", color: "#52525B" }}>
            Potential Monthly LLM Savings
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "88px",
              fontWeight: 800,
              color: "#0F766E",
              lineHeight: 1,
            }}
          >
            {`${fmtUsd(monthlySavings)}/mo`}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "28px",
              color: "#27272A",
              fontWeight: 600,
            }}
          >
            {`${fmtUsd(annualSavings)} saved per year (down from ${fmtUsd(currentSpend)}/mo)`}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #E4E4E7",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#52525B",
          }}
        >
          <span>
            Model Downgrade • Prompt Caching • Batch API • Routing • Meterline
          </span>
          <span style={{ color: "#09090B", fontWeight: 700 }}>
            tokencut-nine.vercel.app
          </span>
        </div>
      </div>
    ),
    size
  );
}
