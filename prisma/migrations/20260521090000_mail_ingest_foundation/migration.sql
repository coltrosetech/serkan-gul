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
