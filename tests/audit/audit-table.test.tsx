import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it } from "vitest";
import { AuditTable } from "@/features/audit/audit-table";

describe("AuditTable", () => {
  it("renders recent audit entries with formatted timestamps including time", () => {
    render(
      <AuditTable
        entries={[
          {
            id: "audit_1",
            timestamp: new Date("2026-05-20T12:34:00"),
            action: "create",
            entityType: "Customer",
            sourceType: "UI",
          },
        ]}
      />,
    );

    expect(screen.getByText("Zaman")).toBeInTheDocument();
    expect(screen.getByText("20 May 2026 12:34")).toBeInTheDocument();
    expect(screen.getByText("create")).toBeInTheDocument();
    expect(screen.getByText("Customer")).toBeInTheDocument();
    expect(screen.getByText("UI")).toBeInTheDocument();
  });

  it("renders an empty state when there are no audit entries", () => {
    render(<AuditTable entries={[]} />);

    expect(screen.getByText("Henüz denetim kaydı yok.")).toBeInTheDocument();
  });
});
