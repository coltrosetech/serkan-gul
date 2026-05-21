"use server";

import { Prisma, type SourceType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { moveDirectionSchema, processItemSchema } from "@/lib/domain/validation";
import { buildAuditPayload } from "@/lib/audit/audit";
import { nextReportNo } from "@/lib/reports/report-number";
import { buildEarningSnapshot } from "@/lib/reports/snapshot";

const actorId = null;
const transactionRetryCount = 3;

function isRetryableTransactionError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2034");
}

async function writeAuditInTransaction(tx: Prisma.TransactionClient, input: Parameters<typeof buildAuditPayload>[0]) {
  return tx.auditLog.create({ data: buildAuditPayload(input) });
}

async function runSerializableReportTransaction<T>(callback: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 1; attempt <= transactionRetryCount; attempt += 1) {
    try {
      return await prisma.$transaction(callback, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (attempt === transactionRetryCount || !isRetryableTransactionError(error)) {
        throw error;
      }
    }
  }
  throw new Error("Report transaction failed");
}

function buildReportEarningSnapshot(report: { customer: { earnings: Array<{ id: string; programName: string; approvalStatus: string; amount: { toString(): string } | string | number | null; currency: string; description: string | null; order: number }> } }) {
  return buildEarningSnapshot(
    report.customer.earnings.map((earning) => ({
      id: earning.id,
      programName: earning.programName,
      approvalStatus: earning.approvalStatus,
      amount: earning.amount === null ? null : earning.amount.toString(),
      currency: earning.currency,
      description: earning.description,
      order: earning.order,
    })),
  );
}

export async function createReport(customerId: string, period: string, reportDate: Date) {
  let reportId: string | undefined;

  for (let attempt = 1; attempt <= transactionRetryCount; attempt += 1) {
    try {
      reportId = await prisma.$transaction(
        async (tx) => {
          const existingReports = await tx.report.findMany({ where: { period }, select: { reportNo: true } });
          const customerReportsForPeriod = await tx.report.findMany({ where: { customerId, period }, select: { version: true } });
          const report = await tx.report.create({
            data: {
              customerId,
              period,
              reportDate,
              reportNo: nextReportNo(
                period,
                existingReports.map((item) => item.reportNo),
              ),
              version: Math.max(0, ...customerReportsForPeriod.map((item) => item.version)) + 1,
              isPrimary: customerReportsForPeriod.length === 0,
            },
          });
          await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "create", entityType: "Report", entityId: report.id, afterJson: report, sourceType: "UI" });
          return report.id;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      break;
    } catch (error) {
      if (attempt === transactionRetryCount || !isRetryableTransactionError(error)) {
        throw error;
      }
    }
  }

  revalidatePath(`/customers/${customerId}`);
  return reportId as string;
}

export async function setReportAsPrimary(reportId: string) {
  for (let attempt = 1; attempt <= transactionRetryCount; attempt += 1) {
    try {
      await prisma.$transaction(
        async (tx) => {
          const report = await tx.report.findUniqueOrThrow({ where: { id: reportId } });
          const primaryReports = await tx.report.findMany({ where: { customerId: report.customerId, period: report.period, isPrimary: true } });

          await tx.report.updateMany({ where: { customerId: report.customerId, period: report.period, isPrimary: true, id: { not: reportId } }, data: { isPrimary: false } });
          await tx.report.update({ where: { id: reportId }, data: { isPrimary: true } });

          for (const primaryReport of primaryReports.filter((item) => item.id !== reportId)) {
            await writeAuditInTransaction(tx, {
              actorType: "USER",
              actorId,
              action: "unset_primary",
              entityType: "Report",
              entityId: primaryReport.id,
              beforeJson: primaryReport,
              afterJson: { ...primaryReport, isPrimary: false },
              sourceType: "UI",
            });
          }

          await writeAuditInTransaction(tx, {
            actorType: "USER",
            actorId,
            action: "set_primary",
            entityType: "Report",
            entityId: reportId,
            beforeJson: report,
            afterJson: { ...report, isPrimary: true },
            sourceType: "UI",
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      break;
    } catch (error) {
      if (attempt === transactionRetryCount || !isRetryableTransactionError(error)) {
        throw error;
      }
    }
  }
  revalidatePath(`/reports/${reportId}`);
}

export async function addProcessItem(formData: FormData) {
  const parsed = processItemSchema.parse(Object.fromEntries(formData));
  await prisma.$transaction(
    async (tx) => {
      const report = await tx.report.findUniqueOrThrow({ where: { id: parsed.reportId }, select: { finalizedAt: true } });
      if (report.finalizedAt) {
        throw new Error("Finalize edilmiş rapor düzenlenemez");
      }
      const lastItem = await tx.processItem.findFirst({ where: { reportId: parsed.reportId, categoryId: parsed.categoryId }, orderBy: { order: "desc" } });
      const item = await tx.processItem.create({
        data: {
          reportId: parsed.reportId,
          categoryId: parsed.categoryId,
          statusId: parsed.statusId,
          title: parsed.title,
          description: parsed.description,
          order: (lastItem?.order ?? 0) + 10,
          dueDate: parsed.dueDate instanceof Date ? parsed.dueDate : null,
          appliedDate: parsed.appliedDate instanceof Date ? parsed.appliedDate : null,
          expectedDate: parsed.expectedDate instanceof Date ? parsed.expectedDate : null,
        },
      });
      await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "create", entityType: "ProcessItem", entityId: item.id, afterJson: item, sourceType: "UI" });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  revalidatePath(`/reports/${parsed.reportId}`);
}

function requireProcessItemId(formData: FormData) {
  const processItemId = formData.get("processItemId");
  if (typeof processItemId !== "string" || processItemId.length === 0) {
    throw new Error("Process item id is required");
  }
  return processItemId;
}

function assertReportEditable(item: { report: { finalizedAt: Date | null } }) {
  if (item.report.finalizedAt) {
    throw new Error("Finalize edilmiş rapor düzenlenemez");
  }
}

function updateDateValue(formData: FormData, key: "dueDate" | "appliedDate" | "expectedDate", parsedDate: Date | undefined, currentDate: Date | null) {
  if (!formData.has(key)) {
    return currentDate;
  }
  return parsedDate instanceof Date ? parsedDate : null;
}

export async function updateProcessItem(formData: FormData) {
  const processItemId = requireProcessItemId(formData);
  const parsed = processItemSchema.parse(Object.fromEntries(formData));
  const reportId = await runSerializableReportTransaction(async (tx) => {
    const existingItem = await tx.processItem.findUniqueOrThrow({ where: { id: processItemId }, include: { report: { select: { finalizedAt: true } } } });
    assertReportEditable(existingItem);

    const updatedItem = await tx.processItem.update({
      where: { id: processItemId },
      data: {
        categoryId: parsed.categoryId,
        statusId: parsed.statusId,
        title: parsed.title,
        description: parsed.description,
        dueDate: updateDateValue(formData, "dueDate", parsed.dueDate, existingItem.dueDate),
        appliedDate: updateDateValue(formData, "appliedDate", parsed.appliedDate, existingItem.appliedDate),
        expectedDate: updateDateValue(formData, "expectedDate", parsed.expectedDate, existingItem.expectedDate),
      },
    });
    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "update", entityType: "ProcessItem", entityId: processItemId, beforeJson: existingItem, afterJson: updatedItem, sourceType: "UI" });
    return existingItem.reportId;
  });

  revalidatePath(`/reports/${reportId}`);
}

export async function deleteProcessItem(processItemId: string) {
  const reportId = await runSerializableReportTransaction(async (tx) => {
    const existingItem = await tx.processItem.findUniqueOrThrow({ where: { id: processItemId }, include: { report: { select: { finalizedAt: true } } } });
    assertReportEditable(existingItem);

    await tx.processItem.delete({ where: { id: processItemId } });
    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "delete", entityType: "ProcessItem", entityId: processItemId, beforeJson: existingItem, sourceType: "UI" });
    return existingItem.reportId;
  });

  revalidatePath(`/reports/${reportId}`);
}

export async function moveProcessItem(processItemId: string, direction: unknown) {
  const parsedDirection = moveDirectionSchema.parse(direction);
  const reportId = await runSerializableReportTransaction(async (tx) => {
    const currentItem = await tx.processItem.findUniqueOrThrow({ where: { id: processItemId }, include: { report: { select: { finalizedAt: true } } } });
    assertReportEditable(currentItem);

    const neighborItem = await tx.processItem.findFirst({
      where: {
        reportId: currentItem.reportId,
        categoryId: currentItem.categoryId,
        order: parsedDirection === "up" ? { lt: currentItem.order } : { gt: currentItem.order },
      },
      orderBy: { order: parsedDirection === "up" ? "desc" : "asc" },
    });

    if (!neighborItem) {
      return currentItem.reportId;
    }

    const updatedCurrentItem = await tx.processItem.update({ where: { id: currentItem.id }, data: { order: neighborItem.order } });
    const updatedNeighborItem = await tx.processItem.update({ where: { id: neighborItem.id }, data: { order: currentItem.order } });
    await writeAuditInTransaction(tx, {
      actorType: "USER",
      actorId,
      action: "move",
      entityType: "ProcessItem",
      entityId: processItemId,
      beforeJson: { currentItem, neighborItem },
      afterJson: { currentItem: updatedCurrentItem, neighborItem: updatedNeighborItem },
      sourceType: "UI",
    });
    return currentItem.reportId;
  });

  revalidatePath(`/reports/${reportId}`);
}

export async function finalizeReport(reportId: string) {
  const report = await runSerializableReportTransaction(async (tx) => {
    const currentReport = await tx.report.findUnique({
      where: { id: reportId },
      include: { customer: { include: { earnings: { orderBy: { order: "asc" } } } } },
    });
    if (!currentReport) throw new Error(`Report not found: ${reportId}`);
    if (currentReport.finalizedAt && Array.isArray(currentReport.earningSnapshot)) {
      return currentReport;
    }

    const updatedReport = await tx.report.update({
      where: { id: reportId },
      data: { finalizedAt: new Date(), earningSnapshot: buildReportEarningSnapshot(currentReport) },
    });
    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "finalize", entityType: "Report", entityId: reportId, beforeJson: currentReport, afterJson: updatedReport, sourceType: "DOCX" });
    return updatedReport;
  });

  revalidatePath(`/reports/${reportId}`);
  revalidatePath(`/reports/${reportId}/preview`);
  return report;
}

export async function resnapshotReport(reportId: string, sourceType: SourceType = "UI") {
  const report = await runSerializableReportTransaction(async (tx) => {
    const currentReport = await tx.report.findUnique({
      where: { id: reportId },
      include: { customer: { include: { earnings: { orderBy: { order: "asc" } } } } },
    });
    if (!currentReport) throw new Error(`Report not found: ${reportId}`);

    const updatedReport = await tx.report.update({
      where: { id: reportId },
      data: { finalizedAt: currentReport.finalizedAt ?? new Date(), earningSnapshot: buildReportEarningSnapshot(currentReport) },
    });
    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "resnapshot", entityType: "Report", entityId: reportId, beforeJson: currentReport, afterJson: updatedReport, sourceType });
    return updatedReport;
  });

  revalidatePath(`/reports/${reportId}`);
  revalidatePath(`/reports/${reportId}/preview`);
  return report;
}
