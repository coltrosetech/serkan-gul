import { AppShell } from "@/components/app-shell";
import { SettingsTables } from "@/features/settings/settings-tables";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [categories, statuses] = await Promise.all([
    prisma.processCategory.findMany({ orderBy: { order: "asc" } }),
    prisma.processStatusType.findMany({ orderBy: { order: "asc" } }),
  ]);

  return (
    <AppShell>
      <div className="grid gap-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Ayarlar</h1>
          <p className="text-sm font-semibold text-brand-muted">Kategori ve durum seed verileri.</p>
        </div>
        <SettingsTables categories={categories} statuses={statuses} />
      </div>
    </AppShell>
  );
}
