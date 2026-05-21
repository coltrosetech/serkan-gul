import { Prisma } from "@prisma/client";
import { buildAuditPayload } from "@/lib/audit/audit";
import { prisma } from "@/lib/db/client";
import { parseIngestedEmail } from "@/features/ingest/parser";
import { emailIngestPayloadSchema } from "@/features/ingest/validation";

export type IngestEmailResult = { status: "parsed" | "failed" | "duplicate"; emailId: string; suggestionCount: number };

export async function ingestEmailPayload(input: unknown): Promise<IngestEmailResult> {
  const payload = emailIngestPayloadSchema.parse(input);

  if (payload.providerMessageId) {
    const existing = await prisma.ingestedEmail.findUnique({
      where: { providerMessageId: payload.providerMessageId },
      include: { suggestions: { select: { id: true } } },
    });
    if (existing) return { status: "duplicate", emailId: existing.id, suggestionCount: existing.suggestions.length };
  }

  try {
    return await prisma.$transaction(async (tx) => {
    const email = await tx.ingestedEmail.create({
      data: {
        providerMessageId: payload.providerMessageId ?? null,
        rawFromAddress: payload.from,
        rawSubject: payload.subject,
        rawBodyText: payload.bodyText,
        rawBodyHtml: payload.bodyHtml ?? null,
        receivedAt: payload.receivedAt,
        providerPayload: payload.providerPayload === undefined || payload.providerPayload === null ? Prisma.JsonNull : (payload.providerPayload as Prisma.InputJsonValue),
        processingStatus: "QUEUED",
      },
    });

    await tx.auditLog.create({
      data: buildAuditPayload({
        actorType: "USER",
        actorId: null,
        action: "create",
        entityType: "IngestedEmail",
        entityId: email.id,
        afterJson: email,
        sourceType: "STUB_INGEST",
      }),
    });

    const [customers, categories, statuses] = await Promise.all([
      tx.customer.findMany({ where: { archivedAt: null }, select: { id: true, companyName: true, email: true, matchingHints: true } }),
      tx.processCategory.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" } }),
      tx.processStatusType.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" } }),
    ]);

    const parserResult = parseIngestedEmail({ ...payload, customers, categories, statuses });

    if (payload.attachments.length > 0) {
      await tx.document.createMany({
        data: payload.attachments.map((attachment, index) => ({
          customerId: parserResult.parsedCustomerId,
          reportId: null,
          ingestedEmailId: email.id,
          filename: attachment.filename,
          contentType: attachment.contentType,
          sizeBytes: attachment.sizeBytes,
          storageRef: `ingested-email:${email.id}:${index}:${attachment.filename}`,
          sourceType: "STUB_INGEST",
        })),
      });
    }

    for (const suggestion of parserResult.suggestions) {
      const createdSuggestion = await tx.suggestion.create({
        data: {
          type: suggestion.type,
          source: "INGESTED_EMAIL",
          ingestedEmailId: email.id,
          payload: suggestion.payload as Prisma.InputJsonObject,
          confidenceScores: suggestion.confidenceScores as Prisma.InputJsonObject,
          targetCustomerId: suggestion.targetCustomerId,
          targetReportId: suggestion.targetReportId,
          status: "PENDING",
        },
      });
      await tx.auditLog.create({
        data: buildAuditPayload({
          actorType: "USER",
          actorId: null,
          action: "create",
          entityType: "Suggestion",
          entityId: createdSuggestion.id,
          afterJson: createdSuggestion,
          sourceType: "STUB_INGEST",
          sourceRef: email.id,
        }),
      });
    }

    const status = parserResult.suggestions.length > 0 ? "PARSED" : "FAILED";
    await tx.ingestedEmail.update({
      where: { id: email.id },
      data: {
        processingStatus: status,
        parsedCustomerId: parserResult.parsedCustomerId,
        confidenceScores: parserResult.confidenceScores as Prisma.InputJsonObject,
        errorMessage: parserResult.errorMessage ?? null,
      },
    });

    return { status: status === "PARSED" ? "parsed" : "failed", emailId: email.id, suggestionCount: parserResult.suggestions.length };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (payload.providerMessageId && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.ingestedEmail.findUnique({
        where: { providerMessageId: payload.providerMessageId },
        include: { suggestions: { select: { id: true } } },
      });
      if (existing) return { status: "duplicate", emailId: existing.id, suggestionCount: existing.suggestions.length };
    }
    throw error;
  }
}
