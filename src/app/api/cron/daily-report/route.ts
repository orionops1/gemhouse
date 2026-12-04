import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { generateDailyReportPdf, sendDailyReportEmail } from "@/lib/reports/daily-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return Response.json({ error: "cron_secret_not_configured" }, { status: 503 });
  }

  const auth = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(auth);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const owners = await getDb().select({ id: user.id, email: user.email }).from(user).limit(10);
    const results: { email: string; status: string }[] = [];

    for (const owner of owners) {
      const report = await generateDailyReportPdf(owner.id);
      const to = process.env.REPORT_EMAIL_TO?.trim() || report.profileEmail || owner.email;
      if (!to) continue;
      await sendDailyReportEmail({
        to,
        businessName: report.businessName,
        date: report.date,
        filename: report.filename,
        pdfBuffer: report.buffer,
      });
      results.push({ email: to, status: "sent" });
    }

    return Response.json({ ok: true, results });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    console.error("Daily report cron failed:", error);
    return Response.json({ error: message }, { status: 500 });
  }
}
