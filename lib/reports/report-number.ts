export function nextReportNo(period: string, existingReportNos: string[]) {
  if (!/^\d{4}-\d{2}$/.test(period)) {
    throw new Error("Period must be YYYY-MM");
  }

  const prefix = `${period}-`;
  const max = existingReportNos.reduce((currentMax, reportNo) => {
    if (!reportNo.startsWith(prefix)) return currentMax;

    const suffix = reportNo.slice(prefix.length);
    if (!/^\d{3}$/.test(suffix)) return currentMax;

    return Math.max(currentMax, Number(suffix));
  }, 0);

  return `${period}-${String(max + 1).padStart(3, "0")}`;
}
