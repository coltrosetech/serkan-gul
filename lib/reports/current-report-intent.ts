export function buildCurrentReportIntent(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");

  return {
    period: `${year}-${month}`,
    reportDate: now,
  };
}
