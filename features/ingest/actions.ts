"use server";

import { EarningApprovalStatus, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { buildAuditPayload } from "@/lib/audit/audit";
import { suggestionEditSchema } from "@/features/ingest/validation";
import { nextReportNo } from "@/lib/reports/report-number";

const actorId = null;

type IngestTx = Prisma.TransactionClient;

type LoadedSuggestion = Awaited<ReturnType<typeof loadSuggestion>>;

async function writeAuditInTransaction(tx: IngestTx, input: Parameters<typeof buildAuditPayload>[0]) {
  return tx.auditLog.create({ data: buildAuditPayload(input) });
}

function runIngestTransaction<T>(callback: (tx: IngestTx) => Promise<T>) {
  return prisma.$transaction(callback, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

function optionalId(value: string | undefined) {
  return value && value.length > 0 ? value : null;
}

function dateOrNull(value: string | undefined) {
  return value && value.length > 0 ? new Date(value) : null;
}

function optionalDateString(value: string | undefined) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Geçerli tarih girin");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("Geçerli tarih girin");
  }
  return value;
}

function requiredTrimmed(value: string | undefined, message: string) {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    throw new Error(message);
  }
  return trimmed;
}

function requiredId(value: string | undefined, message: string) {
  return requiredTrimmed(value, message);
}

function optionalAmount(value: string | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error("Geçerli tutar girin");
  }
  return trimmed;
}

function monthPeriod(date: Date) {
  return date.toISOString().slice(0, 7);
}

function buildSuggestionPayload(parsed: ReturnType<typeof suggestionEditSchema.parse>) {
  if (parsed.type === "PROCESS_ITEM") {
    return {
      categoryId: requiredId(parsed.categoryId, "Kategori zorunludur"),
      statusId: requiredId(parsed.statusId, "Durum zorunludur"),
      title: requiredTrimmed(parsed.title, "Başlık zorunludur"),
      description: parsed.description ?? null,
      dueDate: optionalDateString(parsed.dueDate),
      appliedDate: optionalDateString(parsed.appliedDate),
      expectedDate: optionalDateString(parsed.expectedDate),
    };
  }

  return {
    programName: requiredTrimmed(parsed.programName, "Program adı zorunludur"),
    approvalStatus: parsed.approvalStatus ?? EarningApprovalStatus.DEGERLENDIRMEDE,
    amount: optionalAmount(parsed.amount),
    currency: parsed.currency,
    description: parsed.description ?? null,
  };
}

async function loadSuggestion(tx: IngestTx, suggestionId: string) {
  return tx.suggestion.findUniqueOrThrow({ where: { id: suggestionId }, include: { ingestedEmail: { select: { id: true, receivedAt: true } } } });
}

async function createReportVersion(tx: IngestTx, customerId: string, period: string, reportDate: Date) {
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
  return report;
}

async function resolveWritableReport(tx: IngestTx, suggestion: LoadedSuggestion, customerId: string) {
  const receivedAt = suggestion.ingestedEmail.receivedAt;
  if (suggestion.targetReportId) {
    const selectedReport = await tx.report.findUniqueOrThrow({ where: { id: suggestion.targetReportId } });
    if (selectedReport.customerId !== customerId) {
      throw new Error("Seçilen rapor müşteriyle eşleşmiyor");
    }
    if (!selectedReport.finalizedAt) return selectedReport;
    return createReportVersion(tx, selectedReport.customerId, selectedReport.period, receivedAt);
  }

  const period = monthPeriod(receivedAt);
  const primaryReport = await tx.report.findFirst({ where: { customerId, period, isPrimary: true, finalizedAt: null } });
  if (primaryReport) return primaryReport;
  return createReportVersion(tx, customerId, period, receivedAt);
}

function processPayload(payload: Prisma.JsonValue) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Geçersiz süreç önerisi");
  }
  const value = payload as Record<string, unknown>;
  return {
    categoryId: typeof value.categoryId === "string" ? value.categoryId : "",
    statusId: typeof value.statusId === "string" ? value.statusId : "",
    title: typeof value.title === "string" ? value.title : "",
    description: typeof value.description === "string" ? value.description : null,
    dueDate: typeof value.dueDate === "string" ? dateOrNull(value.dueDate) : null,
    appliedDate: typeof value.appliedDate === "string" ? dateOrNull(value.appliedDate) : null,
    expectedDate: typeof value.expectedDate === "string" ? dateOrNull(value.expectedDate) : null,
  };
}

function earningPayload(payload: Prisma.JsonValue) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Geçersiz kazanç önerisi");
  }
  const value = payload as Record<string, unknown>;
  const approvalStatus = typeof value.approvalStatus === "string" && value.approvalStatus in EarningApprovalStatus ? value.approvalStatus as EarningApprovalStatus : EarningApprovalStatus.DEGERLENDIRMEDE;
  return {
    programName: typeof value.programName === "string" ? value.programName : "",
    approvalStatus,
    amount: typeof value.amount === "string" && value.amount.length > 0 ? value.amount : null,
    currency: typeof value.currency === "string" && value.currency.length > 0 ? value.currency : "TRY",
    description: typeof value.description === "string" ? value.description : null,
  };
}

function assertActionable(suggestion: LoadedSuggestion) {
  if (suggestion.status !== "PENDING" && suggestion.status !== "EDITED") {
    throw new Error("Öneri artık aksiyon beklemiyor");
  }
}

export async function updateSuggestion(formData: FormData) {
  const parsed = suggestionEditSchema.parse(Object.fromEntries(formData));
  const payload = buildSuggestionPayload(parsed);

  await runIngestTransaction(async (tx) => {
    const before = await loadSuggestion(tx, parsed.suggestionId);
    assertActionable(before);
    const suggestion = await tx.suggestion.update({
      where: { id: parsed.suggestionId },
      data: {
        type: parsed.type,
        targetCustomerId: optionalId(parsed.targetCustomerId),
        targetReportId: optionalId(parsed.targetReportId),
        payload: payload as Prisma.InputJsonObject,
        status: "EDITED",
      },
    });

    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "edit", entityType: "Suggestion", entityId: suggestion.id, beforeJson: before, afterJson: suggestion, sourceType: "UI" });
  });

  revalidatePath("/ingest");
}

export async function rejectSuggestion(suggestionId: string) {
  await runIngestTransaction(async (tx) => {
    const before = await loadSuggestion(tx, suggestionId);
    assertActionable(before);
    const suggestion = await tx.suggestion.update({ where: { id: suggestionId }, data: { status: "REJECTED", resolvedAt: new Date() } });

    await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "reject", entityType: "Suggestion", entityId: suggestion.id, beforeJson: before, afterJson: suggestion, sourceType: "UI" });
  });

  revalidatePath("/ingest");
}

async function acceptProcessSuggestion(tx: IngestTx, suggestion: LoadedSuggestion, customerId: string) {
  const report = await resolveWritableReport(tx, suggestion, customerId);
  const payload = processPayload(suggestion.payload);
  const [category, status] = await Promise.all([
    tx.processCategory.findFirst({ where: { id: payload.categoryId, deletedAt: null }, select: { id: true } }),
    tx.processStatusType.findFirst({ where: { id: payload.statusId, deletedAt: null }, select: { id: true } }),
  ]);
  if (!category || !status) {
    throw new Error("Aktif kategori/durum bulunamadı");
  }

  const lastItem = await tx.processItem.findFirst({ where: { reportId: report.id, categoryId: payload.categoryId }, orderBy: { order: "desc" } });
  const item = await tx.processItem.create({
    data: {
      reportId: report.id,
      categoryId: payload.categoryId,
      statusId: payload.statusId,
      title: payload.title,
      description: payload.description,
      dueDate: payload.dueDate,
      appliedDate: payload.appliedDate,
      expectedDate: payload.expectedDate,
      source: "STUB_INGEST",
      aiSourceRef: suggestion.id,
      order: (lastItem?.order ?? 0) + 10,
    },
  });
  const updatedSuggestion = await tx.suggestion.update({
    where: { id: suggestion.id },
    data: { status: "ACCEPTED", resolvedEntityType: "ProcessItem", resolvedEntityId: item.id, resolvedAt: new Date(), targetReportId: report.id },
  });

  await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "accept", entityType: "Suggestion", entityId: suggestion.id, beforeJson: suggestion, afterJson: updatedSuggestion, sourceType: "UI" });
  await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "create", entityType: "ProcessItem", entityId: item.id, afterJson: item, sourceType: "STUB_INGEST", sourceRef: suggestion.id });

  return [`/ingest`, `/reports/${report.id}`, `/customers/${customerId}`];
}

async function acceptEarningSuggestion(tx: IngestTx, suggestion: LoadedSuggestion, customerId: string) {
  const payload = earningPayload(suggestion.payload);
  const lastEarning = await tx.earning.findFirst({ where: { customerId }, orderBy: { order: "desc" } });
  const earning = await tx.earning.create({
    data: {
      customerId,
      programName: payload.programName,
      approvalStatus: payload.approvalStatus,
      amount: payload.amount,
      currency: payload.currency,
      description: payload.description,
      source: "STUB_INGEST",
      sourceRef: suggestion.id,
      order: (lastEarning?.order ?? 0) + 10,
    },
  });
  const updatedSuggestion = await tx.suggestion.update({
    where: { id: suggestion.id },
    data: { status: "ACCEPTED", resolvedEntityType: "Earning", resolvedEntityId: earning.id, resolvedAt: new Date() },
  });

  await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "accept", entityType: "Suggestion", entityId: suggestion.id, beforeJson: suggestion, afterJson: updatedSuggestion, sourceType: "UI" });
  await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "create", entityType: "Earning", entityId: earning.id, afterJson: earning, sourceType: "STUB_INGEST", sourceRef: suggestion.id });

  return [`/ingest`, `/customers/${customerId}`];
}

export async function acceptSuggestion(suggestionId: string) {
  const paths = await runIngestTransaction(async (tx) => {
    const suggestion = await loadSuggestion(tx, suggestionId);
    assertActionable(suggestion);

    if (!suggestion.targetCustomerId) {
      throw new Error("Önce müşteri seçimi yapılmalıdır");
    }

    if (suggestion.type === "PROCESS_ITEM") {
      return acceptProcessSuggestion(tx, suggestion, suggestion.targetCustomerId);
    }

    return acceptEarningSuggestion(tx, suggestion, suggestion.targetCustomerId);
  });

  for (const path of paths) {
    revalidatePath(path);
  }
}

function suggestionIdFromForm(formData: FormData) {
  const suggestionId = formData.get("suggestionId");
  if (typeof suggestionId !== "string" || suggestionId.length === 0) {
    throw new Error("Suggestion id is required");
  }
  return suggestionId;
}

export async function acceptSuggestionFromForm(formData: FormData) {
  return acceptSuggestion(suggestionIdFromForm(formData));
}

export async function rejectSuggestionFromForm(formData: FormData) {
  return rejectSuggestion(suggestionIdFromForm(formData));
}
