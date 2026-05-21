import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma, EarningApprovalStatus, type Earning } from "@prisma/client";
import { createEarning, deleteEarning, moveEarning, updateEarning } from "@/features/customers/earnings-actions";
import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    earning: {
      create: vi.fn(),
      delete: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const earningCreate = vi.mocked(prisma.earning.create);
const earningDelete = vi.mocked(prisma.earning.delete);
const earningFindFirst = vi.mocked(prisma.earning.findFirst);
const earningFindUniqueOrThrow = vi.mocked(prisma.earning.findUniqueOrThrow);
const earningUpdate = vi.mocked(prisma.earning.update);
const auditLogCreate = vi.mocked(prisma.auditLog.create);
const transaction = vi.mocked(prisma.$transaction);
const revalidate = vi.mocked(revalidatePath);

const txClient = {
  earning: {
    create: earningCreate,
    delete: earningDelete,
    findFirst: earningFindFirst,
    findUniqueOrThrow: earningFindUniqueOrThrow,
    update: earningUpdate,
  },
  auditLog: {
    create: auditLogCreate,
  },
};

function tx() {
  return txClient;
}

function earningFixture(overrides: Partial<Earning> = {}): Earning {
  return {
    id: "earning_1",
    customerId: "customer_1",
    programName: "TUBITAK 1501",
    applicationDate: null,
    approvalStatus: EarningApprovalStatus.ONAYLANDI,
    amount: null,
    currency: "TRY",
    description: null,
    order: 10,
    source: "MANUAL",
    sourceRef: null,
    createdAt: new Date("2026-05-01T00:00:00.000Z"),
    updatedAt: new Date("2026-05-01T00:00:00.000Z"),
    ...overrides,
  };
}

function validEarningFormData(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  formData.set("customerId", "customer_1");
  formData.set("programName", "TUBITAK 1501");
  formData.set("approvalStatus", "ONAYLANDI");
  formData.set("amount", "12500.50");
  formData.set("currency", "TRY");
  formData.set("description", "Approved incentive");

  for (const [key, value] of Object.entries(overrides)) {
    formData.set(key, value);
  }

  return formData;
}

function auditJson(value: unknown) {
  return JSON.parse(JSON.stringify(value));
}

describe("earning actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transaction.mockImplementation(async (callback) => callback(tx() as never) as never);
  });

  it("creates an earning at the end of the customer order and writes audit in one transaction", async () => {
    const created = earningFixture({ order: 30 });
    earningFindFirst.mockResolvedValueOnce(earningFixture({ id: "earning_previous", order: 20 }));
    earningCreate.mockResolvedValueOnce(created);

    await createEarning(validEarningFormData());

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(earningFindFirst).toHaveBeenCalledWith({
      where: { customerId: "customer_1" },
      orderBy: { order: "desc" },
    });
    expect(earningCreate).toHaveBeenCalledWith({
      data: {
        customerId: "customer_1",
        programName: "TUBITAK 1501",
        approvalStatus: "ONAYLANDI",
        amount: "12500.50",
        currency: "TRY",
        description: "Approved incentive",
        order: 30,
      },
    });
    expect(auditLogCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "create", entityType: "Earning", entityId: created.id }) });
    expect(revalidate).toHaveBeenCalledWith("/customers/customer_1");
  });

  it("converts an empty amount to null when creating an earning", async () => {
    earningFindFirst.mockResolvedValueOnce(null);
    earningCreate.mockResolvedValueOnce(earningFixture({ order: 10 }));

    await createEarning(validEarningFormData({ amount: "" }));

    expect(earningCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ amount: null, order: 10 }) });
  });

  it("updates an earning and writes before and after audit in one transaction", async () => {
    const before = earningFixture({ programName: "Old Program" });
    const after = earningFixture({ programName: "TUBITAK 1501" });
    earningFindUniqueOrThrow.mockResolvedValueOnce(before);
    earningUpdate.mockResolvedValueOnce(after);

    await updateEarning("earning_1", validEarningFormData());

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(earningFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "earning_1" } });
    expect(earningUpdate).toHaveBeenCalledWith({
      where: { id: "earning_1" },
      data: {
        programName: "TUBITAK 1501",
        approvalStatus: "ONAYLANDI",
        amount: "12500.50",
        currency: "TRY",
        description: "Approved incentive",
      },
    });
    expect(auditLogCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "update", entityType: "Earning", entityId: after.id }) });
    expect(revalidate).toHaveBeenCalledWith("/customers/customer_1");
  });

  it("does not reassign an earning when update form customer differs from the stored customer", async () => {
    const before = earningFixture({ customerId: "customer_1" });
    const after = earningFixture({ customerId: "customer_1", programName: "TUBITAK 1501" });
    earningFindUniqueOrThrow.mockResolvedValueOnce(before);
    earningUpdate.mockResolvedValueOnce(after);

    await updateEarning("earning_1", validEarningFormData({ customerId: "customer_2" }));

    expect(earningUpdate).toHaveBeenCalledWith({
      where: { id: "earning_1" },
      data: {
        programName: "TUBITAK 1501",
        approvalStatus: "ONAYLANDI",
        amount: "12500.50",
        currency: "TRY",
        description: "Approved incentive",
      },
    });
    expect(revalidate).toHaveBeenCalledWith("/customers/customer_1");
    expect(revalidate).not.toHaveBeenCalledWith("/customers/customer_2");
  });

  it("deletes an earning and writes before audit in one transaction", async () => {
    const before = earningFixture();
    earningFindUniqueOrThrow.mockResolvedValueOnce(before);
    earningDelete.mockResolvedValueOnce(before);

    await deleteEarning("earning_1");

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(earningFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "earning_1" } });
    expect(earningDelete).toHaveBeenCalledWith({ where: { id: "earning_1" } });
    expect(auditLogCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "delete", entityType: "Earning", entityId: before.id }) });
    expect(revalidate).toHaveBeenCalledWith("/customers/customer_1");
  });

  it("swaps order with the neighboring earning when moving up", async () => {
    const current = earningFixture({ id: "earning_2", order: 20 });
    const neighbor = earningFixture({ id: "earning_1", order: 10 });
    const updatedCurrent = earningFixture({ id: "earning_2", order: 10 });
    const updatedNeighbor = earningFixture({ id: "earning_1", order: 20 });
    earningFindUniqueOrThrow.mockResolvedValueOnce(current);
    earningFindFirst.mockResolvedValueOnce(neighbor);
    earningUpdate.mockResolvedValueOnce(updatedCurrent).mockResolvedValueOnce(updatedNeighbor);

    await moveEarning("earning_2", "up");

    expect(earningFindFirst).toHaveBeenCalledWith({
      where: { customerId: "customer_1", order: { lt: 20 } },
      orderBy: { order: "desc" },
    });
    expect(earningUpdate).toHaveBeenNthCalledWith(1, { where: { id: "earning_2" }, data: { order: 10 } });
    expect(earningUpdate).toHaveBeenNthCalledWith(2, { where: { id: "earning_1" }, data: { order: 20 } });
    expect(auditLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "move",
        entityType: "Earning",
        entityId: current.id,
        beforeJson: auditJson({ current, neighbor }),
        afterJson: auditJson({ current: updatedCurrent, neighbor: updatedNeighbor }),
      }),
    });
    expect(revalidate).toHaveBeenCalledWith("/customers/customer_1");
  });

  it("revalidates after the create transaction resolves", async () => {
    const sequence: string[] = [];
    earningFindFirst.mockResolvedValueOnce(null);
    earningCreate.mockResolvedValueOnce(earningFixture({ order: 10 }));
    transaction.mockImplementationOnce(async (callback) => {
      sequence.push("transaction:start");
      await callback(tx() as never);
      sequence.push("transaction:resolved");
    });
    revalidate.mockImplementationOnce(() => {
      sequence.push("revalidate");
    });

    await createEarning(validEarningFormData());

    expect(sequence).toEqual(["transaction:start", "transaction:resolved", "revalidate"]);
  });

  it("revalidates without updating or auditing when moving past the boundary", async () => {
    const current = earningFixture({ order: 10 });
    earningFindUniqueOrThrow.mockResolvedValueOnce(current);
    earningFindFirst.mockResolvedValueOnce(null);

    await moveEarning("earning_1", "up");

    expect(earningUpdate).not.toHaveBeenCalled();
    expect(auditLogCreate).not.toHaveBeenCalled();
    expect(revalidate).toHaveBeenCalledWith("/customers/customer_1");
  });
});
