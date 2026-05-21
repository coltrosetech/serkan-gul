import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { buildAuditPayload } from "@/lib/audit/audit";

describe("buildAuditPayload", () => {
  it("creates append-only audit payload with before and after JSON", () => {
    const payload = buildAuditPayload({
      actorType: "USER",
      actorId: "user_1",
      action: "update",
      entityType: "Customer",
      entityId: "customer_1",
      beforeJson: { companyName: "Old" },
      afterJson: { companyName: "New" },
      sourceType: "UI",
    });

    expect(payload).toMatchObject({
      actorType: "USER",
      actorId: "user_1",
      action: "update",
      entityType: "Customer",
      entityId: "customer_1",
      beforeJson: { companyName: "Old" },
      afterJson: { companyName: "New" },
      sourceType: "UI",
    });
  });

  it("maps explicit beforeJson null to Prisma JsonNull", () => {
    const payload = buildAuditPayload({
      actorType: "USER",
      action: "update",
      entityType: "Customer",
      entityId: "customer_1",
      beforeJson: null,
      sourceType: "UI",
    });

    expect(payload.beforeJson).toBe(Prisma.JsonNull);
  });

  it("leaves explicit afterJson undefined as undefined", () => {
    const payload = buildAuditPayload({
      actorType: "USER",
      action: "update",
      entityType: "Customer",
      entityId: "customer_1",
      afterJson: undefined,
      sourceType: "UI",
    });

    expect(payload.afterJson).toBeUndefined();
  });

  it("defaults missing actorId and sourceRef to null", () => {
    const payload = buildAuditPayload({
      actorType: "USER",
      action: "update",
      entityType: "Customer",
      entityId: "customer_1",
      sourceType: "UI",
    });

    expect(payload.actorId).toBeNull();
    expect(payload.sourceRef).toBeNull();
  });

  it("serializes Date values to ISO strings", () => {
    const payload = buildAuditPayload({
      actorType: "USER",
      action: "update",
      entityType: "Customer",
      entityId: "customer_1",
      afterJson: { changedAt: new Date("2026-05-20T12:34:56.789Z") },
      sourceType: "UI",
    });

    expect(payload.afterJson).toEqual({ changedAt: "2026-05-20T12:34:56.789Z" });
  });
});
