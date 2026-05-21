import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { createReport, addProcessItem, updateProcessItem, deleteProcessItem, moveProcessItem, finalizeReport, resnapshotReport, setReportAsPrimary } from "@/features/reports/actions";
import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    report: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    processItem: {
      create: vi.fn(),
      delete: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const reportFindMany = vi.mocked(prisma.report.findMany);
const reportCreate = vi.mocked(prisma.report.create);
const reportFindUnique = vi.mocked(prisma.report.findUnique);
const findReport = vi.mocked(prisma.report.findUniqueOrThrow);
const reportUpdate = vi.mocked(prisma.report.update);
const reportUpdateMany = vi.mocked(prisma.report.updateMany);
const processItemCreate = vi.mocked(prisma.processItem.create);
const processItemDelete = vi.mocked(prisma.processItem.delete);
const processItemFindFirst = vi.mocked(prisma.processItem.findFirst);
const processItemFindUnique = vi.mocked(prisma.processItem.findUnique);
const processItemFindUniqueOrThrow = vi.mocked(prisma.processItem.findUniqueOrThrow);
const processItemUpdate = vi.mocked(prisma.processItem.update);
const auditCreate = vi.mocked(prisma.auditLog.create);
const transaction = vi.mocked(prisma.$transaction);
const revalidate = vi.mocked(revalidatePath);

function tx() {
  return {
    report: {
      create: reportCreate,
      findMany: reportFindMany,
      findUnique: reportFindUnique,
      findUniqueOrThrow: findReport,
      update: reportUpdate,
      updateMany: reportUpdateMany,
    },
    processItem: {
      create: processItemCreate,
      delete: processItemDelete,
      findFirst: processItemFindFirst,
      findUnique: processItemFindUnique,
      findUniqueOrThrow: processItemFindUniqueOrThrow,
      update: processItemUpdate,
    },
    auditLog: { create: auditCreate },
  };
}

describe("report actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates the next customer report for a period", async () => {
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    reportFindMany.mockResolvedValueOnce([{ reportNo: "2026-05-001" }] as never);
    reportFindMany.mockResolvedValueOnce([{ version: 2 }] as never);
    reportCreate.mockResolvedValueOnce({
      id: "report_1",
      customerId: "customer_1",
      period: "2026-05",
      reportNo: "2026-05-002",
      version: 3,
      isPrimary: false,
    } as never);

    await expect(createReport("customer_1", "2026-05", new Date("2026-05-20T00:00:00.000Z"))).resolves.toBe("report_1");

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(reportCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: "customer_1",
        period: "2026-05",
        reportNo: "2026-05-002",
        version: 3,
        isPrimary: false,
      }),
    });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ actorId: null, action: "create", entityType: "Report" }) });
  });

  it("retries report creation on unique report number conflicts", async () => {
    transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }));
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    reportFindMany.mockResolvedValueOnce([{ reportNo: "2026-05-001" }] as never);
    reportFindMany.mockResolvedValueOnce([] as never);
    reportCreate.mockResolvedValueOnce({
      id: "report_2",
      customerId: "customer_1",
      period: "2026-05",
      reportNo: "2026-05-002",
      version: 1,
      isPrimary: true,
    } as never);

    await expect(createReport("customer_1", "2026-05", new Date("2026-05-20T00:00:00.000Z"))).resolves.toBe("report_2");

    expect(transaction).toHaveBeenCalledTimes(2);
  });

  it("marks one report primary within the same customer period", async () => {
    const report = { id: "report_1", customerId: "customer_1", period: "2026-05", isPrimary: false };
    const demotedReport = { id: "report_0", customerId: "customer_1", period: "2026-05", isPrimary: true };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    findReport.mockResolvedValueOnce(report as never);
    reportFindMany.mockResolvedValueOnce([demotedReport] as never);
    reportUpdateMany.mockResolvedValueOnce({} as never);
    reportUpdate.mockResolvedValueOnce({} as never);

    await setReportAsPrimary("report_1");

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(reportFindMany).toHaveBeenCalledWith({ where: { customerId: "customer_1", period: "2026-05", isPrimary: true } });
    expect(reportUpdateMany).toHaveBeenCalledWith({ where: { customerId: "customer_1", period: "2026-05", isPrimary: true, id: { not: "report_1" } }, data: { isPrimary: false } });
    expect(reportUpdate).toHaveBeenCalledWith({ where: { id: "report_1" }, data: { isPrimary: true } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "unset_primary", entityId: "report_0" }) });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "set_primary", entityId: "report_1" }) });
  });

  it("retries primary selection on serializable transaction conflicts", async () => {
    const report = { id: "report_1", customerId: "customer_1", period: "2026-05", isPrimary: false };
    transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("Transaction failed", { code: "P2034", clientVersion: "test" }));
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    findReport.mockResolvedValueOnce(report as never);
    reportFindMany.mockResolvedValueOnce([] as never);
    reportUpdateMany.mockResolvedValueOnce({} as never);
    reportUpdate.mockResolvedValueOnce({} as never);

    await setReportAsPrimary("report_1");

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(reportUpdate).toHaveBeenCalledWith({ where: { id: "report_1" }, data: { isPrimary: true } });
  });

  it("adds a process item with normalized optional dates", async () => {
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    findReport.mockResolvedValueOnce({ id: "report_1", finalizedAt: null } as never);
    processItemFindFirst.mockResolvedValueOnce(null as never);
    processItemCreate.mockResolvedValueOnce({ id: "item_1", reportId: "report_1" } as never);
    const formData = new FormData();
    formData.set("reportId", "report_1");
    formData.set("categoryId", "category_1");
    formData.set("statusId", "status_1");
    formData.set("title", "Başvuru takibi");
    formData.set("description", "Evrak bekleniyor");
    formData.set("dueDate", "");
    formData.set("appliedDate", "2026-05-20");
    formData.set("expectedDate", "");

    await addProcessItem(formData);

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(processItemCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        reportId: "report_1",
        order: 10,
        dueDate: null,
        appliedDate: new Date("2026-05-20T00:00:00.000Z"),
        expectedDate: null,
      }),
    });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "create", entityType: "ProcessItem" }) });
  });

  it("rejects adding a process item to a finalized report", async () => {
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    findReport.mockResolvedValueOnce({ id: "report_1", finalizedAt: new Date("2026-05-20T00:00:00.000Z") } as never);
    processItemCreate.mockResolvedValueOnce({ id: "item_1", reportId: "report_1" } as never);
    const formData = new FormData();
    formData.set("reportId", "report_1");
    formData.set("categoryId", "category_1");
    formData.set("statusId", "status_1");
    formData.set("title", "Başvuru takibi");

    await expect(addProcessItem(formData)).rejects.toThrow("Finalize edilmiş rapor düzenlenemez");

    expect(processItemCreate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("assigns appended order within the same report and category when adding a process item", async () => {
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    findReport.mockResolvedValueOnce({ id: "report_1", finalizedAt: null } as never);
    processItemFindFirst.mockResolvedValueOnce({ id: "item_previous", reportId: "report_1", categoryId: "category_1", order: 20 } as never);
    processItemCreate.mockResolvedValueOnce({ id: "item_1", reportId: "report_1", categoryId: "category_1", order: 30 } as never);
    const formData = new FormData();
    formData.set("reportId", "report_1");
    formData.set("categoryId", "category_1");
    formData.set("statusId", "status_1");
    formData.set("title", "Başvuru takibi");

    await addProcessItem(formData);

    expect(processItemFindFirst).toHaveBeenCalledWith({
      where: { reportId: "report_1", categoryId: "category_1" },
      orderBy: { order: "desc" },
    });
    expect(processItemCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ order: 30 }) });
  });

  it("updates a process item with normalized optional dates and audit", async () => {
    const existingItem = { id: "item_1", reportId: "report_1", categoryId: "category_old", statusId: "status_old", title: "Eski", description: null, dueDate: null, appliedDate: null, expectedDate: null, report: { finalizedAt: null } };
    const updatedItem = { ...existingItem, categoryId: "category_1", statusId: "status_1", title: "Başvuru takibi", description: "Evrak tamamlandı", appliedDate: new Date("2026-05-20T00:00:00.000Z") };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    processItemFindUniqueOrThrow.mockResolvedValueOnce(existingItem as never);
    processItemUpdate.mockResolvedValueOnce(updatedItem as never);
    const formData = new FormData();
    formData.set("processItemId", "item_1");
    formData.set("reportId", "report_1");
    formData.set("categoryId", "category_1");
    formData.set("statusId", "status_1");
    formData.set("title", "Başvuru takibi");
    formData.set("description", "Evrak tamamlandı");
    formData.set("dueDate", "");
    formData.set("appliedDate", "2026-05-20");
    formData.set("expectedDate", "");

    await updateProcessItem(formData);

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(processItemFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "item_1" }, include: { report: { select: { finalizedAt: true } } } });
    expect(processItemUpdate).toHaveBeenCalledWith({
      where: { id: "item_1" },
      data: expect.objectContaining({
        categoryId: "category_1",
        statusId: "status_1",
        title: "Başvuru takibi",
        description: "Evrak tamamlandı",
        dueDate: null,
        appliedDate: new Date("2026-05-20T00:00:00.000Z"),
        expectedDate: null,
      }),
    });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "update", entityType: "ProcessItem", entityId: "item_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
  });

  it("rejects updating a process item on a finalized report", async () => {
    const existingItem = { id: "item_1", reportId: "report_1", report: { finalizedAt: new Date("2026-05-20T00:00:00.000Z") } };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    processItemFindUniqueOrThrow.mockResolvedValueOnce(existingItem as never);
    const formData = new FormData();
    formData.set("processItemId", "item_1");
    formData.set("reportId", "report_1");
    formData.set("categoryId", "category_1");
    formData.set("statusId", "status_1");
    formData.set("title", "Başvuru takibi");

    await expect(updateProcessItem(formData)).rejects.toThrow("Finalize edilmiş rapor düzenlenemez");

    expect(processItemUpdate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("preserves existing process item dates when update form fields are omitted", async () => {
    const dueDate = new Date("2026-05-21T00:00:00.000Z");
    const appliedDate = new Date("2026-05-22T00:00:00.000Z");
    const expectedDate = new Date("2026-05-23T00:00:00.000Z");
    const existingItem = { id: "item_1", reportId: "report_1", categoryId: "category_old", statusId: "status_old", title: "Eski", description: null, dueDate, appliedDate, expectedDate, report: { finalizedAt: null } };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    processItemFindUniqueOrThrow.mockResolvedValueOnce(existingItem as never);
    processItemUpdate.mockResolvedValueOnce({ ...existingItem, title: "Başvuru takibi" } as never);
    const formData = new FormData();
    formData.set("processItemId", "item_1");
    formData.set("reportId", "report_1");
    formData.set("categoryId", "category_1");
    formData.set("statusId", "status_1");
    formData.set("title", "Başvuru takibi");

    await updateProcessItem(formData);

    expect(processItemUpdate).toHaveBeenCalledWith({
      where: { id: "item_1" },
      data: expect.objectContaining({ dueDate, appliedDate, expectedDate }),
    });
  });

  it("deletes a process item with audit", async () => {
    const existingItem = { id: "item_1", reportId: "report_1", report: { finalizedAt: null } };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    processItemFindUniqueOrThrow.mockResolvedValueOnce(existingItem as never);
    processItemDelete.mockResolvedValueOnce(existingItem as never);

    await deleteProcessItem("item_1");

    expect(processItemFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "item_1" }, include: { report: { select: { finalizedAt: true } } } });
    expect(processItemDelete).toHaveBeenCalledWith({ where: { id: "item_1" } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "delete", entityType: "ProcessItem", entityId: "item_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
  });

  it("rejects deleting a process item on a finalized report", async () => {
    const existingItem = { id: "item_1", reportId: "report_1", report: { finalizedAt: new Date("2026-05-20T00:00:00.000Z") } };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    processItemFindUniqueOrThrow.mockResolvedValueOnce(existingItem as never);

    await expect(deleteProcessItem("item_1")).rejects.toThrow("Finalize edilmiş rapor düzenlenemez");

    expect(processItemDelete).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("moves a process item by swapping order with its neighbor", async () => {
    const currentItem = { id: "item_2", reportId: "report_1", categoryId: "category_1", order: 2, report: { finalizedAt: null } };
    const neighborItem = { id: "item_1", reportId: "report_1", categoryId: "category_1", order: 1 };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    processItemFindUniqueOrThrow.mockResolvedValueOnce(currentItem as never);
    processItemFindFirst.mockResolvedValueOnce(neighborItem as never);
    processItemUpdate.mockResolvedValueOnce({ ...currentItem, order: 1 } as never).mockResolvedValueOnce({ ...neighborItem, order: 2 } as never);

    await moveProcessItem("item_2", "up");

    expect(processItemFindFirst).toHaveBeenCalledWith({
      where: { reportId: "report_1", categoryId: "category_1", order: { lt: 2 } },
      orderBy: { order: "desc" },
    });
    expect(processItemUpdate).toHaveBeenCalledWith({ where: { id: "item_2" }, data: { order: 1 } });
    expect(processItemUpdate).toHaveBeenCalledWith({ where: { id: "item_1" }, data: { order: 2 } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "move", entityType: "ProcessItem", entityId: "item_2" }) });
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
  });

  it("does not mutate or audit when moving without a neighbor", async () => {
    const currentItem = { id: "item_1", reportId: "report_1", categoryId: "category_1", order: 1, report: { finalizedAt: null } };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    processItemFindUniqueOrThrow.mockResolvedValueOnce(currentItem as never);
    processItemFindFirst.mockResolvedValueOnce(null as never);

    await moveProcessItem("item_1", "up");

    expect(processItemUpdate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
  });

  it("rejects moving a process item on a finalized report", async () => {
    const currentItem = { id: "item_1", reportId: "report_1", categoryId: "category_1", order: 1, report: { finalizedAt: new Date("2026-05-20T00:00:00.000Z") } };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    processItemFindUniqueOrThrow.mockResolvedValueOnce(currentItem as never);

    await expect(moveProcessItem("item_1", "up")).rejects.toThrow("Finalize edilmiş rapor düzenlenemez");

    expect(processItemFindFirst).not.toHaveBeenCalled();
    expect(processItemUpdate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("finalizes a report with an earning snapshot and DOCX audit in one transaction", async () => {
    const report = {
      id: "report_1",
      finalizedAt: null,
      earningSnapshot: null,
      customer: {
        earnings: [
          { id: "earning_2", programName: "Program B", approvalStatus: "APPROVED", amount: "2000", currency: "TRY", description: null, order: 2 },
          { id: "earning_1", programName: "Program A", approvalStatus: "APPROVED", amount: "1000", currency: "TRY", description: null, order: 1 },
        ],
      },
    };
    const updatedReport = { ...report, finalizedAt: new Date("2026-05-20T00:00:00.000Z"), earningSnapshot: [] };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    reportFindUnique.mockResolvedValueOnce(report as never);
    reportUpdate.mockResolvedValueOnce(updatedReport as never);

    await expect(finalizeReport("report_1")).resolves.toBe(updatedReport);

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(reportFindUnique).toHaveBeenCalledWith({
      where: { id: "report_1" },
      include: { customer: { include: { earnings: { orderBy: { order: "asc" } } } } },
    });
    expect(reportUpdate).toHaveBeenCalledWith({
      where: { id: "report_1" },
      data: {
        finalizedAt: expect.any(Date),
        earningSnapshot: [
          { id: "earning_1", programName: "Program A", approvalStatus: "APPROVED", amount: "1000", currency: "TRY", description: null, order: 1 },
          { id: "earning_2", programName: "Program B", approvalStatus: "APPROVED", amount: "2000", currency: "TRY", description: null, order: 2 },
        ],
      },
    });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ actorId: null, action: "finalize", entityType: "Report", entityId: "report_1", sourceType: "DOCX" }) });
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1/preview");
  });

  it("returns an already finalized report without a new audit", async () => {
    const report = { id: "report_1", finalizedAt: new Date("2026-05-20T00:00:00.000Z"), earningSnapshot: [{ id: "earning_1" }], customer: { earnings: [] } };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    reportFindUnique.mockResolvedValueOnce(report as never);

    await expect(finalizeReport("report_1")).resolves.toBe(report);

    expect(reportUpdate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1/preview");
  });

  it("resnapshots a finalized report without changing its finalized timestamp", async () => {
    const finalizedAt = new Date("2026-05-01T00:00:00.000Z");
    const report = {
      id: "report_1",
      finalizedAt,
      earningSnapshot: [{ id: "old" }],
      customer: { earnings: [{ id: "earning_1", programName: "Program A", approvalStatus: "PENDING", amount: "1000", currency: "TRY", description: "Yeni", order: 1 }] },
    };
    const updatedReport = { ...report, earningSnapshot: [] };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    reportFindUnique.mockResolvedValueOnce(report as never);
    reportUpdate.mockResolvedValueOnce(updatedReport as never);

    await expect(resnapshotReport("report_1")).resolves.toBe(updatedReport);

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(reportUpdate).toHaveBeenCalledWith({
      where: { id: "report_1" },
      data: {
        finalizedAt,
        earningSnapshot: [{ id: "earning_1", programName: "Program A", approvalStatus: "PENDING", amount: "1000", currency: "TRY", description: "Yeni", order: 1 }],
      },
    });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ actorId: null, action: "resnapshot", entityType: "Report", entityId: "report_1", sourceType: "UI" }) });
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1/preview");
  });

  it("sets finalizedAt when resnapshotting an unfinalized report", async () => {
    const report = {
      id: "report_1",
      finalizedAt: null,
      earningSnapshot: null,
      customer: { earnings: [{ id: "earning_1", programName: "Program A", approvalStatus: "PENDING", amount: "1000", currency: "TRY", description: null, order: 1 }] },
    };
    const updatedReport = { ...report, finalizedAt: new Date("2026-05-20T00:00:00.000Z") };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    reportFindUnique.mockResolvedValueOnce(report as never);
    reportUpdate.mockResolvedValueOnce(updatedReport as never);

    await expect(resnapshotReport("report_1")).resolves.toBe(updatedReport);

    expect(reportUpdate).toHaveBeenCalledWith({
      where: { id: "report_1" },
      data: {
        finalizedAt: expect.any(Date),
        earningSnapshot: [{ id: "earning_1", programName: "Program A", approvalStatus: "PENDING", amount: "1000", currency: "TRY", description: null, order: 1 }],
      },
    });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ actorId: null, action: "resnapshot", entityType: "Report", entityId: "report_1", sourceType: "UI" }) });
  });

  it("supports DOCX as resnapshot audit source", async () => {
    const finalizedAt = new Date("2026-05-01T00:00:00.000Z");
    const report = {
      id: "report_1",
      finalizedAt,
      earningSnapshot: null,
      customer: { earnings: [{ id: "earning_1", programName: "Program A", approvalStatus: "PENDING", amount: "1000", currency: "TRY", description: null, order: 1 }] },
    };
    const updatedReport = { ...report, earningSnapshot: [] };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    reportFindUnique.mockResolvedValueOnce(report as never);
    reportUpdate.mockResolvedValueOnce(updatedReport as never);

    await expect(resnapshotReport("report_1", "DOCX")).resolves.toBe(updatedReport);

    expect(reportUpdate).toHaveBeenCalledWith({
      where: { id: "report_1" },
      data: {
        finalizedAt,
        earningSnapshot: [{ id: "earning_1", programName: "Program A", approvalStatus: "PENDING", amount: "1000", currency: "TRY", description: null, order: 1 }],
      },
    });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ actorId: null, action: "resnapshot", entityType: "Report", entityId: "report_1", sourceType: "DOCX" }) });
  });
});
