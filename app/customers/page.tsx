import { AppShell } from "@/components/app-shell";
import { createCustomer } from "@/features/customers/actions";
import { CustomerForm } from "@/features/customers/customer-form";
import { CustomerList } from "@/features/customers/customer-list";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const customers = await prisma.customer.findMany({
    orderBy: { companyName: "asc" },
    include: { reports: { orderBy: { reportDate: "desc" }, take: 1 } },
  });

  return (
    <AppShell>
      <div className="grid gap-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Müşteriler</h1>
          <p className="text-sm font-semibold text-brand-muted">Müşteri ekle, raporlara geç ve arşiv durumunu izle.</p>
        </div>
        <CustomerForm action={createCustomer} />
        <CustomerList customers={customers} />
      </div>
    </AppShell>
  );
}
