import React from "react";
import type { Earning } from "@prisma/client";
import { Button } from "@/components/button";
import { Panel, PanelHeader } from "@/components/panel";
import { createEarning, deleteEarning, moveEarning, updateEarning } from "@/features/customers/earnings-actions";
import { formatMoney } from "@/lib/domain/format";

const approvalStatuses = [
  "ONAYLANDI",
  "DEGERLENDIRMEDE",
  "BEKLEMEDE",
  "REDDEDILDI",
  "KAPSAM_DISI",
  "IPTAL",
] as const;

function ApprovalStatusSelect({ ariaLabel, defaultValue }: { ariaLabel: string; defaultValue?: string }) {
  return (
    <select
      name="approvalStatus"
      aria-label={ariaLabel}
      defaultValue={defaultValue ?? "ONAYLANDI"}
      className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold"
    >
      {approvalStatuses.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>
  );
}

const fieldClass = "rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold";

export function EarningsPanel({ customerId, earnings }: { customerId: string; earnings: Earning[] }) {
  return (
    <Panel>
      <PanelHeader title="Kazanımlar" />
      <div className="grid gap-4 p-4">
        <form action={createEarning} className="grid gap-3 rounded-2xl border border-brand-line p-4">
          <input type="hidden" name="customerId" value={customerId} />
          <input className={fieldClass} name="programName" aria-label="Yeni kazanım program adı" placeholder="Program adı" required />
          <ApprovalStatusSelect ariaLabel="Yeni kazanım onay durumu" />
          <input className={fieldClass} name="amount" aria-label="Yeni kazanım tutarı" placeholder="Tutar" inputMode="decimal" />
          <input type="hidden" name="currency" value="TRY" />
          <textarea className={fieldClass} name="description" aria-label="Yeni kazanım açıklaması" placeholder="Açıklama" />
          <Button type="submit">Kazanım Ekle</Button>
        </form>

        {earnings.length === 0 ? <p className="text-sm font-semibold text-brand-muted">Henüz kazanım yok.</p> : null}

        {earnings.map((earning) => {
          async function updateCurrentEarning(formData: FormData) {
            "use server";
            await updateEarning(earning.id, formData);
          }

          async function deleteCurrentEarning() {
            "use server";
            await deleteEarning(earning.id);
          }

          async function moveCurrentEarningUp() {
            "use server";
            await moveEarning(earning.id, "up");
          }

          async function moveCurrentEarningDown() {
            "use server";
            await moveEarning(earning.id, "down");
          }

          const amount = earning.amount?.toString() ?? "";
          const labelPrefix = earning.programName;

          return (
            <div key={earning.id} className="grid gap-3 rounded-2xl border border-brand-line p-4">
              <div className="flex justify-between gap-3">
                <strong>{earning.programName}</strong>
                <span className="font-extrabold text-brand-navy">{formatMoney(amount)}</span>
              </div>
              <p className="text-xs font-semibold text-brand-muted">{earning.approvalStatus}</p>

              <form action={updateCurrentEarning} className="grid gap-3">
                <input type="hidden" name="earningId" value={earning.id} />
                <input type="hidden" name="customerId" value={earning.customerId} />
                <input
                  className={fieldClass}
                  name="programName"
                  aria-label={`${labelPrefix} program adı`}
                  placeholder="Program adı"
                  defaultValue={earning.programName}
                  required
                />
                <ApprovalStatusSelect ariaLabel={`${labelPrefix} onay durumu`} defaultValue={earning.approvalStatus} />
                <input className={fieldClass} name="amount" aria-label={`${labelPrefix} tutarı`} placeholder="Tutar" inputMode="decimal" defaultValue={amount} />
                <input type="hidden" name="currency" value={earning.currency} />
                <textarea className={fieldClass} name="description" aria-label={`${labelPrefix} açıklaması`} placeholder="Açıklama" defaultValue={earning.description ?? ""} />
                <Button type="submit" variant="secondary">Düzenle</Button>
              </form>

              <div className="flex flex-wrap gap-2">
                <form action={deleteCurrentEarning}>
                  <input type="hidden" name="earningId" value={earning.id} />
                  <Button type="submit" variant="danger">Sil</Button>
                </form>
                <form action={moveCurrentEarningUp}>
                  <input type="hidden" name="earningId" value={earning.id} />
                  <input type="hidden" name="direction" value="up" />
                  <Button type="submit" variant="secondary">Yukarı</Button>
                </form>
                <form action={moveCurrentEarningDown}>
                  <input type="hidden" name="earningId" value={earning.id} />
                  <input type="hidden" name="direction" value="down" />
                  <Button type="submit" variant="secondary">Aşağı</Button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
