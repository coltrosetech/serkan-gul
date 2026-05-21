import type { EarningApprovalStatus } from "@prisma/client";

export type EarningSnapshotItem = {
  id: string;
  programName: string;
  approvalStatus: EarningApprovalStatus | string;
  amount: string | null;
  currency: string;
  description: string | null;
  order: number;
};

export function buildEarningSnapshot(earnings: EarningSnapshotItem[]) {
  return earnings
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((earning) => ({
      id: earning.id,
      programName: earning.programName,
      approvalStatus: earning.approvalStatus,
      amount: earning.amount,
      currency: earning.currency,
      description: earning.description,
      order: earning.order,
    }));
}
