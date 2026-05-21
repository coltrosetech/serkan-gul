import Link from "next/link";

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/customers", label: "Müşteriler" },
  { href: "/ingest", label: "Mail Ingest" },
  { href: "/settings", label: "Ayarlar" },
  { href: "/audit", label: "Denetim" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-[248px_1fr] bg-brand-bg max-lg:grid-cols-1">
      <aside className="flex flex-col gap-7 bg-brand-navy p-6 text-white">
        <div>
          <strong className="block text-xl font-extrabold tracking-[-0.02em]">Serkan Gül Sistemi</strong>
          <span className="text-xs font-semibold text-[#b9c7dc]">Teşvik ve destek raporları</span>
        </div>
        <nav className="grid gap-2">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-xl px-3 py-2.5 text-sm font-bold text-[#dce6f6] hover:bg-white/10 hover:text-white">
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="p-7 max-md:p-4">{children}</main>
    </div>
  );
}
