import React from "react";

export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`overflow-hidden rounded-panel border border-brand-line bg-white ${className}`}>{children}</section>;
}

export function PanelHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-brand-line px-5 py-4">
      <div>
        <h2 className="m-0 text-lg font-extrabold tracking-[-0.02em] text-brand-navy">{title}</h2>
        {subtitle ? <p className="mt-1 text-xs font-bold text-brand-muted">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}
