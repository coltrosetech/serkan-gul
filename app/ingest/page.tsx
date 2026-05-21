import { AppShell } from "@/components/app-shell";
import { IngestDashboard } from "@/features/ingest/ingest-dashboard";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

function jsonRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export default async function IngestPage() {
  const recentSince = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [suggestions, emails, customers, reports, categories, statuses, pendingSuggestions, unmatchedEmails, recentEmails, failedEmails] = await Promise.all([
    prisma.suggestion.findMany({
      where: { status: { in: ["PENDING", "EDITED"] } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        type: true,
        status: true,
        payload: true,
        confidenceScores: true,
        targetCustomerId: true,
        targetReportId: true,
        ingestedEmail: { select: { rawSubject: true, rawFromAddress: true, receivedAt: true } },
      },
    }),
    prisma.ingestedEmail.findMany({
      orderBy: { receivedAt: "desc" },
      take: 20,
      select: {
        id: true,
        rawSubject: true,
        rawFromAddress: true,
        receivedAt: true,
        processingStatus: true,
        errorMessage: true,
        suggestions: { select: { id: true } },
      },
    }),
    prisma.customer.findMany({ where: { status: "AKTIF", archivedAt: null }, orderBy: { companyName: "asc" }, select: { id: true, companyName: true } }),
    prisma.report.findMany({ where: { archivedAt: null }, orderBy: [{ period: "desc" }, { version: "desc" }], select: { id: true, customerId: true, period: true, reportNo: true, version: true, finalizedAt: true } }),
    prisma.processCategory.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" }, select: { id: true, label: true } }),
    prisma.processStatusType.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" }, select: { id: true, label: true, color: true } }),
    prisma.suggestion.count({ where: { status: { in: ["PENDING", "EDITED"] } } }),
    prisma.ingestedEmail.count({ where: { parsedCustomerId: null } }),
    prisma.ingestedEmail.count({ where: { receivedAt: { gte: recentSince } } }),
    prisma.ingestedEmail.count({ where: { processingStatus: "FAILED" } }),
  ]);

  return (
    <AppShell>
      <IngestDashboard
        summary={{ pendingSuggestions, unmatchedEmails, recentEmails, failedEmails }}
        customers={customers}
        reports={reports}
        categories={categories}
        statuses={statuses}
        emails={emails}
        suggestions={suggestions.map((suggestion) => ({
          ...suggestion,
          payload: jsonRecord(suggestion.payload),
          confidenceScores: jsonRecord(suggestion.confidenceScores),
        }))}
      />
    </AppShell>
  );
}
