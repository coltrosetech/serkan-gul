"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { writeAudit } from "@/lib/audit/audit";
import { prisma } from "@/lib/db/client";
import { earningSchema, moveDirectionSchema } from "@/lib/domain/validation";

const actorId = null;

function earningData(formData: FormData) {
  const parsed = earningSchema.parse(Object.fromEntries(formData));

  return {
    ...parsed,
    amount: parsed.amount ?? null,
  };
}

export async function createEarning(formData: FormData) {
  const data = earningData(formData);

  await prisma.$transaction(async (tx) => {
    const last = await tx.earning.findFirst({
      where: { customerId: data.customerId },
      orderBy: { order: "desc" },
    });
    const earning = await tx.earning.create({
      data: {
        ...data,
        order: (last?.order ?? 0) + 10,
      },
    });

    await writeAudit({
      actorType: "USER",
      actorId,
      action: "create",
      entityType: "Earning",
      entityId: earning.id,
      afterJson: earning,
      sourceType: "UI",
    }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  revalidatePath(`/customers/${data.customerId}`);
}

export async function updateEarning(earningId: string, formData: FormData) {
  const data = earningData(formData);
  const updateData = {
    programName: data.programName,
    approvalStatus: data.approvalStatus,
    amount: data.amount,
    currency: data.currency,
    description: data.description,
  };
  let customerId = "";

  await prisma.$transaction(async (tx) => {
    const before = await tx.earning.findUniqueOrThrow({ where: { id: earningId } });
    customerId = before.customerId;
    const earning = await tx.earning.update({ where: { id: earningId }, data: updateData });

    await writeAudit({
      actorType: "USER",
      actorId,
      action: "update",
      entityType: "Earning",
      entityId: earning.id,
      beforeJson: before,
      afterJson: earning,
      sourceType: "UI",
    }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  revalidatePath(`/customers/${customerId}`);
}

export async function deleteEarning(earningId: string) {
  let customerId = "";

  await prisma.$transaction(async (tx) => {
    const before = await tx.earning.findUniqueOrThrow({ where: { id: earningId } });
    customerId = before.customerId;
    await tx.earning.delete({ where: { id: earningId } });

    await writeAudit({
      actorType: "USER",
      actorId,
      action: "delete",
      entityType: "Earning",
      entityId: before.id,
      beforeJson: before,
      sourceType: "UI",
    }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  revalidatePath(`/customers/${customerId}`);
}

export async function moveEarning(earningId: string, directionInput: string) {
  const direction = moveDirectionSchema.parse(directionInput);
  let customerId = "";

  await prisma.$transaction(async (tx) => {
    const current = await tx.earning.findUniqueOrThrow({ where: { id: earningId } });
    customerId = current.customerId;
    const neighbor = await tx.earning.findFirst({
      where: {
        customerId: current.customerId,
        order: direction === "up" ? { lt: current.order } : { gt: current.order },
      },
      orderBy: { order: direction === "up" ? "desc" : "asc" },
    });

    if (!neighbor) return;

    const updatedCurrent = await tx.earning.update({ where: { id: current.id }, data: { order: neighbor.order } });
    const updatedNeighbor = await tx.earning.update({ where: { id: neighbor.id }, data: { order: current.order } });

    await writeAudit({
      actorType: "USER",
      actorId,
      action: "move",
      entityType: "Earning",
      entityId: current.id,
      beforeJson: { current, neighbor },
      afterJson: { current: updatedCurrent, neighbor: updatedNeighbor },
      sourceType: "UI",
    }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  revalidatePath(`/customers/${customerId}`);
}
