import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptSuggestion, rejectSuggestion, updateSuggestion } from "@/features/ingest/actions";
import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    suggestion: { findUniqueOrThrow: vi.fn(), update: vi.fn() },
    report: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), findUniqueOrThrow: vi.fn() },
    processItem: { create: vi.fn(), findFirst: vi.fn() },
    processCategory: { findFirst: vi.fn() },
    processStatusType: { findFirst: vi.fn() },
    earning: { create: vi.fn(), findFirst: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const db = prisma as unknown as {
  suggestion: { findUniqueOrThrow: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  report: { create: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn>; findUniqueOrThrow: ReturnType<typeof vi.fn> };
  processItem: { create: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
  processCategory: { findFirst: ReturnType<typeof vi.fn> };
  processStatusType: { findFirst: ReturnType<typeof vi.fn> };
  earning: { create: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
  auditLog: { create: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};
const revalidate = vi.mocked(revalidatePath);

function tx() {
  return {
    suggestion: db.suggestion,
    report: db.report,
    processItem: db.processItem,
    processCategory: db.processCategory,
    processStatusType: db.processStatusType,
    earning: db.earning,
    auditLog: db.auditLog,
  };
}

function processSuggestion(overrides: Record<string, unknown> = {}) {
  return {
    id: "suggestion_1",
    type: "PROCESS_ITEM",
    status: "PENDING",
    targetCustomerId: "customer_1",
    targetReportId: null,
    payload: { categoryId: "cat_1", statusId: "status_1", title: "KOSGEB onay", description: "Onaylandı", dueDate: null, appliedDate: "2026-05-21", expectedDate: null },
    ingestedEmail: { id: "email_1", receivedAt: new Date("2026-05-21T09:00:00.000Z") },
    ...overrides,
  };
}

function editForm(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  formData.set("suggestionId", "suggestion_1");
  formData.set("type", "PROCESS_ITEM");
  formData.set("targetCustomerId", "customer_1");
  formData.set("categoryId", "cat_1");
  formData.set("statusId", "status_1");
  formData.set("title", "KOSGEB onay");
  formData.set("description", "Onaylandı");
  for (const [key, value] of Object.entries(overrides)) {
    formData.set(key, value);
  }
  return formData;
}

describe("ingest suggestion actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.$transaction.mockImplementation(async (callback) => callback(tx() as never) as never);
    db.processCategory.findFirst.mockResolvedValue({ id: "cat_1" } as never);
    db.processStatusType.findFirst.mockResolvedValue({ id: "status_1" } as never);
  });

  it("updates suggestion target and payload while keeping it actionable", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion() as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "EDITED" } as never);
    const formData = new FormData();
    formData.set("suggestionId", "suggestion_1");
    formData.set("type", "PROCESS_ITEM");
    formData.set("targetCustomerId", "customer_2");
    formData.set("categoryId", "cat_2");
    formData.set("statusId", "status_2");
    formData.set("title", "Yeni başlık");
    formData.set("description", "Yeni açıklama");
    formData.set("appliedDate", "2026-05-22");

    await updateSuggestion(formData);

    expect(db.suggestion.update).toHaveBeenCalledWith({ where: { id: "suggestion_1" }, data: expect.objectContaining({ status: "EDITED", targetCustomerId: "customer_2" }) });
    expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "edit", entityType: "Suggestion", sourceType: "UI" }) });
    expect(revalidate).toHaveBeenCalledWith("/ingest");
  });

  it("does not update a resolved suggestion", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion({ status: "ACCEPTED" }) as never);

    await expect(updateSuggestion(editForm())).rejects.toThrow("Öneri artık aksiyon beklemiyor");

    expect(db.suggestion.update).not.toHaveBeenCalled();
  });

  it("rejects process edits with a blank title", async () => {
    await expect(updateSuggestion(editForm({ title: "   " }))).rejects.toThrow("Başlık zorunludur");

    expect(db.suggestion.update).not.toHaveBeenCalled();
  });

  it("rejects process edits with a blank category", async () => {
    await expect(updateSuggestion(editForm({ categoryId: "" }))).rejects.toThrow("Kategori zorunludur");

    expect(db.suggestion.update).not.toHaveBeenCalled();
  });

  it("rejects process edits with a blank status", async () => {
    await expect(updateSuggestion(editForm({ statusId: "" }))).rejects.toThrow("Durum zorunludur");

    expect(db.suggestion.update).not.toHaveBeenCalled();
  });

  it("rejects process edits with an invalid applied date", async () => {
    await expect(updateSuggestion(editForm({ appliedDate: "not-a-date" }))).rejects.toThrow("Geçerli tarih girin");

    expect(db.suggestion.update).not.toHaveBeenCalled();
  });

  it("rejects earning edits with a blank program name", async () => {
    await expect(updateSuggestion(editForm({ type: "EARNING", programName: "   ", amount: "500000" }))).rejects.toThrow("Program adı zorunludur");

    expect(db.suggestion.update).not.toHaveBeenCalled();
  });

  it("rejects earning edits with an invalid amount", async () => {
    await expect(updateSuggestion(editForm({ type: "EARNING", programName: "KOSGEB", amount: "12abc" }))).rejects.toThrow("Geçerli tutar girin");

    expect(db.suggestion.update).not.toHaveBeenCalled();
  });

  it("rejects a suggestion with audit", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion() as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "REJECTED" } as never);

    await rejectSuggestion("suggestion_1");

    expect(db.suggestion.update).toHaveBeenCalledWith({ where: { id: "suggestion_1" }, data: expect.objectContaining({ status: "REJECTED", resolvedAt: expect.any(Date) }) });
    expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "reject", entityType: "Suggestion" }) });
  });

  it("does not reject a resolved suggestion", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion({ status: "ACCEPTED" }) as never);

    await expect(rejectSuggestion("suggestion_1")).rejects.toThrow("Öneri artık aksiyon beklemiyor");

    expect(db.suggestion.update).not.toHaveBeenCalled();
  });

  it("accepts a process suggestion into an open primary report", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion() as never);
    db.report.findFirst.mockResolvedValue({ id: "report_1", customerId: "customer_1", period: "2026-05", finalizedAt: null } as never);
    db.processItem.findFirst.mockResolvedValue({ order: 20 } as never);
    db.processItem.create.mockResolvedValue({ id: "item_1", reportId: "report_1" } as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "ACCEPTED" } as never);

    await acceptSuggestion("suggestion_1");

    expect(db.processItem.create).toHaveBeenCalledWith({ data: expect.objectContaining({ reportId: "report_1", source: "STUB_INGEST", aiSourceRef: "suggestion_1", order: 30 }) });
    expect(db.suggestion.update).toHaveBeenCalledWith({ where: { id: "suggestion_1" }, data: expect.objectContaining({ status: "ACCEPTED", resolvedEntityType: "ProcessItem", resolvedEntityId: "item_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
  });

  it("opens a new report version instead of writing to a finalized report", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion({ targetReportId: "report_final" }) as never);
    db.report.findUniqueOrThrow.mockResolvedValue({ id: "report_final", customerId: "customer_1", period: "2026-05", finalizedAt: new Date("2026-05-22T00:00:00.000Z") } as never);
    db.report.findMany.mockResolvedValueOnce([{ reportNo: "2026-05-014" }] as never).mockResolvedValueOnce([{ version: 1 }] as never);
    db.report.create.mockResolvedValue({ id: "report_2", customerId: "customer_1", period: "2026-05", reportNo: "2026-05-015", version: 2, isPrimary: false } as never);
    db.processItem.findFirst.mockResolvedValue(null as never);
    db.processItem.create.mockResolvedValue({ id: "item_1", reportId: "report_2" } as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "ACCEPTED" } as never);

    await acceptSuggestion("suggestion_1");

    expect(db.report.create).toHaveBeenCalledWith({ data: expect.objectContaining({ customerId: "customer_1", period: "2026-05", version: 2 }) });
    expect(db.processItem.create).toHaveBeenCalledWith({ data: expect.objectContaining({ reportId: "report_2" }) });
  });

  it("accepts an earning suggestion with ingest source", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion({ type: "EARNING", payload: { programName: "KOSGEB", approvalStatus: "ONAYLANDI", amount: "500000", currency: "TRY", description: "Onaylandı" } }) as never);
    db.earning.findFirst.mockResolvedValue({ order: 10 } as never);
    db.earning.create.mockResolvedValue({ id: "earning_1", customerId: "customer_1" } as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "ACCEPTED" } as never);

    await acceptSuggestion("suggestion_1");

    expect(db.earning.create).toHaveBeenCalledWith({ data: expect.objectContaining({ customerId: "customer_1", source: "STUB_INGEST", sourceRef: "suggestion_1", order: 20 }) });
    expect(db.suggestion.update).toHaveBeenCalledWith({ where: { id: "suggestion_1" }, data: expect.objectContaining({ resolvedEntityType: "Earning", resolvedEntityId: "earning_1" }) });
  });

  it("requires a target customer before accept", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion({ targetCustomerId: null }) as never);

    await expect(acceptSuggestion("suggestion_1")).rejects.toThrow("Önce müşteri seçimi yapılmalıdır");
    expect(db.processItem.create).not.toHaveBeenCalled();
  });

  it("requires active category and status before accepting a process suggestion", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion() as never);
    db.report.findFirst.mockResolvedValue({ id: "report_1", customerId: "customer_1", period: "2026-05", finalizedAt: null } as never);
    db.processCategory.findFirst.mockResolvedValue(null as never);

    await expect(acceptSuggestion("suggestion_1")).rejects.toThrow("Aktif kategori/durum bulunamadı");
    expect(db.processItem.create).not.toHaveBeenCalled();
  });
});
