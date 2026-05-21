import { Badge } from "@/components/badge";
import { createCategory, createStatus, softDeleteCategory, softDeleteStatus, updateCategory, updateStatus } from "@/features/settings/actions";
import { STATUS_COLOR_OPTIONS } from "@/lib/domain/constants";
import React from "react";

type BadgeTone = "blue" | "green" | "amber" | "red" | "gray";

type SettingsCategory = {
  id: string;
  label: string;
  isSystem: boolean;
  deletedAt: Date | null;
};

type SettingsStatus = {
  id: string;
  label: string;
  color: string;
  deletedAt: Date | null;
};

const fieldClass = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-semibold outline-none disabled:bg-[#f3f5f8] disabled:text-brand-muted";
const buttonClass = "inline-flex items-center justify-center rounded-xl border border-brand-navy bg-brand-navy px-4 py-2.5 text-sm font-extrabold text-white transition hover:opacity-90 disabled:border-brand-line disabled:bg-[#f3f5f8] disabled:text-brand-muted";
const secondaryButtonClass = "inline-flex items-center justify-center rounded-xl border border-brand-line bg-white px-4 py-2.5 text-sm font-extrabold text-brand-navy transition hover:opacity-90 disabled:bg-[#f3f5f8] disabled:text-brand-muted";
const dangerButtonClass = "inline-flex items-center justify-center rounded-xl border border-[#f2caca] bg-[#fff0f0] px-4 py-2.5 text-sm font-extrabold text-brand-red transition hover:opacity-90 disabled:bg-[#f3f5f8] disabled:text-brand-muted";

function getBadgeTone(color: string): BadgeTone {
  return STATUS_COLOR_OPTIONS.includes(color as (typeof STATUS_COLOR_OPTIONS)[number]) ? (color as BadgeTone) : "gray";
}

function StatusColorSelect({ ariaLabel, defaultValue, disabled = false }: { ariaLabel: string; defaultValue?: string; disabled?: boolean }) {
  return (
    <select name="color" aria-label={ariaLabel} defaultValue={defaultValue ?? STATUS_COLOR_OPTIONS[0]} disabled={disabled} className={fieldClass} required>
      {STATUS_COLOR_OPTIONS.map((color) => (
        <option key={color} value={color}>
          {color}
        </option>
      ))}
    </select>
  );
}

export async function updateCategoryFromForm(formData: FormData) {
  "use server";
  await updateCategory(String(formData.get("categoryId") ?? ""), formData);
}

export async function deleteCategoryFromForm(formData: FormData) {
  "use server";
  await softDeleteCategory(String(formData.get("categoryId") ?? ""));
}

export async function updateStatusFromForm(formData: FormData) {
  "use server";
  await updateStatus(String(formData.get("statusId") ?? ""), formData);
}

export async function deleteStatusFromForm(formData: FormData) {
  "use server";
  await softDeleteStatus(String(formData.get("statusId") ?? ""));
}

export function SettingsTables({ categories, statuses }: { categories: SettingsCategory[]; statuses: SettingsStatus[] }) {
  return (
    <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
      <section className="rounded-panel border border-brand-line bg-white p-4">
        <h2 className="text-lg font-extrabold text-brand-navy">Kategoriler</h2>
        <form action={createCategory} className="mt-3 grid gap-2 rounded-xl border border-brand-line p-3">
          <input className={fieldClass} name="label" aria-label="Yeni kategori adı" placeholder="Yeni kategori" required />
          <button type="submit" className={buttonClass}>Kategori Ekle</button>
        </form>
        <div className="mt-3 grid gap-2">
          {categories.length === 0 ? (
            <p className="rounded-xl border border-brand-line p-3 text-sm font-semibold text-brand-muted">Henüz kategori yok.</p>
          ) : (
            categories.map((category, categoryIndex) => {
              const isDeleted = Boolean(category.deletedAt);
              const categoryOrdinal = categoryIndex + 1;

              return (
                <div key={category.id} className="grid gap-3 rounded-xl border border-brand-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{category.label}</strong>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={category.deletedAt ? "gray" : "blue"}>{category.isSystem ? "Sistem" : "Özel"}</Badge>
                      {isDeleted ? <Badge tone="gray">Pasif</Badge> : null}
                    </div>
                  </div>
                  <form action={updateCategoryFromForm} className="grid gap-2">
                    <input type="hidden" name="categoryId" value={category.id} />
                    <input className={fieldClass} name="label" aria-label={`Kategori ${categoryOrdinal} adı`} defaultValue={category.label} disabled={isDeleted} required />
                    <button type="submit" className={secondaryButtonClass} disabled={isDeleted}>Düzenle</button>
                  </form>
                  <form action={deleteCategoryFromForm}>
                    <input type="hidden" name="categoryId" value={category.id} />
                    <button type="submit" className={dangerButtonClass} disabled={isDeleted}>Soft Delete</button>
                  </form>
                </div>
              );
            })
          )}
        </div>
      </section>
      <section className="rounded-panel border border-brand-line bg-white p-4">
        <h2 className="text-lg font-extrabold text-brand-navy">Durumlar</h2>
        <form action={createStatus} className="mt-3 grid gap-2 rounded-xl border border-brand-line p-3">
          <input className={fieldClass} name="label" aria-label="Yeni durum adı" placeholder="Yeni durum" required />
          <StatusColorSelect ariaLabel="Yeni durum rengi" />
          <button type="submit" className={buttonClass}>Durum Ekle</button>
        </form>
        <div className="mt-3 grid gap-2">
          {statuses.length === 0 ? (
            <p className="rounded-xl border border-brand-line p-3 text-sm font-semibold text-brand-muted">Henüz durum yok.</p>
          ) : (
            statuses.map((status, statusIndex) => {
              const isDeleted = Boolean(status.deletedAt);
              const statusOrdinal = statusIndex + 1;

              return (
                <div key={status.id} className="grid gap-3 rounded-xl border border-brand-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{status.label}</strong>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={getBadgeTone(status.color)}>{status.color}</Badge>
                      {isDeleted ? <Badge tone="gray">Pasif</Badge> : null}
                    </div>
                  </div>
                  <form action={updateStatusFromForm} className="grid gap-2">
                    <input type="hidden" name="statusId" value={status.id} />
                    <input className={fieldClass} name="label" aria-label={`Durum ${statusOrdinal} adı`} defaultValue={status.label} disabled={isDeleted} required />
                    <StatusColorSelect ariaLabel={`Durum ${statusOrdinal} rengi`} defaultValue={status.color} disabled={isDeleted} />
                    <button type="submit" className={secondaryButtonClass} disabled={isDeleted}>Düzenle</button>
                  </form>
                  <form action={deleteStatusFromForm}>
                    <input type="hidden" name="statusId" value={status.id} />
                    <button type="submit" className={dangerButtonClass} disabled={isDeleted}>Soft Delete</button>
                  </form>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
