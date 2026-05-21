import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma, CustomerStatus, type Customer } from "@prisma/client";
import { archiveCustomer, createCustomer, restoreCustomer, updateCustomer } from "@/features/customers/actions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/audit/audit";
import { revalidatePath } from "next/cache";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    customer: {
      create: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/audit/audit", () => ({
  writeAudit: vi.fn(),
}));

const customerCreate = vi.mocked(prisma.customer.create);
const customerUpdate = vi.mocked(prisma.customer.update);
const findCustomer = vi.mocked(prisma.customer.findUniqueOrThrow);
const mockedWriteAudit = vi.mocked(writeAudit);
const transaction = vi.mocked(prisma.$transaction);
const revalidate = vi.mocked(revalidatePath);
const txClient = {
  customer: {
    create: customerCreate,
    findUniqueOrThrow: findCustomer,
    update: customerUpdate,
  },
};

function customerFixture(overrides: Partial<Customer> = {}): Customer {
  return {
    id: "customer_1",
    companyName: "Acme A.Ş.",
    contactName: null,
    email: null,
    phone: null,
    sector: null,
    taxNumber: null,
    registryNumber: null,
    contractStartDate: null,
    status: CustomerStatus.AKTIF,
    matchingHints: null,
    archivedAt: null,
    hardDeleteScheduledAt: null,
    createdAt: new Date("2026-05-01T00:00:00.000Z"),
    updatedAt: new Date("2026-05-01T00:00:00.000Z"),
    ...overrides,
  };
}

function tx() {
  return txClient;
}

function validCustomerFormData() {
  const formData = new FormData();
  formData.set("companyName", "Acme A.Ş.");
  return formData;
}

describe("customer actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transaction.mockImplementation(async (callback) => callback(tx() as never) as never);
  });

  it("creates a customer and audit entry in one transaction", async () => {
    const customer = customerFixture();
    customerCreate.mockResolvedValueOnce(customer);

    await createCustomer(validCustomerFormData());

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(customerCreate).toHaveBeenCalledWith({ data: { companyName: "Acme A.Ş." } });
    expect(mockedWriteAudit).toHaveBeenCalledWith(expect.objectContaining({ action: "create", entityId: customer.id }), tx());
    expect(revalidate).toHaveBeenCalledWith("/customers");
  });

  it("rolls back customer creation when audit writing fails", async () => {
    const auditError = new Error("audit failed");
    customerCreate.mockResolvedValueOnce(customerFixture());
    mockedWriteAudit.mockRejectedValueOnce(auditError);

    await expect(createCustomer(validCustomerFormData())).rejects.toThrow("audit failed");

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("updates a customer and audit entry in one transaction", async () => {
    const before = customerFixture({ companyName: "Old Acme" });
    const after = customerFixture({ companyName: "Acme A.Ş." });
    findCustomer.mockResolvedValueOnce(before);
    customerUpdate.mockResolvedValueOnce(after);

    await updateCustomer("customer_1", validCustomerFormData());

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(findCustomer).toHaveBeenCalledWith({ where: { id: "customer_1" } });
    expect(customerUpdate).toHaveBeenCalledWith({ where: { id: "customer_1" }, data: { companyName: "Acme A.Ş." } });
    expect(mockedWriteAudit).toHaveBeenCalledWith(expect.objectContaining({ action: "update", beforeJson: before, afterJson: after }), tx());
  });

  it("archives a customer and audit entry in one transaction", async () => {
    const before = customerFixture();
    const after = customerFixture({ archivedAt: new Date("2026-05-20T00:00:00.000Z") });
    findCustomer.mockResolvedValueOnce(before);
    customerUpdate.mockResolvedValueOnce(after);

    await archiveCustomer("customer_1");

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(mockedWriteAudit).toHaveBeenCalledWith(expect.objectContaining({ action: "archive", beforeJson: before, afterJson: after }), tx());
  });

  it("restores a customer and audit entry in one transaction", async () => {
    const before = customerFixture({ archivedAt: new Date("2026-05-01T00:00:00.000Z") });
    const after = customerFixture({ archivedAt: null, hardDeleteScheduledAt: null });
    findCustomer.mockResolvedValueOnce(before);
    customerUpdate.mockResolvedValueOnce(after);

    await restoreCustomer("customer_1");

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(mockedWriteAudit).toHaveBeenCalledWith(expect.objectContaining({ action: "restore", beforeJson: before, afterJson: after }), tx());
  });

  it("rejects updates for archived customers", async () => {
    findCustomer.mockResolvedValueOnce(customerFixture({ archivedAt: new Date("2026-05-01T00:00:00.000Z") }));

    await expect(updateCustomer("customer_1", validCustomerFormData())).rejects.toThrow("Arşivlenmiş müşteri restore edilmeden düzenlenemez");
    expect(customerUpdate).not.toHaveBeenCalled();
    expect(mockedWriteAudit).not.toHaveBeenCalled();
  });

  it("rejects archiving already archived customers", async () => {
    findCustomer.mockResolvedValueOnce(customerFixture({ archivedAt: new Date("2026-05-01T00:00:00.000Z") }));

    await expect(archiveCustomer("customer_1")).rejects.toThrow("Müşteri zaten arşivlenmiş");
    expect(customerUpdate).not.toHaveBeenCalled();
    expect(mockedWriteAudit).not.toHaveBeenCalled();
  });

  it("rejects restoring already active customers", async () => {
    findCustomer.mockResolvedValueOnce(customerFixture({ archivedAt: null }));

    await expect(restoreCustomer("customer_1")).rejects.toThrow("Müşteri zaten aktif");
    expect(customerUpdate).not.toHaveBeenCalled();
    expect(mockedWriteAudit).not.toHaveBeenCalled();
  });
});
