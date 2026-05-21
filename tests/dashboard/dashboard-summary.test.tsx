import { describe, expect, it } from "vitest";
import { getDashboardStats, getServerLocalDayRange } from "@/features/dashboard/dashboard-summary";

describe("getDashboardStats", () => {
  it("includes mail ingest counts when provided", () => {
    const stats = getDashboardStats({ customers: 2, reports: [], ingest: { pendingSuggestions: 3, todayEmails: 4 } });

    expect(stats).toEqual(
      expect.arrayContaining([
        { label: "Bekleyen öneri", value: 3, href: "/ingest" },
        { label: "Bugün gelen mail", value: 4, href: "/ingest" },
      ]),
    );
  });
});

describe("getServerLocalDayRange", () => {
  it("returns local midnight through the next local midnight", () => {
    const now = new Date(2026, 4, 21, 15, 30, 45, 123);

    const range = getServerLocalDayRange(now);

    expect(range.startOfToday).toEqual(new Date(2026, 4, 21, 0, 0, 0, 0));
    expect(range.startOfTomorrow).toEqual(new Date(2026, 4, 22, 0, 0, 0, 0));
  });
});
