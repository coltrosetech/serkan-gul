import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Panel, PanelHeader } from "@/components/panel";
import { EarningsPanel } from "@/features/customers/earnings-panel";
import { createReport } from "@/features/reports/actions";
import { prisma } from "@/lib/db/client";
import { buildCurrentReportIntent } from "@/lib/reports/current-report-intent";

export default async function CustomerDetailPage({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: {
      reports: { orderBy: [{ period: "desc" }, { version: "desc" }] },
      earnings: { orderBy: { order: "asc" } },
    },
  });

  if (!customer) notFound();
  const customerIdForAction = customer.id;

  async function createCurrentReport() {
    "use server";
    const { period, reportDate } = buildCurrentReportIntent();
    const reportId = await createReport(customerIdForAction, period, reportDate);
    redirect(`/reports/${reportId}`);
  }

  return (
    <AppShell>
      <div className="grid gap-5">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">Aktif müşteri</p>
            <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">{customer.companyName}</h1>
            <p className="text-sm font-semibold text-brand-muted">{customer.sector ?? "Sektör girilmedi"}</p>
          </div>
          <form action={createCurrentReport}>
            <Button type="submit">Yeni Rapor</Button>
          </form>
        </header>
        <div className="grid grid-cols-[1fr_1fr] gap-5 max-lg:grid-cols-1">
          <Panel>
            <PanelHeader title="Raporlar" />
            <div className="grid gap-3 p-4">
              {customer.reports.map((report) => (
                <Link key={report.id} href={`/reports/${report.id}`} className="rounded-2xl border border-brand-line p-4">
                  <div className="flex items-center justify-between">
                    <strong>
                      {report.period} v{report.version}
                    </strong>
                    <Badge tone={report.finalizedAt ? "green" : "amber"}>{report.finalizedAt ? "DOCX indi" : "Finalize değil"}</Badge>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-brand-muted">{report.reportNo}</p>
                </Link>
              ))}
            </div>
          </Panel>
          <EarningsPanel customerId={customer.id} earnings={customer.earnings} />
        </div>
      </div>
    </AppShell>
  );
}
