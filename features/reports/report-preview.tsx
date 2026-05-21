import Link from "next/link";
import { Button } from "@/components/button";
import { Badge } from "@/components/badge";
import { formatMoney } from "@/lib/domain/format";

type EarningPreview = {
  id: string;
  programName: string;
  approvalStatus: string;
  amount: { toString(): string } | number | string | null;
};

type ProcessItemPreview = {
  id: string;
  title: string;
  description: string | null;
  category: { label: string };
};

type ReportPreviewData = {
  id: string;
  period: string;
  finalizedAt: Date | string | null;
  earningSnapshot: unknown;
  customer: {
    companyName: string;
    earnings: EarningPreview[];
  };
  processItems: ProcessItemPreview[];
};

export function ReportPreview({ report }: { report: ReportPreviewData }) {
  const earnings = report.finalizedAt && Array.isArray(report.earningSnapshot) ? (report.earningSnapshot as EarningPreview[]) : report.customer.earnings;
  const categoriesWithItems = report.processItems.reduce<Record<string, ProcessItemPreview[]>>((map, item) => {
    map[item.category.label] = map[item.category.label] ?? [];
    map[item.category.label].push(item);
    return map;
  }, {});

  return (
    <main className="grid min-h-screen grid-cols-[310px_1fr] gap-5 bg-[#eef3fb] p-5 max-lg:grid-cols-1">
      <aside className="rounded-panel border border-brand-line bg-white p-5">
        <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-brand-navy">{report.period} Raporu</h1>
        <p className="mt-2 text-sm font-semibold text-brand-muted">{report.customer.companyName}</p>
        <div className="mt-4 rounded-2xl bg-[#fff5df] p-3 text-xs font-bold text-[#6f4b0b]">{report.finalizedAt ? "Bu rapor snapshot'tan gösteriliyor." : "Bu rapor canlı kazanım listesinden gösteriliyor."}</div>
        <Link href={`/reports/${report.id}/docx`} className="mt-4 block">
          <Button className="w-full">DOCX İndir</Button>
        </Link>
        <Link href={`/reports/${report.id}`} className="mt-2 block">
          <Button variant="secondary" className="w-full">Editöre Dön</Button>
        </Link>
      </aside>
      <article className="mx-auto w-full max-w-[880px] overflow-hidden rounded-xl border border-brand-line bg-white shadow-xl">
        <header className="flex justify-between gap-5 bg-brand-navy p-7 text-white">
          <div>
            <strong className="text-xl">Serkan Gül</strong>
            <span className="block text-xs font-semibold text-[#dce7f6]">Teşvik ve Destek Danışmanlığı</span>
          </div>
          <div>
            <strong>Aylık İlerleme Raporu</strong>
            <span className="block text-xs font-semibold text-[#dce7f6]">Gizli, yalnızca müşteri kullanımı için</span>
          </div>
        </header>
        <div className="grid gap-7 p-8">
          <section className="border-b-4 border-brand-gold pb-5">
            <h2 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">{report.customer.companyName}</h2>
            <p className="mt-2 text-sm font-semibold text-brand-muted">{report.period} dönemi teşvik ve destek süreçleri ilerleme raporu</p>
          </section>
          <section>
            <h3 className="mb-3 text-lg font-extrabold text-brand-navy">Şimdiye Kadar Sağlanan Kazanımlar</h3>
            <table className="w-full border-collapse overflow-hidden rounded-xl border border-brand-line text-sm">
              <tbody>
                {earnings.map((earning) => (
                  <tr key={earning.id} className="border-b border-brand-line">
                    <td className="p-3 font-bold">{earning.programName}</td>
                    <td className="p-3"><Badge tone="amber">{earning.approvalStatus}</Badge></td>
                    <td className="p-3 text-right font-extrabold">{formatMoney(earning.amount?.toString())}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          {Object.entries(categoriesWithItems).map(([label, items]) => (
            <section key={label}>
              <h3 className="mb-3 text-lg font-extrabold text-brand-navy">{label}</h3>
              <table className="w-full border-collapse rounded-xl border border-brand-line text-sm">
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-b border-brand-line">
                      <td className="p-3 font-bold">{item.title}</td>
                      <td className="p-3 text-brand-muted">{item.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
