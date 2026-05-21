import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createCategory, createStatus, softDeleteCategory, softDeleteStatus, updateCategory, updateStatus } from "@/features/settings/actions";
import { prisma } from "@/lib/db/client";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    processCategory: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
    },
    processStatusType: {
      create: vi.fn(),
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

const categoryCreate = vi.mocked(prisma.processCategory.create);
const categoryFindFirst = vi.mocked(prisma.processCategory.findFirst);
const categoryFindUnique = vi.mocked(prisma.processCategory.findUnique);
const categoryFindUniqueOrThrow = vi.mocked(prisma.processCategory.findUniqueOrThrow);
const categoryUpdate = vi.mocked(prisma.processCategory.update);
const statusCreate = vi.mocked(prisma.processStatusType.create);
const statusFindFirst = vi.mocked(prisma.processStatusType.findFirst);
const statusFindUnique = vi.mocked(prisma.processStatusType.findUnique);
const statusFindUniqueOrThrow = vi.mocked(prisma.processStatusType.findUniqueOrThrow);
const statusUpdate = vi.mocked(prisma.processStatusType.update);
const auditCreate = vi.mocked(prisma.auditLog.create);
const transaction = vi.mocked(prisma.$transaction);
const revalidate = vi.mocked(revalidatePath);

function tx() {
  return {
    processCategory: {
      create: categoryCreate,
      findFirst: categoryFindFirst,
      findUnique: categoryFindUnique,
      findUniqueOrThrow: categoryFindUniqueOrThrow,
      update: categoryUpdate,
    },
    processStatusType: {
      create: statusCreate,
      findFirst: statusFindFirst,
      findUnique: statusFindUnique,
      findUniqueOrThrow: statusFindUniqueOrThrow,
      update: statusUpdate,
    },
    auditLog: { create: auditCreate },
  };
}

function categoryFormData(label = "Başvuru") {
  const formData = new FormData();
  formData.set("label", label);
  return formData;
}

function statusFormData(label = "Tamamlandı", color = "green") {
  const formData = new FormData();
  formData.set("label", label);
  formData.set("color", color);
  return formData;
}

describe("settings actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transaction.mockImplementation(async (callback) => callback(tx() as never) as never);
  });

  it("creates a category at the next global order with an audit entry", async () => {
    categoryFindFirst.mockResolvedValueOnce({ id: "category_previous", order: 20 } as never);
    categoryFindUnique.mockResolvedValueOnce(null as never);
    categoryCreate.mockResolvedValueOnce({ id: "category_1", key: "basvuru", label: "Başvuru", order: 30 } as never);

    await createCategory(categoryFormData());

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(categoryFindFirst).toHaveBeenCalledWith({ orderBy: { order: "desc" } });
    expect(categoryCreate).toHaveBeenCalledWith({ data: { key: "basvuru", label: "Başvuru", order: 30 } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "create", entityType: "ProcessCategory", entityId: "category_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("rejects category creation when a valid key cannot be generated", async () => {
    await expect(createCategory(categoryFormData("!!!"))).rejects.toThrow("Geçerli bir anahtar üretilemedi");

    expect(categoryCreate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("appends a suffix when a generated category key collides", async () => {
    categoryFindFirst.mockResolvedValueOnce({ id: "category_previous", order: 20 } as never);
    categoryFindUnique.mockResolvedValueOnce({ id: "category_existing", key: "basvuru" } as never);
    categoryFindUnique.mockResolvedValueOnce(null as never);
    categoryCreate.mockResolvedValueOnce({ id: "category_1", key: "basvuru-2", label: "Başvuru", order: 30 } as never);

    await createCategory(categoryFormData());

    expect(categoryFindUnique).toHaveBeenCalledWith({ where: { key: "basvuru" } });
    expect(categoryFindUnique).toHaveBeenCalledWith({ where: { key: "basvuru-2" } });
    expect(categoryCreate).toHaveBeenCalledWith({ data: { key: "basvuru-2", label: "Başvuru", order: 30 } });
  });

  it("retries category creation with the next suffix when create hits a unique key conflict", async () => {
    categoryFindFirst.mockResolvedValue({ id: "category_previous", order: 20 } as never);
    categoryFindUnique.mockResolvedValueOnce(null as never);
    categoryFindUnique.mockResolvedValueOnce(null as never);
    categoryCreate.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }));
    categoryCreate.mockResolvedValueOnce({ id: "category_1", key: "basvuru-2", label: "Başvuru", order: 30 } as never);

    await createCategory(categoryFormData());

    expect(categoryCreate).toHaveBeenNthCalledWith(1, { data: { key: "basvuru", label: "Başvuru", order: 30 } });
    expect(categoryCreate).toHaveBeenNthCalledWith(2, { data: { key: "basvuru-2", label: "Başvuru", order: 30 } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "create", entityType: "ProcessCategory", entityId: "category_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("updates only a category label with an audit entry", async () => {
    const before = { id: "category_1", key: "eski", label: "Eski", order: 10 };
    const after = { ...before, label: "Yeni Etiket" };
    categoryFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    categoryUpdate.mockResolvedValueOnce(after as never);

    await updateCategory("category_1", categoryFormData("Yeni Etiket"));

    expect(categoryFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "category_1" } });
    expect(categoryUpdate).toHaveBeenCalledWith({ where: { id: "category_1" }, data: { label: "Yeni Etiket" } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "update", entityType: "ProcessCategory", entityId: "category_1", beforeJson: before, afterJson: after }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("soft-deletes a category with an audit entry", async () => {
    const before = { id: "category_1", key: "basvuru", label: "Başvuru", order: 10, deletedAt: null };
    const after = { ...before, deletedAt: new Date("2026-05-20T00:00:00.000Z") };
    categoryFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    categoryUpdate.mockResolvedValueOnce(after as never);

    await softDeleteCategory("category_1");

    expect(categoryFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "category_1" } });
    expect(categoryUpdate).toHaveBeenCalledWith({ where: { id: "category_1" }, data: { deletedAt: expect.any(Date) } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "soft_delete", entityType: "ProcessCategory", entityId: "category_1", beforeJson: before, afterJson: { ...after, deletedAt: "2026-05-20T00:00:00.000Z" } }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("does not update or audit a category that is already soft-deleted", async () => {
    categoryFindUniqueOrThrow.mockResolvedValueOnce({ id: "category_1", deletedAt: new Date("2026-05-01T00:00:00.000Z") } as never);

    await softDeleteCategory("category_1");

    expect(categoryUpdate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
  });

  it("creates a status at the next global order with an audit entry", async () => {
    categoryFindFirst.mockResolvedValueOnce(null as never);
    statusFindFirst.mockResolvedValueOnce({ id: "status_previous", order: 10 } as never);
    statusFindUnique.mockResolvedValueOnce(null as never);
    statusCreate.mockResolvedValueOnce({ id: "status_1", key: "tamamlandi", label: "Tamamlandı", color: "green", order: 20 } as never);

    await createStatus(statusFormData());

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(statusFindFirst).toHaveBeenCalledWith({ orderBy: { order: "desc" } });
    expect(statusCreate).toHaveBeenCalledWith({ data: { key: "tamamlandi", label: "Tamamlandı", color: "green", order: 20 } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "create", entityType: "ProcessStatusType", entityId: "status_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("appends a suffix when a generated status key collides", async () => {
    statusFindFirst.mockResolvedValueOnce({ id: "status_previous", order: 10 } as never);
    statusFindUnique.mockResolvedValueOnce({ id: "status_existing", key: "tamamlandi" } as never);
    statusFindUnique.mockResolvedValueOnce(null as never);
    statusCreate.mockResolvedValueOnce({ id: "status_1", key: "tamamlandi-2", label: "Tamamlandı", color: "green", order: 20 } as never);

    await createStatus(statusFormData());

    expect(statusFindUnique).toHaveBeenCalledWith({ where: { key: "tamamlandi" } });
    expect(statusFindUnique).toHaveBeenCalledWith({ where: { key: "tamamlandi-2" } });
    expect(statusCreate).toHaveBeenCalledWith({ data: { key: "tamamlandi-2", label: "Tamamlandı", color: "green", order: 20 } });
  });

  it("retries status creation with the next suffix when create hits a unique key conflict", async () => {
    statusFindFirst.mockResolvedValue({ id: "status_previous", order: 10 } as never);
    statusFindUnique.mockResolvedValueOnce(null as never);
    statusFindUnique.mockResolvedValueOnce(null as never);
    statusCreate.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }));
    statusCreate.mockResolvedValueOnce({ id: "status_1", key: "tamamlandi-2", label: "Tamamlandı", color: "green", order: 20 } as never);

    await createStatus(statusFormData());

    expect(statusCreate).toHaveBeenNthCalledWith(1, { data: { key: "tamamlandi", label: "Tamamlandı", color: "green", order: 20 } });
    expect(statusCreate).toHaveBeenNthCalledWith(2, { data: { key: "tamamlandi-2", label: "Tamamlandı", color: "green", order: 20 } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "create", entityType: "ProcessStatusType", entityId: "status_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("rejects unsafe status colors before starting a transaction", async () => {
    await expect(createStatus(statusFormData("Bilinmeyen", "magenta"))).rejects.toThrow();

    expect(transaction).not.toHaveBeenCalled();
    expect(statusCreate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("updates only a status label and color with an audit entry", async () => {
    const before = { id: "status_1", key: "eski", label: "Eski", color: "gray", order: 10 };
    const after = { ...before, label: "Yeni Durum", color: "blue" };
    statusFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    statusUpdate.mockResolvedValueOnce(after as never);

    await updateStatus("status_1", statusFormData("Yeni Durum", "blue"));

    expect(statusFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "status_1" } });
    expect(statusUpdate).toHaveBeenCalledWith({ where: { id: "status_1" }, data: { label: "Yeni Durum", color: "blue" } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "update", entityType: "ProcessStatusType", entityId: "status_1", beforeJson: before, afterJson: after }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("soft-deletes a status with an audit entry", async () => {
    const before = { id: "status_1", key: "tamamlandi", label: "Tamamlandı", color: "green", order: 10, deletedAt: null };
    const after = { ...before, deletedAt: new Date("2026-05-20T00:00:00.000Z") };
    statusFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    statusUpdate.mockResolvedValueOnce(after as never);

    await softDeleteStatus("status_1");

    expect(statusFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "status_1" } });
    expect(statusUpdate).toHaveBeenCalledWith({ where: { id: "status_1" }, data: { deletedAt: expect.any(Date) } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "soft_delete", entityType: "ProcessStatusType", entityId: "status_1", beforeJson: before, afterJson: { ...after, deletedAt: "2026-05-20T00:00:00.000Z" } }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("does not update or audit a status that is already soft-deleted", async () => {
    statusFindUniqueOrThrow.mockResolvedValueOnce({ id: "status_1", deletedAt: new Date("2026-05-01T00:00:00.000Z") } as never);

    await softDeleteStatus("status_1");

    expect(statusUpdate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
  });

  it("revalidates settings only after the transaction resolves", async () => {
    categoryFindFirst.mockResolvedValueOnce(null as never);
    categoryFindUnique.mockResolvedValueOnce(null as never);
    categoryCreate.mockResolvedValueOnce({ id: "category_1", key: "basvuru", label: "Başvuru", order: 10 } as never);
    transaction.mockImplementationOnce(async (callback) => {
      const result = await callback(tx() as never);
      expect(revalidate).not.toHaveBeenCalled();
      return result as never;
    });

    await createCategory(categoryFormData());

    expect(revalidate).toHaveBeenCalledWith("/settings");
  });
});
