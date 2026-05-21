import { render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as settingsActions from "@/features/settings/actions";
import { deleteCategoryFromForm, deleteStatusFromForm, SettingsTables, updateCategoryFromForm, updateStatusFromForm } from "@/features/settings/settings-tables";

vi.mock("@/features/settings/actions", () => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  softDeleteCategory: vi.fn(),
  createStatus: vi.fn(),
  updateStatus: vi.fn(),
  softDeleteStatus: vi.fn(),
}));

vi.mock("@/components/badge", () => ({
  Badge: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

describe("SettingsTables", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders editable category and status rows with inactive badges", () => {
    render(
      <SettingsTables
        categories={[
          { id: "category_1", label: "Başvuru", isSystem: true, deletedAt: null },
          { id: "category_2", label: "Arşiv", isSystem: false, deletedAt: new Date("2026-05-20") },
        ]}
        statuses={[
          { id: "status_1", label: "Tamamlandı", color: "green", deletedAt: null },
          { id: "status_2", label: "Bilinmeyen", color: "magenta", deletedAt: new Date("2026-05-20") },
        ]}
      />,
    );

    expect(screen.getByRole("heading", { name: "Kategoriler" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Yeni kategori")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kategori Ekle" })).toBeInTheDocument();
    expect(screen.getByText("Başvuru")).toBeInTheDocument();
    expect(screen.getByText("Sistem")).toBeInTheDocument();
    expect(screen.getByText("Özel")).toBeInTheDocument();

    expect(screen.getByRole("heading", { name: "Durumlar" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Yeni durum")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Durum Ekle" })).toBeInTheDocument();
    expect(screen.getByText("Tamamlandı")).toBeInTheDocument();
    expect(screen.getByText("magenta")).toBeInTheDocument();

    expect(screen.getAllByRole("button", { name: "Düzenle" })).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: "Soft Delete" })).toHaveLength(4);
    expect(screen.getAllByText("Pasif")).toHaveLength(2);
  });

  it("renders editable form payloads and disables deleted rows", () => {
    const { container } = render(
      <SettingsTables
        categories={[
          { id: "category_active", label: "Başvuru", isSystem: true, deletedAt: null },
          { id: "category_deleted", label: "Arşiv", isSystem: false, deletedAt: new Date("2026-05-20") },
        ]}
        statuses={[
          { id: "status_active", label: "Tamamlandı", color: "green", deletedAt: null },
          { id: "status_deleted", label: "Bilinmeyen", color: "gray", deletedAt: new Date("2026-05-20") },
        ]}
      />,
    );

    expect(screen.getByRole("textbox", { name: "Kategori 1 adı" })).toHaveValue("Başvuru");
    expect(screen.getByRole("textbox", { name: "Kategori 2 adı" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Durum 1 adı" })).toHaveValue("Tamamlandı");
    expect(screen.getByRole("textbox", { name: "Durum 2 adı" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Durum 1 rengi" })).toHaveValue("green");
    expect(screen.getByRole("combobox", { name: "Durum 2 rengi" })).toBeDisabled();

    expect(screen.getAllByRole("button", { name: "Düzenle" }).filter((button) => button.hasAttribute("disabled"))).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Soft Delete" }).filter((button) => button.hasAttribute("disabled"))).toHaveLength(2);

    expect(container.querySelectorAll('input[type="hidden"][name="categoryId"][value="category_active"]')).toHaveLength(2);
    expect(container.querySelectorAll('input[type="hidden"][name="categoryId"][value="category_deleted"]')).toHaveLength(2);
    expect(container.querySelectorAll('input[type="hidden"][name="statusId"][value="status_active"]')).toHaveLength(2);
    expect(container.querySelectorAll('input[type="hidden"][name="statusId"][value="status_deleted"]')).toHaveLength(2);
  });

  it("uses stable ordinal labels when category and status labels are duplicated", () => {
    render(
      <SettingsTables
        categories={[
          { id: "category_1", label: "Aynı", isSystem: true, deletedAt: null },
          { id: "category_2", label: "Aynı", isSystem: false, deletedAt: null },
        ]}
        statuses={[
          { id: "status_1", label: "Aynı", color: "green", deletedAt: null },
          { id: "status_2", label: "Aynı", color: "gray", deletedAt: null },
        ]}
      />,
    );

    expect(screen.getByLabelText("Kategori 1 adı")).toHaveValue("Aynı");
    expect(screen.getByLabelText("Kategori 2 adı")).toHaveValue("Aynı");
    expect(screen.getByLabelText("Durum 1 adı")).toHaveValue("Aynı");
    expect(screen.getByLabelText("Durum 1 rengi")).toHaveValue("green");
    expect(screen.getByLabelText("Durum 2 adı")).toHaveValue("Aynı");
    expect(screen.getByLabelText("Durum 2 rengi")).toHaveValue("gray");
  });

  it("forwards category form IDs from submitted form data to settings actions", async () => {
    const updateFormData = new FormData();
    updateFormData.set("categoryId", "category_1");
    updateFormData.set("label", "Başvuru");
    const deleteFormData = new FormData();
    deleteFormData.set("categoryId", "category_2");

    await updateCategoryFromForm(updateFormData);
    await deleteCategoryFromForm(deleteFormData);

    expect(settingsActions.updateCategory).toHaveBeenCalledWith("category_1", updateFormData);
    expect(settingsActions.softDeleteCategory).toHaveBeenCalledWith("category_2");
  });

  it("forwards status form IDs from submitted form data to settings actions", async () => {
    const updateFormData = new FormData();
    updateFormData.set("statusId", "status_1");
    updateFormData.set("label", "Tamamlandı");
    updateFormData.set("color", "green");
    const deleteFormData = new FormData();
    deleteFormData.set("statusId", "status_2");

    await updateStatusFromForm(updateFormData);
    await deleteStatusFromForm(deleteFormData);

    expect(settingsActions.updateStatus).toHaveBeenCalledWith("status_1", updateFormData);
    expect(settingsActions.softDeleteStatus).toHaveBeenCalledWith("status_2");
  });

  it("renders empty states for missing categories and statuses", () => {
    render(<SettingsTables categories={[]} statuses={[]} />);

    expect(screen.getByText("Henüz kategori yok.")).toBeInTheDocument();
    expect(screen.getByText("Henüz durum yok.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kategori Ekle" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Durum Ekle" })).toBeInTheDocument();
  });
});
