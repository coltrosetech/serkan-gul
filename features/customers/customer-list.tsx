import Link from "next/link";
import { Badge } from "@/components/badge";

type CustomerRow = {
  id: string;
  companyName: string;
  sector: string | null;
  archivedAt: Date | null;
  reports: { period: string; finalizedAt: Date | null }[];
};

export function CustomerList({ customers }: { customers: CustomerRow[] }) {
  return (
    <div className="overflow-hidden rounded-panel border border-brand-line bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-[#fbfdff] text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">
          <tr>
            <th className="p-4">Müşteri</th>
            <th className="p-4">Son Rapor</th>
            <th className="p-4">Durum</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => {
            const latest = customer.reports[0];

            return (
              <tr key={customer.id} className="border-t border-brand-line">
                <td className="p-4">
                  <Link href={`/customers/${customer.id}`} className="font-extrabold text-brand-text">
                    {customer.companyName}
                  </Link>
                  <div className="text-xs font-semibold text-brand-muted">{customer.sector ?? "Sektör yok"}</div>
                </td>
                <td className="p-4 font-semibold text-brand-muted">{latest?.period ?? "Rapor yok"}</td>
                <td className="p-4">
                  <Badge tone={customer.archivedAt ? "gray" : latest?.finalizedAt ? "green" : "amber"}>
                    {customer.archivedAt ? "Arşiv" : latest?.finalizedAt ? "DOCX indi" : "Aktif"}
                  </Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
