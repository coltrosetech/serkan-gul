import { describe, expect, it } from "vitest";
import { buildReportCategories } from "@/features/reports/report-categories";

describe("report page category assembly", () => {
  it("appends soft-deleted categories referenced by historical process items", () => {
    const categories = buildReportCategories(
      [{ id: "category_active", label: "Aktif", order: 1, deletedAt: null }],
      [
        {
          categoryId: "category_deleted",
          category: { id: "category_deleted", label: "Pasif", order: 2, deletedAt: new Date("2026-05-01T00:00:00.000Z") },
        },
      ],
    );

    expect(categories).toEqual([
      { id: "category_active", label: "Aktif", count: 0, deletedAt: null },
      { id: "category_deleted", label: "Pasif", count: 1, deletedAt: new Date("2026-05-01T00:00:00.000Z") },
    ]);
  });
});
