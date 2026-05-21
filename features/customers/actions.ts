"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { writeAudit } from "@/lib/audit/audit";
import { prisma } from "@/lib/db/client";
import { customerSchema } from "@/lib/domain/validation";

const actorId = null;

export async function createCustomer(formData: FormData) {
  const parsed = customerSchema.parse(Object.fromEntries(formData));
  await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({ data: parsed });

    await writeAudit({
      actorType: "USER",
      actorId,
      action: "create",
      entityType: "Customer",
      entityId: customer.id,
      afterJson: customer,
      sourceType: "UI",
    }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/customers");
}

export async function updateCustomer(customerId: string, formData: FormData) {
  const parsed = customerSchema.parse(Object.fromEntries(formData));
  await prisma.$transaction(async (tx) => {
    const before = await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
    if (before.archivedAt) throw new Error("Arşivlenmiş müşteri restore edilmeden düzenlenemez");

    const customer = await tx.customer.update({ where: { id: customerId }, data: parsed });

    await writeAudit({
      actorType: "USER",
      actorId,
      action: "update",
      entityType: "Customer",
      entityId: customer.id,
      beforeJson: before,
      afterJson: customer,
      sourceType: "UI",
    }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/customers");
  revalidatePath(`/customers/${customerId}`);
}

export async function archiveCustomer(customerId: string) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
    if (before.archivedAt) throw new Error("Müşteri zaten arşivlenmiş");

    const archivedAt = new Date();
    const customer = await tx.customer.update({
      where: { id: customerId },
      data: {
        archivedAt,
        hardDeleteScheduledAt: new Date(archivedAt.getTime() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    await writeAudit({
      actorType: "USER",
      actorId,
      action: "archive",
      entityType: "Customer",
      entityId: customer.id,
      beforeJson: before,
      afterJson: customer,
      sourceType: "UI",
    }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/customers");
}

export async function restoreCustomer(customerId: string) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
    if (!before.archivedAt) throw new Error("Müşteri zaten aktif");

    const customer = await tx.customer.update({
      where: { id: customerId },
      data: { archivedAt: null, hardDeleteScheduledAt: null },
    });

    await writeAudit({
      actorType: "USER",
      actorId,
      action: "restore",
      entityType: "Customer",
      entityId: customer.id,
      beforeJson: before,
      afterJson: customer,
      sourceType: "UI",
    }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/customers");
}
