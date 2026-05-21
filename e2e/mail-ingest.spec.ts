import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
let providerMessageId = "";

test.afterEach(async () => {
  if (!providerMessageId) return;
  const email = await prisma.ingestedEmail.findUnique({
    where: { providerMessageId },
    include: { suggestions: true },
  });
  if (!email) return;
  const suggestionIds = email.suggestions.map((suggestion) => suggestion.id);
  const [processItems, earnings] = await Promise.all([
    prisma.processItem.findMany({ where: { aiSourceRef: { in: suggestionIds } }, select: { id: true } }),
    prisma.earning.findMany({ where: { sourceRef: { in: suggestionIds } }, select: { id: true } }),
  ]);
  const entityIds = [
    email.id,
    ...suggestionIds,
    ...processItems.map((item) => item.id),
    ...earnings.map((earning) => earning.id),
  ];
  await prisma.auditLog.deleteMany({
    where: {
      OR: [
        { sourceRef: { in: [email.id, ...suggestionIds] } },
        { entityId: { in: entityIds } },
      ],
    },
  });
  await prisma.processItem.deleteMany({ where: { aiSourceRef: { in: suggestionIds } } });
  await prisma.earning.deleteMany({ where: { sourceRef: { in: suggestionIds } } });
  await prisma.suggestion.deleteMany({ where: { ingestedEmailId: email.id } });
  await prisma.document.deleteMany({ where: { ingestedEmailId: email.id } });
  await prisma.ingestedEmail.delete({ where: { id: email.id } });
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("mail ingest webhook creates an approvable report row", async ({ page, request }) => {
  providerMessageId = `e2e-mail-ingest-${Date.now()}`;

  const response = await request.post("/api/ingest/email", {
    data: {
      providerMessageId,
      from: "tesvik@abc.com.tr",
      subject: "KOSGEB e2e onay bildirimi",
      bodyText: "ABC Teknoloji için KOSGEB başvurusu onaylandı.",
      receivedAt: "2026-05-21T09:00:00.000Z",
      providerPayload: { source: "playwright" },
    },
  });

  expect(response.ok()).toBeTruthy();
  const result = await response.json() as { emailId: string };
  const email = await prisma.ingestedEmail.findUnique({
    where: { id: result.emailId },
    include: { suggestions: true },
  });
  expect(email).not.toBeNull();
  const suggestionIds = email!.suggestions.map((suggestion) => suggestion.id);
  expect(suggestionIds.length).toBeGreaterThan(0);

  await page.goto("/ingest");
  await expect(page.getByRole("heading", { name: "Mail Ingest" })).toBeVisible();
  const card = page.locator("article", { hasText: "KOSGEB e2e onay bildirimi" }).first();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Onayla" }).click();

  const itemQuery = {
    where: { aiSourceRef: { in: suggestionIds }, title: "KOSGEB e2e onay bildirimi" },
    include: { report: true },
  };
  await expect.poll(() => prisma.processItem.findFirst(itemQuery)).not.toBeNull();
  const item = await prisma.processItem.findFirst(itemQuery);
  expect(item).not.toBeNull();

  await page.goto(`/reports/${item!.reportId}?categoryId=${item!.categoryId}`);
  await expect(page.getByText("KOSGEB e2e onay bildirimi")).toBeVisible();
  await expect(page.getByText("Mail Stub").first()).toBeVisible();
});
