import { describe, expect, it } from "vitest";
import { buildEarningSnapshot } from "@/lib/reports/snapshot";

describe("buildEarningSnapshot", () => {
  it("serializes earnings for report freezing", () => {
    const snapshot = buildEarningSnapshot([
      {
        id: "e1",
        programName: "KOSGEB",
        approvalStatus: "ONAYLANDI",
        amount: "500000",
        currency: "TRY",
        description: "Onaylandı",
        order: 1,
      },
    ]);

    expect(snapshot).toEqual([
      {
        id: "e1",
        programName: "KOSGEB",
        approvalStatus: "ONAYLANDI",
        amount: "500000",
        currency: "TRY",
        description: "Onaylandı",
        order: 1,
      },
    ]);
  });

  it("sorts earnings by order", () => {
    const snapshot = buildEarningSnapshot([
      {
        id: "e2",
        programName: "TUBITAK",
        approvalStatus: "BEKLEMEDE",
        amount: "100",
        currency: "TRY",
        description: null,
        order: 2,
      },
      {
        id: "e1",
        programName: "KOSGEB",
        approvalStatus: "ONAYLANDI",
        amount: "200",
        currency: "TRY",
        description: null,
        order: 1,
      },
    ]);

    expect(snapshot.map((earning) => earning.id)).toEqual(["e1", "e2"]);
  });

  it("does not mutate the input array", () => {
    const earnings = [
      {
        id: "e2",
        programName: "TUBITAK",
        approvalStatus: "BEKLEMEDE",
        amount: "100",
        currency: "TRY",
        description: null,
        order: 2,
      },
      {
        id: "e1",
        programName: "KOSGEB",
        approvalStatus: "ONAYLANDI",
        amount: "200",
        currency: "TRY",
        description: null,
        order: 1,
      },
    ];

    buildEarningSnapshot(earnings);

    expect(earnings.map((earning) => earning.id)).toEqual(["e2", "e1"]);
  });

  it("preserves null amount", () => {
    const snapshot = buildEarningSnapshot([
      {
        id: "e1",
        programName: "KOSGEB",
        approvalStatus: "ONAYLANDI",
        amount: null,
        currency: "TRY",
        description: null,
        order: 1,
      },
    ]);

    expect(snapshot[0]?.amount).toBeNull();
  });

  it("preserves decimal amount strings", () => {
    const snapshot = buildEarningSnapshot([
      {
        id: "e1",
        programName: "KOSGEB",
        approvalStatus: "ONAYLANDI",
        amount: "123.45",
        currency: "TRY",
        description: null,
        order: 1,
      },
    ]);

    expect(snapshot[0]?.amount).toBe("123.45");
  });
});
