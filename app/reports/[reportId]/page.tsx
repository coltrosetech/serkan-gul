import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { buildReportCategories } from "@/features/reports/report-categories";
import { ReportEditor } from "@/features/reports/report-editor";

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ reportId: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { reportId } = await params;
  const { categoryId } = await searchParams;
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: {
      customer: { include: { earnings: { orderBy: { order: "asc" } } } },
      processItems: { include: { category: true, status: true }, orderBy: { order: "asc" } },
      nextSteps: { orderBy: { order: "asc" } },
    },
  });
  if (!report) notFound();
  const rawCategories = await prisma.processCategory.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" } });
  const categories = buildReportCategories(rawCategories, report.processItems);
  const statuses = await prisma.processStatusType.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" } });
  const activeCategoryId = categoryId ?? categories[0]?.id;

  if (!activeCategoryId) {
    return (
      <main className="p-6">
        <div className="rounded-panel border border-brand-line bg-white p-5 text-sm font-semibold text-brand-muted">Rapor editörü için aktif kategori bulunamadı.</div>
      </main>
    );
  }

  return <ReportEditor report={report} categories={categories} statuses={statuses} activeCategoryId={activeCategoryId} />;
}
