import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { ReportPreview } from "@/features/reports/report-preview";

export default async function ReportPreviewPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: {
      customer: { include: { earnings: { orderBy: { order: "asc" } } } },
      processItems: { include: { category: true, status: true }, orderBy: { order: "asc" } },
      nextSteps: { orderBy: { order: "asc" } },
    },
  });
  if (!report) notFound();
  return <ReportPreview report={report} />;
}
