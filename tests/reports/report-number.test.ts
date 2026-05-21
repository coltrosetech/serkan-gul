import { describe, expect, it } from "vitest";
import { nextReportNo } from "@/lib/reports/report-number";

describe("nextReportNo", () => {
  it("generates the first number for a period", () => {
    expect(nextReportNo("2026-05", [])).toBe("2026-05-001");
  });

  it("increments existing period numbers", () => {
    expect(nextReportNo("2026-05", ["2026-05-001", "2026-05-014"])).toBe("2026-05-015");
  });

  it("ignores report numbers from other periods", () => {
    expect(nextReportNo("2026-05", ["2026-04-099", "2026-05-001"])).toBe("2026-05-002");
  });

  it("rejects invalid period values containing regex metacharacters", () => {
    expect(() => nextReportNo("2026.05", [])).toThrow("Period must be YYYY-MM");
  });
});
