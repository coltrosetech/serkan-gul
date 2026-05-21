import { describe, expect, it } from "vitest";
import { emailIngestPayloadSchema } from "@/features/ingest/validation";
import { parseIngestedEmail } from "@/features/ingest/parser";

const customers = [
  {
    id: "customer_abc",
    companyName: "ABC Teknoloji A.Ş.",
    email: "ahmet@abc.com.tr",
    matchingHints: { emailDomains: ["@abc.com.tr"], aliases: ["ABC", "ABC Teknoloji"] },
  },
];

const categories = [
  { id: "cat_genel", key: "GENEL", label: "Genel", order: 0 },
  { id: "cat_kosgeb", key: "KOSGEB", label: "KOSGEB", order: 1 },
];

const statuses = [
  { id: "status_onay", key: "ONAYLANDI", label: "Onaylandı", color: "green", order: 0 },
  { id: "status_deger", key: "DEGERLENDIRMEDE", label: "Değerlendirmede", color: "amber", order: 1 },
];

describe("email ingest validation", () => {
  it("defaults receivedAt to server time when missing", () => {
    const parsed = emailIngestPayloadSchema.parse({
      from: "tesvik@abc.com.tr",
      subject: "KOSGEB başvuru sonucu onaylandı",
      bodyText: "ABC Teknoloji için KOSGEB başvurusu onaylandı.",
    });

    expect(parsed.receivedAt).toBeInstanceOf(Date);
  });

  it("rejects attachment metadata without size", () => {
    expect(() => emailIngestPayloadSchema.parse({
      from: "tesvik@abc.com.tr",
      subject: "Belge",
      bodyText: "Dosya ektedir",
      attachments: [{ filename: "karar.pdf", contentType: "application/pdf" }],
    })).toThrow();
  });
});

describe("parseIngestedEmail", () => {
  it("matches customer by domain and creates process and earning suggestions", () => {
    const result = parseIngestedEmail({
      from: "tesvik@abc.com.tr",
      subject: "KOSGEB başvuru sonucu onaylandı",
      bodyText: "ABC Teknoloji için KOSGEB başvurusu onaylandı. Tutar 500.000 TL.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses,
    });

    expect(result.parsedCustomerId).toBe("customer_abc");
    expect(result.suggestions).toHaveLength(2);
    expect(result.suggestions[0]).toMatchObject({ type: "PROCESS_ITEM", targetCustomerId: "customer_abc" });
    expect(result.suggestions[0].payload).toMatchObject({
      categoryId: "cat_kosgeb",
      statusId: "status_onay",
      title: "KOSGEB başvuru sonucu onaylandı",
      appliedDate: "2026-05-21",
      dueDate: null,
      expectedDate: null,
    });
    expect(result.suggestions[1]).toMatchObject({ type: "EARNING" });
    expect(result.suggestions[1].payload).toMatchObject({ programName: "KOSGEB başvuru sonucu onaylandı", amount: "500000", currency: "TRY" });
  });

  it("creates an unmatched pending process suggestion when customer is unknown", () => {
    const result = parseIngestedEmail({
      from: "info@unknown.test",
      subject: "Başvuru değerlendirme aşamasında",
      bodyText: "KOSGEB başvuru değerlendirme aşamasında.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses,
    });

    expect(result.parsedCustomerId).toBeNull();
    expect(result.confidenceScores.customer).toBe(0.2);
    expect(result.suggestions[0]).toMatchObject({ type: "PROCESS_ITEM", targetCustomerId: null });
  });

  it("falls back to first active category and status with low confidence", () => {
    const result = parseIngestedEmail({
      from: "tesvik@abc.com.tr",
      subject: "Yeni bilgi alındı",
      bodyText: "ABC Teknoloji için yeni bilgi alındı.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses,
    });

    expect(result.suggestions[0].payload).toMatchObject({ categoryId: "cat_genel", statusId: "status_onay" });
    expect(result.suggestions[0].confidenceScores).toMatchObject({ category: 0.35, status: 0.35 });
  });

  it("does not classify kredi as rejected because it contains red", () => {
    const result = parseIngestedEmail({
      from: "info@unknown.test",
      subject: "Kredi başvurusu alındı",
      bodyText: "Kredi başvurusu alındı.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses: [
        { id: "status_red", key: "REDDEDILDI", label: "Reddedildi", color: "red", order: 1 },
        { id: "status_deger", key: "DEGERLENDIRMEDE", label: "Değerlendirmede", color: "amber", order: 0 },
      ],
    });

    expect(result.suggestions[0].payload).toMatchObject({ statusId: "status_deger" });
    expect(result.suggestions[0].confidenceScores).toMatchObject({ status: 0.35 });
  });

  it("prefers specific TUBITAK category over generic basvuru wording", () => {
    const result = parseIngestedEmail({
      from: "info@unknown.test",
      subject: "TÜBİTAK başvuru değerlendirme aşamasında",
      bodyText: "TÜBİTAK başvuru değerlendirme aşamasında.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories: [
        { id: "cat_kosgeb", key: "KOSGEB", label: "KOSGEB", order: 0 },
        { id: "cat_tubitak", key: "TUBITAK", label: "TÜBİTAK", order: 1 },
      ],
      statuses,
    });

    expect(result.suggestions[0].payload).toMatchObject({ categoryId: "cat_tubitak" });
  });

  it("matches customer email domain hints with whitespace and casing", () => {
    const result = parseIngestedEmail({
      from: "tesvik@abc.com.tr",
      subject: "KOSGEB başvuru sonucu onaylandı",
      bodyText: "Başvuru onaylandı.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers: [
        {
          id: "customer_hint",
          companyName: "Hint Müşteri",
          email: null,
          matchingHints: { emailDomains: [" @ABC.COM.TR "] },
        },
      ],
      categories,
      statuses,
    });

    expect(result.parsedCustomerId).toBe("customer_hint");
  });

  it("fails when no meaningful suggestion can be produced", () => {
    const result = parseIngestedEmail({
      from: "x@y.test",
      subject: "...",
      bodyText: "!!!",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses,
    });

    expect(result.suggestions).toEqual([]);
    expect(result.errorMessage).toBe("Mail içeriğinden öneri üretilemedi");
  });
});
