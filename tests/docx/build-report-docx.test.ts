import { describe, expect, it } from "vitest";
import { buildReportDocx } from "@/lib/docx/build-report-docx";

describe("buildReportDocx", () => {
  it("returns a non-empty docx buffer", async () => {
    const buffer = await buildReportDocx({
      reportNo: "2026-05-014",
      period: "2026-05",
      reportDate: new Date("2026-05-20T00:00:00.000Z"),
      customer: { companyName: "ABC Teknoloji A.Ş.", contactName: "Ahmet Yılmaz" },
      earnings: [{ programName: "KOSGEB", approvalStatus: "ONAYLANDI", amount: "500000", description: "Onaylandı" }],
      categories: [{ label: "KOSGEB", items: [{ title: "Başvuru", status: "Değerlendirmede", description: "Kurul sonucu bekleniyor." }] }],
      nextSteps: [{ description: "Kurul sonucunu takip et", dueDate: "2026-05-22" }],
      advisorNote: "KOSGEB tarafı öne çıkarılmalıdır.",
    });

    expect(buffer.byteLength).toBeGreaterThan(1000);
  });
});
