import { AppShell } from "@/components/app-shell";
import { AuditTable } from "@/features/audit/audit-table";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const entries = await prisma.auditLog.findMany({ orderBy: { timestamp: "desc" }, take: 100 });

  return (
    <AppShell>
      <div className="grid gap-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Denetim Kayıtları</h1>
          <p className="text-sm font-semibold text-brand-muted">Append-only yazma işlemi geçmişi.</p>
        </div>
        <AuditTable entries={entries} />
      </div>
    </AppShell>
  );
}
