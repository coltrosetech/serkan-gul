import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/reports/[reportId]/docx/route";
import { finalizeReport, resnapshotReport } from "@/features/reports/actions";
import { writeAudit } from "@/lib/audit/audit";
import { prisma } from "@/lib/db/client";
import { buildReportDocx } from "@/lib/docx/build-report-docx";

vi.mock("@/features/reports/actions", () => ({
  finalizeReport: vi.fn(),
  resnapshotReport: vi.fn(),
}));

vi.mock("@/lib/audit/audit", () => ({
  writeAudit: vi.fn(),
}));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    report: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/lib/docx/build-report-docx", () => ({
  buildReportDocx: vi.fn(),
}));

const reportFindUnique = vi.mocked(prisma.report.findUnique);
const finalize = vi.mocked(finalizeReport);
const resnapshot = vi.mocked(resnapshotReport);
const buildDocx = vi.mocked(buildReportDocx);
const audit = vi.mocked(writeAudit);

function report(overrides: Record<string, unknown> = {}) {
  return { ...baseReport(), ...overrides };
}

function baseReport() {
  return {
    id: "report_1",
    reportNo: "2026-05-014",
    period: "2026-05",
    reportDate: new Date("2026-05-20T00:00:00.000Z"),
    advisorNote: "Not",
    finalizedAt: new Date("2026-05-01T00:00:00.000Z"),
    earningSnapshot: [{ id: "snap_1", programName: "Snapshot Program", approvalStatus: "ONAYLANDI", amount: "1000", description: "Snapshot" }],
    version: 2,
    customer: {
      companyName: "ABC Teknoloji A.Ş.",
      contactName: "Ahmet Yılmaz",
      earnings: [{ id: "earning_1", programName: "Live Program", approvalStatus: "DEGERLENDIRMEDE", amount: { toString: () => "2000" }, description: "Live" }],
    },
    processItems: [{ id: "item_1", categoryId: "cat_1", title: "Başvuru", description: "Bekleniyor", category: { label: "KOSGEB" }, status: { label: "Değerlendirmede" } }],
    nextSteps: [{ id: "step_1", description: "Takip et", dueDate: new Date("2026-05-22T00:00:00.000Z") }],
  };
}

async function callRoute() {
  return GET(new Request("http://localhost/reports/report_1/docx"), { params: Promise.resolve({ reportId: "report_1" }) });
}

describe("report DOCX route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    buildDocx.mockResolvedValue(Buffer.from("docx bytes") as never);
    audit.mockResolvedValue({} as never);
  });

  it("uses a finalized valid snapshot without finalizing or resnapshotting", async () => {
    reportFindUnique.mockResolvedValueOnce(report() as never);

    await callRoute();

    expect(finalize).not.toHaveBeenCalled();
    expect(resnapshot).not.toHaveBeenCalled();
    expect(buildDocx).toHaveBeenCalledWith(expect.objectContaining({ earnings: [expect.objectContaining({ programName: "Snapshot Program", amount: "1000" })] }));
  });

  it("finalizes an unfinalized report before generating the document", async () => {
    reportFindUnique.mockResolvedValueOnce(report({ finalizedAt: null, earningSnapshot: null }) as never).mockResolvedValueOnce(report() as never);

    await callRoute();

    expect(finalize).toHaveBeenCalledWith("report_1");
    expect(resnapshot).not.toHaveBeenCalled();
    expect(reportFindUnique).toHaveBeenCalledTimes(2);
  });

  it("resnapshots a finalized malformed snapshot without refinalizing", async () => {
    const repairedReport = report({ earningSnapshot: [{ id: "snap_2", programName: "Repaired Program", approvalStatus: "ONAYLANDI", amount: "3000", description: null }] });
    reportFindUnique.mockResolvedValueOnce(report({ earningSnapshot: null }) as never).mockResolvedValueOnce(repairedReport as never);

    await callRoute();

    expect(finalize).not.toHaveBeenCalled();
    expect(resnapshot).toHaveBeenCalledWith("report_1", "DOCX");
    expect(buildDocx).toHaveBeenCalledWith(expect.objectContaining({ earnings: [expect.objectContaining({ programName: "Repaired Program", amount: "3000" })] }));
  });

  it("returns a slugged content disposition filename", async () => {
    reportFindUnique.mockResolvedValueOnce(report() as never);

    const response = await callRoute();

    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="abc-teknoloji-a-s_2026-05_IlerlemeRaporu_v2.docx"');
  });
});
