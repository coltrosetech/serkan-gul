const trDateFormatter = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });
const trMoneyFormatter = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  maximumFractionDigits: 0,
});

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "-";
  return trDateFormatter.format(new Date(value));
}

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return `${trDateFormatter.format(date)} ${time}`;
}

export function formatMoney(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "Boş";
  return trMoneyFormatter.format(Number(value));
}

export function slugifyTurkish(input: string) {
  const map: Record<string, string> = {
    ç: "c",
    Ç: "C",
    ğ: "g",
    Ğ: "G",
    ı: "i",
    I: "I",
    İ: "I",
    ö: "o",
    Ö: "O",
    ş: "s",
    Ş: "S",
    ü: "u",
    Ü: "U",
  };

  return input
    .split("")
    .map((char) => map[char] ?? char)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
