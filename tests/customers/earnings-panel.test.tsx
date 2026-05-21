import { render, screen, within } from "@testing-library/react";
import React from "react";
import { Prisma, EarningApprovalStatus, type Earning } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { EarningsPanel } from "@/features/customers/earnings-panel";

vi.mock("@/features/customers/earnings-actions", () => ({
  createEarning: vi.fn(),
  deleteEarning: vi.fn(),
  moveEarning: vi.fn(),
  updateEarning: vi.fn(),
}));

vi.mock("@/components/button", () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
}));

vi.mock("@/components/panel", () => ({
  Panel: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
  PanelHeader: ({ title }: { title: string }) => <h2>{title}</h2>,
}));

const approvalStatuses = [
  "ONAYLANDI",
  "DEGERLENDIRMEDE",
  "BEKLEMEDE",
  "REDDEDILDI",
  "KAPSAM_DISI",
  "IPTAL",
];

function earningFixture(overrides: Partial<Earning> = {}): Earning {
  return {
    id: "earning_1",
    customerId: "customer_1",
    programName: "TUBITAK 1501",
    applicationDate: null,
    approvalStatus: EarningApprovalStatus.ONAYLANDI,
    amount: new Prisma.Decimal("12500"),
    currency: "TRY",
    description: "Approved incentive",
    order: 10,
    source: "MANUAL",
    sourceRef: null,
    createdAt: new Date("2026-05-01T00:00:00.000Z"),
    updatedAt: new Date("2026-05-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("EarningsPanel", () => {
  it("renders create controls and existing earning edit/order controls", () => {
    render(<EarningsPanel customerId="customer_1" earnings={[earningFixture()]} />);

    expect(screen.getByRole("heading", { name: "Kazanımlar" })).toBeInTheDocument();

    const createForm = screen.getByRole("button", { name: "Kazanım Ekle" }).closest("form");
    expect(createForm).toHaveFormValues({
      customerId: "customer_1",
      programName: "",
      approvalStatus: "ONAYLANDI",
      amount: "",
      currency: "TRY",
      description: "",
    });
    expect(within(createForm as HTMLElement).getByPlaceholderText("Program adı")).toBeRequired();
    expect(within(createForm as HTMLElement).getByPlaceholderText("Tutar")).toBeInTheDocument();
    expect(within(createForm as HTMLElement).getByPlaceholderText("Açıklama")).toBeInTheDocument();

    const createStatus = within(createForm as HTMLElement).getByRole("combobox");
    expect(within(createStatus).getAllByRole("option").map((option) => option.textContent)).toEqual(approvalStatuses);

    expect(screen.getByText("TUBITAK 1501")).toBeInTheDocument();
    expect(screen.getByText("₺12.500")).toBeInTheDocument();
    expect(screen.getAllByText("ONAYLANDI").some((element) => element.tagName === "P")).toBe(true);

    const editForm = screen.getByRole("button", { name: "Düzenle" }).closest("form");
    expect(editForm).toHaveFormValues({
      customerId: "customer_1",
      programName: "TUBITAK 1501",
      approvalStatus: "ONAYLANDI",
      amount: "12500",
      currency: "TRY",
      description: "Approved incentive",
    });
    expect(within(editForm as HTMLElement).getByPlaceholderText("Program adı")).toBeInTheDocument();
    expect(within(editForm as HTMLElement).getByPlaceholderText("Tutar")).toBeInTheDocument();
    expect(within(editForm as HTMLElement).getByPlaceholderText("Açıklama")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Sil" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Yukarı" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Aşağı" })).toBeEnabled();
  });

  it("renders empty state", () => {
    render(<EarningsPanel customerId="customer_1" earnings={[]} />);

    expect(screen.getByText("Henüz kazanım yok.")).toBeInTheDocument();
  });

  it("exposes stable accessible labels for create and edit controls", () => {
    render(<EarningsPanel customerId="customer_1" earnings={[earningFixture({ programName: "KOSGEB" })]} />);

    expect(screen.getByLabelText("Yeni kazanım program adı")).toBeRequired();
    expect(screen.getByLabelText("Yeni kazanım onay durumu")).toHaveValue("ONAYLANDI");
    expect(screen.getByLabelText("Yeni kazanım tutarı")).toBeInTheDocument();
    expect(screen.getByLabelText("Yeni kazanım açıklaması")).toBeInTheDocument();

    expect(screen.getByLabelText("KOSGEB program adı")).toHaveValue("KOSGEB");
    expect(screen.getByLabelText("KOSGEB onay durumu")).toHaveValue("ONAYLANDI");
    expect(screen.getByLabelText("KOSGEB tutarı")).toHaveValue("12500");
    expect(screen.getByLabelText("KOSGEB açıklaması")).toHaveValue("Approved incentive");
  });

  it("renders hidden action payload fields for create, edit, delete, and move forms", () => {
    render(<EarningsPanel customerId="customer_1" earnings={[earningFixture()]} />);

    const createForm = screen.getByRole("button", { name: "Kazanım Ekle" }).closest("form");
    expect(createForm).toHaveFormValues({ customerId: "customer_1", currency: "TRY" });

    const editForm = screen.getByRole("button", { name: "Düzenle" }).closest("form");
    expect(editForm).toHaveFormValues({ earningId: "earning_1", customerId: "customer_1", currency: "TRY" });

    const deleteForm = screen.getByRole("button", { name: "Sil" }).closest("form");
    expect(deleteForm).toHaveFormValues({ earningId: "earning_1" });

    const upForm = screen.getByRole("button", { name: "Yukarı" }).closest("form");
    expect(upForm).toHaveFormValues({ earningId: "earning_1", direction: "up" });

    const downForm = screen.getByRole("button", { name: "Aşağı" }).closest("form");
    expect(downForm).toHaveFormValues({ earningId: "earning_1", direction: "down" });
  });
});
