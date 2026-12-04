import { getOwner } from "@/lib/api/owner";
import { generateDailyReportPdf, sendDailyReportEmail } from "@/lib/reports/daily-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });

  try {
    const report = await generateDailyReportPdf(owner.id);
    return new Response(new Uint8Array(report.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${report.filename}"`,
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Daily PDF generation failed:", error);
    return Response.json({ error: "daily_pdf_failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });

  try {
    const report = await generateDailyReportPdf(owner.id);
    const to = process.env.REPORT_EMAIL_TO?.trim() || report.profileEmail || owner.email;
    if (!to) {
      return Response.json({ error: "recipient_email_missing", message: "Set REPORT_EMAIL_TO or Business settings email." }, { status: 400 });
    }

    await sendDailyReportEmail({
      to,
      businessName: report.businessName,
      date: report.date,
      filename: report.filename,
      pdfBuffer: report.buffer,
    });

    return Response.json({ sent: true, to, date: report.date });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    if (message === "email_not_configured") {
      return Response.json(
        { error: "email_not_configured", message: "Set RESEND_API_KEY in Vercel environment variables to enable email reports." },
        { status: 503 }
      );
    }
    console.error("Daily PDF email failed:", error);
    return Response.json({ error: "daily_email_failed", message }, { status: 500 });
  }
}
