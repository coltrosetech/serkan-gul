import Link from "next/link";
import React from "react";
import { Badge } from "@/components/badge";

const riskyStatusKeys = new Set(["DEVAM_EDIYOR", "DEGERLENDIRMEDE"]);

type DashboardStatsReport = {
  finalizedAt: Date | null;
  processItems: { status: { key: string } }[];
};

type DashboardPriorityReport = DashboardStatsReport & {
  id: string;
  reportNo: string;
  customer: { companyName: string };
};

type DashboardStat = { label: string; value: number; href?: string };

export function getServerLocalDayRange(now = new Date()) {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  return { startOfToday, startOfTomorrow };
}

export function getDashboardStats({
  customers,
  reports,
  ingest,
}: {
  customers: number;
  reports: DashboardStatsReport[];
  ingest?: { pendingSuggestions: number; todayEmails: number };
}) {
  const openReports = reports.filter((report) => !report.finalizedAt).length;
  const finalized = reports.filter((report) => report.finalizedAt).length;
  const riskyItems = reports.flatMap((report) => report.processItems.filter((item) => riskyStatusKeys.has(item.status.key)));

  const stats: DashboardStat[] = [
    { label: "Aktif müşteri", value: customers },
    { label: "Rapor açık", value: openReports },
    { label: "DOCX indi", value: finalized },
    { label: "Riskli kalem", value: riskyItems.length },
  ];

  if (ingest) {
    stats.push(
      { label: "Bekleyen öneri", value: ingest.pendingSuggestions, href: "/ingest" },
      { label: "Bugün gelen mail", value: ingest.todayEmails, href: "/ingest" },
    );
  }

  return stats;
}

export function DashboardPriorityReports({ reports }: { reports: DashboardPriorityReport[] }) {
  return (
    <table className="w-full border-collapse text-left text-sm">
      <tbody>
        {reports.length === 0 ? (
          <tr className="border-t border-brand-line">
            <td className="p-4 text-sm font-semibold text-brand-muted">Öncelikli rapor bulunmuyor.</td>
          </tr>
        ) : (
          reports.slice(0, 8).map((report) => (
            <tr key={report.id} className="border-t border-brand-line">
              <td className="p-4">
                <Link href={`/reports/${report.id}`} className="font-extrabold text-brand-text">
                  {report.customer.companyName}
                </Link>
                <div className="text-xs font-semibold text-brand-muted">{report.reportNo}</div>
              </td>
              <td className="p-4">
                <Badge tone={report.finalizedAt ? "green" : "amber"}>{report.finalizedAt ? "DOCX indi" : "Düzenleniyor"}</Badge>
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
