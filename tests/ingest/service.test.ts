import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ingestEmailPayload } from "@/features/ingest/service";
import { prisma } from "@/lib/db/client";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    ingestedEmail: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    suggestion: { create: vi.fn(), findMany: vi.fn() },
    document: { createMany: vi.fn() },
    customer: { findMany: vi.fn() },
    processCategory: { findMany: vi.fn() },
    processStatusType: { findMany: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const ingestedEmailCreate = vi.mocked(prisma.ingestedEmail.create);
const ingestedEmailFindUnique = vi.mocked(prisma.ingestedEmail.findUnique);
const ingestedEmailUpdate = vi.mocked(prisma.ingestedEmail.update);
const suggestionCreate = vi.mocked(prisma.suggestion.create);
const documentCreateMany = vi.mocked(prisma.document.createMany);
const customerFindMany = vi.mocked(prisma.customer.findMany);
const processCategoryFindMany = vi.mocked(prisma.processCategory.findMany);
const processStatusTypeFindMany = vi.mocked(prisma.processStatusType.findMany);
const auditLogCreate = vi.mocked(prisma.auditLog.create);
const transaction = vi.mocked(prisma.$transaction);

function tx() {
  return {
    ingestedEmail: { create: ingestedEmailCreate, findUnique: ingestedEmailFindUnique, update: ingestedEmailUpdate },
    suggestion: { create: suggestionCreate },
    document: { createMany: documentCreateMany },
    customer: { findMany: customerFindMany },
    processCategory: { findMany: processCategoryFindMany },
    processStatusType: { findMany: processStatusTypeFindMany },
    auditLog: { create: auditLogCreate },
  };
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    providerMessageId: "msg_1",
    from: "tesvik@abc.com.tr",
    subject: "KOSGEB başvuru sonucu onaylandı",
    bodyText: "ABC Teknoloji için KOSGEB başvurusu onaylandı. Tutar 500000 TL.",
    receivedAt: "2026-05-21T09:00:00.000Z",
    attachments: [{ filename: "karar.pdf", contentType: "application/pdf", sizeBytes: 12345 }],
    providerPayload: { source: "local-test" },
    ...overrides,
  };
}

describe("ingestEmailPayload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transaction.mockImplementation(async (callback) => callback(tx() as never) as never);
    customerFindMany.mockResolvedValue([{ id: "customer_abc", companyName: "ABC Teknoloji A.Ş.", email: "ahmet@abc.com.tr", matchingHints: { emailDomains: ["@abc.com.tr"], aliases: ["ABC"] } }] as never);
    processCategoryFindMany.mockResolvedValue([{ id: "cat_kosgeb", key: "KOSGEB", label: "KOSGEB", order: 1 }] as never);
    processStatusTypeFindMany.mockResolvedValue([{ id: "status_onay", key: "ONAYLANDI", label: "Onaylandı", color: "green", order: 1 }] as never);
  });

  it("stores raw email, attachment metadata, suggestions, and audit entries", async () => {
    ingestedEmailFindUnique.mockResolvedValue(null as never);
    ingestedEmailCreate.mockResolvedValue({ id: "email_1" } as never);
    suggestionCreate.mockResolvedValueOnce({ id: "suggestion_process" } as never).mockResolvedValueOnce({ id: "suggestion_earning" } as never);
    ingestedEmailUpdate.mockResolvedValue({ id: "email_1", processingStatus: "PARSED" } as never);

    const result = await ingestEmailPayload(validPayload());

    expect(result).toMatchObject({ status: "parsed", emailId: "email_1", suggestionCount: 2 });
    expect(ingestedEmailCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ rawFromAddress: "tesvik@abc.com.tr", processingStatus: "QUEUED" }) });
    expect(documentCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({ ingestedEmailId: "email_1", sourceType: "STUB_INGEST", storageRef: "ingested-email:email_1:0:karar.pdf" })] });
    expect(suggestionCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ ingestedEmailId: "email_1", status: "PENDING" }) });
    expect(auditLogCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ entityType: "IngestedEmail", action: "create", sourceType: "STUB_INGEST" }) });
  });

  it("returns existing ingest result for duplicate provider message id", async () => {
    ingestedEmailFindUnique.mockResolvedValue({ id: "email_existing", providerMessageId: "msg_1", suggestions: [{ id: "s1" }] } as never);

    const result = await ingestEmailPayload(validPayload());

    expect(result).toEqual({ status: "duplicate", emailId: "email_existing", suggestionCount: 1 });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("returns duplicate when concurrent create hits provider message unique constraint", async () => {
    ingestedEmailFindUnique
      .mockResolvedValueOnce(null as never)
      .mockResolvedValueOnce({ id: "email_existing", suggestions: [{ id: "s1" }, { id: "s2" }] } as never);
    transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }));

    const result = await ingestEmailPayload(validPayload());

    expect(result).toEqual({ status: "duplicate", emailId: "email_existing", suggestionCount: 2 });
  });

  it("normalizes null provider payload to Prisma JsonNull", async () => {
    ingestedEmailFindUnique.mockResolvedValue(null as never);
    ingestedEmailCreate.mockResolvedValue({ id: "email_1" } as never);
    suggestionCreate.mockResolvedValueOnce({ id: "suggestion_process" } as never).mockResolvedValueOnce({ id: "suggestion_earning" } as never);
    ingestedEmailUpdate.mockResolvedValue({ id: "email_1", processingStatus: "PARSED" } as never);

    await ingestEmailPayload(validPayload({ providerPayload: null }));

    expect(ingestedEmailCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ providerPayload: Prisma.JsonNull }) });
  });

  it("rejects non-json provider payload before opening a transaction", async () => {
    await expect(ingestEmailPayload(validPayload({ providerPayload: () => null }))).rejects.toThrow();

    expect(transaction).not.toHaveBeenCalled();
  });

  it("marks email failed when parser cannot create suggestions", async () => {
    ingestedEmailFindUnique.mockResolvedValue(null as never);
    ingestedEmailCreate.mockResolvedValue({ id: "email_failed" } as never);
    processCategoryFindMany.mockResolvedValue([] as never);
    processStatusTypeFindMany.mockResolvedValue([] as never);
    ingestedEmailUpdate.mockResolvedValue({ id: "email_failed", processingStatus: "FAILED" } as never);

    const result = await ingestEmailPayload(validPayload({ subject: "...", bodyText: "!!!", attachments: [] }));

    expect(result).toMatchObject({ status: "failed", emailId: "email_failed", suggestionCount: 0 });
    expect(ingestedEmailUpdate).toHaveBeenCalledWith({ where: { id: "email_failed" }, data: expect.objectContaining({ processingStatus: "FAILED", errorMessage: "Mail içeriğinden öneri üretilemedi" }) });
  });
});
