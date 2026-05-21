import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Panel, PanelHeader } from "@/components/panel";
import { DashboardPriorityReports, getDashboardStats, getServerLocalDayRange } from "@/features/dashboard/dashboard-summary";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const reports = await prisma.report.findMany({
    where: { period: "2026-05", archivedAt: null },
    include: { customer: true, processItems: { include: { status: true } } },
    orderBy: { updatedAt: "desc" },
  });
  const customers = await prisma.customer.count({ where: { archivedAt: null } });
  const { startOfToday, startOfTomorrow } = getServerLocalDayRange();
  const [pendingSuggestions, todayEmails] = await Promise.all([
    prisma.suggestion.count({ where: { status: { in: ["PENDING", "EDITED"] } } }),
    prisma.ingestedEmail.count({ where: { receivedAt: { gte: startOfToday, lt: startOfTomorrow } } }),
  ]);
  const stats = getDashboardStats({ customers, reports, ingest: { pendingSuggestions, todayEmails } });

  return (
    <AppShell>
      <div className="grid gap-5">
        <div>
          <h1 className="m-0 text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Mayıs 2026 Kontrol Paneli</h1>
          <p className="mt-1 text-sm font-semibold text-brand-muted">Rapor durumu ve kritik süreçler tek ekranda.</p>
        </div>
        <div className="grid grid-cols-4 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1">
          {stats.map((stat) => {
            const className = "rounded-panel border border-brand-line bg-white p-4";
            const content = (
              <>
                <small className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">{stat.label}</small>
                <strong className="mt-3 block text-3xl font-extrabold text-brand-navy">{stat.value}</strong>
              </>
            );

            return stat.href ? (
              <Link key={stat.label} href={stat.href} className={className}>
                {content}
              </Link>
            ) : (
              <div key={stat.label} className={className}>
                {content}
              </div>
            );
          })}
        </div>
        <Panel>
          <PanelHeader title="Öncelikli Raporlar" subtitle="Tek tıkla rapora geçiş" />
          <DashboardPriorityReports reports={reports} />
        </Panel>
      </div>
    </AppShell>
  );
}
