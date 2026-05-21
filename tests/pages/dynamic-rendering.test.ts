import { describe, expect, it } from "vitest";
import { dynamic as auditDynamic } from "@/app/audit/page";
import { dynamic as customersDynamic } from "@/app/customers/page";
import { dynamic as dashboardDynamic } from "@/app/page";
import { dynamic as settingsDynamic } from "@/app/settings/page";

describe("Prisma-backed pages", () => {
  it("opt into dynamic rendering", () => {
    expect(dashboardDynamic).toBe("force-dynamic");
    expect(customersDynamic).toBe("force-dynamic");
    expect(settingsDynamic).toBe("force-dynamic");
    expect(auditDynamic).toBe("force-dynamic");
  });
});
