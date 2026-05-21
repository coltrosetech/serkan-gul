import React from "react";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Panel, PanelHeader } from "@/components/panel";
import { acceptSuggestionFromForm, rejectSuggestionFromForm, updateSuggestion } from "@/features/ingest/actions";
import { formatDate } from "@/lib/domain/format";

type Summary = {
  pendingSuggestions: number;
  unmatchedEmails: number;
  recentEmails: number;
  failedEmails: number;
};

type CustomerOption = {
  id: string;
  companyName: string;
};

type ReportOption = {
  id: string;
  customerId: string;
  period: string;
  reportNo: string;
  version: number;
  finalizedAt: Date | null;
};

type CategoryOption = {
  id: string;
  label: string;
};

type StatusOption = {
  id: string;
  label: string;
  color: string;
};

type IngestedEmailRow = {
  id: string;
  rawSubject: string;
  rawFromAddress: string;
  receivedAt: Date;
  processingStatus: string;
  errorMessage: string | null;
  suggestions: { id: string }[];
};

type SuggestionCard = {
  id: string;
  type: string;
  status: string;
  payload: Record<string, unknown>;
  confidenceScores: Record<string, unknown>;
  targetCustomerId: string | null;
  targetReportId: string | null;
  ingestedEmail: {
    rawSubject: string;
    rawFromAddress: string;
    receivedAt: Date;
  };
};

export type IngestDashboardProps = {
  summary: Summary;
  customers: CustomerOption[];
  reports: ReportOption[];
  categories: CategoryOption[];
  statuses: StatusOption[];
  emails: IngestedEmailRow[];
  suggestions: SuggestionCard[];
};

const approvalStatuses = ["ONAYLANDI", "DEGERLENDIRMEDE", "BEKLEMEDE", "REDDEDILDI", "KAPSAM_DISI", "IPTAL"];

function textValue(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  return typeof value === "string" ? value : "";
}

function confidenceLabel(key: string, value: unknown) {
  const percent = typeof value === "number" ? `${Math.round(value * 100)}%` : "-";
  return `${key}: ${percent}`;
}

function suggestionTitle(suggestion: SuggestionCard) {
  return suggestion.type === "PROCESS_ITEM" ? textValue(suggestion.payload, "title") : textValue(suggestion.payload, "programName");
}

export function IngestDashboard({ summary, customers, reports, categories, statuses, emails, suggestions }: IngestDashboardProps) {
  const summaryCards = [
    { label: "Bekleyen öneri", value: summary.pendingSuggestions },
    { label: "Atanmamış mail", value: summary.unmatchedEmails },
    { label: "Son 24 saat mail", value: summary.recentEmails },
    { label: "Parse hatası", value: summary.failedEmails },
  ];

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Mail Ingest</h1>
        <p className="text-sm font-semibold text-brand-muted">Gelen mailleri öneriye çevir, kontrol et ve raporlara işle.</p>
      </div>

      <div className="grid grid-cols-4 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1">
        {summaryCards.map((card) => (
          <Panel key={card.label} className="p-5">
            <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-brand-muted">{card.label}</p>
            <strong className="mt-2 block text-3xl font-extrabold text-brand-navy">{card.value}</strong>
          </Panel>
        ))}
      </div>

      <Panel>
        <PanelHeader title="Bekleyen Öneriler" subtitle="Mail içeriğinden çıkarılan ve kullanıcı onayı bekleyen kayıtlar." />
        <div className="grid gap-4 p-5">
          {suggestions.length === 0 ? <p className="text-sm font-bold text-brand-muted">Bekleyen öneri yok.</p> : null}
          {suggestions.map((suggestion) => (
            <article key={suggestion.id} className="rounded-2xl border border-brand-line bg-[#fbfcff] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid gap-2">
                  <Badge tone={suggestion.type === "PROCESS_ITEM" ? "blue" : "green"}>{suggestion.type === "PROCESS_ITEM" ? "Süreç Kalemi" : "Kazanım"}</Badge>
                  <h3 className="text-xl font-extrabold tracking-[-0.03em] text-brand-navy">{suggestionTitle(suggestion) || suggestion.ingestedEmail.rawSubject}</h3>
                  <p className="text-xs font-bold text-brand-muted">
                    {suggestion.ingestedEmail.rawFromAddress} · {formatDate(suggestion.ingestedEmail.receivedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(suggestion.confidenceScores).map(([key, value]) => (
                    <Badge key={key} tone="amber">{confidenceLabel(key, value)}</Badge>
                  ))}
                </div>
              </div>

              {textValue(suggestion.payload, "description") ? <p className="mt-3 text-sm font-semibold text-brand-muted">{textValue(suggestion.payload, "description")}</p> : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <form action={acceptSuggestionFromForm}>
                  <input type="hidden" name="suggestionId" value={suggestion.id} />
                  <Button>Onayla</Button>
                </form>
                <form action={rejectSuggestionFromForm}>
                  <input type="hidden" name="suggestionId" value={suggestion.id} />
                  <Button variant="danger">Reddet</Button>
                </form>
              </div>

              <details className="mt-4 rounded-2xl border border-brand-line bg-white p-4">
                <summary className="cursor-pointer text-sm font-extrabold text-brand-navy">Düzelt</summary>
                <form action={updateSuggestion} className="mt-4 grid gap-3">
                  <input type="hidden" name="suggestionId" value={suggestion.id} />
                  <input type="hidden" name="type" value={suggestion.type} />

                  <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                    Müşteri
                    <select name="targetCustomerId" defaultValue={suggestion.targetCustomerId ?? ""} className="rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-bold text-brand-navy">
                      <option value="">Müşteri seç</option>
                      {customers.map((customer) => (
                        <option key={customer.id} value={customer.id}>{customer.companyName}</option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                    Rapor
                    <select name="targetReportId" defaultValue={suggestion.targetReportId ?? ""} className="rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-bold text-brand-navy">
                      <option value="">Otomatik rapor seçimi</option>
                      {reports.map((report) => (
                        <option key={report.id} value={report.id}>{report.reportNo} · {report.period} · v{report.version}{report.finalizedAt ? " · final" : ""}</option>
                      ))}
                    </select>
                  </label>

                  {suggestion.type === "PROCESS_ITEM" ? (
                    <div className="grid grid-cols-2 gap-3 max-md:grid-cols-1">
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Başlık
                        <input name="title" defaultValue={textValue(suggestion.payload, "title")} className="rounded-xl border border-brand-line px-3 py-2 text-sm font-bold text-brand-navy" />
                      </label>
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Kategori
                        <select name="categoryId" defaultValue={textValue(suggestion.payload, "categoryId")} className="rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-bold text-brand-navy">
                          <option value="">Kategori seç</option>
                          {categories.map((category) => (
                            <option key={category.id} value={category.id}>{category.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Durum
                        <select name="statusId" defaultValue={textValue(suggestion.payload, "statusId")} className="rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-bold text-brand-navy">
                          <option value="">Durum seç</option>
                          {statuses.map((status) => (
                            <option key={status.id} value={status.id}>{status.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Başvuru tarihi
                        <input type="date" name="appliedDate" defaultValue={textValue(suggestion.payload, "appliedDate")} className="rounded-xl border border-brand-line px-3 py-2 text-sm font-bold text-brand-navy" />
                      </label>
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Son tarih
                        <input type="date" name="dueDate" defaultValue={textValue(suggestion.payload, "dueDate")} className="rounded-xl border border-brand-line px-3 py-2 text-sm font-bold text-brand-navy" />
                      </label>
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Beklenen tarih
                        <input type="date" name="expectedDate" defaultValue={textValue(suggestion.payload, "expectedDate")} className="rounded-xl border border-brand-line px-3 py-2 text-sm font-bold text-brand-navy" />
                      </label>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 max-md:grid-cols-1">
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Program adı
                        <input name="programName" defaultValue={textValue(suggestion.payload, "programName")} className="rounded-xl border border-brand-line px-3 py-2 text-sm font-bold text-brand-navy" />
                      </label>
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Onay durumu
                        <select name="approvalStatus" defaultValue={textValue(suggestion.payload, "approvalStatus") || "DEGERLENDIRMEDE"} className="rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-bold text-brand-navy">
                          {approvalStatuses.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Tutar
                        <input name="amount" defaultValue={textValue(suggestion.payload, "amount")} className="rounded-xl border border-brand-line px-3 py-2 text-sm font-bold text-brand-navy" />
                      </label>
                      <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                        Para birimi
                        <input name="currency" defaultValue={textValue(suggestion.payload, "currency") || "TRY"} className="rounded-xl border border-brand-line px-3 py-2 text-sm font-bold text-brand-navy" />
                      </label>
                    </div>
                  )}

                  <label className="grid gap-1 text-xs font-extrabold text-brand-muted">
                    Açıklama
                    <textarea name="description" defaultValue={textValue(suggestion.payload, "description")} className="min-h-24 rounded-xl border border-brand-line px-3 py-2 text-sm font-bold text-brand-navy" />
                  </label>

                  <Button className="w-fit" variant="secondary">Düzeltmeyi Kaydet</Button>
                </form>
              </details>
            </article>
          ))}
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Gelen Mailler" subtitle="Son alınan mailler ve parse durumları." />
        {emails.length === 0 ? (
          <div className="p-5 text-sm font-bold text-brand-muted">Henüz mail alınmadı.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-[#f6f8fb] text-xs font-extrabold uppercase tracking-[0.1em] text-brand-muted">
                <tr>
                  <th className="p-4">Konu</th>
                  <th className="p-4">Gönderen</th>
                  <th className="p-4">Durum</th>
                  <th className="p-4">Öneri</th>
                  <th className="p-4">Sonuç</th>
                </tr>
              </thead>
              <tbody>
                {emails.map((email) => (
                  <tr key={email.id} className="border-t border-brand-line">
                    <td className="p-4 font-extrabold text-brand-navy">{email.rawSubject}</td>
                    <td className="p-4 font-semibold text-brand-muted">{email.rawFromAddress}</td>
                    <td className="p-4"><Badge tone={email.processingStatus === "FAILED" ? "red" : "gray"}>{email.processingStatus}</Badge></td>
                    <td className="p-4 font-bold text-brand-navy">{email.suggestions.length}</td>
                    <td className="p-4 font-semibold text-brand-muted">{email.errorMessage ?? formatDate(email.receivedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel>
        <PanelHeader title="Test Webhook" subtitle="Mail ingest endpoint'ini yerel test için kullan." />
        <div className="grid gap-3 p-5">
          <code className="w-fit rounded-xl bg-brand-navy px-3 py-2 text-sm font-extrabold text-white">POST /api/ingest/email</code>
          <pre className="overflow-x-auto rounded-2xl bg-[#f6f8fb] p-4 text-xs font-semibold text-brand-navy">{`{
  "from": "tesvik@ornek.com",
  "subject": "KOSGEB başvuru sonucu onaylandı",
  "bodyText": "Müşteri ve destek sonucu detayları",
  "receivedAt": "2026-05-21T09:00:00.000Z"
}`}</pre>
        </div>
      </Panel>
    </div>
  );
}
