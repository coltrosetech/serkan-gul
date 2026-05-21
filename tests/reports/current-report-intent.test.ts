import { describe, expect, it } from "vitest";
import { buildCurrentReportIntent } from "@/lib/reports/current-report-intent";

describe("buildCurrentReportIntent", () => {
  it("derives period and report date from the current submission date", () => {
    const intent = buildCurrentReportIntent(new Date("2026-06-03T15:30:00.000Z"));

    expect(intent).toEqual({
      period: "2026-06",
      reportDate: new Date("2026-06-03T15:30:00.000Z"),
    });
  });
});
