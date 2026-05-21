type CategoryTab = { id: string; label: string; count: number };

export function ReportTabs({ categories, activeCategoryId }: { categories: CategoryTab[]; activeCategoryId: string }) {
  return (
    <nav className="mt-5 grid gap-2">
      {categories.map((category) => (
        <a
          key={category.id}
          href={`?categoryId=${category.id}`}
          className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-extrabold ${
            category.id === activeCategoryId ? "bg-[#eaf1ff] text-brand-navy" : "text-brand-text"
          }`}
        >
          {category.label}
          <span className="text-xs text-brand-muted">{category.count}</span>
        </a>
      ))}
    </nav>
  );
}
