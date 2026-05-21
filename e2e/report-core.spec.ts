import { expect, test } from "@playwright/test";

test("report core smoke flow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mayıs 2026 Kontrol Paneli" })).toBeVisible();

  await page.goto("/customers");
  await expect(page.getByRole("heading", { name: "Müşteriler" })).toBeVisible();
  await expect(page.getByText("ABC Teknoloji A.Ş.")).toBeVisible();

  await page.getByText("ABC Teknoloji A.Ş.").click();
  await expect(page.getByRole("heading", { name: "ABC Teknoloji A.Ş." })).toBeVisible();
  await page.getByText("2026-05 v1").click();
  await expect(page.getByRole("heading", { name: "Mayıs 2026 İlerleme Raporu" })).toBeVisible();
  await page.getByRole("link", { name: /^KOSGEB \d+$/ }).click();
  await expect(page.getByRole("heading", { name: "KOSGEB Süreç Kalemleri" })).toBeVisible();
  const processTable = page.getByRole("table").filter({ has: page.getByRole("columnheader", { name: "Aksiyonlar" }) });
  const processRow = processTable.getByRole("row", { name: /KOSGEB İşletme Geliştirme Başvurusu/ }).first();
  await expect(processRow).toBeVisible();
  await processRow.getByText("Düzenle", { exact: true }).click();
  await expect(processRow.getByRole("button", { name: "Kaydet" })).toBeVisible();
  await expect(processRow.getByRole("button", { name: "Kaydet" })).toBeEnabled();
  await expect(processRow.getByRole("button", { name: "Sil" })).toBeEnabled();
  await expect(processRow.getByRole("button", { name: "Yukarı" })).toBeEnabled();
  await expect(processRow.getByRole("button", { name: "Aşağı" })).toBeEnabled();

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Ayarlar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Kategori Ekle" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Durum Ekle" })).toBeVisible();

  await page.goto("/customers");
  await page.getByText("ABC Teknoloji A.Ş.").click();
  await page.getByText("2026-05 v1").click();

  await page.getByRole("link", { name: "Önizleme", exact: true }).click();
  await expect(page.getByText("Aylık İlerleme Raporu")).toBeVisible();
});
