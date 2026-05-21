type ReportCategory = { id: string; label: string; order: number; deletedAt: Date | null };
type ReportProcessItemCategory = { categoryId: string; category: ReportCategory };

export function buildReportCategories(activeCategories: ReportCategory[], processItems: ReportProcessItemCategory[]) {
  const categories = activeCategories.map((category) => ({
    id: category.id,
    label: category.label,
    count: processItems.filter((item) => item.categoryId === category.id).length,
    deletedAt: category.deletedAt,
  }));

  for (const item of processItems) {
    if (categories.some((category) => category.id === item.categoryId)) continue;
    categories.push({
      id: item.category.id,
      label: item.category.label,
      count: processItems.filter((processItem) => processItem.categoryId === item.categoryId).length,
      deletedAt: item.category.deletedAt,
    });
  }

  return categories;
}
