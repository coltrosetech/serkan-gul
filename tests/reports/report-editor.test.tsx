import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { ReportEditor } from "@/features/reports/report-editor";

vi.mock("@/features/reports/actions", () => ({
  addProcessItem: vi.fn(),
  deleteProcessItem: vi.fn(),
  moveProcessItem: vi.fn(),
  setReportAsPrimary: vi.fn(),
  updateProcessItem: vi.fn(),
}));

vi.mock("@/components/button", () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
}));

vi.mock("@/components/badge", () => ({
  Badge: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

vi.mock("@/components/panel", () => ({
  Panel: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));

vi.mock("@/features/reports/report-tabs", () => ({
  ReportTabs: () => <nav>Report tabs</nav>,
}));

const categories = [{ id: "category_1", label: "Başvuru", count: 1 }];
const statuses = [
  { id: "status_1", label: "Açık", color: "blue" },
  { id: "status_2", label: "Tamamlandı", color: "green" },
];

function reportWithProcessItem(finalizedAt: string | null = null) {
  return {
    id: "report_1",
    period: "2026-05",
    reportNo: "2026-05-001",
    isPrimary: false,
    finalizedAt,
    customer: { companyName: "Acme A.Ş.", earnings: [] },
    processItems: [
      {
        id: "process_1",
        categoryId: "category_1",
        title: "Başvuru dosyası hazırla",
        description: "Eksik belgeler tamamlanacak",
        dueDate: "2026-05-20",
        appliedDate: "2026-05-21",
        expectedDate: "2026-05-22",
        source: "MANUAL" as const,
        statusId: "status_1",
        status: { label: "Açık", color: "blue" },
      },
    ],
    nextSteps: [],
  };
}

function reportWithProcessItemOverride(
  item: Partial<ReturnType<typeof reportWithProcessItem>["processItems"][number]>,
) {
  const report = reportWithProcessItem();
  return {
    ...report,
    processItems: [{ ...report.processItems[0], ...item }],
  };
}

describe("ReportEditor", () => {
  it("keeps preview/docx controls while only exposing scoped row save controls", () => {
    render(
      <ReportEditor
        report={reportWithProcessItem()}
        categories={categories}
        statuses={statuses}
        activeCategoryId="category_1"
      />,
    );

    expect(screen.queryByText(/Ctrl\+S: kaydet/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kaydet" })).toBeInTheDocument();
    expect(screen.getAllByText("Süreç Kalemi Ekle")).toHaveLength(2);
    expect(screen.getByText("DOCX İndir")).toBeInTheDocument();
    expect(screen.getByText("Önizleme")).toBeInTheDocument();
  });

  it("renders editable process row controls and posts full row payload", () => {
    render(
      <ReportEditor
        report={reportWithProcessItem()}
        categories={categories}
        statuses={statuses}
        activeCategoryId="category_1"
      />,
    );

    expect(screen.getByRole("columnheader", { name: "Aksiyonlar" })).toBeInTheDocument();
    expect(screen.getByText("Düzenle")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sil" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Yukarı" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Aşağı" })).toBeEnabled();

    const editForm = screen.getByRole("button", { name: "Kaydet" }).closest("form");
    expect(editForm).toHaveFormValues({
      processItemId: "process_1",
      reportId: "report_1",
      categoryId: "category_1",
      title: "Başvuru dosyası hazırla",
      statusId: "status_1",
      dueDate: "2026-05-20",
      appliedDate: "2026-05-21",
      expectedDate: "2026-05-22",
      description: "Eksik belgeler tamamlanacak",
    });
  });

  it("disables process editing and adding when report is finalized", () => {
    render(
      <ReportEditor
        report={reportWithProcessItem("2026-05-23T10:00:00.000Z")}
        categories={categories}
        statuses={statuses}
        activeCategoryId="category_1"
      />,
    );

    expect(screen.getByText("Finalize edilmiş rapor düzenlenemez.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Düzenle" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sil" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Yukarı" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Aşağı" })).toBeDisabled();

    expect(screen.getByPlaceholderText("Yeni süreç başlığı")).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Süreç durumu" })).toBeDisabled();
    expect(screen.getByLabelText("Süreç tarihi")).toBeDisabled();
    expect(screen.getByPlaceholderText("Kısa açıklama")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Süreç Kalemi Ekle" })).toBeDisabled();
  });

  it("renders a historical row but disables new items when the active category is soft-deleted", () => {
    render(
      <ReportEditor
        report={reportWithProcessItemOverride({ categoryId: "category_deleted", title: "Arşivlenen kategori satırı" })}
        categories={[
          ...categories,
          { id: "category_deleted", label: "Pasif Kategori", count: 1, deletedAt: "2026-05-01T00:00:00.000Z" },
        ]}
        statuses={statuses}
        activeCategoryId="category_deleted"
      />,
    );

    expect(screen.getByRole("heading", { name: "Pasif Kategori Süreç Kalemleri" })).toBeInTheDocument();
    expect(screen.getByText("Arşivlenen kategori satırı")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Yeni süreç başlığı")).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Süreç durumu" })).toBeDisabled();
    expect(screen.getByLabelText("Süreç tarihi")).toBeDisabled();
    expect(screen.getByPlaceholderText("Kısa açıklama")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Süreç Kalemi Ekle" })).toBeDisabled();
  });

  it("keeps a row's soft-deleted status available only in that row edit form", () => {
    render(
      <ReportEditor
        report={reportWithProcessItemOverride({
          statusId: "status_deleted",
          status: { label: "Pasif Durum", color: "gray" },
        })}
        categories={categories}
        statuses={statuses}
        activeCategoryId="category_1"
      />,
    );

    const editStatus = screen.getByRole("combobox", { name: "Düzenleme durumu" });
    expect(editStatus).toHaveValue("status_deleted");
    expect(editStatus).toHaveTextContent("Pasif Durum");

    const addStatus = screen.getByRole("combobox", { name: "Süreç durumu" });
    expect(addStatus).toHaveValue("status_1");
    expect(addStatus).not.toHaveTextContent("Pasif Durum");
  });
});
