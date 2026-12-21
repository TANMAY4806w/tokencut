import { Resend } from "resend";

export async function sendReportEmail(params: {
  to: string;
  reportUrl: string;
  monthlySavings: number;
  annualSavings: number;
}): Promise<{ sent: boolean; provider: "resend" | "console-fallback" }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.RESEND_FROM_EMAIL ?? "TokenCut by Meterline <onboarding@resend.dev>";

  const monthlyFormatted = `$${Math.round(params.monthlySavings).toLocaleString("en-US")}`;
  const annualFormatted = `$${Math.round(params.annualSavings).toLocaleString("en-US")}`;

  if (!apiKey) {
    console.info(
      `[TokenCut Email Fallback] To: ${params.to} | Report: ${params.reportUrl} | Monthly Savings: ${monthlyFormatted}`
    );
    return { sent: false, provider: "console-fallback" };
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to: params.to,
    subject: `Your TokenCut LLM Cost Audit: Save ${monthlyFormatted}/mo (${annualFormatted}/yr)`,
    html: `
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
        <h2 style="margin-bottom: 8px;">Your TokenCut LLM Cost Report is Ready</h2>
        <p style="color: #475569; line-height: 1.5;">
          We ran your workload through TokenCut's deterministic pricing engine.
          Your estimated potential savings: <strong>${monthlyFormatted}/month</strong> (<strong>${annualFormatted}/year</strong>).
        </p>
        <p style="margin: 24px 0;">
          <a href="${params.reportUrl}" style="background: #0f172a; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            View &amp; Share Your Report
          </a>
        </p>
        <p style="color: #64748b; font-size: 13px;">
          Note: Your email and company name are stripped from the public share link.
        </p>
      </div>
    `,
  });

  if (error) {
    console.error("[TokenCut Email Error]", error);
    return { sent: false, provider: "resend" };
  }

  return { sent: true, provider: "resend" };
}
