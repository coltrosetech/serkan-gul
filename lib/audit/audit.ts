import { Prisma, type ActorType, type SourceType } from "@prisma/client";
import { prisma } from "@/lib/db/client";

type AuditClient = Pick<typeof prisma, "auditLog"> | Prisma.TransactionClient;

type AuditInput = {
  actorType: ActorType;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  sourceType: SourceType;
  sourceRef?: string | null;
};

function toAuditJson(value: unknown): Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export function buildAuditPayload(input: AuditInput) {
  return {
    actorType: input.actorType,
    actorId: input.actorId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    beforeJson: toAuditJson(input.beforeJson),
    afterJson: toAuditJson(input.afterJson),
    sourceType: input.sourceType,
    sourceRef: input.sourceRef ?? null,
  };
}

export async function writeAudit(input: AuditInput, client: AuditClient = prisma) {
  return client.auditLog.create({ data: buildAuditPayload(input) });
}
