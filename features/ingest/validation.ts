import { z } from "zod";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema).refine((value) => Object.getPrototypeOf(value) === Object.prototype, "Expected plain object"),
  ]),
);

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
  providerPayload: jsonValueSchema.optional(),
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
