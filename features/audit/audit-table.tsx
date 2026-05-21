import { formatDateTime } from "@/lib/domain/format";
import React from "react";

type AuditTableEntry = {
  id: string;
  timestamp: Date;
  action: string;
  entityType: string;
  sourceType: string;
};

export function AuditTable({ entries }: { entries: AuditTableEntry[] }) {
  return (
    <div className="overflow-hidden rounded-panel border border-brand-line bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-[#fbfdff] text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">
          <tr>
            <th className="p-4">Zaman</th>
            <th className="p-4">Aksiyon</th>
            <th className="p-4">Entity</th>
            <th className="p-4">Kaynak</th>
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 ? (
            <tr className="border-t border-brand-line">
              <td colSpan={4} className="p-4 text-sm font-semibold text-brand-muted">
                Henüz denetim kaydı yok.
              </td>
            </tr>
          ) : (
            entries.map((entry) => (
              <tr key={entry.id} className="border-t border-brand-line">
                <td className="p-4 font-semibold text-brand-muted">{formatDateTime(entry.timestamp)}</td>
                <td className="p-4 font-extrabold">{entry.action}</td>
                <td className="p-4">{entry.entityType}</td>
                <td className="p-4">{entry.sourceType}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
