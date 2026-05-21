import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const schema = readFileSync("prisma/schema.prisma", "utf8");

describe("mail ingest schema", () => {
  it("defines raw email and suggestion persistence", () => {
    expect(schema).toContain("enum IngestedEmailStatus");
    expect(schema).toContain("enum SuggestionType");
    expect(schema).toContain("enum SuggestionSource");
    expect(schema).toContain("enum SuggestionStatus");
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
