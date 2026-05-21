import { describe, expect, it } from "vitest";
import {
  categorySchema,
  customerSchema,
  earningSchema,
  moveDirectionSchema,
  processItemSchema,
  reportSchema,
  statusSchema,
} from "@/lib/domain/validation";

describe("customerSchema", () => {
  it("requires companyName", () => {
    const result = customerSchema.safeParse({ companyName: "" });
    expect(result.success).toBe(false);
  });
});

describe("reportSchema", () => {
  it("requires YYYY-MM period", () => {
    const result = reportSchema.safeParse({ customerId: "c1", period: "Mayıs", reportDate: "2026-05-20" });
    expect(result.success).toBe(false);
  });

  it("rejects null reportDate", () => {
    const result = reportSchema.safeParse({ customerId: "c1", period: "2026-05", reportDate: null });
    expect(result.success).toBe(false);
  });
});

describe("processItemSchema", () => {
  const requiredFields = {
    reportId: "r1",
    categoryId: "cat1",
    statusId: "status1",
    title: "Başvuru",
  };

  it("converts empty optional date fields to undefined", () => {
    const result = processItemSchema.safeParse({
      ...requiredFields,
      dueDate: "",
      appliedDate: "",
      expectedDate: "",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.dueDate).toBeUndefined();
    expect(result.data.appliedDate).toBeUndefined();
    expect(result.data.expectedDate).toBeUndefined();
  });

  it("converts null optional date fields to undefined", () => {
    const result = processItemSchema.safeParse({ ...requiredFields, dueDate: null });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.dueDate).toBeUndefined();
  });

  it("converts valid optional date strings to Date", () => {
    const result = processItemSchema.safeParse({ ...requiredFields, dueDate: "2026-05-20" });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.dueDate).toBeInstanceOf(Date);
    expect(result.data.dueDate?.toISOString()).toBe("2026-05-20T00:00:00.000Z");
  });
});

describe("earningSchema", () => {
  const requiredFields = {
    customerId: "c1",
    programName: "Destek Programı",
    approvalStatus: "ONAYLANDI",
  } as const;

  it("rejects non-numeric amount", () => {
    expect(earningSchema.safeParse({ ...requiredFields, amount: "abc" }).success).toBe(false);
    expect(earningSchema.safeParse({ ...requiredFields, amount: "12x" }).success).toBe(false);
  });

  it("accepts zero amount and leaves it distinct from empty", () => {
    const zeroResult = earningSchema.safeParse({ ...requiredFields, amount: "0" });
    const emptyResult = earningSchema.safeParse({ ...requiredFields, amount: "" });

    expect(zeroResult.success).toBe(true);
    expect(emptyResult.success).toBe(true);
    if (!zeroResult.success || !emptyResult.success) return;
    expect(zeroResult.data.amount).toBe("0");
    expect(emptyResult.data.amount).toBeUndefined();
  });
});

describe("moveDirectionSchema", () => {
  it("accepts only up or down", () => {
    expect(moveDirectionSchema.safeParse("up").success).toBe(true);
    expect(moveDirectionSchema.safeParse("down").success).toBe(true);
    expect(moveDirectionSchema.safeParse("left").success).toBe(false);
  });
});

describe("categorySchema", () => {
  it("requires a label", () => {
    expect(categorySchema.safeParse({ label: "" }).success).toBe(false);
    expect(categorySchema.safeParse({ label: "Başvuru" }).success).toBe(true);
  });
});

describe("statusSchema", () => {
  it("requires a safe status color", () => {
    expect(statusSchema.safeParse({ label: "Tamamlandı", color: "green" }).success).toBe(true);
    expect(statusSchema.safeParse({ label: "Bilinmeyen", color: "magenta" }).success).toBe(false);
  });
});
