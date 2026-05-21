import { finalizeReport, resnapshotReport } from "@/features/reports/actions";
import { writeAudit } from "@/lib/audit/audit";
import { prisma } from "@/lib/db/client";
import { buildReportDocx } from "@/lib/docx/build-report-docx";
import { slugifyTurkish } from "@/lib/domain/format";

const docxContentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

type EarningForDocx = {
  programName: string;
  approvalStatus: string;
  amount: string | number | null;
  description?: string | null;
};

function snapshotEarnings(value: unknown): EarningForDocx[] | null {
  if (!Array.isArray(value)) return null;
  return value.map((item) => {
    const earning = item as Record<string, unknown>;
    return {
      programName: String(earning.programName ?? "-"),
      approvalStatus: String(earning.approvalStatus ?? "-"),
      amount: earning.amount === null || earning.amount === undefined ? null : String(earning.amount),
      description: earning.description === null || earning.description === undefined ? null : String(earning.description),
    };
  });
}

async function loadReport(reportId: string) {
  return prisma.report.findUnique({
    where: { id: reportId },
    include: {
      customer: { include: { earnings: { orderBy: { order: "asc" } } } },
      processItems: { include: { category: true, status: true }, orderBy: [{ category: { order: "asc" } }, { order: "asc" }] },
      nextSteps: { orderBy: { order: "asc" } },
    },
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  let report = await loadReport(reportId);
  if (!report) return new Response("Report not found", { status: 404 });

  if (!report.finalizedAt) {
    await finalizeReport(report.id);
    report = await loadReport(reportId);
    if (!report) return new Response("Report not found", { status: 404 });
  } else if (!Array.isArray(report.earningSnapshot)) {
    await resnapshotReport(report.id, "DOCX");
    report = await loadReport(reportId);
    if (!report) return new Response("Report not found", { status: 404 });
  }

  const snapshot = snapshotEarnings(report.earningSnapshot);
  const earnings = snapshot ?? report.customer.earnings.map((earning) => ({
    programName: earning.programName,
    approvalStatus: earning.approvalStatus,
    amount: earning.amount?.toString() ?? null,
    description: earning.description,
  }));

  const categories = Object.values(
    report.processItems.reduce<Record<string, { label: string; items: Array<{ title: string; status: string; description: string | null }> }>>((map, item) => {
      map[item.categoryId] = map[item.categoryId] ?? { label: item.category.label, items: [] };
      map[item.categoryId].items.push({ title: item.title, status: item.status.label, description: item.description });
      return map;
    }, {}),
  ).filter((category) => category.items.length > 0);

  const buffer = await buildReportDocx({
    reportNo: report.reportNo,
    period: report.period,
    reportDate: report.reportDate,
    customer: { companyName: report.customer.companyName, contactName: report.customer.contactName },
    earnings,
    categories,
    nextSteps: report.nextSteps.map((step) => ({ description: step.description, dueDate: step.dueDate })),
    advisorNote: report.advisorNote,
  });

  const slug = slugifyTurkish(report.customer.companyName) || "rapor";
  const versionSuffix = report.version > 1 ? `_v${report.version}` : "";
  const filename = `${slug}_${report.period}_IlerlemeRaporu${versionSuffix}.docx`;

  await writeAudit({
    actorType: "USER",
    actorId: null,
    action: "generate_docx",
    entityType: "Report",
    entityId: report.id,
    afterJson: { filename, sizeBytes: buffer.byteLength },
    sourceType: "DOCX",
    sourceRef: filename,
  });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": docxContentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
