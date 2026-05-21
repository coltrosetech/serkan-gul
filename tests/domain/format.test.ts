import { describe, expect, it } from "vitest";
import { formatDateTime, formatMoney, slugifyTurkish } from "@/lib/domain/format";

describe("formatMoney", () => {
  it("distinguishes empty and zero amounts", () => {
    expect(formatMoney(null)).toBe("Boş");
    expect(formatMoney(0)).toBe("₺0");
  });
});

describe("formatDateTime", () => {
  it("includes date and time-of-day", () => {
    expect(formatDateTime(new Date("2026-05-20T12:34:00"))).toBe("20 May 2026 12:34");
  });
});

describe("slugifyTurkish", () => {
  it("converts Turkish company names to ASCII slugs", () => {
    expect(slugifyTurkish("ABC Teknoloji A.Ş.")).toBe("abc-teknoloji-a-s");
  });
});
