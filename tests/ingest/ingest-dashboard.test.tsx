import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { IngestDashboard } from "@/features/ingest/ingest-dashboard";

vi.mock("@/features/ingest/actions", () => ({
  acceptSuggestionFromForm: vi.fn(),
  rejectSuggestionFromForm: vi.fn(),
  updateSuggestion: vi.fn(),
}));

const baseProps = {
  summary: { pendingSuggestions: 1, unmatchedEmails: 1, recentEmails: 2, failedEmails: 0 },
  customers: [{ id: "customer_1", companyName: "ABC Teknoloji A.Ş." }],
  reports: [{ id: "report_1", customerId: "customer_1", period: "2026-05", reportNo: "2026-05-014", version: 1, finalizedAt: null }],
  categories: [{ id: "cat_1", label: "KOSGEB" }],
  statuses: [{ id: "status_1", label: "Onaylandı", color: "green" }],
  emails: [{ id: "email_1", rawSubject: "KOSGEB başvuru sonucu onaylandı", rawFromAddress: "tesvik@abc.com.tr", receivedAt: new Date("2026-05-21T09:00:00.000Z"), processingStatus: "PARSED", errorMessage: null, suggestions: [{ id: "suggestion_1" }] }],
  suggestions: [{ id: "suggestion_1", type: "PROCESS_ITEM", status: "PENDING", payload: { title: "KOSGEB başvuru sonucu onaylandı", description: "Onaylandı", categoryId: "cat_1", statusId: "status_1", appliedDate: "2026-05-21" }, confidenceScores: { customer: 0.95, category: 0.75, status: 0.8 }, targetCustomerId: null, targetReportId: null, ingestedEmail: { rawSubject: "KOSGEB başvuru sonucu onaylandı", rawFromAddress: "tesvik@abc.com.tr", receivedAt: new Date("2026-05-21T09:00:00.000Z") } }],
};

describe("IngestDashboard", () => {
  it("renders summary cards, suggestion actions, correction form, and webhook helper", () => {
    render(<IngestDashboard {...baseProps} />);

    expect(screen.getByRole("heading", { name: "Mail Ingest" })).toBeInTheDocument();
    expect(screen.getByText("Bekleyen öneri")).toBeInTheDocument();
    expect(screen.getByText("Atanmamış mail")).toBeInTheDocument();
    expect(screen.getAllByText("KOSGEB başvuru sonucu onaylandı").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Onayla" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reddet" })).toBeInTheDocument();
    expect(screen.getByText("Düzelt")).toBeInTheDocument();
    expect(screen.getByText("POST /api/ingest/email")).toBeInTheDocument();
  });

  it("renders empty states", () => {
    render(<IngestDashboard {...baseProps} suggestions={[]} emails={[]} summary={{ pendingSuggestions: 0, unmatchedEmails: 0, recentEmails: 0, failedEmails: 0 }} />);

    expect(screen.getByText("Bekleyen öneri yok.")).toBeInTheDocument();
    expect(screen.getByText("Henüz mail alınmadı.")).toBeInTheDocument();
  });
});
