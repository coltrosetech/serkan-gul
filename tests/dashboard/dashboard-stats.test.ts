import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { DashboardPriorityReports, getDashboardStats } from "@/features/dashboard/dashboard-summary";

describe("getDashboardStats", () => {
  it("counts only non-finalized reports as open reports", () => {
    const stats = getDashboardStats({
      customers: 3,
      reports: [
        { finalizedAt: null, processItems: [{ status: { key: "DEVAM_EDIYOR" } }] },
        { finalizedAt: new Date("2026-05-20"), processItems: [{ status: { key: "TAMAMLANDI" } }] },
      ],
    });

    expect(stats).toEqual([
      { label: "Aktif müşteri", value: 3 },
      { label: "Rapor açık", value: 1 },
      { label: "DOCX indi", value: 1 },
      { label: "Riskli kalem", value: 1 },
    ]);
  });

  it("renders an empty state when there are no priority reports", () => {
    render(React.createElement(DashboardPriorityReports, { reports: [] }));

    expect(screen.getByText("Öncelikli rapor bulunmuyor.")).toBeInTheDocument();
  });
});
