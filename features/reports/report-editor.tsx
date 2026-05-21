import Link from "next/link";
import React from "react";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Panel } from "@/components/panel";
import { SOURCE_LABELS, STATUS_COLOR_TO_BADGE_TONE } from "@/lib/domain/constants";
import { formatDate, formatMoney } from "@/lib/domain/format";
import { addProcessItem, deleteProcessItem, moveProcessItem, setReportAsPrimary, updateProcessItem } from "@/features/reports/actions";
import { ReportTabs } from "@/features/reports/report-tabs";

type CategoryTab = { id: string; label: string; count: number; deletedAt?: Date | string | null };
type StatusOption = { id: string; label: string; color: string };
type SourceKey = keyof typeof SOURCE_LABELS;
type AmountValue = string | number | { toString(): string } | null;
type ReportEditorItem = {
  id: string;
  categoryId: string;
  title: string;
  description: string | null;
  dueDate: Date | string | null;
  appliedDate: Date | string | null;
  expectedDate: Date | string | null;
  source: SourceKey;
  statusId: string;
  status: { label: string; color: string };
};
type ReportEditorReport = {
  id: string;
  period: string;
  reportNo: string;
  isPrimary: boolean;
  finalizedAt: Date | string | null;
  customer: {
    companyName: string;
    earnings: { amount: AmountValue }[];
  };
  processItems: ReportEditorItem[];
  nextSteps: { id: string }[];
};

function statusTone(color: string) {
  return STATUS_COLOR_TO_BADGE_TONE[color as keyof typeof STATUS_COLOR_TO_BADGE_TONE] ?? "gray";
}

function monthLabel(period: string) {
  const [year, month] = period.split("-").map(Number);
  if (!year || !month) return period;
  return new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function amountToNumber(amount: AmountValue) {
  if (amount === null) return 0;
  return Number(typeof amount === "number" ? amount : amount.toString());
}

function dateInputValue(date: Date | string | null) {
  if (!date) return "";
  return (date instanceof Date ? date.toISOString() : date).slice(0, 10);
}

export function ReportEditor({
  report,
  categories,
  statuses,
  activeCategoryId,
}: {
  report: ReportEditorReport;
  categories: CategoryTab[];
  statuses: StatusOption[];
  activeCategoryId: string;
}) {
  const activeCategory = categories.find((category) => category.id === activeCategoryId) ?? categories[0];
  const activeItems = activeCategory ? report.processItems.filter((item) => item.categoryId === activeCategory.id) : [];
  const defaultStatusId = statuses[0]?.id ?? "";
  const earningTotal = report.customer.earnings.reduce((total, earning) => total + amountToNumber(earning.amount), 0);
  const filledCategoryCount = categories.filter((category) => category.count > 0).length;
  const isFinalized = Boolean(report.finalizedAt);
  const canAddProcessItem = Boolean(activeCategory && !activeCategory.deletedAt && !isFinalized && defaultStatusId);

  async function makePrimary() {
    "use server";
    await setReportAsPrimary(report.id);
  }

  return (
    <div className="min-h-screen bg-brand-bg">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-brand-line bg-white px-6 py-4 max-xl:flex-col max-xl:items-start">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">
            Müşteriler / {report.customer.companyName} / Rapor
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-brand-navy">{monthLabel(report.period)} İlerleme Raporu</h1>
        </div>
        <div className="flex flex-wrap justify-end gap-2 max-xl:justify-start">
          <Link
            href={`/reports/${report.id}/preview`}
            className="inline-flex items-center justify-center rounded-xl border border-brand-line bg-white px-4 py-2.5 text-sm font-extrabold text-brand-navy transition hover:opacity-90"
          >
            Önizleme
          </Link>
          <form action={makePrimary}>
            <Button type="submit" variant="secondary" disabled={report.isPrimary}>
              Primary Yap
            </Button>
          </form>
          <Link
            href={`/reports/${report.id}/docx`}
            className="inline-flex items-center justify-center rounded-xl border border-brand-gold bg-brand-gold px-4 py-2.5 text-sm font-extrabold text-[#322405] transition hover:opacity-90"
          >
            DOCX İndir
          </Link>
        </div>
      </header>

      <main className="grid grid-cols-[236px_1fr_360px] items-start gap-4 p-4 max-xl:grid-cols-1">
        <Panel className="p-4">
          <h2 className="m-0 text-base font-extrabold tracking-[-0.01em] text-brand-navy">Rapor Bilgileri</h2>
          <div className="mt-3 grid gap-2.5">
            <div className="rounded-[14px] border border-brand-line bg-[#fbfdff] p-3">
              <small className="block text-[11px] font-extrabold uppercase tracking-[0.05em] text-brand-muted">Müşteri</small>
              <strong className="text-sm text-brand-text">{report.customer.companyName}</strong>
            </div>
            <div className="rounded-[14px] border border-brand-line bg-[#fbfdff] p-3">
              <small className="block text-[11px] font-extrabold uppercase tracking-[0.05em] text-brand-muted">Dönem</small>
              <strong className="text-sm text-brand-text">{report.period}</strong>
            </div>
            <div className="rounded-[14px] border border-brand-line bg-[#fbfdff] p-3">
              <small className="block text-[11px] font-extrabold uppercase tracking-[0.05em] text-brand-muted">Rapor No</small>
              <strong className="text-sm text-brand-text">{report.reportNo}</strong>
            </div>
            <div className="rounded-[14px] border border-brand-line bg-[#fbfdff] p-3">
              <small className="block text-[11px] font-extrabold uppercase tracking-[0.05em] text-brand-muted">Durum</small>
              <strong className="text-sm text-brand-text">{report.isPrimary ? "Primary" : "Versiyon"}, {report.finalizedAt ? "finalize" : "finalize edilmedi"}</strong>
            </div>
          </div>
          <ReportTabs categories={categories} activeCategoryId={activeCategory?.id ?? activeCategoryId} />
        </Panel>

        <Panel>
          <div className="flex items-center justify-between gap-4 border-b border-brand-line p-[18px] max-md:flex-col max-md:items-start">
            <div>
              <h2 className="m-0 text-xl font-extrabold tracking-[-0.02em] text-brand-navy">{activeCategory?.label ?? "Kategori Yok"} Süreç Kalemleri</h2>
              <div className="mt-1 text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">n: yeni satır, Esc: iptal</div>
            </div>
            <div className="rounded-full bg-[#eaf8f2] px-3 py-2 text-xs font-extrabold text-brand-green">Kaydedildi</div>
          </div>
          {isFinalized ? (
            <div className="border-b border-brand-line bg-[#fff5df] px-[18px] py-3 text-sm font-extrabold text-[#6f4b0b]">
              Finalize edilmiş rapor düzenlenemez.
            </div>
          ) : null}
          {activeCategory?.deletedAt ? (
            <div className="border-b border-brand-line bg-[#fff5df] px-[18px] py-3 text-sm font-extrabold text-[#6f4b0b]">
              Pasif kategoriye yeni süreç eklenemez.
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-line bg-[#fbfdff] px-[18px] py-3.5">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-[#c8d8f5] bg-[#eaf1ff] px-2.5 py-1.5 text-xs font-extrabold text-brand-navy">Tümü</span>
              {statuses.slice(0, 3).map((status) => (
                <span key={status.id} className="rounded-full border border-brand-line bg-white px-2.5 py-1.5 text-xs font-extrabold text-brand-muted">
                  {status.label}
                </span>
              ))}
              <span className="rounded-full border border-brand-line bg-white px-2.5 py-1.5 text-xs font-extrabold text-brand-muted">AI Tarafından</span>
            </div>
            <span className="inline-flex items-center justify-center rounded-xl border border-brand-navy bg-brand-navy px-4 py-2.5 text-sm font-extrabold text-white">Süreç Kalemi Ekle</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="border-b border-brand-line bg-white px-4 py-3 text-left text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-muted">Başlık</th>
                  <th className="border-b border-brand-line bg-white px-4 py-3 text-left text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-muted">Durum</th>
                  <th className="border-b border-brand-line bg-white px-4 py-3 text-left text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-muted">Tarih</th>
                  <th className="border-b border-brand-line bg-white px-4 py-3 text-left text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-muted">Kaynak</th>
                  <th className="border-b border-brand-line bg-white px-4 py-3 text-left text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-muted">Aksiyonlar</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.map((item) => {
                  const rowStatuses = statuses.some((status) => status.id === item.statusId)
                    ? statuses
                    : [...statuses, { id: item.statusId, label: item.status.label, color: item.status.color }];

                  async function deleteItem() {
                    "use server";
                    await deleteProcessItem(item.id);
                  }

                  async function moveItemUp() {
                    "use server";
                    await moveProcessItem(item.id, "up");
                  }

                  async function moveItemDown() {
                    "use server";
                    await moveProcessItem(item.id, "down");
                  }

                  return (
                    <tr key={item.id}>
                      <td className="border-b border-brand-line px-4 py-3 align-top text-sm">
                        <strong className="block font-bold text-brand-text">{item.title}</strong>
                        <p className="mt-1 text-xs font-medium leading-5 text-brand-muted">{item.description || "Açıklama girilmedi"}</p>
                        {isFinalized ? (
                          <button type="button" disabled className="mt-2 text-xs font-extrabold text-brand-muted">
                            Düzenle
                          </button>
                        ) : (
                          <details className="mt-3 rounded-xl border border-brand-line bg-[#fbfdff] p-3">
                            <summary className="cursor-pointer text-xs font-extrabold text-brand-navy">Düzenle</summary>
                            <form action={updateProcessItem} className="mt-3 grid gap-2">
                              <input type="hidden" name="processItemId" value={item.id} />
                              <input type="hidden" name="reportId" value={report.id} />
                              <input type="hidden" name="categoryId" value={item.categoryId} />
                              <input name="title" required defaultValue={item.title} className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
                              <select name="statusId" aria-label="Düzenleme durumu" required defaultValue={item.statusId} className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none">
                                {rowStatuses.map((status) => (
                                  <option key={status.id} value={status.id}>{status.label}</option>
                                ))}
                              </select>
                              <div className="grid grid-cols-3 gap-2 max-lg:grid-cols-1">
                                <input name="dueDate" aria-label="Bitiş tarihi" type="date" defaultValue={dateInputValue(item.dueDate)} className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
                                <input name="appliedDate" aria-label="Başvuru tarihi" type="date" defaultValue={dateInputValue(item.appliedDate)} className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
                                <input name="expectedDate" aria-label="Beklenen tarih" type="date" defaultValue={dateInputValue(item.expectedDate)} className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
                              </div>
                              <textarea name="description" defaultValue={item.description ?? ""} className="min-h-20 rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
                              <div className="flex justify-end">
                                <Button type="submit">Kaydet</Button>
                              </div>
                            </form>
                          </details>
                        )}
                      </td>
                      <td className="border-b border-brand-line px-4 py-3 align-top text-sm">
                        <Badge tone={statusTone(item.status.color)}>{item.status.label}</Badge>
                      </td>
                      <td className="border-b border-brand-line px-4 py-3 align-top text-sm font-semibold text-brand-text">
                        {formatDate(item.dueDate ?? item.expectedDate ?? item.appliedDate)}
                      </td>
                      <td className="border-b border-brand-line px-4 py-3 align-top text-sm">
                        <Badge tone={item.source === "STUB_INGEST" ? "amber" : "blue"}>{SOURCE_LABELS[item.source]}</Badge>
                      </td>
                      <td className="border-b border-brand-line px-4 py-3 align-top text-sm">
                        <div className="flex flex-wrap gap-2">
                          <form action={deleteItem}>
                            <Button type="submit" variant="secondary" disabled={isFinalized}>Sil</Button>
                          </form>
                          <form action={moveItemUp}>
                            <Button type="submit" variant="secondary" disabled={isFinalized}>Yukarı</Button>
                          </form>
                          <form action={moveItemDown}>
                            <Button type="submit" variant="secondary" disabled={isFinalized}>Aşağı</Button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {activeItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="border-b border-brand-line px-4 py-8 text-center text-sm font-semibold text-brand-muted">
                      Bu kategoride süreç kalemi yok.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <form action={addProcessItem} className="grid gap-3 border-t border-brand-line bg-[#fbfdff] p-[18px]">
            <input type="hidden" name="reportId" value={report.id} />
            <input type="hidden" name="categoryId" value={activeCategory?.id ?? ""} />
            <div className="grid grid-cols-[1fr_180px_150px] gap-3 max-lg:grid-cols-1">
              <input name="title" required placeholder="Yeni süreç başlığı" disabled={!canAddProcessItem} className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
              <select name="statusId" aria-label="Süreç durumu" defaultValue={defaultStatusId} required disabled={!canAddProcessItem} className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none">
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>{status.label}</option>
                ))}
              </select>
              <input name="dueDate" aria-label="Süreç tarihi" type="date" disabled={!canAddProcessItem} className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
            </div>
            <textarea name="description" placeholder="Kısa açıklama" disabled={!canAddProcessItem} className="min-h-20 rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
            <div className="flex justify-end">
              <Button type="submit" disabled={!canAddProcessItem}>Süreç Kalemi Ekle</Button>
            </div>
          </form>
        </Panel>

        <Panel className="grid gap-3.5 p-4">
          <h2 className="m-0 text-base font-extrabold tracking-[-0.01em] text-brand-navy">Rapor Önizleme</h2>
          <div className="rounded-[14px] bg-[#fff5df] p-3 text-xs font-semibold leading-5 text-[#6f4b0b]">
            Bu rapor henüz finalize edilmedi. Kazanımlar canlı müşteri listesinden geliyor. İlk DOCX indirmede snapshot alınacak.
          </div>
          <div className="grid gap-3 rounded-2xl border border-brand-line bg-[#fbfdff] p-4">
            <h3 className="m-0 text-base font-extrabold tracking-[-0.01em] text-brand-navy">{report.customer.companyName}</h3>
            <div className="flex justify-between gap-3 border-b border-brand-line pb-2 text-xs font-semibold text-brand-muted"><span>Dönem</span><strong className="text-brand-text">{monthLabel(report.period)}</strong></div>
            <div className="flex justify-between gap-3 border-b border-brand-line pb-2 text-xs font-semibold text-brand-muted"><span>Kazanım toplamı</span><strong className="text-brand-text">{formatMoney(earningTotal)}</strong></div>
            <div className="flex justify-between gap-3 border-b border-brand-line pb-2 text-xs font-semibold text-brand-muted"><span>Dolu kategori</span><strong className="text-brand-text">{filledCategoryCount}</strong></div>
            <div className="flex justify-between gap-3 text-xs font-semibold text-brand-muted"><span>Sonraki adım</span><strong className="text-brand-text">{report.nextSteps.length}</strong></div>
          </div>
          <Link href={`/reports/${report.id}/docx`} className="inline-flex w-full items-center justify-center rounded-xl border border-brand-gold bg-brand-gold px-4 py-2.5 text-sm font-extrabold text-[#322405] transition hover:opacity-90">
            DOCX İndir ve Snapshot Al
          </Link>
          <Link href={`/reports/${report.id}/preview`} className="inline-flex w-full items-center justify-center rounded-xl border border-brand-line bg-white px-4 py-2.5 text-sm font-extrabold text-brand-navy transition hover:opacity-90">
            Tam Önizlemeyi Aç
          </Link>
        </Panel>
      </main>
    </div>
  );
}
