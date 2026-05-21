# Mail Ingest Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local/test mail ingest pipeline that stores raw mail, creates deterministic suggestions, lets Serkan correct/accept/reject them, and writes accepted suggestions into reports or customer earnings with audit history.

**Architecture:** Add Prisma ingest models and focused feature files under `features/ingest/`. The webhook route delegates to a transaction-safe service, the parser is pure and deterministic, and server actions handle suggestion lifecycle plus target report resolution. The UI is a server-rendered `/ingest` inbox using existing `Panel`, `Badge`, and `Button` components.

**Tech Stack:** Next.js App Router, TypeScript, Prisma/PostgreSQL, Zod, Vitest, React Testing Library, Playwright.

**Repository Note:** The current workspace is not a git repository, and project instructions say not to commit unless explicitly requested. Treat each task's checkpoint as a verification boundary instead of a commit.

---

## File Structure

- Modify: `prisma/schema.prisma` for ingest enums, models, relations, `Document.ingestedEmailId`, and `Earning.source/sourceRef`.
- Create: `prisma/migrations/20260521090000_mail_ingest_foundation/migration.sql` with deterministic SQL for the schema changes.
- Modify: `prisma/seed.ts` so existing seeded earnings include `source: SourceType.MANUAL` after the schema change.
- Create: `features/ingest/validation.ts` for webhook and suggestion edit schemas.
- Create: `features/ingest/parser.ts` for pure deterministic parsing.
- Create: `features/ingest/service.ts` for webhook ingest orchestration and transactions.
- Create: `features/ingest/actions.ts` for suggestion edit/reject/accept server actions.
- Create: `features/ingest/ingest-dashboard.tsx` for the `/ingest` UI.
- Create: `app/api/ingest/email/route.ts` for `POST /api/ingest/email`.
- Create: `app/ingest/page.tsx` for the inbox route.
- Modify: `components/app-shell.tsx` to add `Mail Ingest` navigation.
- Modify: `app/page.tsx` and `features/dashboard/dashboard-summary.tsx` to expose pending suggestion and today's mail counts.
- Leave: `features/customers/earnings-actions.ts`; Prisma defaults keep existing manual earning behavior.
- Modify: `tests/customers/earnings-actions.test.ts` fixtures to include new `source/sourceRef` fields.
- Create: `tests/ingest/schema-shape.test.ts`.
- Create: `tests/ingest/parser.test.ts`.
- Create: `tests/ingest/service.test.ts`.
- Create: `tests/ingest/route.test.ts`.
- Create: `tests/ingest/actions.test.ts`.
- Create: `tests/ingest/ingest-dashboard.test.tsx`.
- Create: `e2e/mail-ingest.spec.ts` to keep the existing report smoke stable.

---

### Task 1: Prisma Schema And Migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260521090000_mail_ingest_foundation/migration.sql`
- Modify: `prisma/seed.ts`
- Modify: `tests/customers/earnings-actions.test.ts`
- Create: `tests/ingest/schema-shape.test.ts`

- [ ] **Step 1: Write the failing schema shape test**

Create `tests/ingest/schema-shape.test.ts`:

```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const schema = readFileSync("prisma/schema.prisma", "utf8");

describe("mail ingest schema", () => {
  it("defines raw email and suggestion persistence", () => {
    expect(schema).toContain("enum IngestedEmailStatus");
    expect(schema).toContain("model IngestedEmail");
    expect(schema).toContain("model Suggestion");
    expect(schema).toContain("providerMessageId String? @unique");
    expect(schema).toContain("resolvedEntityType String?");
    expect(schema).toContain("resolvedEntityId   String?");
  });

  it("links attachment stubs and earnings back to ingest suggestions", () => {
    expect(schema).toContain("ingestedEmailId String?");
    expect(schema).toContain("sourceRef         String?");
    expect(schema).toContain("source            SourceType @default(MANUAL)");
  });
});
```

- [ ] **Step 2: Run the schema shape test and verify it fails**

Run: `npm test -- tests/ingest/schema-shape.test.ts`

Expected: FAIL with missing `IngestedEmailStatus`, `IngestedEmail`, or `Suggestion` text.

- [ ] **Step 3: Modify `prisma/schema.prisma`**

Add these enums after `EarningApprovalStatus`:

```prisma
enum IngestedEmailStatus {
  QUEUED
  PARSED
  FAILED
}

enum SuggestionType {
  PROCESS_ITEM
  EARNING
}

enum SuggestionSource {
  INGESTED_EMAIL
}

enum SuggestionStatus {
  PENDING
  ACCEPTED
  REJECTED
  EDITED
}
```

Add relations to `Customer`:

```prisma
  ingestedEmails IngestedEmail[]
  suggestions    Suggestion[]
```

Add relation to `Report`:

```prisma
  suggestions Suggestion[]
```

Modify `Earning` by adding these fields after `order`:

```prisma
  source            SourceType @default(MANUAL)
  sourceRef         String?
```

Modify `Document` by adding this nullable relation field set before `uploadedAt`:

```prisma
  ingestedEmailId String?
```

Modify `Document` relations:

```prisma
  customer      Customer?      @relation(fields: [customerId], references: [id], onDelete: SetNull)
  report        Report?        @relation(fields: [reportId], references: [id], onDelete: SetNull)
  ingestedEmail IngestedEmail? @relation(fields: [ingestedEmailId], references: [id], onDelete: SetNull)

  @@index([ingestedEmailId])
```

Add these models after `Document`:

```prisma
model IngestedEmail {
  id                String              @id @default(cuid())
  providerMessageId String?             @unique
  rawFromAddress    String
  rawSubject        String
  rawBodyText       String
  rawBodyHtml       String?
  receivedAt        DateTime
  providerPayload   Json?
  processingStatus  IngestedEmailStatus @default(QUEUED)
  parsedCustomerId  String?
  confidenceScores  Json?
  errorMessage      String?
  createdAt         DateTime            @default(now())
  updatedAt         DateTime            @updatedAt

  parsedCustomer Customer?    @relation(fields: [parsedCustomerId], references: [id], onDelete: SetNull)
  suggestions    Suggestion[]
  documents      Document[]

  @@index([processingStatus])
  @@index([receivedAt])
  @@index([parsedCustomerId])
}

model Suggestion {
  id                 String           @id @default(cuid())
  type               SuggestionType
  source             SuggestionSource @default(INGESTED_EMAIL)
  ingestedEmailId    String
  payload            Json
  confidenceScores   Json?
  targetCustomerId   String?
  targetReportId     String?
  status             SuggestionStatus @default(PENDING)
  resolvedEntityType String?
  resolvedEntityId   String?
  createdAt          DateTime         @default(now())
  updatedAt          DateTime         @updatedAt
  resolvedAt         DateTime?

  ingestedEmail  IngestedEmail @relation(fields: [ingestedEmailId], references: [id], onDelete: Cascade)
  targetCustomer Customer?     @relation(fields: [targetCustomerId], references: [id], onDelete: SetNull)
  targetReport   Report?       @relation(fields: [targetReportId], references: [id], onDelete: SetNull)

  @@index([status])
  @@index([createdAt])
  @@index([ingestedEmailId])
  @@index([targetCustomerId])
}
```

- [ ] **Step 4: Add the SQL migration**

Create `prisma/migrations/20260521090000_mail_ingest_foundation/migration.sql`:

```sql
CREATE TYPE "IngestedEmailStatus" AS ENUM ('QUEUED', 'PARSED', 'FAILED');
CREATE TYPE "SuggestionType" AS ENUM ('PROCESS_ITEM', 'EARNING');
CREATE TYPE "SuggestionSource" AS ENUM ('INGESTED_EMAIL');
CREATE TYPE "SuggestionStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'EDITED');

ALTER TABLE "Earning" ADD COLUMN "source" "SourceType" NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "Earning" ADD COLUMN "sourceRef" TEXT;

ALTER TABLE "Document" ADD COLUMN "ingestedEmailId" TEXT;

CREATE TABLE "IngestedEmail" (
  "id" TEXT NOT NULL,
  "providerMessageId" TEXT,
  "rawFromAddress" TEXT NOT NULL,
  "rawSubject" TEXT NOT NULL,
  "rawBodyText" TEXT NOT NULL,
  "rawBodyHtml" TEXT,
  "receivedAt" TIMESTAMP(3) NOT NULL,
  "providerPayload" JSONB,
  "processingStatus" "IngestedEmailStatus" NOT NULL DEFAULT 'QUEUED',
  "parsedCustomerId" TEXT,
  "confidenceScores" JSONB,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "IngestedEmail_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Suggestion" (
  "id" TEXT NOT NULL,
  "type" "SuggestionType" NOT NULL,
  "source" "SuggestionSource" NOT NULL DEFAULT 'INGESTED_EMAIL',
  "ingestedEmailId" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "confidenceScores" JSONB,
  "targetCustomerId" TEXT,
  "targetReportId" TEXT,
  "status" "SuggestionStatus" NOT NULL DEFAULT 'PENDING',
  "resolvedEntityType" TEXT,
  "resolvedEntityId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "resolvedAt" TIMESTAMP(3),
  CONSTRAINT "Suggestion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "IngestedEmail_providerMessageId_key" ON "IngestedEmail"("providerMessageId");
CREATE INDEX "IngestedEmail_processingStatus_idx" ON "IngestedEmail"("processingStatus");
CREATE INDEX "IngestedEmail_receivedAt_idx" ON "IngestedEmail"("receivedAt");
CREATE INDEX "IngestedEmail_parsedCustomerId_idx" ON "IngestedEmail"("parsedCustomerId");
CREATE INDEX "Suggestion_status_idx" ON "Suggestion"("status");
CREATE INDEX "Suggestion_createdAt_idx" ON "Suggestion"("createdAt");
CREATE INDEX "Suggestion_ingestedEmailId_idx" ON "Suggestion"("ingestedEmailId");
CREATE INDEX "Suggestion_targetCustomerId_idx" ON "Suggestion"("targetCustomerId");
CREATE INDEX "Document_ingestedEmailId_idx" ON "Document"("ingestedEmailId");

ALTER TABLE "IngestedEmail" ADD CONSTRAINT "IngestedEmail_parsedCustomerId_fkey" FOREIGN KEY ("parsedCustomerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Suggestion" ADD CONSTRAINT "Suggestion_ingestedEmailId_fkey" FOREIGN KEY ("ingestedEmailId") REFERENCES "IngestedEmail"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Suggestion" ADD CONSTRAINT "Suggestion_targetCustomerId_fkey" FOREIGN KEY ("targetCustomerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Suggestion" ADD CONSTRAINT "Suggestion_targetReportId_fkey" FOREIGN KEY ("targetReportId") REFERENCES "Report"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_ingestedEmailId_fkey" FOREIGN KEY ("ingestedEmailId") REFERENCES "IngestedEmail"("id") ON DELETE SET NULL ON UPDATE CASCADE;
```

- [ ] **Step 5: Update seed and earning test fixtures**

In `prisma/seed.ts`, add `source: SourceType.MANUAL` to both seeded `earning.createMany` rows.

In `tests/customers/earnings-actions.test.ts`, update `earningFixture`:

```ts
    source: "MANUAL",
    sourceRef: null,
```

Add those fields before `createdAt` in the fixture object.

- [ ] **Step 6: Validate schema and generated client**

Run: `npx prisma validate`

Expected: PASS with `The schema at prisma/schema.prisma is valid`.

Run: `npx prisma generate`

Expected: PASS with Prisma Client generated.

Run: `npm test -- tests/ingest/schema-shape.test.ts tests/customers/earnings-actions.test.ts`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

---

### Task 2: Webhook Validation And Deterministic Parser

**Files:**
- Create: `features/ingest/validation.ts`
- Create: `features/ingest/parser.ts`
- Create: `tests/ingest/parser.test.ts`

- [ ] **Step 1: Write parser and payload validation tests**

Create `tests/ingest/parser.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { emailIngestPayloadSchema } from "@/features/ingest/validation";
import { parseIngestedEmail } from "@/features/ingest/parser";

const customers = [
  {
    id: "customer_abc",
    companyName: "ABC Teknoloji A.Ş.",
    email: "ahmet@abc.com.tr",
    matchingHints: { emailDomains: ["@abc.com.tr"], aliases: ["ABC", "ABC Teknoloji"] },
  },
];

const categories = [
  { id: "cat_genel", key: "GENEL", label: "Genel", order: 0 },
  { id: "cat_kosgeb", key: "KOSGEB", label: "KOSGEB", order: 1 },
];

const statuses = [
  { id: "status_onay", key: "ONAYLANDI", label: "Onaylandı", color: "green", order: 0 },
  { id: "status_deger", key: "DEGERLENDIRMEDE", label: "Değerlendirmede", color: "amber", order: 1 },
];

describe("email ingest validation", () => {
  it("defaults receivedAt to server time when missing", () => {
    const parsed = emailIngestPayloadSchema.parse({
      from: "tesvik@abc.com.tr",
      subject: "KOSGEB başvuru sonucu onaylandı",
      bodyText: "ABC Teknoloji için KOSGEB başvurusu onaylandı.",
    });

    expect(parsed.receivedAt).toBeInstanceOf(Date);
  });

  it("rejects attachment metadata without size", () => {
    expect(() => emailIngestPayloadSchema.parse({
      from: "tesvik@abc.com.tr",
      subject: "Belge",
      bodyText: "Dosya ektedir",
      attachments: [{ filename: "karar.pdf", contentType: "application/pdf" }],
    })).toThrow();
  });
});

describe("parseIngestedEmail", () => {
  it("matches customer by domain and creates process and earning suggestions", () => {
    const result = parseIngestedEmail({
      from: "tesvik@abc.com.tr",
      subject: "KOSGEB başvuru sonucu onaylandı",
      bodyText: "ABC Teknoloji için KOSGEB başvurusu onaylandı. Tutar 500.000 TL.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses,
    });

    expect(result.parsedCustomerId).toBe("customer_abc");
    expect(result.suggestions).toHaveLength(2);
    expect(result.suggestions[0]).toMatchObject({ type: "PROCESS_ITEM", targetCustomerId: "customer_abc" });
    expect(result.suggestions[0].payload).toMatchObject({ categoryId: "cat_kosgeb", statusId: "status_onay", title: "KOSGEB başvuru sonucu onaylandı" });
    expect(result.suggestions[1]).toMatchObject({ type: "EARNING" });
    expect(result.suggestions[1].payload).toMatchObject({ programName: "KOSGEB başvuru sonucu onaylandı", amount: "500000", currency: "TRY" });
  });

  it("creates an unmatched pending process suggestion when customer is unknown", () => {
    const result = parseIngestedEmail({
      from: "info@unknown.test",
      subject: "Başvuru değerlendirme aşamasında",
      bodyText: "KOSGEB başvuru değerlendirme aşamasında.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses,
    });

    expect(result.parsedCustomerId).toBeNull();
    expect(result.confidenceScores.customer).toBe(0.2);
    expect(result.suggestions[0]).toMatchObject({ type: "PROCESS_ITEM", targetCustomerId: null });
  });

  it("falls back to first active category and status with low confidence", () => {
    const result = parseIngestedEmail({
      from: "tesvik@abc.com.tr",
      subject: "Yeni bilgi alındı",
      bodyText: "ABC Teknoloji için yeni bilgi alındı.",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses,
    });

    expect(result.suggestions[0].payload).toMatchObject({ categoryId: "cat_genel", statusId: "status_onay" });
    expect(result.suggestions[0].confidenceScores).toMatchObject({ category: 0.35, status: 0.35 });
  });

  it("fails when no meaningful suggestion can be produced", () => {
    const result = parseIngestedEmail({
      from: "x@y.test",
      subject: "...",
      bodyText: "!!!",
      receivedAt: new Date("2026-05-21T09:00:00.000Z"),
      customers,
      categories,
      statuses,
    });

    expect(result.suggestions).toEqual([]);
    expect(result.errorMessage).toBe("Mail içeriğinden öneri üretilemedi");
  });
});
```

- [ ] **Step 2: Run parser tests and verify they fail**

Run: `npm test -- tests/ingest/parser.test.ts`

Expected: FAIL because `features/ingest/validation.ts` and `features/ingest/parser.ts` do not exist.

- [ ] **Step 3: Add webhook validation schema**

Create `features/ingest/validation.ts`:

```ts
import { z } from "zod";

const attachmentSchema = z.object({
  filename: z.string().trim().min(1),
  contentType: z.string().trim().min(1),
  sizeBytes: z.coerce.number().int().nonnegative(),
});

export const emailIngestPayloadSchema = z.object({
  providerMessageId: z.string().trim().min(1).optional(),
  from: z.string().trim().min(1),
  subject: z.string().trim().min(1),
  bodyText: z.string().trim().min(1),
  bodyHtml: z.string().optional(),
  receivedAt: z.preprocess((value) => value ?? new Date(), z.coerce.date()),
  attachments: z.array(attachmentSchema).default([]),
  providerPayload: z.unknown().optional(),
});

export type EmailIngestPayload = z.infer<typeof emailIngestPayloadSchema>;

export const suggestionEditSchema = z.object({
  suggestionId: z.string().min(1),
  type: z.enum(["PROCESS_ITEM", "EARNING"]),
  targetCustomerId: z.string().min(1).optional().or(z.literal("")),
  targetReportId: z.string().min(1).optional().or(z.literal("")),
  categoryId: z.string().optional(),
  statusId: z.string().optional(),
  title: z.string().trim().optional(),
  description: z.string().trim().optional(),
  dueDate: z.string().optional(),
  appliedDate: z.string().optional(),
  expectedDate: z.string().optional(),
  programName: z.string().trim().optional(),
  approvalStatus: z.enum(["ONAYLANDI", "DEGERLENDIRMEDE", "BEKLEMEDE", "REDDEDILDI", "KAPSAM_DISI", "IPTAL"]).optional(),
  amount: z.string().optional(),
  currency: z.string().default("TRY"),
});
```

- [ ] **Step 4: Add parser implementation**

Create `features/ingest/parser.ts` with these exports and helpers:

```ts
import type { EmailIngestPayload } from "@/features/ingest/validation";

type ParserCustomer = { id: string; companyName: string; email: string | null; matchingHints: unknown };
type ParserCategory = { id: string; key: string; label: string; order: number };
type ParserStatus = { id: string; key: string; label: string; color: string; order: number };

type ParserSuggestion = {
  type: "PROCESS_ITEM" | "EARNING";
  payload: Record<string, unknown>;
  confidenceScores: Record<string, number>;
  targetCustomerId: string | null;
  targetReportId: string | null;
};

export type ParserResult = {
  parsedCustomerId: string | null;
  confidenceScores: Record<string, number>;
  suggestions: ParserSuggestion[];
  errorMessage?: string;
};

export function parseIngestedEmail(input: EmailIngestPayload & { customers: ParserCustomer[]; categories: ParserCategory[]; statuses: ParserStatus[] }): ParserResult {
  const text = `${input.subject} ${input.bodyText}`;
  const normalizedText = normalize(text);
  const customerMatch = matchCustomer(input.from, normalizedText, input.customers);
  const confidenceScores = { customer: customerMatch.confidence };
  const suggestions: ParserSuggestion[] = [];
  const amount = extractAmount(text);

  const categoryMatch = matchCategory(normalizedText, input.categories);
  const statusMatch = matchStatus(normalizedText, input.statuses);

  if (hasMeaningfulText(normalizedText) && categoryMatch.category && statusMatch.status) {
    suggestions.push({
      type: "PROCESS_ITEM",
      targetCustomerId: customerMatch.customer?.id ?? null,
      targetReportId: null,
      confidenceScores: { category: categoryMatch.confidence, status: statusMatch.confidence, customer: customerMatch.confidence },
      payload: {
        title: input.subject.trim(),
        description: firstSentence(input.bodyText),
        categoryId: categoryMatch.category.id,
        statusId: statusMatch.status.id,
        dueDate: null,
        appliedDate: input.receivedAt.toISOString().slice(0, 10),
        expectedDate: null,
      },
    });
  }

  if (amount || hasEarningKeyword(normalizedText)) {
    suggestions.push({
      type: "EARNING",
      targetCustomerId: customerMatch.customer?.id ?? null,
      targetReportId: null,
      confidenceScores: { amount: amount ? 0.9 : 0.55, customer: customerMatch.confidence },
      payload: {
        programName: input.subject.trim(),
        approvalStatus: statusMatch.status?.key === "ONAYLANDI" ? "ONAYLANDI" : "DEGERLENDIRMEDE",
        amount,
        currency: "TRY",
        description: firstSentence(input.bodyText),
      },
    });
  }

  return suggestions.length > 0
    ? { parsedCustomerId: customerMatch.customer?.id ?? null, confidenceScores, suggestions }
    : { parsedCustomerId: customerMatch.customer?.id ?? null, confidenceScores, suggestions: [], errorMessage: "Mail içeriğinden öneri üretilemedi" };
}

function normalize(value: string) {
  return value.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function hasMeaningfulText(value: string) {
  return /[a-z0-9ğüşöçıİ]{3,}/i.test(value);
}

function firstSentence(value: string) {
  return value.trim().split(/[.!?]/)[0]?.trim() || value.trim();
}

function extractAmount(value: string) {
  const match = value.match(/(?:₺\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?\s*(?:TL|TRY|₺)/i);
  return match ? match[1].replace(/\./g, "") : null;
}

function hasEarningKeyword(value: string) {
  return ["hibe", "destek tutari", "onay tutari", "odeme"].some((keyword) => value.includes(keyword));
}
```

Add the remaining helper functions in the same file:

```ts
function stringListFromHints(hints: unknown, key: "emailDomains" | "aliases") {
  if (!hints || typeof hints !== "object" || !(key in hints)) return [];
  const value = (hints as Record<string, unknown>)[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function matchCustomer(from: string, normalizedText: string, customers: ParserCustomer[]) {
  const normalizedFrom = normalize(from);
  for (const customer of customers) {
    const domains = [customer.email?.split("@")[1] ? `@${customer.email.split("@")[1]}` : null, ...stringListFromHints(customer.matchingHints, "emailDomains")].filter(Boolean) as string[];
    if (domains.some((domain) => normalizedFrom.endsWith(normalize(domain)))) return { customer, confidence: 0.95 };
  }
  for (const customer of customers) {
    const aliases = [customer.companyName, ...stringListFromHints(customer.matchingHints, "aliases")];
    if (aliases.some((alias) => normalizedText.includes(normalize(alias)))) return { customer, confidence: 0.75 };
  }
  return { customer: null, confidence: 0.2 };
}

function matchCategory(normalizedText: string, categories: ParserCategory[]) {
  const sorted = [...categories].sort((a, b) => a.order - b.order);
  const keywordMap: Record<string, string[]> = {
    KOSGEB: ["kosgeb", "basvuru", "tesvik"],
    TUBITAK: ["tubitak", "tübitak", "1501", "1507"],
    TEKNOPARK: ["teknopark", "arge"],
  };
  for (const category of sorted) {
    if (normalizedText.includes(normalize(category.label))) return { category, confidence: 0.9 };
    if ((keywordMap[category.key] ?? []).some((keyword) => normalizedText.includes(normalize(keyword)))) return { category, confidence: 0.75 };
  }
  return { category: sorted[0] ?? null, confidence: sorted[0] ? 0.35 : 0 };
}

function matchStatus(normalizedText: string, statuses: ParserStatus[]) {
  const sorted = [...statuses].sort((a, b) => a.order - b.order);
  const groups = [
    { keys: ["ONAYLANDI", "TAMAMLANDI"], words: ["onay", "tamamlandi", "kabul"] },
    { keys: ["DEGERLENDIRMEDE", "DEVAM_EDIYOR"], words: ["degerlendirme", "inceleme", "devam"] },
    { keys: ["REDDEDILDI", "IPTAL"], words: ["red", "reddedildi", "iptal"] },
  ];
  for (const group of groups) {
    if (!group.words.some((word) => normalizedText.includes(word))) continue;
    const status = sorted.find((item) => group.keys.includes(item.key));
    if (status) return { status, confidence: 0.8 };
  }
  return { status: sorted[0] ?? null, confidence: sorted[0] ? 0.35 : 0 };
}
```

- [ ] **Step 5: Run parser tests**

Run: `npm test -- tests/ingest/parser.test.ts`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

---

### Task 3: Webhook Ingest Service And Route

**Files:**
- Create: `features/ingest/service.ts`
- Create: `app/api/ingest/email/route.ts`
- Create: `tests/ingest/service.test.ts`
- Create: `tests/ingest/route.test.ts`

- [ ] **Step 1: Write service tests**

Create `tests/ingest/service.test.ts` with a Prisma mock that includes `ingestedEmail`, `suggestion`, `document`, `customer`, `processCategory`, `processStatusType`, and `auditLog` methods:

```ts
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

const db = vi.mocked(prisma);

function tx() {
  return {
    ingestedEmail: db.ingestedEmail,
    suggestion: db.suggestion,
    document: db.document,
    customer: db.customer,
    processCategory: db.processCategory,
    processStatusType: db.processStatusType,
    auditLog: db.auditLog,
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
    db.$transaction.mockImplementation(async (callback) => callback(tx() as never) as never);
    db.customer.findMany.mockResolvedValue([{ id: "customer_abc", companyName: "ABC Teknoloji A.Ş.", email: "ahmet@abc.com.tr", matchingHints: { emailDomains: ["@abc.com.tr"], aliases: ["ABC"] } }] as never);
    db.processCategory.findMany.mockResolvedValue([{ id: "cat_kosgeb", key: "KOSGEB", label: "KOSGEB", order: 1 }] as never);
    db.processStatusType.findMany.mockResolvedValue([{ id: "status_onay", key: "ONAYLANDI", label: "Onaylandı", color: "green", order: 1 }] as never);
  });

  it("stores raw email, attachment metadata, suggestions, and audit entries", async () => {
    db.ingestedEmail.findUnique.mockResolvedValue(null as never);
    db.ingestedEmail.create.mockResolvedValue({ id: "email_1" } as never);
    db.suggestion.create.mockResolvedValueOnce({ id: "suggestion_process" } as never).mockResolvedValueOnce({ id: "suggestion_earning" } as never);
    db.ingestedEmail.update.mockResolvedValue({ id: "email_1", processingStatus: "PARSED" } as never);

    const result = await ingestEmailPayload(validPayload());

    expect(result).toMatchObject({ status: "parsed", emailId: "email_1", suggestionCount: 2 });
    expect(db.ingestedEmail.create).toHaveBeenCalledWith({ data: expect.objectContaining({ rawFromAddress: "tesvik@abc.com.tr", processingStatus: "QUEUED" }) });
    expect(db.document.createMany).toHaveBeenCalledWith({ data: [expect.objectContaining({ ingestedEmailId: "email_1", sourceType: "STUB_INGEST", storageRef: "ingested-email:email_1:0:karar.pdf" })] });
    expect(db.suggestion.create).toHaveBeenCalledWith({ data: expect.objectContaining({ ingestedEmailId: "email_1", status: "PENDING" }) });
    expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ entityType: "IngestedEmail", action: "create", sourceType: "STUB_INGEST" }) });
  });

  it("returns existing ingest result for duplicate provider message id", async () => {
    db.ingestedEmail.findUnique.mockResolvedValue({ id: "email_existing", providerMessageId: "msg_1", suggestions: [{ id: "s1" }] } as never);

    const result = await ingestEmailPayload(validPayload());

    expect(result).toEqual({ status: "duplicate", emailId: "email_existing", suggestionCount: 1 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("marks email failed when parser cannot create suggestions", async () => {
    db.ingestedEmail.findUnique.mockResolvedValue(null as never);
    db.ingestedEmail.create.mockResolvedValue({ id: "email_failed" } as never);
    db.processCategory.findMany.mockResolvedValue([] as never);
    db.processStatusType.findMany.mockResolvedValue([] as never);
    db.ingestedEmail.update.mockResolvedValue({ id: "email_failed", processingStatus: "FAILED" } as never);

    const result = await ingestEmailPayload(validPayload({ subject: "...", bodyText: "!!!", attachments: [] }));

    expect(result).toMatchObject({ status: "failed", emailId: "email_failed", suggestionCount: 0 });
    expect(db.ingestedEmail.update).toHaveBeenCalledWith({ where: { id: "email_failed" }, data: expect.objectContaining({ processingStatus: "FAILED", errorMessage: "Mail içeriğinden öneri üretilemedi" }) });
  });
});
```

- [ ] **Step 2: Run service tests and verify they fail**

Run: `npm test -- tests/ingest/service.test.ts`

Expected: FAIL because `features/ingest/service.ts` does not exist.

- [ ] **Step 3: Implement ingest service**

Create `features/ingest/service.ts`:

```ts
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { buildAuditPayload } from "@/lib/audit/audit";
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

  return prisma.$transaction(async (tx) => {
    const email = await tx.ingestedEmail.create({
      data: {
        providerMessageId: payload.providerMessageId ?? null,
        rawFromAddress: payload.from,
        rawSubject: payload.subject,
        rawBodyText: payload.bodyText,
        rawBodyHtml: payload.bodyHtml ?? null,
        receivedAt: payload.receivedAt,
        providerPayload: payload.providerPayload === undefined ? Prisma.JsonNull : payload.providerPayload as Prisma.InputJsonValue,
        processingStatus: "QUEUED",
      },
    });

    await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId: null, action: "create", entityType: "IngestedEmail", entityId: email.id, afterJson: email, sourceType: "STUB_INGEST" }) });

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
      await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId: null, action: "create", entityType: "Suggestion", entityId: createdSuggestion.id, afterJson: createdSuggestion, sourceType: "STUB_INGEST", sourceRef: email.id }) });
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
}
```

- [ ] **Step 4: Write route tests**

Create `tests/ingest/route.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/ingest/email/route";
import { ingestEmailPayload } from "@/features/ingest/service";

vi.mock("@/features/ingest/service", () => ({
  ingestEmailPayload: vi.fn(),
}));

const ingest = vi.mocked(ingestEmailPayload);

describe("POST /api/ingest/email", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 200 with ingest result", async () => {
    ingest.mockResolvedValueOnce({ status: "parsed", emailId: "email_1", suggestionCount: 1 });
    const request = new Request("http://test.local/api/ingest/email", {
      method: "POST",
      body: JSON.stringify({ from: "tesvik@abc.com.tr", subject: "KOSGEB", bodyText: "ABC Teknoloji başvurusu onaylandı" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "parsed", emailId: "email_1", suggestionCount: 1 });
  });

  it("returns 400 for invalid payload", async () => {
    ingest.mockRejectedValueOnce(new Error("Unexpected service call"));
    const request = new Request("http://test.local/api/ingest/email", {
      method: "POST",
      body: JSON.stringify({ subject: "Eksik payload" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Invalid ingest payload");
    expect(ingest).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 5: Run route tests and verify they fail**

Run: `npm test -- tests/ingest/route.test.ts`

Expected: FAIL because `app/api/ingest/email/route.ts` does not exist.

- [ ] **Step 6: Create the route**

Create `app/api/ingest/email/route.ts`:

```ts
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ingestEmailPayload } from "@/features/ingest/service";
import { emailIngestPayloadSchema } from "@/features/ingest/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const payload = emailIngestPayloadSchema.parse(body);
    const result = await ingestEmailPayload(payload);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid ingest payload", issues: error.issues }, { status: 400 });
    }
    throw error;
  }
}
```

- [ ] **Step 7: Run targeted verification**

Run: `npm test -- tests/ingest/parser.test.ts tests/ingest/service.test.ts tests/ingest/route.test.ts`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

---

### Task 4: Suggestion Edit Reject Accept Actions

**Files:**
- Create: `features/ingest/actions.ts`
- Create: `tests/ingest/actions.test.ts`

- [ ] **Step 1: Write action tests**

Create `tests/ingest/actions.test.ts` with mocked `prisma` and `revalidatePath`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptSuggestion, rejectSuggestion, updateSuggestion } from "@/features/ingest/actions";
import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    suggestion: { findUniqueOrThrow: vi.fn(), update: vi.fn() },
    report: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), findUniqueOrThrow: vi.fn() },
    processItem: { create: vi.fn(), findFirst: vi.fn() },
    processCategory: { findFirst: vi.fn() },
    processStatusType: { findFirst: vi.fn() },
    earning: { create: vi.fn(), findFirst: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const db = vi.mocked(prisma);
const revalidate = vi.mocked(revalidatePath);

function tx() {
  return {
    suggestion: db.suggestion,
    report: db.report,
    processItem: db.processItem,
    processCategory: db.processCategory,
    processStatusType: db.processStatusType,
    earning: db.earning,
    auditLog: db.auditLog,
  };
}

function processSuggestion(overrides: Record<string, unknown> = {}) {
  return {
    id: "suggestion_1",
    type: "PROCESS_ITEM",
    status: "PENDING",
    targetCustomerId: "customer_1",
    targetReportId: null,
    payload: { categoryId: "cat_1", statusId: "status_1", title: "KOSGEB onay", description: "Onaylandı", dueDate: null, appliedDate: "2026-05-21", expectedDate: null },
    ingestedEmail: { id: "email_1", receivedAt: new Date("2026-05-21T09:00:00.000Z") },
    ...overrides,
  };
}

describe("ingest suggestion actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.$transaction.mockImplementation(async (callback) => callback(tx() as never) as never);
    db.processCategory.findFirst.mockResolvedValue({ id: "cat_1" } as never);
    db.processStatusType.findFirst.mockResolvedValue({ id: "status_1" } as never);
  });

  it("updates suggestion target and payload while keeping it actionable", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion() as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "EDITED" } as never);
    const formData = new FormData();
    formData.set("suggestionId", "suggestion_1");
    formData.set("type", "PROCESS_ITEM");
    formData.set("targetCustomerId", "customer_2");
    formData.set("categoryId", "cat_2");
    formData.set("statusId", "status_2");
    formData.set("title", "Yeni başlık");
    formData.set("description", "Yeni açıklama");
    formData.set("appliedDate", "2026-05-22");

    await updateSuggestion(formData);

    expect(db.suggestion.update).toHaveBeenCalledWith({ where: { id: "suggestion_1" }, data: expect.objectContaining({ status: "EDITED", targetCustomerId: "customer_2" }) });
    expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "edit", entityType: "Suggestion", sourceType: "UI" }) });
    expect(revalidate).toHaveBeenCalledWith("/ingest");
  });

  it("rejects a suggestion with audit", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion() as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "REJECTED" } as never);

    await rejectSuggestion("suggestion_1");

    expect(db.suggestion.update).toHaveBeenCalledWith({ where: { id: "suggestion_1" }, data: expect.objectContaining({ status: "REJECTED", resolvedAt: expect.any(Date) }) });
    expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "reject", entityType: "Suggestion" }) });
  });

  it("accepts a process suggestion into an open primary report", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion() as never);
    db.report.findFirst.mockResolvedValue({ id: "report_1", customerId: "customer_1", period: "2026-05", finalizedAt: null } as never);
    db.processItem.findFirst.mockResolvedValue({ order: 20 } as never);
    db.processItem.create.mockResolvedValue({ id: "item_1", reportId: "report_1" } as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "ACCEPTED" } as never);

    await acceptSuggestion("suggestion_1");

    expect(db.processItem.create).toHaveBeenCalledWith({ data: expect.objectContaining({ reportId: "report_1", source: "STUB_INGEST", aiSourceRef: "suggestion_1", order: 30 }) });
    expect(db.suggestion.update).toHaveBeenCalledWith({ where: { id: "suggestion_1" }, data: expect.objectContaining({ status: "ACCEPTED", resolvedEntityType: "ProcessItem", resolvedEntityId: "item_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
  });

  it("opens a new report version instead of writing to a finalized report", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion({ targetReportId: "report_final" }) as never);
    db.report.findUniqueOrThrow.mockResolvedValue({ id: "report_final", customerId: "customer_1", period: "2026-05", finalizedAt: new Date("2026-05-22T00:00:00.000Z") } as never);
    db.report.findMany.mockResolvedValueOnce([{ reportNo: "2026-05-014" }] as never).mockResolvedValueOnce([{ version: 1 }] as never);
    db.report.create.mockResolvedValue({ id: "report_2", customerId: "customer_1", period: "2026-05", reportNo: "2026-05-015", version: 2, isPrimary: false } as never);
    db.processItem.findFirst.mockResolvedValue(null as never);
    db.processItem.create.mockResolvedValue({ id: "item_1", reportId: "report_2" } as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "ACCEPTED" } as never);

    await acceptSuggestion("suggestion_1");

    expect(db.report.create).toHaveBeenCalledWith({ data: expect.objectContaining({ customerId: "customer_1", period: "2026-05", version: 2 }) });
    expect(db.processItem.create).toHaveBeenCalledWith({ data: expect.objectContaining({ reportId: "report_2" }) });
  });

  it("accepts an earning suggestion with ingest source", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion({ type: "EARNING", payload: { programName: "KOSGEB", approvalStatus: "ONAYLANDI", amount: "500000", currency: "TRY", description: "Onaylandı" } }) as never);
    db.earning.findFirst.mockResolvedValue({ order: 10 } as never);
    db.earning.create.mockResolvedValue({ id: "earning_1", customerId: "customer_1" } as never);
    db.suggestion.update.mockResolvedValue({ id: "suggestion_1", status: "ACCEPTED" } as never);

    await acceptSuggestion("suggestion_1");

    expect(db.earning.create).toHaveBeenCalledWith({ data: expect.objectContaining({ customerId: "customer_1", source: "STUB_INGEST", sourceRef: "suggestion_1", order: 20 }) });
    expect(db.suggestion.update).toHaveBeenCalledWith({ where: { id: "suggestion_1" }, data: expect.objectContaining({ resolvedEntityType: "Earning", resolvedEntityId: "earning_1" }) });
  });

  it("requires a target customer before accept", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion({ targetCustomerId: null }) as never);

    await expect(acceptSuggestion("suggestion_1")).rejects.toThrow("Önce müşteri seçimi yapılmalıdır");
    expect(db.processItem.create).not.toHaveBeenCalled();
  });

  it("requires active category and status before accepting a process suggestion", async () => {
    db.suggestion.findUniqueOrThrow.mockResolvedValue(processSuggestion() as never);
    db.report.findFirst.mockResolvedValue({ id: "report_1", customerId: "customer_1", period: "2026-05", finalizedAt: null } as never);
    db.processCategory.findFirst.mockResolvedValue(null as never);

    await expect(acceptSuggestion("suggestion_1")).rejects.toThrow("Aktif kategori/durum bulunamadı");
    expect(db.processItem.create).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run action tests and verify they fail**

Run: `npm test -- tests/ingest/actions.test.ts`

Expected: FAIL because `features/ingest/actions.ts` does not exist.

- [ ] **Step 3: Implement server actions**

Create `features/ingest/actions.ts` with these exported functions:

```ts
"use server";

import { EarningApprovalStatus, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { buildAuditPayload } from "@/lib/audit/audit";
import { suggestionEditSchema } from "@/features/ingest/validation";
import { nextReportNo } from "@/lib/reports/report-number";

const actorId = null;

export async function updateSuggestion(formData: FormData) {
  const parsed = suggestionEditSchema.parse(Object.fromEntries(formData));
  await prisma.$transaction(async (tx) => {
    const before = await tx.suggestion.findUniqueOrThrow({ where: { id: parsed.suggestionId } });
    const payload = parsed.type === "PROCESS_ITEM"
      ? { categoryId: parsed.categoryId, statusId: parsed.statusId, title: parsed.title, description: parsed.description, dueDate: parsed.dueDate || null, appliedDate: parsed.appliedDate || null, expectedDate: parsed.expectedDate || null }
      : { programName: parsed.programName, approvalStatus: parsed.approvalStatus, amount: parsed.amount || null, currency: parsed.currency, description: parsed.description };
    const after = await tx.suggestion.update({
      where: { id: parsed.suggestionId },
      data: { payload: payload as Prisma.InputJsonObject, targetCustomerId: parsed.targetCustomerId || null, targetReportId: parsed.targetReportId || null, status: "EDITED" },
    });
    await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId, action: "edit", entityType: "Suggestion", entityId: parsed.suggestionId, beforeJson: before, afterJson: after, sourceType: "UI" }) });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/ingest");
}

export async function rejectSuggestion(suggestionId: string) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.suggestion.findUniqueOrThrow({ where: { id: suggestionId } });
    const after = await tx.suggestion.update({ where: { id: suggestionId }, data: { status: "REJECTED", resolvedAt: new Date() } });
    await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId, action: "reject", entityType: "Suggestion", entityId: suggestionId, beforeJson: before, afterJson: after, sourceType: "UI" }) });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/ingest");
}
```

Add accept helpers in the same file:

```ts
export async function acceptSuggestion(suggestionId: string) {
  const paths = await prisma.$transaction(async (tx) => {
    const suggestion = await tx.suggestion.findUniqueOrThrow({ where: { id: suggestionId }, include: { ingestedEmail: true } });
    if (suggestion.status !== "PENDING" && suggestion.status !== "EDITED") throw new Error("Öneri artık aksiyon beklemiyor");
    if (!suggestion.targetCustomerId) throw new Error("Önce müşteri seçimi yapılmalıdır");

    if (suggestion.type === "PROCESS_ITEM") {
      const report = await resolveWritableReport(tx, suggestion.targetCustomerId, suggestion.targetReportId, suggestion.ingestedEmail.receivedAt);
      const item = await createProcessItemFromSuggestion(tx, suggestion, report.id);
      const after = await tx.suggestion.update({ where: { id: suggestion.id }, data: { status: "ACCEPTED", resolvedEntityType: "ProcessItem", resolvedEntityId: item.id, resolvedAt: new Date(), targetReportId: report.id } });
      await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId, action: "accept", entityType: "Suggestion", entityId: suggestion.id, beforeJson: suggestion, afterJson: after, sourceType: "UI" }) });
      await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId, action: "create", entityType: "ProcessItem", entityId: item.id, afterJson: item, sourceType: "STUB_INGEST", sourceRef: suggestion.id }) });
      return [`/ingest`, `/reports/${report.id}`, `/customers/${suggestion.targetCustomerId}`];
    }

    const earning = await createEarningFromSuggestion(tx, suggestion);
    const after = await tx.suggestion.update({ where: { id: suggestion.id }, data: { status: "ACCEPTED", resolvedEntityType: "Earning", resolvedEntityId: earning.id, resolvedAt: new Date() } });
    await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId, action: "accept", entityType: "Suggestion", entityId: suggestion.id, beforeJson: suggestion, afterJson: after, sourceType: "UI" }) });
    await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId, action: "create", entityType: "Earning", entityId: earning.id, afterJson: earning, sourceType: "STUB_INGEST", sourceRef: suggestion.id }) });
    return [`/ingest`, `/customers/${suggestion.targetCustomerId}`];
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  for (const path of paths) revalidatePath(path);
}
```

Add the report and create helpers in the same file:

```ts
function periodFromDate(date: Date) {
  return date.toISOString().slice(0, 7);
}

async function resolveWritableReport(tx: Prisma.TransactionClient, customerId: string, targetReportId: string | null, receivedAt: Date) {
  if (targetReportId) {
    const selected = await tx.report.findUniqueOrThrow({ where: { id: targetReportId } });
    if (selected.customerId !== customerId) throw new Error("Seçilen rapor müşteriyle eşleşmiyor");
    if (!selected.finalizedAt) return selected;
    return createReportVersion(tx, selected.customerId, selected.period, receivedAt);
  }

  const period = periodFromDate(receivedAt);
  const openPrimary = await tx.report.findFirst({ where: { customerId, period, isPrimary: true, finalizedAt: null } });
  return openPrimary ?? createReportVersion(tx, customerId, period, receivedAt);
}

async function createReportVersion(tx: Prisma.TransactionClient, customerId: string, period: string, reportDate: Date) {
  const existingReports = await tx.report.findMany({ where: { period }, select: { reportNo: true } });
  const customerReportsForPeriod = await tx.report.findMany({ where: { customerId, period }, select: { version: true } });
  const report = await tx.report.create({
    data: {
      customerId,
      period,
      reportDate,
      reportNo: nextReportNo(period, existingReports.map((item) => item.reportNo)),
      version: Math.max(0, ...customerReportsForPeriod.map((item) => item.version)) + 1,
      isPrimary: customerReportsForPeriod.length === 0,
    },
  });
  await tx.auditLog.create({ data: buildAuditPayload({ actorType: "USER", actorId, action: "create", entityType: "Report", entityId: report.id, afterJson: report, sourceType: "UI" }) });
  return report;
}

async function createProcessItemFromSuggestion(tx: Prisma.TransactionClient, suggestion: { id: string; payload: Prisma.JsonValue }, reportId: string) {
  const payload = suggestion.payload as Record<string, string | null>;
  const [category, status] = await Promise.all([
    tx.processCategory.findFirst({ where: { id: payload.categoryId as string, deletedAt: null }, select: { id: true } }),
    tx.processStatusType.findFirst({ where: { id: payload.statusId as string, deletedAt: null }, select: { id: true } }),
  ]);
  if (!category || !status) throw new Error("Aktif kategori/durum bulunamadı");
  const last = await tx.processItem.findFirst({ where: { reportId, categoryId: payload.categoryId as string }, orderBy: { order: "desc" } });
  return tx.processItem.create({ data: { reportId, categoryId: payload.categoryId as string, statusId: payload.statusId as string, title: payload.title as string, description: payload.description ?? null, dueDate: payload.dueDate ? new Date(payload.dueDate) : null, appliedDate: payload.appliedDate ? new Date(payload.appliedDate) : null, expectedDate: payload.expectedDate ? new Date(payload.expectedDate) : null, order: (last?.order ?? 0) + 10, source: "STUB_INGEST", aiSourceRef: suggestion.id } });
}

async function createEarningFromSuggestion(tx: Prisma.TransactionClient, suggestion: { id: string; targetCustomerId: string | null; payload: Prisma.JsonValue }) {
  if (!suggestion.targetCustomerId) throw new Error("Önce müşteri seçimi yapılmalıdır");
  const payload = suggestion.payload as Record<string, string | null>;
  const last = await tx.earning.findFirst({ where: { customerId: suggestion.targetCustomerId }, orderBy: { order: "desc" } });
  return tx.earning.create({ data: { customerId: suggestion.targetCustomerId, programName: payload.programName as string, approvalStatus: payload.approvalStatus as EarningApprovalStatus, amount: payload.amount ?? null, currency: payload.currency || "TRY", description: payload.description ?? null, order: (last?.order ?? 0) + 10, source: "STUB_INGEST", sourceRef: suggestion.id } });
}
```

- [ ] **Step 4: Add form wrapper helpers**

Add these exports to the same file so server component forms can call actions with hidden IDs:

```ts
function requireSuggestionId(formData: FormData) {
  const suggestionId = formData.get("suggestionId");
  if (typeof suggestionId !== "string" || suggestionId.length === 0) throw new Error("Suggestion id is required");
  return suggestionId;
}

export async function acceptSuggestionFromForm(formData: FormData) {
  await acceptSuggestion(requireSuggestionId(formData));
}

export async function rejectSuggestionFromForm(formData: FormData) {
  await rejectSuggestion(requireSuggestionId(formData));
}
```

- [ ] **Step 5: Run action tests**

Run: `npm test -- tests/ingest/actions.test.ts`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

---

### Task 5: Ingest Inbox UI

**Files:**
- Create: `features/ingest/ingest-dashboard.tsx`
- Create: `app/ingest/page.tsx`
- Create: `tests/ingest/ingest-dashboard.test.tsx`

- [ ] **Step 1: Write UI tests**

Create `tests/ingest/ingest-dashboard.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { IngestDashboard } from "@/features/ingest/ingest-dashboard";

vi.mock("@/features/ingest/actions", () => ({
  acceptSuggestionFromForm: vi.fn(),
  rejectSuggestionFromForm: vi.fn(),
  updateSuggestion: vi.fn(),
}));

const baseProps = {
  summary: { pendingSuggestions: 1, unmatchedEmails: 1, recentEmails: 2, failedEmails: 0 },
  customers: [{ id: "customer_1", companyName: "ABC Teknoloji A.Ş." }],
  reports: [{ id: "report_1", customerId: "customer_1", period: "2026-05", reportNo: "2026-05-014", version: 1, finalizedAt: null }],
  categories: [{ id: "cat_1", label: "KOSGEB" }],
  statuses: [{ id: "status_1", label: "Onaylandı", color: "green" }],
  emails: [{ id: "email_1", rawSubject: "KOSGEB başvuru sonucu onaylandı", rawFromAddress: "tesvik@abc.com.tr", receivedAt: new Date("2026-05-21T09:00:00.000Z"), processingStatus: "PARSED", errorMessage: null, suggestions: [{ id: "suggestion_1" }] }],
  suggestions: [{ id: "suggestion_1", type: "PROCESS_ITEM", status: "PENDING", payload: { title: "KOSGEB başvuru sonucu onaylandı", description: "Onaylandı", categoryId: "cat_1", statusId: "status_1", appliedDate: "2026-05-21" }, confidenceScores: { customer: 0.95, category: 0.75, status: 0.8 }, targetCustomerId: null, targetReportId: null, ingestedEmail: { rawSubject: "KOSGEB başvuru sonucu onaylandı", rawFromAddress: "tesvik@abc.com.tr", receivedAt: new Date("2026-05-21T09:00:00.000Z") } }],
};

describe("IngestDashboard", () => {
  it("renders summary cards, suggestion actions, correction form, and webhook helper", () => {
    render(<IngestDashboard {...baseProps} />);

    expect(screen.getByRole("heading", { name: "Mail Ingest" })).toBeInTheDocument();
    expect(screen.getByText("Bekleyen öneri")).toBeInTheDocument();
    expect(screen.getByText("Atanmamış mail")).toBeInTheDocument();
    expect(screen.getByText("KOSGEB başvuru sonucu onaylandı")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Onayla" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reddet" })).toBeInTheDocument();
    expect(screen.getByText("Düzelt")).toBeInTheDocument();
    expect(screen.getByText("POST /api/ingest/email")).toBeInTheDocument();
  });

  it("renders empty states", () => {
    render(<IngestDashboard {...baseProps} suggestions={[]} emails={[]} summary={{ pendingSuggestions: 0, unmatchedEmails: 0, recentEmails: 0, failedEmails: 0 }} />);

    expect(screen.getByText("Bekleyen öneri yok.")).toBeInTheDocument();
    expect(screen.getByText("Henüz mail alınmadı.")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run UI tests and verify they fail**

Run: `npm test -- tests/ingest/ingest-dashboard.test.tsx`

Expected: FAIL because `features/ingest/ingest-dashboard.tsx` does not exist.

- [ ] **Step 3: Implement `IngestDashboard`**

Create `features/ingest/ingest-dashboard.tsx` with a server-compatible component. Include these types and exported component signature:

```tsx
import React from "react";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Panel, PanelHeader } from "@/components/panel";
import { acceptSuggestionFromForm, rejectSuggestionFromForm, updateSuggestion } from "@/features/ingest/actions";
import { formatDate } from "@/lib/domain/format";

type Summary = { pendingSuggestions: number; unmatchedEmails: number; recentEmails: number; failedEmails: number };
type CustomerOption = { id: string; companyName: string };
type ReportOption = { id: string; customerId: string; period: string; reportNo: string; version: number; finalizedAt: Date | string | null };
type CategoryOption = { id: string; label: string };
type StatusOption = { id: string; label: string; color: string };
type IngestEmailRow = { id: string; rawSubject: string; rawFromAddress: string; receivedAt: Date | string; processingStatus: string; errorMessage: string | null; suggestions: { id: string }[] };
type SuggestionRow = { id: string; type: "PROCESS_ITEM" | "EARNING"; status: string; payload: Record<string, unknown>; confidenceScores: Record<string, unknown> | null; targetCustomerId: string | null; targetReportId: string | null; ingestedEmail: { rawSubject: string; rawFromAddress: string; receivedAt: Date | string } };

export function IngestDashboard({ summary, suggestions, emails, customers, reports, categories, statuses }: { summary: Summary; suggestions: SuggestionRow[]; emails: IngestEmailRow[]; customers: CustomerOption[]; reports: ReportOption[]; categories: CategoryOption[]; statuses: StatusOption[] }) {
  const cards = [
    { label: "Bekleyen öneri", value: summary.pendingSuggestions },
    { label: "Atanmamış mail", value: summary.unmatchedEmails },
    { label: "Son 24 saat mail", value: summary.recentEmails },
    { label: "Parse hatası", value: summary.failedEmails },
  ];

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="m-0 text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Mail Ingest</h1>
        <p className="mt-1 text-sm font-semibold text-brand-muted">Gelen mailleri öneriye çevir, düzelt ve rapora işle.</p>
      </div>
      <div className="grid grid-cols-4 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1">
        {cards.map((card) => <div key={card.label} className="rounded-panel border border-brand-line bg-white p-4"><small className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">{card.label}</small><strong className="mt-3 block text-3xl font-extrabold text-brand-navy">{card.value}</strong></div>)}
      </div>
      <Panel><PanelHeader title="Bekleyen Öneriler" subtitle="Onayla, reddet veya düzelt" />{suggestions.length === 0 ? <p className="p-4 text-sm font-semibold text-brand-muted">Bekleyen öneri yok.</p> : <div className="grid gap-3 p-4">{suggestions.map((suggestion) => <SuggestionCard key={suggestion.id} suggestion={suggestion} customers={customers} reports={reports} categories={categories} statuses={statuses} />)}</div>}</Panel>
      <Panel><PanelHeader title="Gelen Mailler" subtitle="Son ingest kayıtları" />{emails.length === 0 ? <p className="p-4 text-sm font-semibold text-brand-muted">Henüz mail alınmadı.</p> : <EmailTable emails={emails} />}</Panel>
      <Panel><PanelHeader title="Test Webhook" subtitle="Local geliştirme payload örneği" /><pre className="overflow-x-auto p-4 text-xs font-semibold text-brand-text">{`POST /api/ingest/email\n{\n  "providerMessageId": "test-abc-001",\n  "from": "tesvik@abc.com.tr",\n  "subject": "KOSGEB başvuru sonucu onaylandı",\n  "bodyText": "ABC Teknoloji için KOSGEB başvurusu onaylandı.",\n  "providerPayload": { "source": "local-test" }\n}`}</pre></Panel>
    </div>
  );
}
```

Add child components in the same file:

```tsx
function SuggestionCard({ suggestion, customers, reports, categories, statuses }: { suggestion: SuggestionRow; customers: CustomerOption[]; reports: ReportOption[]; categories: CategoryOption[]; statuses: StatusOption[] }) {
  const payload = suggestion.payload;
  return (
    <article className="rounded-2xl border border-brand-line bg-[#fbfdff] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><Badge tone={suggestion.type === "PROCESS_ITEM" ? "blue" : "green"}>{suggestion.type === "PROCESS_ITEM" ? "Süreç Kalemi" : "Kazanım"}</Badge><h3 className="mt-2 text-lg font-extrabold text-brand-navy">{String(payload.title ?? payload.programName ?? suggestion.ingestedEmail.rawSubject)}</h3><p className="text-sm font-semibold text-brand-muted">{suggestion.ingestedEmail.rawFromAddress} / {formatDate(suggestion.ingestedEmail.receivedAt)}</p></div>
        <div className="flex gap-2"><form action={acceptSuggestionFromForm}><input type="hidden" name="suggestionId" value={suggestion.id} /><Button type="submit">Onayla</Button></form><form action={rejectSuggestionFromForm}><input type="hidden" name="suggestionId" value={suggestion.id} /><Button type="submit" variant="danger">Reddet</Button></form></div>
      </div>
      <p className="mt-3 text-sm font-semibold text-brand-text">{String(payload.description ?? "Açıklama yok")}</p>
      <div className="mt-3 flex flex-wrap gap-2">{Object.entries(suggestion.confidenceScores ?? {}).map(([key, value]) => <Badge key={key} tone="gray">{key}: {String(value)}</Badge>)}</div>
      <details className="mt-4 rounded-xl border border-brand-line bg-white p-3"><summary className="cursor-pointer text-sm font-extrabold text-brand-navy">Düzelt</summary><CorrectionForm suggestion={suggestion} customers={customers} reports={reports} categories={categories} statuses={statuses} /></details>
    </article>
  );
}

function CorrectionForm({ suggestion, customers, reports, categories, statuses }: { suggestion: SuggestionRow; customers: CustomerOption[]; reports: ReportOption[]; categories: CategoryOption[]; statuses: StatusOption[] }) {
  const payload = suggestion.payload;
  return (
    <form action={updateSuggestion} className="mt-3 grid gap-2">
      <input type="hidden" name="suggestionId" value={suggestion.id} /><input type="hidden" name="type" value={suggestion.type} />
      <select name="targetCustomerId" aria-label="Müşteri" defaultValue={suggestion.targetCustomerId ?? ""} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold"><option value="">Müşteri seç</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.companyName}</option>)}</select>
      <select name="targetReportId" aria-label="Rapor" defaultValue={suggestion.targetReportId ?? ""} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold"><option value="">Otomatik rapor seç</option>{reports.map((report) => <option key={report.id} value={report.id}>{report.period} v{report.version} / {report.reportNo}</option>)}</select>
      {suggestion.type === "PROCESS_ITEM" ? <ProcessFields payload={payload} categories={categories} statuses={statuses} /> : <EarningFields payload={payload} />}
      <div className="flex justify-end"><Button type="submit" variant="secondary">Düzeltmeyi Kaydet</Button></div>
    </form>
  );
}
```

Add fields and email table in the same file:

```tsx
function ProcessFields({ payload, categories, statuses }: { payload: Record<string, unknown>; categories: CategoryOption[]; statuses: StatusOption[] }) {
  return <><select name="categoryId" aria-label="Kategori" defaultValue={String(payload.categoryId ?? "")} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold">{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select><select name="statusId" aria-label="Durum" defaultValue={String(payload.statusId ?? "")} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold">{statuses.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}</select><input name="title" aria-label="Başlık" defaultValue={String(payload.title ?? "")} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold" /><textarea name="description" aria-label="Açıklama" defaultValue={String(payload.description ?? "")} className="min-h-20 rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold" /><input name="appliedDate" aria-label="Başvuru tarihi" type="date" defaultValue={String(payload.appliedDate ?? "")} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold" /></>;
}

function EarningFields({ payload }: { payload: Record<string, unknown> }) {
  return <><input name="programName" aria-label="Program adı" defaultValue={String(payload.programName ?? "")} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold" /><select name="approvalStatus" aria-label="Onay durumu" defaultValue={String(payload.approvalStatus ?? "DEGERLENDIRMEDE")} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold"><option value="ONAYLANDI">Onaylandı</option><option value="DEGERLENDIRMEDE">Değerlendirmede</option><option value="BEKLEMEDE">Beklemede</option><option value="REDDEDILDI">Reddedildi</option><option value="KAPSAM_DISI">Kapsam Dışı</option><option value="IPTAL">İptal</option></select><input name="amount" aria-label="Tutar" defaultValue={String(payload.amount ?? "")} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold" /><input name="currency" aria-label="Para birimi" defaultValue={String(payload.currency ?? "TRY")} className="rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold" /><textarea name="description" aria-label="Açıklama" defaultValue={String(payload.description ?? "")} className="min-h-20 rounded-xl border border-brand-line px-3 py-2.5 text-sm font-semibold" /></>;
}

function EmailTable({ emails }: { emails: IngestEmailRow[] }) {
  return <table className="w-full border-collapse text-left text-sm"><tbody>{emails.map((email) => <tr key={email.id} className="border-t border-brand-line"><td className="p-4"><strong className="text-brand-text">{email.rawSubject}</strong><div className="text-xs font-semibold text-brand-muted">{email.rawFromAddress}</div></td><td className="p-4"><Badge tone={email.processingStatus === "FAILED" ? "red" : "blue"}>{email.processingStatus}</Badge></td><td className="p-4 font-semibold text-brand-muted">{email.suggestions.length} öneri</td><td className="p-4 text-xs font-semibold text-brand-muted">{email.errorMessage ?? formatDate(email.receivedAt)}</td></tr>)}</tbody></table>;
}
```

- [ ] **Step 4: Implement `/ingest` server page**

Create `app/ingest/page.tsx`:

```tsx
import { AppShell } from "@/components/app-shell";
import { IngestDashboard } from "@/features/ingest/ingest-dashboard";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export default async function IngestPage() {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [suggestions, emails, customers, reports, categories, statuses, pendingSuggestions, unmatchedEmails, recentEmails, failedEmails] = await Promise.all([
    prisma.suggestion.findMany({ where: { status: { in: ["PENDING", "EDITED"] } }, include: { ingestedEmail: { select: { rawSubject: true, rawFromAddress: true, receivedAt: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.ingestedEmail.findMany({ include: { suggestions: { select: { id: true } } }, orderBy: { receivedAt: "desc" }, take: 20 }),
    prisma.customer.findMany({ where: { archivedAt: null }, orderBy: { companyName: "asc" }, select: { id: true, companyName: true } }),
    prisma.report.findMany({ where: { archivedAt: null }, orderBy: [{ period: "desc" }, { version: "desc" }], select: { id: true, customerId: true, period: true, reportNo: true, version: true, finalizedAt: true } }),
    prisma.processCategory.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" }, select: { id: true, label: true } }),
    prisma.processStatusType.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" }, select: { id: true, label: true, color: true } }),
    prisma.suggestion.count({ where: { status: { in: ["PENDING", "EDITED"] } } }),
    prisma.ingestedEmail.count({ where: { parsedCustomerId: null } }),
    prisma.ingestedEmail.count({ where: { receivedAt: { gte: dayAgo } } }),
    prisma.ingestedEmail.count({ where: { processingStatus: "FAILED" } }),
  ]);

  const suggestionRows = suggestions.map((suggestion) => ({
    ...suggestion,
    payload: suggestion.payload as Record<string, unknown>,
    confidenceScores: suggestion.confidenceScores as Record<string, unknown> | null,
  }));

  return <AppShell><IngestDashboard summary={{ pendingSuggestions, unmatchedEmails, recentEmails, failedEmails }} suggestions={suggestionRows} emails={emails} customers={customers} reports={reports} categories={categories} statuses={statuses} /></AppShell>;
}
```

- [ ] **Step 5: Run UI tests and typecheck**

Run: `npm test -- tests/ingest/ingest-dashboard.test.tsx`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

---

### Task 6: Dashboard And Navigation Integration

**Files:**
- Modify: `components/app-shell.tsx`
- Modify: `features/dashboard/dashboard-summary.tsx`
- Modify: `app/page.tsx`
- Create: `tests/dashboard/dashboard-summary.test.tsx`

- [ ] **Step 1: Write dashboard summary test**

Create `tests/dashboard/dashboard-summary.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { getDashboardStats } from "@/features/dashboard/dashboard-summary";

describe("getDashboardStats", () => {
  it("includes mail ingest counts when provided", () => {
    const stats = getDashboardStats({ customers: 2, reports: [], ingest: { pendingSuggestions: 3, todayEmails: 4 } });

    expect(stats).toEqual(expect.arrayContaining([
      { label: "Bekleyen öneri", value: 3, href: "/ingest" },
      { label: "Bugün gelen mail", value: 4, href: "/ingest" },
    ]));
  });
});
```

- [ ] **Step 2: Run dashboard test and verify it fails**

Run: `npm test -- tests/dashboard/dashboard-summary.test.tsx`

Expected: FAIL because `getDashboardStats` does not accept `ingest`.

- [ ] **Step 3: Update dashboard summary types and output**

Modify `features/dashboard/dashboard-summary.tsx`:

```tsx
export function getDashboardStats({ customers, reports, ingest }: { customers: number; reports: DashboardStatsReport[]; ingest?: { pendingSuggestions: number; todayEmails: number } }) {
  const openReports = reports.filter((report) => !report.finalizedAt).length;
  const finalized = reports.filter((report) => report.finalizedAt).length;
  const riskyItems = reports.flatMap((report) => report.processItems.filter((item) => riskyStatusKeys.has(item.status.key)));

  return [
    { label: "Aktif müşteri", value: customers },
    { label: "Rapor açık", value: openReports },
    { label: "DOCX indi", value: finalized },
    { label: "Riskli kalem", value: riskyItems.length },
    ...(ingest ? [
      { label: "Bekleyen öneri", value: ingest.pendingSuggestions, href: "/ingest" },
      { label: "Bugün gelen mail", value: ingest.todayEmails, href: "/ingest" },
    ] : []),
  ];
}
```

Update the stat render in `app/page.tsx` to support links:

```tsx
import Link from "next/link";
```

Then replace the stat card body with:

```tsx
{stats.map((stat) => {
  const className = "rounded-panel border border-brand-line bg-white p-4";
  const content = <><small className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">{stat.label}</small><strong className="mt-3 block text-3xl font-extrabold text-brand-navy">{stat.value}</strong></>;
  return stat.href ? <Link key={stat.label} href={stat.href} className={className}>{content}</Link> : <div key={stat.label} className={className}>{content}</div>;
})}
```

- [ ] **Step 4: Query ingest counts on dashboard**

In `app/page.tsx`, add before `stats`:

```tsx
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const [pendingSuggestions, todayEmails] = await Promise.all([
    prisma.suggestion.count({ where: { status: { in: ["PENDING", "EDITED"] } } }),
    prisma.ingestedEmail.count({ where: { receivedAt: { gte: startOfToday } } }),
  ]);
  const stats = getDashboardStats({ customers, reports, ingest: { pendingSuggestions, todayEmails } });
```

Remove the previous `const stats = getDashboardStats({ customers, reports });` line.

- [ ] **Step 5: Add nav item**

Modify `components/app-shell.tsx`:

```ts
const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/customers", label: "Müşteriler" },
  { href: "/ingest", label: "Mail Ingest" },
  { href: "/settings", label: "Ayarlar" },
  { href: "/audit", label: "Denetim" },
];
```

- [ ] **Step 6: Run dashboard verification**

Run: `npm test -- tests/dashboard/dashboard-summary.test.tsx`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

---

### Task 7: Playwright Mail Ingest Smoke

**Files:**
- Create: `e2e/mail-ingest.spec.ts`

- [ ] **Step 1: Write the smoke test**

Create `e2e/mail-ingest.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
let providerMessageId = "";

test.afterEach(async () => {
  if (!providerMessageId) return;
  const email = await prisma.ingestedEmail.findUnique({ where: { providerMessageId }, include: { suggestions: true } });
  if (!email) return;
  const suggestionIds = email.suggestions.map((suggestion) => suggestion.id);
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

  await page.goto("/ingest");
  await expect(page.getByRole("heading", { name: "Mail Ingest" })).toBeVisible();
  const card = page.locator("article", { hasText: "KOSGEB e2e onay bildirimi" }).first();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Onayla" }).click();

  const item = await prisma.processItem.findFirst({ where: { title: "KOSGEB e2e onay bildirimi", source: "STUB_INGEST" }, include: { report: true } });
  expect(item).not.toBeNull();

  await page.goto(`/reports/${item!.reportId}`);
  await expect(page.getByText("KOSGEB e2e onay bildirimi")).toBeVisible();
  await expect(page.getByText("Mail Stub").first()).toBeVisible();
});
```

- [ ] **Step 2: Run Playwright smoke after Task 6**

Run: `npm run test:e2e -- e2e/mail-ingest.spec.ts`

Expected: PASS with Chromium smoke and cleanup leaving no e2e ingest rows.

- [ ] **Step 3: Run full Playwright suite**

Run: `npm run test:e2e`

Expected: PASS for the existing report smoke and the new mail ingest smoke.

---

### Task 8: Full Verification And Regression Sweep

**Files:**
- No source files unless verification exposes a defect.

- [ ] **Step 1: Run all targeted ingest tests**

Run: `npm test -- tests/ingest/schema-shape.test.ts tests/ingest/parser.test.ts tests/ingest/service.test.ts tests/ingest/route.test.ts tests/ingest/actions.test.ts tests/ingest/ingest-dashboard.test.tsx tests/dashboard/dashboard-summary.test.tsx`

Expected: PASS.

- [ ] **Step 2: Run lint**

Run: `npm run lint`

Expected: PASS.

- [ ] **Step 3: Run typecheck**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 4: Run all unit/component tests**

Run: `npm test`

Expected: PASS. Existing Vite CJS API warning is acceptable if tests pass.

- [ ] **Step 5: Run production build**

Run: `npm run build`

Expected: PASS and routes include `/ingest` plus `/api/ingest/email`.

- [ ] **Step 6: Run Playwright suite**

Run: `npm run test:e2e`

Expected: PASS. Existing Next `allowedDevOrigins` warning is acceptable if tests pass.

- [ ] **Step 7: Manual database sanity check**

Run: `npx prisma validate`

Expected: PASS.

Run: `npx prisma migrate status`

Expected: database is up to date after applying `20260521090000_mail_ingest_foundation`.

---

## Self-Review

- Spec coverage: webhook, raw email storage, duplicate message id, attachment metadata, deterministic parser, pending/edited/accepted/rejected suggestions, process item accept, earning accept, finalized report guard, `/ingest` UI, dashboard entry, audit semantics, and Playwright smoke each have a task.
- Scope check: this remains one milestone. Real provider, real AI, OCR, daily digest, auto-apply, and spam queue stay outside this plan.
- Type consistency: plan uses `IngestedEmail`, `Suggestion`, `source = STUB_INGEST`, `ProcessItem.aiSourceRef`, `Earning.sourceRef`, `PENDING` / `EDITED` pending semantics, and `resolvedEntityType/resolvedEntityId` consistently across schema, actions, and tests.
- Verification order: final commands are sequential to avoid `.next` regeneration races.
