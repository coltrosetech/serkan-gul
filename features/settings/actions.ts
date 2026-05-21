"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { buildAuditPayload } from "@/lib/audit/audit";
import { prisma } from "@/lib/db/client";
import { slugifyTurkish } from "@/lib/domain/format";
import { categorySchema, statusSchema } from "@/lib/domain/validation";

const actorId = null;
const settingsPath = "/settings";
const createRetryCount = 5;

async function writeAuditInTransaction(tx: Prisma.TransactionClient, input: Parameters<typeof buildAuditPayload>[0]) {
  return tx.auditLog.create({ data: buildAuditPayload(input) });
}

async function runSettingsTransaction<T>(callback: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(callback, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function baseKeyFromLabel(label: string) {
  const baseKey = slugifyTurkish(label);
  if (!baseKey) {
    throw new Error("Geçerli bir anahtar üretilemedi");
  }
  return baseKey;
}

async function buildUniqueCategoryKey(tx: Prisma.TransactionClient, baseKey: string, unavailableKeys = new Set<string>()) {
  for (let suffix = 1; ; suffix += 1) {
    const key = suffix === 1 ? baseKey : `${baseKey}-${suffix}`;
    if (unavailableKeys.has(key)) continue;
    const existing = await tx.processCategory.findUnique({ where: { key } });
    if (!existing) return key;
  }
}

async function buildUniqueStatusKey(tx: Prisma.TransactionClient, baseKey: string, unavailableKeys = new Set<string>()) {
  for (let suffix = 1; ; suffix += 1) {
    const key = suffix === 1 ? baseKey : `${baseKey}-${suffix}`;
    if (unavailableKeys.has(key)) continue;
    const existing = await tx.processStatusType.findUnique({ where: { key } });
    if (!existing) return key;
  }
}

export async function createCategory(formData: FormData) {
  const parsed = categorySchema.parse(Object.fromEntries(formData));
  const baseKey = baseKeyFromLabel(parsed.label);
  const unavailableKeys = new Set<string>();

  for (let attempt = 1; attempt <= createRetryCount; attempt += 1) {
    let attemptedKey = baseKey;
    try {
      await runSettingsTransaction(async (tx) => {
        const lastCategory = await tx.processCategory.findFirst({ orderBy: { order: "desc" } });
        const key = await buildUniqueCategoryKey(tx, baseKey, unavailableKeys);
        attemptedKey = key;
        const category = await tx.processCategory.create({
          data: {
            key,
            label: parsed.label,
            order: (lastCategory?.order ?? 0) + 10,
          },
        });

        await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "create", entityType: "ProcessCategory", entityId: category.id, afterJson: category, sourceType: "UI" });
      });
      break;
    } catch (error) {
      if (attempt === createRetryCount || !isUniqueConstraintError(error)) throw error;
      unavailableKeys.add(attemptedKey);
    }
  }

  revalidatePath(settingsPath);
}

export async function updateCategory(categoryId: string, formData: FormData) {
  const parsed = categorySchema.parse(Object.fromEntries(formData));

  await runSettingsTransaction(async (tx) => {
    const before = await tx.processCategory.findUniqueOrThrow({ where: { id: categoryId } });
    const category = await tx.processCategory.update({ where: { id: categoryId }, data: { label: parsed.label } });

    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "update", entityType: "ProcessCategory", entityId: categoryId, beforeJson: before, afterJson: category, sourceType: "UI" });
  });

  revalidatePath(settingsPath);
}

export async function softDeleteCategory(categoryId: string) {
  const didDelete = await runSettingsTransaction(async (tx) => {
    const before = await tx.processCategory.findUniqueOrThrow({ where: { id: categoryId } });
    if (before.deletedAt) return false;

    const category = await tx.processCategory.update({ where: { id: categoryId }, data: { deletedAt: new Date() } });

    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "soft_delete", entityType: "ProcessCategory", entityId: categoryId, beforeJson: before, afterJson: category, sourceType: "UI" });
    return true;
  });

  if (didDelete) revalidatePath(settingsPath);
}

export async function createStatus(formData: FormData) {
  const parsed = statusSchema.parse(Object.fromEntries(formData));
  const baseKey = baseKeyFromLabel(parsed.label);
  const unavailableKeys = new Set<string>();

  for (let attempt = 1; attempt <= createRetryCount; attempt += 1) {
    let attemptedKey = baseKey;
    try {
      await runSettingsTransaction(async (tx) => {
        const lastStatus = await tx.processStatusType.findFirst({ orderBy: { order: "desc" } });
        const key = await buildUniqueStatusKey(tx, baseKey, unavailableKeys);
        attemptedKey = key;
        const status = await tx.processStatusType.create({
          data: {
            key,
            label: parsed.label,
            color: parsed.color,
            order: (lastStatus?.order ?? 0) + 10,
          },
        });

        await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "create", entityType: "ProcessStatusType", entityId: status.id, afterJson: status, sourceType: "UI" });
      });
      break;
    } catch (error) {
      if (attempt === createRetryCount || !isUniqueConstraintError(error)) throw error;
      unavailableKeys.add(attemptedKey);
    }
  }

  revalidatePath(settingsPath);
}

export async function updateStatus(statusId: string, formData: FormData) {
  const parsed = statusSchema.parse(Object.fromEntries(formData));

  await runSettingsTransaction(async (tx) => {
    const before = await tx.processStatusType.findUniqueOrThrow({ where: { id: statusId } });
    const status = await tx.processStatusType.update({ where: { id: statusId }, data: { label: parsed.label, color: parsed.color } });

    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "update", entityType: "ProcessStatusType", entityId: statusId, beforeJson: before, afterJson: status, sourceType: "UI" });
  });

  revalidatePath(settingsPath);
}

export async function softDeleteStatus(statusId: string) {
  const didDelete = await runSettingsTransaction(async (tx) => {
    const before = await tx.processStatusType.findUniqueOrThrow({ where: { id: statusId } });
    if (before.deletedAt) return false;

    const status = await tx.processStatusType.update({ where: { id: statusId }, data: { deletedAt: new Date() } });

    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "soft_delete", entityType: "ProcessStatusType", entityId: statusId, beforeJson: before, afterJson: status, sourceType: "UI" });
    return true;
  });

  if (didDelete) revalidatePath(settingsPath);
}
